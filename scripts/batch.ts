/**
 * Batch runs over seeds, scored against the validation targets
 * (sim/validation.ts). Runs go to parallel worker processes through one shared
 * queue (every row and seed of an ablation at once).
 *
 *   npm run batch -- --seeds 1-12 --years 3000 --config '{"adminReachKm":40}'
 *
 * Options:
 *   --seeds   list or range, e.g. "1-12" or "1,5,9" (default 1-8)
 *   --years   years per run (default 2750: year 0 is 3750 BCE, so this runs to
 *             1000 BCE, past the Bronze Age collapse)
 *   --from    year scoring starts (default 750, 3000 BCE; City-states first
 *             and Egypt are always scored from the run's start)
 *   --config  JSON of config overrides (as copied from the app's "Copy JSON")
 *   --map     map name in public/maps (default near_east)
 *   --jobs    parallel processes (default: half the hardware threads, scripts/pool.ts)
 *   --label   name for the report files
 *   --compare an earlier batch (reports/<label>.json, or its label): the
 *             usual way to judge a change. Compares seed by seed (paired mean
 *             difference, its error and z; see scripts/targets.ts). Seeds,
 *             years, map and --from default to that batch's and --config goes on
 *             top of its config, so only the change needs giving:
 *             npm run batch -- --label base --seeds 13-20
 *             npm run batch -- --compare base --config '{"asabiyyaDecay":0.0075}'
 *             A no-op control (to see the noise): --config '{"adminReachKm":30.03}'.
 *   --ablate  run the seeds once per entry in ABLATIONS (each mechanism
 *             switched off in turn, on top of --config) and write
 *             reports/ablation-<map>.md. Only for mechanisms still in doubt
 *             ("doubt" rows); a decided one is not ablated again. Seeds
 *             default to the held-out 13-36.
 *   --all     with --ablate, also run the "adopted" rows (decided mechanisms)
 *   --givens  with --ablate, also run the "given" rows (marsh, oases, wind, ...)
 *   --quick   with --ablate, screen on 8 seeds (13-20) on the Near East map;
 *             confirm a result with the full 24 seeds
 *
 *   npm run batch -- --ablate --quick
 *   npm run batch -- --ablate --all --givens --map mesopotamia
 *
 * Writes reports/<label>.json and reports/<label>.md and prints the summary.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { createGrid } from "../sim/grid";
import { defaultConfig, init, type SimConfig } from "../sim/index";
import { RunRecorder, SAMPLE_EVERY, scoreRun, type RunScore } from "../sim/validation";
import { SCORE_FROM } from "../sim/constants";
import { parseConfig, parseFlags, parseSeeds } from "./args";
import { loadMap } from "./hash";
import { DEFAULT_JOBS, runTasks, type Task } from "./pool";
import { HIDDEN_TARGETS, SIGN_P, ablationCell, comparisonTable, hasScore, regionLine, summarize, vassalLine } from "./targets";

const root = new URL("..", import.meta.url);

/**
 * The ablation table's rows: each mechanism switched off in turn. Every new
 * mechanism adds a row here (docs/ROADMAP.md, "Rules for adding a mechanism").
 * Tiers: "doubt" rows (mechanisms whose worth is still unclear) always run;
 * "adopted" rows (decided mechanisms, kept for the record) only with --all;
 * "given" rows (map data such as marsh, oases and wind, and settled choices)
 * only with --givens. Move a row to "adopted" once its mechanism is decided.
 */
export const ABLATIONS: { name: string; what: string; tier: "doubt" | "adopted" | "given"; config: Partial<SimConfig> }[] = [
  { name: "baseline", what: "everything on", tier: "doubt", config: {} },
  { name: "with raid walls", what: "walls raise their catchment's defence against raids (under test, off by default)", tier: "doubt", config: { raidWalls: true } },
  { name: "no towns", what: "a king founds a state wherever enough surplus is in reach, and his seat becomes a city (before Dec 22)", tier: "adopted", config: { towns: false } },
  { name: "governors", what: "a state rules only as many cities as its know-how can govern; others it beats keep kings, as vassals (under test, off by default)", tier: "doubt", config: { governors: true } },
  { name: "tolls", what: "towns keep a cut of the metal and timber that pass their gates, paid by the buyers (under test, off by default)", tier: "doubt", config: { tolls: true } },
  { name: "vassals stay hard", what: "borders inside a bloc breed cohesion in vassals like any other (before Dec 23)", tier: "adopted", config: { peaceDulls: false } },
  { name: "no vassal feuds", what: "peace between the vassals of one overlord (before Dec 23)", tier: "adopted", config: { vassalFeuds: false } },
  { name: "no annexing cap", what: "an overlord annexes any vassal in reach, however many cities he already rules (before Dec 23)", tier: "adopted", config: { annexCap: false } },
  { name: "no vassals", what: "outmatched states are eaten cell by cell instead of submitting to an overlord", tier: "adopted", config: { vassals: false } },
  { name: "no land pressure", what: "founding and tribute read all surplus, however sparse the land", tier: "adopted", config: { landPressure: false } },
  { name: "no city memory", what: "every polity has the full administrative reach from year 0", tier: "adopted", config: { cityMemory: false } },
  { name: "with canals", what: "canals built over time from canalStart of river access (under test, off by default)", tier: "doubt", config: { canals: true } },
  { name: "sacks spare know-how", what: "a sacked city keeps all its memory, so memory never falls while a city stands", tier: "adopted", config: { sackMemoryLoss: 0 } },
  { name: "no food haul", what: "tribute decays over the administrative reach, not haulKm", tier: "adopted", config: { foodHaul: false } },
  { name: "no culture dynamics", what: "the year-0 culture map never changes (still keys frontiers)", tier: "doubt", config: { culture: false } },
  { name: "no cultural frontier", what: "any different owner is a full frontier (culture still evolves)", tier: "adopted", config: { cultureFrontier: false } },
  { name: "no cities", what: "no cities, tribute or urban people (nor walls); reach stays at its floor, with no city to remember", tier: "adopted", config: { cities: false } },
  { name: "no walls", what: "cities but no walls or sacks; no nucleation either (insecurity is only tracked with walls: without walls, farmers don't move into town)", tier: "doubt", config: { walls: false } },
  { name: "no war losses", what: "conquest costs the conqueror nothing", tier: "adopted", config: { warCost: false } },
  { name: "no persistence", what: "capitals don't move to cities, revolts don't center on them, no re-founding", tier: "adopted", config: { cityPersistence: false } },
  { name: "no nucleation", what: "no farmers living in town", tier: "adopted", config: { nucleation: false } },
  { name: "no harvest variability", what: "every year a normal harvest", tier: "adopted", config: { harvests: false } },
  { name: "no devastation", what: "insecure land produces as much as peaceful land", tier: "adopted", config: { devastation: false } },
  { name: "no herders", what: "no pastoralists at all (Phase 3 off)", tier: "adopted", config: { pastoralists: false } },
  { name: "no switching", what: "farmers and herders never change livelihood", tier: "doubt", config: { switching: false } },
  { name: "no outer frontier", what: "herders don't count as others for cohesion", tier: "adopted", config: { outerFrontier: false } },
  { name: "no raids", what: "herders take no surplus", tier: "adopted", config: { raids: false } },
  { name: "no founding floor", what: "any cell in a rich hinterland can found a one-cell polity, and microstates never lapse", tier: "adopted", config: { foundingFloorShare: 0 } },
  { name: "no takeovers", what: "herders never take over a state", tier: "doubt", config: { takeovers: false } },
  { name: "no marsh", what: "marsh cells farm and travel like dry land", tier: "given", config: { marsh: false } },
  { name: "no oases", what: "spring-fed land gets only rain and rivers", tier: "given", config: { oasis: false } },
  { name: "no playas", what: "salt flats farm like any land (canals spread onto them)", tier: "given", config: { playa: false } },
  { name: "no wind rule", what: "every river is towed upstream (windAssistRef 0)", tier: "given", config: { windAssistRef: 0 } },
  { name: "no culture", what: "both culture switches off: the pre-culture sim", tier: "given", config: { culture: false, cultureFrontier: false } },
  { name: "no growing season", what: "cold costs farmland nothing (map layer gdd5 unused)", tier: "given", config: { thermal: false } },
  { name: "no forest", what: "closed forest is farmed like open land (map layer forest unused)", tier: "given", config: { forest: false } },
  { name: "no fishing", what: "sea coasts feed nobody by fishing", tier: "given", config: { fishing: false } },
  { name: "no off-map steppe", what: "no herders beyond the map edge (map layer offmapSteppe unused)", tier: "given", config: { offmapSteppe: false } },
  { name: "nearest-city tribute", what: "no gravity: cells pay their nearest city (cityAttraction 0)", tier: "given", config: { cityAttraction: 0 } },
];

const FLAGS = ["seeds", "years", "from", "config", "map", "jobs", "label", "compare", "ablate", "all", "givens", "quick", "worker"];

/** Worker: reads tasks (one JSON per stdin line), prints one JSON score per line, in order. */
async function runWorker(args: Record<string, string>): Promise<void> {
  const map = loadMap(args.map);
  const grid = createGrid(map.width, map.height);
  const years = Number(args.years);
  const from = Number(args.from) < years ? Number(args.from) : 0; // a run too short to reach it is scored whole
  const lines = createInterface({ input: process.stdin });
  for await (const line of lines) {
    if (!line) continue;
    const task = JSON.parse(line) as Task;
    const sim = init(map, JSON.parse(task.config) as Partial<SimConfig>, task.seed);
    const origin = new RunRecorder(map, grid);
    let rec = from ? null : origin;
    while (sim.year < years) {
      sim.step(SAMPLE_EVERY);
      origin.sample(sim);
      if (rec && rec !== origin) rec.sample(sim);
      if (!rec && sim.year >= from) rec = new RunRecorder(map, grid, from);
    }
    process.stdout.write(JSON.stringify(scoreRun(task.seed, sim, rec!, map, origin)) + "\n");
  }
}

async function runParent(args: Record<string, string>): Promise<void> {
  const ablate = args.ablate === "true";
  const quick = ablate && args.quick === "true";
  if (quick && args.map && args.map !== "near_east") throw new Error("--quick runs the Near East map only");
  const before = args.compare ? loadBatch(args.compare) : null;
  if (before && ablate) throw new Error("--compare works on batches, not ablations");
  const seeds = parseSeeds(args.seeds ?? (before ? seedSpec(before.seeds) : quick ? "13-20" : ablate ? "13-36" : "1-8"));
  const years = Number(args.years ?? before?.years ?? 2750);
  // The change goes on top of the earlier batch's config: otherwise its own overrides would count as part of the change.
  const config = JSON.stringify({ ...before?.config, ...parseConfig(args.config ?? "{}") });
  const map = args.map ?? before?.map ?? "near_east";
  const from = Number(args.from ?? before?.from ?? SCORE_FROM);
  if (before && (before.years !== years || before.map !== map)) throw new Error(`--compare: ${args.compare} ran ${before.years} years on ${before.map}`);
  if (before && (before.from ?? SCORE_FROM) !== from) throw new Error(`--compare: ${args.compare} was scored from year ${before.from ?? SCORE_FROM}`);
  if (before && seeds.filter((s) => before.seeds.includes(s)).length < 2) throw new Error(`--compare: needs at least 2 seeds shared with ${args.compare} (${seedSpec(before.seeds)})`);
  const jobs = Math.max(1, Number(args.jobs ?? DEFAULT_JOBS));
  mkdirSync(new URL("reports/", root), { recursive: true });
  if (ablate) {
    const rows = ABLATIONS.filter((a) => a.tier === "doubt" || (a.tier === "adopted" && args.all === "true") || (a.tier === "given" && args.givens === "true"));
    return runAblation(rows, seeds, years, from, config, map, jobs, args.label ?? `ablation-${map}${quick ? "-quick" : ""}`);
  }
  const label = args.label ?? `batch-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}`;

  console.log(`${seeds.length} seeds x ${years} years on ${map}, ${jobs} processes, config ${config}`);
  const t0 = Date.now();
  const results = await runTasks(seeds.map((seed) => ({ seed, config })), years, from, map, jobs, () => "");
  const secs = (Date.now() - t0) / 1000;

  // Results first: a mistake in the report must not cost the runs.
  writeFileSync(new URL(`reports/${label}.json`, root), JSON.stringify({ seeds, years, from, config: JSON.parse(config), map, results }, null, 2));
  let md = report(results, { seeds, years, config, map, secs });
  if (before) {
    const cmp = comparisonTable(before.results, results, `${args.compare} (config \`${JSON.stringify(before.config)}\`)`).join("\n");
    md = md.replace("\n## Per seed", `\n${cmp}\n\n## Per seed`);
  }
  writeFileSync(new URL(`reports/${label}.md`, root), md);
  console.log("\n" + md);
  console.log(`Wrote reports/${label}.md and .json (${secs.toFixed(0)} s)`);
}

/** A saved batch report (reports/<label>.json), by path or label. */
function loadBatch(spec: string): { seeds: number[]; years: number; from?: number; config: Partial<SimConfig>; map: string; results: RunScore[] } {
  const path = spec.endsWith(".json") ? spec : fileURLToPath(new URL(`reports/${spec}.json`, root));
  const b = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(b.results)) throw new Error(`${spec} is not a batch report (ablation reports can't be compared)`);
  return b;
}

/** "13-36" for a contiguous range, else the list. */
function seedSpec(seeds: number[]): string {
  const contiguous = seeds.every((s, i) => i === 0 || s === seeds[i - 1] + 1);
  return contiguous && seeds.length > 1 ? `${seeds[0]}-${seeds[seeds.length - 1]}` : seeds.join(",");
}

/**
 * Mean over the runs that have the figure. A figure a run can't have (a rank-size slope without
 * enough cities) is NaN, which JSON turns into null between worker and parent.
 */
function finiteMean(results: RunScore[], f: (x: RunScore) => number): number {
  const v = results.map(f).filter((x) => x !== null && Number.isFinite(x));
  return v.length ? v.reduce((a, x) => a + x, 0) / v.length : NaN;
}

/** Runs every row of ABLATIONS on the same seeds and tabulates passes per target against the baseline. */
async function runAblation(ablations: typeof ABLATIONS, seeds: number[], years: number, from: number, config: string, map: string, jobs: number, label: string): Promise<void> {
  const base = JSON.parse(config) as Partial<SimConfig>;
  const t0 = Date.now();
  // Every (row, seed) run goes into one queue, rows in order, so all workers stay busy.
  // A row that changes nothing on this base (e.g. switching off a mechanism the base doesn't use) is skipped.
  const effective = { ...defaultConfig, ...base };
  ablations = ablations.filter((a, i) => i === 0 || Object.entries(a.config).some(([k, v]) => effective[k as keyof SimConfig] !== v));
  const configs = ablations.map((a) => ({ ...base, ...a.config }));
  console.log(`${ablations.length} rows x ${seeds.length} seeds x ${years} years on ${map}, ${jobs} processes`);
  const tasks = configs.flatMap((cfg) => seeds.map((seed) => ({ seed, config: JSON.stringify(cfg) })));
  const scores = await runTasks(tasks, years, from, map, jobs, (i) => `${ablations[Math.floor(i / seeds.length)].name}, `);
  const rows = ablations.map((a, r) => ({ ...a, config: configs[r], results: scores.slice(r * seeds.length, (r + 1) * seeds.length) }));
  const secs = (Date.now() - t0) / 1000;
  const allNames = rows[0].results[0]?.targets.map((t) => t.name) ?? [];
  const shown = allNames.map((_, t) => t).filter((t) => !HIDDEN_TARGETS.has(allNames[t]) && !rows[0].results[0].targets[t].guard);
  // Guards get one column: those a row's median seed fails.
  const guards = allNames.map((_, t) => t).filter((t) => rows[0].results[0].targets[t].guard);
  const failing = (results: RunScore[]) => guards.filter((t) => summarize(results, t).median < 1).map((t) => allNames[t]).join(", ") || "none";
  const names = shown.map((t) => allNames[t]);
  const mean = finiteMean;
  const baseline = rows[0].results;
  const lines = [
    `# Ablation: ${map}`,
    "",
    `Seeds ${seedSpec(seeds)} (${seeds.length}) x ${years} years. Base config: \`${config}\`. ${secs.toFixed(0)} s.`,
    "Each row switches one mechanism off. Target cells give the median score over seeds (1 = on the bar, higher is better),",
    `its change from the baseline, and how many seeds got worse (↓) and better (↑) than on the same seed in the baseline. Bold: a split that one-sided would happen by chance less than ${100 * SIGN_P}% of the time (two-sided sign test), so the mechanism matters there.`,
    "",
    `| Switched off | ${names.join(" | ")} | Guards failing | Births per century | Median lifetime (y) | Polities lasting 300+ y | Synchrony φ_A / φ_P | Largest city | Urban % alluvium / Egypt | Stasis % | Sacks per century |`,
    `| --- | ${names.map(() => "---").join(" | ")} | --- | --- | --- | --- | --- | --- | --- | --- | --- |`,
  ];
  rows.forEach((row, i) => {
    const counts = shown.map((t) => ablationCell(row.results, baseline, t, i === 0));
    const m = (f: (x: RunScore) => number, d: number) => mean(row.results, f).toFixed(d);
    lines.push(
      `| ${row.name} | ${counts.join(" | ")} | ${failing(row.results)} | ${m((x) => x.birthsPerCentury, 0)} | ${m((x) => x.lifetimes.median, 0)} | ${m((x) => x.lifetimes.longLived, 1)} | ${m((x) => x.synchrony, 3)} / ${m((x) => x.population.synchrony, 3)} | ${m((x) => x.urban.meanLargest, 0)} | ${m((x) => 100 * x.urban.coreShare, 1)} / ${m((x) => 100 * x.urban.egyptShare, 1)} | ${m((x) => 100 * x.stasis, 1)} | ${m((x) => x.sacksPerCentury, 1)} |`,
    );
  });
  lines.push(
    "",
    "Lifetimes are for significant polities (ever >= 1% of all people); synchrony is phi over ~300 km tiles of mean asabiyya (φ_A) and of people (φ_P, tiles with >= 2% of carrying capacity), 0 independent, 1 in step. All are means over seeds.",
    "",
    "What each row changes:",
    "",
  );
  for (const row of rows) lines.push(`- **${row.name}**${row.tier === "given" ? " (given)" : ""}: ${row.what}. Config \`${JSON.stringify(row.config)}\`.`);
  const md = lines.join("\n") + "\n";
  writeFileSync(new URL(`reports/${label}.json`, root), JSON.stringify({ seeds, years, map, rows }, null, 2));
  writeFileSync(new URL(`reports/${label}.md`, root), md);
  console.log("\n" + md);
  console.log(`Wrote reports/${label}.md and .json`);
}

function report(results: RunScore[], meta: { seeds: number[]; years: number; config: string; map: string; secs: number }): string {
  const names = results[0]?.targets.map((t) => t.name) ?? [];
  const lines = [
    `# Validation batch: ${meta.map}`,
    "",
    `${results.length} seeds x ${meta.years} years. Config overrides: \`${meta.config}\`. ${meta.secs.toFixed(0)} s.`,
    "",
    "A target holds when its median score over seeds is at least 1 (score 1 = on the bar; higher is better). Guards pass on nearly every seed whatever changes: they warn of breakage.",
    "",
    "| Target | Median score | 25th percentile | Seeds passing | Per seed |",
    "| --- | --- | --- | --- | --- |",
  ];
  const isGuard = (t: number) => results[0].targets[t].guard === true;
  const order = names.map((_, t) => t).filter((t) => !HIDDEN_TARGETS.has(names[t]));
  for (const t of [...order.filter((t) => !isGuard(t)), ...order.filter(isGuard)]) {
    const name = isGuard(t) ? `${names[t]} (guard)` : names[t];
    const s = summarize(results, t);
    const scored = hasScore(results, t);
    const per = results.map((r) => `${r.seed}${r.targets[t].pass ? "✓" : "✗"}`).join(" ");
    const med = scored ? `${s.median >= 1 ? "✓" : "✗"} ${s.median.toFixed(2)}` : "—";
    lines.push(`| ${name} | ${med} | ${scored ? s.p25.toFixed(2) : "—"} | ${s.passes}/${results.length} | ${per} |`);
  }
  if (!names.includes("Egypt united")) lines.push("| Egypt united | not run | no Nile on this map (use --map near_east) |");
  const mean = (f: (r: RunScore) => number) => finiteMean(results, f);
  lines.push(
    "",
    `Interesting to watch: ${mean((r) => r.birthsPerCentury).toFixed(1)} polity births per century; ` +
      `largest-polity share SD ${(100 * mean((r) => r.largestShareSd)).toFixed(1)} points (means over seeds).`,
    "",
    `Lifetimes of significant polities (ever >= 1% of all people), means over seeds: ${mean((r) => r.lifetimes.count).toFixed(0)} per run, ` +
      `median ${mean((r) => r.lifetimes.median).toFixed(0)} y, ${mean((r) => r.lifetimes.longLived).toFixed(1)} lasting 300+ y, longest ${mean((r) => r.lifetimes.longest).toFixed(0)} y.`,
    `Synchrony of cohesion cycles across ~300 km tiles (phi: 0 independent, 1 in step): ${mean((r) => r.synchrony).toFixed(3)}.`,
    `Population from year 500 (${mean((r) => r.population.tiles).toFixed(0)} tiles with >= 2% of carrying capacity): median tile's largest fall ${(100 * mean((r) => r.population.swing)).toFixed(1)}%, ` +
      `phi over tiles ${mean((r) => r.population.synchrony).toFixed(3)}; ${mean((r) => r.population.collapses).toFixed(0)} collapses of significant polities per run, ` +
      `far-apart pairs within 25 y of each other ${mean((r) => r.population.collapseSync).toFixed(2)}x chance.`,
    `Stasis (share of 25-year windows in which a living polity's borders didn't change): ${(100 * mean((r) => r.stasis)).toFixed(1)}%; ` +
      `${mean((r) => r.sacksPerCentury).toFixed(1)} cities sacked per century; ${(100 * mean((r) => r.rainfedFoundings)).toFixed(0)}% of foundings on rain-fed land.`,
    `Cities (means over seeds, from year 300): largest ${mean((r) => r.urban.meanLargest).toFixed(0)} people (biggest ever ${mean((r) => r.urban.largestEver).toFixed(0)}), ` +
      `rank-size slope ${mean((r) => r.urban.rankSize).toFixed(2)} (Zipf: -1), urban share of people ${(100 * mean((r) => r.urban.coreShare)).toFixed(1)}% in the alluvium` +
      `${results[0]?.targets.some((t) => t.name === "Egypt united") ? `, ${(100 * mean((r) => r.urban.egyptShare)).toFixed(1)}% in Egypt` : ""}.`,
    `Outsiders (Phase 3, means over seeds): one polity held >= 75% of the alluvium for at most ${mean((r) => r.outsiders.coreHegemony).toFixed(0)} y ` +
      `(${results.filter((r) => r.outsiders.coreHegemony >= 100).length}/${results.length} seeds reach 100 y), Egypt ${mean((r) => r.outsiders.egyptHegemony).toFixed(0)} y ` +
      `(${results.filter((r) => r.outsiders.egyptHegemony >= 100).length}/${results.length}); dry margins (100–300 mm) hold ${(100 * mean((r) => r.outsiders.marginShare)).toFixed(1)}% of people, ` +
      `largest fall ${(100 * mean((r) => r.outsiders.marginFall)).toFixed(1)}% (from year 500); herders ${(100 * mean((r) => r.outsiders.herderShare)).toFixed(1)}% of all people, ` +
      `${(100 * mean((r) => r.outsiders.marginHerderShare)).toFixed(1)}% on the margins; margins cycle (herders' share vs slow rain, median tile) ${mean((r) => r.outsiders.marginCycle).toFixed(2)}; ` +
      `raids take ${(100 * mean((r) => r.outsiders.raidLoad)).toFixed(2)}% of farmers' surplus (people-weighted); highlands ${(100 * mean((r) => r.outsiders.highlandUrban)).toFixed(1)}% urban; ` +
      `takeovers per run ${mean((r) => r.outsiders.takeovers).toFixed(1)} (whole states ${mean((r) => r.outsiders.wholeTakeovers).toFixed(1)}, significant ${mean((r) => r.outsiders.significantTakeovers).toFixed(1)}, later held half the alluvium or Egypt ${mean((r) => r.outsiders.coreTakeovers).toFixed(1)}).`,
    ...(results[0]?.vassals ? [vassalLine(results)] : []),
    ...(results[0]?.regions ? [regionLine(results)] : []),
    "",
    "## Per seed",
    "",
  );
  for (const r of results) {
    lines.push(`**Seed ${r.seed}**`, "");
    for (const t of r.targets) lines.push(`- ${t.pass ? "✓" : "✗"} ${t.name}: ${t.value}${t.score !== undefined ? ` (score ${t.score.toFixed(2)})` : ""}`);
    const l = r.lifetimes;
    const u = r.urban;
    lines.push(`- cities: largest ${u.meanLargest.toFixed(0)} (ever ${u.largestEver.toFixed(0)}), rank-size ${u.rankSize === null ? "—" : u.rankSize.toFixed(2)}, urban ${(100 * u.coreShare).toFixed(1)}% alluvium, ${(100 * u.egyptShare).toFixed(1)}% Egypt`);
    const o = r.outsiders;
    lines.push(`- outsiders: alluvium held >= 75% by one polity for ${o.coreHegemony} y, Egypt ${o.egyptHegemony} y; margins ${(100 * o.marginShare).toFixed(1)}% of people, largest fall ${(100 * o.marginFall).toFixed(1)}%; takeovers ${o.takeovers ?? 0} (whole ${o.wholeTakeovers ?? 0}, significant ${o.significantTakeovers ?? 0}, core ${o.coreTakeovers ?? 0})`);
    lines.push(`- lifetimes: ${l.count} significant polities, median ${l.median} y, ${l.longLived} lasting 300+ y, longest ${l.longest} y; synchrony ${r.synchrony.toFixed(3)} (people ${r.population.synchrony.toFixed(3)})`);
    lines.push("");
  }
  return lines.join("\n");
}

const args = parseFlags(process.argv.slice(2), FLAGS);
if (args.worker) await runWorker(args);
else await runParent(args);

/**
 * Transient check (docs/history/2026-10-24-transient-check.md): long runs
 * scored on consecutive windows, each as if it started at year 0, to see which
 * validation targets pass only while the empty map fills up.
 *
 *   npx tsx scripts/transient.ts --seeds 13-20 --years 8000 --window 2000
 *
 * Options: --seeds (default 13-20), --years (8000), --window (2000), --map
 * (near_east), --label (transient). One worker process per seed, in parallel.
 * Each window gets a fresh RunRecorder attached at its start (its `from`), so
 * the first window is scored exactly as a batch run is. Every SAMPLE_EVERY
 * years the worker also records a few whole-map series (see Point).
 *
 * Writes reports/<label>.json (scores and series per seed) and
 * reports/<label>.md (targets x windows, and series means per BIN years).
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { createGrid } from "../sim/grid";
import { init, type Sim } from "../sim/index";
import { RunRecorder, SAMPLE_EVERY, regions, scoreRun, type RunScore } from "../sim/validation";
import { loadMap } from "./hash";
import { quantile } from "./targets";

const root = new URL("..", import.meta.url);
/** Series means are tabulated per this many years. */
const BIN = 250;

/** Whole-map series at one sample. */
interface Point {
  year: number;
  /** Living polities */
  polities: number;
  /** Largest polity's share of all farmers, and of the alluvium's */
  largest: number;
  coreLargest: number;
  /** Polities holding >= 5% of the alluvium's farmers */
  coreSignificant: number;
  /** Urban people (tribute-fed plus resident) over all settled people */
  urban: number;
  /** Farmer-weighted mean asabiyya */
  asabiyya: number;
  /** Farmers plus herders */
  people: number;
}

/** What a window's samples say about the alluvium's unification (for the targets that are ill-defined later). */
interface Unity {
  /** Share of samples with one polity holding >= 50% of the alluvium */
  unified: number;
  /** Unified at the window's first sample */
  unifiedAtStart: boolean;
  /** Mean polities with >= 5% of the alluvium over the samples that are not unified */
  cityStatesWhenSplit: number;
}

interface SeedResult {
  seed: number;
  windows: { from: number; score: RunScore; unity: Unity }[];
  series: Point[];
}

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const next = argv[i + 1];
      out[argv[i].slice(2)] = next && !next.startsWith("--") ? argv[++i] : "true";
    }
  }
  return out;
}

function parseSeeds(spec: string): number[] {
  return spec.split(",").flatMap((part) => {
    const [a, b] = part.split("-").map(Number);
    return b === undefined ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
}

function point(sim: Sim, core: Uint8Array): Point {
  const { P, A, owner, polities, urban, residents, cities } = sim.state;
  const H = sim.state.herders;
  const pop = new Float64Array(polities.length + 1);
  const corePop = new Float64Array(polities.length + 1);
  let total = 0;
  let coreTotal = 0;
  let herders = 0;
  let aSum = 0;
  for (let i = 0; i < P.length; i++) {
    total += P[i];
    aSum += P[i] * A[i];
    pop[owner[i]] += P[i];
    if (core[i]) {
      coreTotal += P[i];
      corePop[owner[i]] += P[i];
    }
    if (H) herders += H[i];
  }
  let largest = 0;
  let coreLargest = 0;
  let coreSignificant = 0;
  for (let k = 1; k < pop.length; k++) {
    largest = Math.max(largest, pop[k] / Math.max(1, total));
    const c = corePop[k] / Math.max(1, coreTotal);
    coreLargest = Math.max(coreLargest, c);
    if (c >= 0.05) coreSignificant++;
  }
  let fed = 0;
  let town = 0;
  for (const c of cities) {
    if (c.abandonedYear !== null) continue;
    fed += urban[c.cell];
    town += urban[c.cell] + residents[c.cell];
  }
  return {
    year: sim.year,
    polities: polities.filter((p) => p.deathYear === null).length,
    largest,
    coreLargest,
    coreSignificant,
    urban: town / Math.max(1, total + fed),
    asabiyya: aSum / Math.max(1, total),
    people: total + herders,
  };
}

function unity(rec: RunRecorder): Unity {
  const s = rec.samples;
  const split = s.filter((x) => x.coreLargest < 0.5);
  return {
    unified: (s.length - split.length) / Math.max(1, s.length),
    unifiedAtStart: (s[0]?.coreLargest ?? 0) >= 0.5,
    cityStatesWhenSplit: split.length ? split.reduce((a, x) => a + x.coreSignificant, 0) / split.length : 0,
  };
}

/** Worker: one seed, all windows; prints one JSON line. */
function runWorker(args: Record<string, string>): void {
  const map = loadMap(args.map);
  const grid = createGrid(map.width, map.height);
  const years = Number(args.years);
  const window = Number(args.window);
  const seed = Number(args.seed);
  const sim = init(map, {}, seed);
  const { core } = regions(map);
  const out: SeedResult = { seed, windows: [], series: [point(sim, core)] };
  let rec: RunRecorder | null = null;
  while (sim.year < years) {
    if (sim.year % window === 0) rec = new RunRecorder(map, grid, sim.year);
    sim.step(SAMPLE_EVERY);
    rec!.sample(sim);
    out.series.push(point(sim, core));
    if (sim.year % window === 0) out.windows.push({ from: rec!.from, score: scoreRun(seed, sim, rec!, map), unity: unity(rec!) });
  }
  process.stdout.write(JSON.stringify(out) + "\n");
}

function runSeed(seed: number, args: Record<string, string>): Promise<SeedResult> {
  const self = fileURLToPath(import.meta.url);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--import", "tsx", self, "--worker", "--seed", `${seed}`, "--years", args.years, "--window", args.window, "--map", args.map], {
      stdio: ["ignore", "pipe", "inherit"],
    });
    let buf = "";
    child.stdout.on("data", (d: Buffer) => (buf += d.toString()));
    child.on("exit", (code) => {
      if (code !== 0) return reject(new Error(`seed ${seed}: worker exited with ${code}`));
      console.log(`  seed ${seed} done`);
      resolve(JSON.parse(buf) as SeedResult);
    });
  });
}

/** Runs `fn` over `items` with at most `jobs` at once. */
async function pool<T, R>(items: T[], jobs: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, items.length) }, lane));
  return out;
}

function report(results: SeedResult[], meta: { seeds: number[]; years: number; window: number; map: string; secs: number }): string {
  const nW = results[0].windows.length;
  const froms = results[0].windows.map((w) => w.from);
  const head = froms.map((f) => `${f}–${f + meta.window}`);
  const names = results[0].windows[0].score.targets.map((t) => t.name);
  const lines = [
    `# Transient check: ${meta.map}`,
    "",
    `Seeds ${meta.seeds.join(", ")} x ${meta.years} years, windows of ${meta.window} years scored as if each started at year 0. ${meta.secs.toFixed(0)} s.`,
    "Cells: median score over seeds (1 = on the bar), then seeds passing. Egypt has no score: seeds passing only.",
    "",
    `| Target | ${head.join(" | ")} |`,
    `| --- | ${head.map(() => "---").join(" | ")} |`,
  ];
  names.forEach((name, t) => {
    const cells = froms.map((_, w) => {
      const ts = results.map((r) => r.windows[w].score.targets[t]);
      const passes = ts.filter((x) => x.pass).length;
      if (ts.some((x) => x.score === undefined)) return `${passes}/${results.length}`;
      const med = quantile(ts.map((x) => x.score!), 0.5);
      return `${med >= 1 ? "✓" : "✗"} ${med.toFixed(2)}, ${passes}/${results.length}`;
    });
    lines.push(`| ${name} | ${cells.join(" | ")} |`);
  });
  const med = (f: (s: RunScore) => number, w: number, d: number) => quantile(results.map((r) => f(r.windows[w].score)), 0.5).toFixed(d);
  const medU = (f: (u: Unity) => number, w: number, d: number) => quantile(results.map((r) => f(r.windows[w].unity)), 0.5).toFixed(d);
  const rows: [string, (w: number) => string][] = [
    ["Alluvium unified (share of samples)", (w) => medU((u) => u.unified, w, 2)],
    ["Seeds unified at the window's start", (w) => `${results.filter((r) => r.windows[w].unity.unifiedAtStart).length}/${results.length}`],
    ["Polities with >= 5% of the alluvium while split", (w) => medU((u) => u.cityStatesWhenSplit, w, 1)],
    ["Median lifetime (y)", (w) => med((s) => s.lifetimes.median, w, 0)],
    ["Significant polities born", (w) => med((s) => s.lifetimes.count, w, 0)],
    ["Births per century", (w) => med((s) => s.birthsPerCentury, w, 0)],
    ["Stasis %", (w) => med((s) => 100 * s.stasis, w, 1)],
    ["Largest city", (w) => med((s) => s.urban.meanLargest, w, 0)],
    ["Urban % alluvium", (w) => med((s) => 100 * s.urban.coreShare, w, 1)],
    ["Synchrony φ_A", (w) => med((s) => s.synchrony, w, 3)],
    ["Takeovers", (w) => med((s) => s.outsiders.takeovers, w, 0)],
  ];
  lines.push("", "Other measures (medians over seeds):", "", `| Measure | ${head.join(" | ")} |`, `| --- | ${head.map(() => "---").join(" | ")} |`);
  for (const [label, f] of rows) lines.push(`| ${label} | ${Array.from({ length: nW }, (_, w) => f(w)).join(" | ")} |`);

  // Series: per BIN years, the median over seeds of each seed's mean over the bin.
  const keys: [keyof Point, string, number][] = [
    ["people", "People (millions)", 2],
    ["polities", "Living polities", 0],
    ["largest", "Largest share %", 1],
    ["coreLargest", "Largest share of alluvium %", 0],
    ["urban", "Urban %", 1],
    ["asabiyya", "Mean asabiyya", 3],
  ];
  const scale: Partial<Record<keyof Point, number>> = { people: 1e-6, largest: 100, coreLargest: 100, urban: 100 };
  lines.push(
    "",
    `Series (sampled every ${SAMPLE_EVERY} years): per ${BIN}-year bin, the median over seeds of each seed's bin mean; last row the range of seeds' means over the second half.`,
    "",
    `| Years | ${keys.map((k) => k[1]).join(" | ")} |`,
    `| --- | ${keys.map(() => "---").join(" | ")} |`,
  );
  const binMean = (r: SeedResult, k: keyof Point, a: number, b: number) => {
    const xs = r.series.filter((p) => p.year > a && p.year <= b).map((p) => p[k] as number);
    return (xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length)) * (scale[k] ?? 1);
  };
  for (let a = 0; a < meta.years; a += BIN) {
    const cells = keys.map(([k, , d]) => quantile(results.map((r) => binMean(r, k, a, a + BIN)), 0.5).toFixed(d));
    lines.push(`| ${a}–${a + BIN} | ${cells.join(" | ")} |`);
  }
  const half = meta.years / 2;
  lines.push(
    `| seeds, ${half}–${meta.years} | ${keys
      .map(([k, , d]) => {
        const xs = results.map((r) => binMean(r, k, half, meta.years));
        return `${Math.min(...xs).toFixed(d)}–${Math.max(...xs).toFixed(d)}`;
      })
      .join(" | ")} |`,
  );
  return lines.join("\n") + "\n";
}

async function runParent(args: Record<string, string>): Promise<void> {
  args.years ??= "8000";
  args.window ??= "2000";
  args.map ??= "near_east";
  if (Number(args.years) % Number(args.window) || Number(args.window) % SAMPLE_EVERY) throw new Error("--years must be a multiple of --window, and --window of SAMPLE_EVERY");
  const seeds = parseSeeds(args.seeds ?? "13-20");
  const label = args.label ?? "transient";
  const jobs = Math.max(1, Number(args.jobs ?? availableParallelism() - 1));
  console.log(`${seeds.length} seeds x ${args.years} years on ${args.map}, windows of ${args.window}, ${jobs} processes`);
  const t0 = Date.now();
  const results = await pool(seeds, jobs, (s) => runSeed(s, args));
  const secs = (Date.now() - t0) / 1000;
  const md = report(results, { seeds, years: Number(args.years), window: Number(args.window), map: args.map, secs });
  mkdirSync(new URL("reports/", root), { recursive: true });
  writeFileSync(new URL(`reports/${label}.json`, root), JSON.stringify({ seeds, years: Number(args.years), window: Number(args.window), map: args.map, results }));
  writeFileSync(new URL(`reports/${label}.md`, root), md);
  console.log("\n" + md);
  console.log(`Wrote reports/${label}.md and .json (${secs.toFixed(0)} s)`);
}

const args = parseArgs(process.argv.slice(2));
if (args.worker) runWorker(args);
else await runParent(args);

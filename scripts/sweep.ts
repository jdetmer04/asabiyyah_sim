/**
 * Runs a list of settings as 24-seed batches and puts them side by side.
 *   npm run sweep:vassals              all of them (docs/vassals-design.md, "The morning sweep")
 *   npm run sweep:vassals -- --only defaults,"no tempers"
 *   npm run sweep:vassals -- --seeds 13-20 --jobs 4
 * Each batch is saved as reports/vassals-<name>.json; one that is already
 * there with the same seeds, settings and code version is not run again, so a
 * sweep that was stopped picks up where it left off. The table goes to
 * reports/sweep-vassals.md after every batch.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { SimConfig } from "../sim/index";
import type { RunScore } from "../sim/validation";
import { parseFlags, parseSeeds } from "./args";
import { HIDDEN_TARGETS, VASSAL_MEASURES, hasScore, meanOf, summarize } from "./targets";

/** One change from the defaults per row, low and high, so each parameter's effect can be read off. */
const VARIANTS: [string, Partial<SimConfig>][] = [
  ["off", { vassals: false }],
  ["defaults", {}],
  ["army reach 3", { armyReach: 3 }],
  ["army reach 9", { armyReach: 9 }],
  ["culture ignored", { vassalCulture: 0 }],
  ["culture strong", { vassalCulture: 2.5 }],
  ["no tempers", { rulerSpread: 0 }],
  ["wild tempers", { rulerSpread: 0.8 }],
  ["light levy", { vassalLevy: 0.15 }],
  ["heavy levy", { vassalLevy: 0.5 }],
  ["no protection", { vassalGuard: 0 }],
  ["strong protection", { vassalGuard: 1 }],
  ["quick annexing", { annexYears: 30 }],
  ["rare annexing", { annexYears: 200 }],
  ["easy submission", { submitRatio: 0.7 }],
  ["hard submission", { submitRatio: 1.5 }],
  ["loyal vassals", { vassalLeave: 0.4 }],
  ["fickle vassals", { vassalLeave: 0.8 }],
  // Against a frozen map: no protection, vassals quick to leave, foreigners quicker; and the same with a shorter reach.
  ["loose empires", { vassalGuard: 0, vassalLeave: 0.8, vassalCulture: 2 }],
  ["loose and short", { vassalGuard: 0, vassalLeave: 0.8, vassalCulture: 2, armyReach: 4 }],
  // Army reach that grows with the capital's memory instead of being there from the first year.
  ["growing", { armyReachFloor: 1 }],
  ["growing from 2", { armyReachFloor: 2 }],
  ["growing short", { armyReachFloor: 1, armyReach: 4 }],
  ["growing long", { armyReachFloor: 1, armyReach: 9 }],
  ["growing wild", { armyReachFloor: 1, rulerSpread: 0.8 }],
  ["growing loose", { armyReachFloor: 1, vassalGuard: 0, vassalLeave: 0.8, vassalCulture: 2 }],
];

const root = new URL("..", import.meta.url);
const report = (file: string) => new URL(`reports/${file}`, root);
const args = parseFlags(process.argv.slice(2), ["seeds", "jobs", "only"]);
const seeds = args.seeds ?? "13-36";
const count = parseSeeds(seeds).length;
const only = args.only?.split(",").map((x) => x.trim());
for (const o of only ?? []) if (!VARIANTS.some(([n]) => n === o)) throw new Error(`no setting named "${o}"; known: ${VARIANTS.map(([n]) => n).join(", ")}`);
const chosen = VARIANTS.filter(([n]) => !only || only.includes(n));
/** What decides a result besides seeds and settings: the committed code and any uncommitted change to it. */
const git = (...a: string[]) => execFileSync("git", a, { cwd: fileURLToPath(root), encoding: "utf8", maxBuffer: 1 << 28 }).trim();
const version = git("rev-parse", "HEAD:sim") + git("rev-parse", "HEAD:public/maps") + git("diff", "HEAD", "--", "sim", "public/maps");

const done: [string, RunScore[]][] = [];
const t0 = Date.now();
for (const [name, change] of chosen) {
  const label = `vassals-${name.replace(/ /g, "-")}`;
  const config = { vassals: true, armyReachFloor: 6, ...change }; // floor 6: the fixed reach the first rows were compared at
  const key = JSON.stringify({ seeds, config, version });
  const keyFile = report(`${label}.key`);
  const fresh = existsSync(keyFile) && existsSync(report(`${label}.json`)) && readFileSync(keyFile, "utf8") === key;
  if (fresh) console.log(`${name}: already done`);
  else {
    console.log(`\n=== ${name} (${done.length + 1} of ${chosen.length}, ${((Date.now() - t0) / 60000).toFixed(0)} min so far) ===`);
    const batch = ["--import", "tsx", fileURLToPath(new URL("batch.ts", import.meta.url)), "--seeds", seeds, "--label", label, "--config", JSON.stringify(config)];
    const run = spawnSync(process.execPath, [...batch, ...(args.jobs ? ["--jobs", args.jobs] : [])], { cwd: fileURLToPath(root), stdio: ["ignore", "ignore", "inherit"] });
    if (run.status !== 0) throw new Error(`${name} failed`);
    writeFileSync(keyFile, key);
  }
  done.push([name, (JSON.parse(readFileSync(report(`${label}.json`), "utf8")) as { results: RunScore[] }).results]);
  const tmp = report("sweep-vassals.md.tmp");
  writeFileSync(tmp, table());
  renameSync(tmp, report("sweep-vassals.md"));
}
console.log("\n" + table());
console.log(`Wrote reports/sweep-vassals.md (${((Date.now() - t0) / 60000).toFixed(0)} min)`);

/** Settings as rows; first the vassal measures, then the targets (medians, 1 = on the bar). */
function table(): string {
  const names = done[0][1][0].targets.map((t) => t.name).filter((n) => !HIDDEN_TARGETS.has(n));
  const rows = (head: string[], cells: (r: RunScore[]) => string[]) => [`| Setting | ${head.join(" | ")} |`, `| --- |${" --- |".repeat(head.length)}`, ...done.map(([n, r]) => `| ${n} | ${cells(r).join(" | ")} |`)];
  const num = (x: number, dp: number) => (Number.isFinite(x) ? x.toFixed(dp) : "—");
  return [
    `# Vassals: ${count} seeds, near_east`,
    "",
    ...rows(VASSAL_MEASURES.map(([l]) => l), (r) => VASSAL_MEASURES.map(([, f, dp]) => num(meanOf(r, f), dp))),
    "",
    "Targets: median score (1 = on the bar) or, for Egypt, seeds passing.",
    "",
    ...rows(names, (r) =>
      names.map((n) => {
        const t = r[0].targets.findIndex((x) => x.name === n);
        const { median, passes } = summarize(r, t);
        return hasScore(r, t) ? num(median, 2) : `${passes}/${r.length}`;
      }),
    ),
    "",
  ].join("\n");
}

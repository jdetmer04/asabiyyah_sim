/**
 * Which knobs matter? A screening design (two-level Hadamard with fold-over):
 * every run nudges all numeric parameters at once, each up or down by STEP in
 * a balanced pattern, so every run informs every parameter. ~100 parameters
 * cost 256 runs instead of ~1,600 for the same precision one at a time.
 *
 *   npm run screen                     both rounds (512 runs), then the table
 *   npm run screen -- --rounds 1       one round (256 runs)
 *   npm run screen -- --report         the table from the runs so far
 *   npm run screen -- --label quiet --knobs hysteresis,wallBuild --step 2
 *                                      only these knobs, halved and doubled (the check at the extremes)
 *
 * Runs are appended to reports/screen-<label>.jsonl as they finish; a stopped
 * screen picks up where it left off (delete the file after changing the sim).
 *
 * What it can and can't say: it measures each knob's local, average effect
 * around the defaults, clear of pairwise interactions (the fold-over cancels
 * those). It can't see a knob that matters only far from its default, or one
 * whose effects up and down cancel. Check "inert" knobs at their extremes
 * before removing one.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { SCORE_FROM } from "../sim/constants";
import { PARAMS, type NumDef } from "../sim/paramTable";
import { Rng } from "../sim/rng";
import type { RunScore } from "../sim/validation";
import { parseFlags } from "./args";
import { DEFAULT_JOBS, runTasks } from "./pool";
import { HIDDEN_TARGETS, MEASURES, REGION_MEASURES, VASSAL_MEASURES, figure } from "./targets";

const ORDER = 128;
const YEARS = 2750;
const SEED0 = 13;
const SEEDS = 24;
/** |z| from which an effect counts: ~100 knobs x ~40 measures give ~0.3 false alarms at 4. */
const Z = 4;
/** Not screened: the time step, a knob only old maps read, and knobs of mechanisms that are off. */
const SKIP = new Set(["fieldInterval", "irrigationSlopeScale", "canalStart", "canalBuild", "canalStateBoost", "canalSilt", "canalWreck", "raidWallShield"]);
/** Upper levels held below another knob they must not cross. */
const CAP: Record<string, number> = { cityAbandonMin: 600 };

const args = parseFlags(process.argv.slice(2), ["rounds", "jobs", "label", "report", "knobs", "step"]);
const label = args.label ?? "knobs";
const STEP = Number(args.step ?? 1.2);
const only = args.knobs ? new Set(String(args.knobs).split(",")) : null;
for (const k of only ?? []) if (PARAMS[k as keyof typeof PARAMS]?.kind !== "number") throw new Error(`no numeric knob "${k}"`);
const rounds = Number(args.rounds ?? 2);
const root = new URL("..", import.meta.url);
const file = new URL(`reports/screen-${label}.jsonl`, root);

const knobs = Object.entries(PARAMS)
  .filter(([k, p]) => p.kind === "number" && (only ? only.has(k) : !SKIP.has(k)))
  .map(([name, p]) => {
    const { def, min, max } = p as NumDef;
    return { name, def, lo: Math.max(min, def / STEP), hi: Math.min(max, CAP[name] ?? Infinity, def * STEP) };
  });
if (knobs.length >= ORDER) throw new Error(`${knobs.length} knobs need a larger design than ${ORDER}`);

/** Round r: which Hadamard column each knob takes (column 0 is constant). */
function columns(r: number): number[] {
  const rng = new Rng(1000 + r);
  const c = Array.from({ length: ORDER - 1 }, (_, i) => i + 1);
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c.slice(0, knobs.length);
}
const parity = (x: number): number => {
  let n = 0;
  for (; x; x &= x - 1) n ^= 1;
  return n;
};
/** Run i: its round, its seed (a row and its mirror image share one) and each knob's level (+1 or -1). */
function design(i: number): { seed: number; signs: number[] } {
  const round = Math.floor(i / (2 * ORDER));
  const row = Math.floor((i % (2 * ORDER)) / 2);
  const mirror = i % 2 ? -1 : 1;
  const cols = columns(round);
  return { seed: SEED0 + ((row + round * 7) % SEEDS), signs: cols.map((c) => mirror * (parity(row & c) ? -1 : 1)) };
}

const total = rounds * 2 * ORDER;
const done = new Map<number, RunScore>();
if (existsSync(file))
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line) continue;
    const { i, r } = JSON.parse(line) as { i: number; r: RunScore };
    done.set(i, r);
  }
if (!args.report) {
  mkdirSync(new URL("reports/", root), { recursive: true });
  const todo = Array.from({ length: total }, (_, i) => i).filter((i) => !done.has(i));
  console.log(`${knobs.length} knobs, ${total} runs, ${todo.length} to do`);
  const tasks = todo.map((i) => {
    const { seed, signs } = design(i);
    return { seed, config: JSON.stringify(Object.fromEntries(knobs.map((k, j) => [k.name, signs[j] > 0 ? k.hi : k.lo]))) };
  });
  const jobs = Math.max(1, Number(args.jobs ?? DEFAULT_JOBS));
  await runTasks(tasks, YEARS, SCORE_FROM, "near_east", jobs, (t) => `${todo[t]}: `, (t, r) => {
    done.set(todo[t], r);
    appendFileSync(file, JSON.stringify({ i: todo[t], r }) + "\n");
  });
}

// ---- Effects ----

/** Mirror pairs with both runs in. */
const pairs = [...done.keys()].filter((i) => i % 2 === 0 && done.has(i + 1)).sort((a, b) => a - b);
const names = done.values().next().value!.targets.map((t) => t.name);
const measures: [string, (x: RunScore) => number][] = [
  ...names.map((n, t) => [n, (x: RunScore) => figure(x, t)] as [string, (x: RunScore) => number]).filter(([n]) => !HIDDEN_TARGETS.has(n)),
  ...[...MEASURES, ...REGION_MEASURES, ...VASSAL_MEASURES].map(([n, f]) => [n.trim(), f] as [string, (x: RunScore) => number]),
];
/** effects[m][k] = { shift: change in measure m from knob k's low to its high level; z } */
const effects = measures.map(([, f]) => {
  const used = pairs.map((i) => ({ signs: design(i).signs, d: (f(done.get(i)!) - f(done.get(i + 1)!)) / 2 })).filter((p) => Number.isFinite(p.d));
  const b = leastSquares(used.map((p) => p.signs), used.map((p) => p.d));
  return b;
});

/** Regression of y on x (no intercept: mirror pairs cancel it), by normal equations. Coefficients, doubled (low to high), with z. */
function leastSquares(x: number[][], y: number[]): { shift: number; z: number }[] {
  const n = x.length;
  const p = knobs.length;
  if (n <= p + 5) return knobs.map(() => ({ shift: NaN, z: NaN }));
  const a = Array.from({ length: p }, (_, i) => {
    const row = new Float64Array(2 * p);
    row[p + i] = 1;
    for (let j = 0; j < p; j++) for (let r = 0; r < n; r++) row[j] += x[r][i] * x[r][j];
    return row;
  });
  for (let i = 0; i < p; i++) {
    let piv = i;
    for (let r = i + 1; r < p; r++) if (Math.abs(a[r][i]) > Math.abs(a[piv][i])) piv = r;
    [a[i], a[piv]] = [a[piv], a[i]];
    const d = a[i][i];
    for (let j = 0; j < 2 * p; j++) a[i][j] /= d;
    for (let r = 0; r < p; r++) {
      const m = a[r][i];
      if (r === i || m === 0) continue;
      for (let j = 0; j < 2 * p; j++) a[r][j] -= m * a[i][j];
    }
  }
  const xy = Array.from({ length: p }, (_, i) => x.reduce((s, row, r) => s + row[i] * y[r], 0));
  const beta = xy.map((_, i) => xy.reduce((s, v, j) => s + a[i][p + j] * v, 0));
  const rss = x.reduce((s, row, r) => s + (y[r] - row.reduce((t, v, j) => t + v * beta[j], 0)) ** 2, 0);
  const s2 = rss / (n - p);
  return beta.map((v, i) => ({ shift: 2 * v, z: v / Math.sqrt(s2 * a[i][p + i]) }));
}

const rows = knobs.map((k, j) => {
  const hits = measures.map(([name], m) => ({ name, ...effects[m][j] })).filter((h) => Math.abs(h.z) >= Z).sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
  const top = Math.max(...measures.map((_, m) => Math.abs(effects[m][j].z) || 0));
  return { k, hits, top };
});
rows.sort((a, b) => b.hits.length - a.hits.length || b.top - a.top);
const short = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toPrecision(2));
const md = [
  `# Knob screen: ${knobs.length} parameters, ${2 * pairs.length} runs`,
  "",
  `Each knob from default / ${STEP} to default x ${STEP} (clamped to its range), all others varying in balance. Seeds ${SEED0}-${SEED0 + SEEDS - 1}, ${YEARS} years, near_east. An effect counts at |z| >= ${Z}; ${measures.length} measures. Shifts are from the low level to the high one.`,
  "",
  "| Knob | Default | Low, high | Measures moved | Strongest z | What it moves most |",
  "| --- | --- | --- | --- | --- | --- |",
  ...rows.map(({ k, hits, top }) => `| ${k.name} | ${k.def} | ${short(k.lo)}, ${short(k.hi)} | ${hits.length} | ${top.toFixed(1)} | ${hits.slice(0, 5).map((h) => `${h.name} ${h.shift > 0 ? "+" : "−"}${short(Math.abs(h.shift))} (${h.z.toFixed(0)})`).join("; ")} |`),
  "",
];
writeFileSync(new URL(`reports/screen-${label}.md`, root), md.join("\n"));
writeFileSync(new URL(`reports/screen-${label}.json`, root), JSON.stringify({ measures: measures.map(([n]) => n), knobs, effects }, null, 1));
console.log(md.join("\n"));

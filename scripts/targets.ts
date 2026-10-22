/**
 * How batch reports judge targets (agreed with Jack, Oct 21):
 * - a batch: the median of each target's score over seeds (1 = on the bar,
 *   sim/validation.ts TargetResult.score), with the 25th percentile and the
 *   pass count beside it;
 * - an ablation row: a paired comparison with the baseline on the same seeds.
 *   How many seeds got worse and better, and whether that split is one-sided
 *   enough not to be noise (two-sided sign test, p <= SIGN_P).
 */
import type { RunScore } from "../sim/validation";

/** A paired split this lopsided or more is marked as an effect: 7 of 8 seeds, or 17 of 24. */
export const SIGN_P = 0.1;

export function quantile(xs: number[], q: number): number {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return NaN;
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (pos - lo);
}

/** Two-sided sign test: chance of a split at least this lopsided if up and down were equally likely. */
export function signTestP(worse: number, better: number): number {
  const n = worse + better;
  if (n === 0) return 1;
  const k = Math.min(worse, better);
  let p = 0;
  let c = 1; // C(n, i)
  for (let i = 0; i <= k; i++) {
    p += c;
    c = (c * (n - i)) / (i + 1);
  }
  return Math.min(1, (2 * p) / 2 ** n);
}

/** Target t's per-seed figure: its score, or 1/0 for pass/fail where it has none. */
function figure(r: RunScore, t: number): number {
  const x = r.targets[t];
  return x.score ?? (x.pass ? 1 : 0);
}

export function hasScore(results: RunScore[], t: number): boolean {
  return results.every((r) => r.targets[t].score !== undefined);
}

/** Batch summary of target t: median and P25 of scores, and the pass count. */
export function summarize(results: RunScore[], t: number): { median: number; p25: number; passes: number } {
  const scores = results.map((r) => figure(r, t));
  return { median: quantile(scores, 0.5), p25: quantile(scores, 0.25), passes: results.filter((r) => r.targets[t].pass).length };
}

/** Paired comparison of target t between a row and the baseline, seed by seed. */
export function paired(row: RunScore[], base: RunScore[], t: number): { worse: number; better: number; p: number } {
  const bySeed = new Map(base.map((r) => [r.seed, r]));
  let worse = 0;
  let better = 0;
  for (const r of row) {
    const b = bySeed.get(r.seed);
    if (!b) continue;
    const d = figure(r, t) - figure(b, t);
    if (Math.abs(d) < 1e-9) continue;
    if (d < 0) worse++;
    else better++;
  }
  return { worse, better, p: signTestP(worse, better) };
}

/** An ablation table cell: median score (or pass count) and its change, then the paired split; bold if one-sided. */
export function ablationCell(row: RunScore[], base: RunScore[], t: number, isBase: boolean): string {
  const scored = hasScore(base, t);
  const fmt = (v: number) => (scored ? v.toFixed(2) : `${v}`);
  const v = scored ? summarize(row, t).median : summarize(row, t).passes;
  if (isBase) return scored ? fmt(v) : `${v}/${row.length}`;
  const b = scored ? summarize(base, t).median : summarize(base, t).passes;
  const d = v - b;
  const { worse, better, p } = paired(row, base, t);
  const text = `${scored ? fmt(v) : `${v}/${row.length}`} (${d >= 0 ? "+" : "−"}${fmt(Math.abs(d))}) ↓${worse} ↑${better}`;
  return p <= SIGN_P ? `**${text}**` : text;
}

/**
 * A comparison of two batches on the same seeds (batch --compare): per
 * target, the median before and after, and the paired split, bold where it
 * is one-sided; then the means of the other measures.
 */
export function comparisonTable(base: RunScore[], results: RunScore[], baseName: string): string[] {
  const names = base[0]?.targets.map((t) => t.name) ?? [];
  const seeds = results.filter((r) => base.some((b) => b.seed === r.seed)).length;
  const lines = [
    `## Compared with ${baseName}`,
    "",
    `Paired on ${seeds} shared seeds: ↓ seeds worse than the same seed in ${baseName}, ↑ better. Bold: a split that one-sided would happen by chance less than ${100 * SIGN_P}% of the time (two-sided sign test). Egypt: seeds passing.`,
    "",
    "| Target | Before | After | Change | Seeds worse / better |",
    "| --- | --- | --- | --- | --- |",
  ];
  names.forEach((name, t) => {
    const scored = hasScore(base, t) && hasScore(results, t);
    const b = summarize(base, t);
    const a = summarize(results, t);
    const fmt = (s: { median: number; passes: number }, n: number) => (scored ? s.median.toFixed(2) : `${s.passes}/${n}`);
    const d = scored ? a.median - b.median : a.passes - b.passes;
    const { worse, better, p } = paired(results, base, t);
    const split = `↓${worse} ↑${better}`;
    lines.push(`| ${name} | ${fmt(b, base.length)} | ${fmt(a, results.length)} | ${d >= 0 ? "+" : "−"}${scored ? Math.abs(d).toFixed(2) : Math.abs(d)} | ${p <= SIGN_P ? `**${split}**` : split} |`);
  });
  const mean = (r: RunScore[], f: (x: RunScore) => number) => r.reduce((s, x) => s + f(x), 0) / Math.max(1, r.length);
  const measures: [string, (x: RunScore) => number, number][] = [
    ["Births per century", (x) => x.birthsPerCentury, 0],
    ["Median lifetime (y)", (x) => x.lifetimes.median, 0],
    ["Synchrony φ_A", (x) => x.synchrony, 3],
    ["Synchrony φ_P", (x) => x.population.synchrony, 3],
    ["Population swing %", (x) => 100 * x.population.swing, 1],
    ["Stasis %", (x) => 100 * x.stasis, 1],
    ["Largest city", (x) => x.urban.meanLargest, 0],
    ["Urban % alluvium", (x) => 100 * x.urban.coreShare, 1],
    ["Urban % Egypt", (x) => 100 * x.urban.egyptShare, 1],
    ["Alluvium held ≥ 75% (y)", (x) => x.outsiders?.coreHegemony ?? NaN, 0],
    ["Egypt held ≥ 75% (y)", (x) => x.outsiders?.egyptHegemony ?? NaN, 0],
    ["Dry margins % of people", (x) => 100 * (x.outsiders?.marginShare ?? NaN), 1],
    ["Herders % of people", (x) => 100 * (x.outsiders?.herderShare ?? NaN), 1],
    ["Margins cycle (corr.)", (x) => x.outsiders?.marginCycle ?? NaN, 2],
    ["Raid load %", (x) => 100 * (x.outsiders?.raidLoad ?? NaN), 2],
    ["Urban % highlands", (x) => 100 * (x.outsiders?.highlandUrban ?? NaN), 1],
    ["Settled outsiders % (alluvium)", (x) => 100 * (x.outsiders?.coreOutsiderShare ?? NaN), 2],
    ["Takeovers per run", (x) => x.outsiders?.takeovers ?? NaN, 1],
    ["  of whole states", (x) => x.outsiders?.wholeTakeovers ?? NaN, 1],
    ["  significant", (x) => x.outsiders?.significantTakeovers ?? NaN, 1],
    ["  later held half the alluvium/Egypt", (x) => x.outsiders?.coreTakeovers ?? NaN, 1],
  ];
  lines.push("", "| Measure (mean over seeds) | Before | After |", "| --- | --- | --- |");
  for (const [label, f, dp] of measures) lines.push(`| ${label} | ${mean(base, f).toFixed(dp)} | ${mean(results, f).toFixed(dp)} |`);
  return lines;
}

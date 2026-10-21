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

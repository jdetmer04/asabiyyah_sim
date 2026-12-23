/**
 * How batch reports judge targets (agreed with Jack, Oct 21):
 * - a batch: the median of each target's score over seeds (1 = on the bar,
 *   sim/validation.ts TargetResult.score), with the 25th percentile and the
 *   pass count beside it;
 * - an ablation row: a paired comparison with the baseline on the same seeds.
 *   How many seeds got worse and better, and whether that split is one-sided
 *   enough not to be noise (two-sided sign test, p <= SIGN_P);
 * - a --compare: paired mean difference per measure, with its standard error
 *   and z (Oct 22 audit). Flagged at |z| >= zFlag(seeds). A 0.1% nudge to one
 *   parameter gives |z| < 2 on every measure but the quantized stasis, so
 *   that is the noise to expect from "no change".
 */
import type { RunScore } from "../sim/validation";

/** A paired split this lopsided or more is marked as an effect: 7 of 8 seeds, or 17 of 24. */
export const SIGN_P = 0.1;

/**
 * --compare flags a measure whose paired shift is this many standard errors from zero: the 1% two-sided point of Student's t
 * for n seeds (3.5 for 8, 2.8 for 24), since the error is itself estimated from them. Until Dec 22, 2026 it was 2.5 for any n,
 * which flagged 4% of unchanged measures on 8 seeds.
 */
export function zFlag(n: number): number {
  const df = Math.max(1, n - 1);
  const z = 2.5758;
  // Cornish-Fisher expansion of t's quantile around the normal's.
  return z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2) + (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * df ** 3);
}

/** Targets left out of tables: Highland resistance sits at its cap on every seed (a sanity check in milestone6, no information). */
export const HIDDEN_TARGETS = new Set(["Highland resistance"]);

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
export function figure(r: RunScore, t: number): number {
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

/** Paired mean difference of a per-run figure between two batches on shared seeds, with its standard error and z. */
export function pairedMean(base: RunScore[], results: RunScore[], f: (x: RunScore) => number): { before: number; after: number; d: number; se: number; z: number } {
  const bySeed = new Map(base.map((r) => [r.seed, r]));
  const diffs: number[] = [];
  let before = 0;
  let after = 0;
  for (const r of results) {
    const b = bySeed.get(r.seed);
    if (!b) continue;
    const x = f(b);
    const y = f(r);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    before += x;
    after += y;
    diffs.push(y - x);
  }
  const n = diffs.length;
  if (n < 2) return { before: NaN, after: NaN, d: NaN, se: NaN, z: NaN };
  const d = diffs.reduce((a, v) => a + v, 0) / n;
  const sd = Math.sqrt(diffs.reduce((a, v) => a + (v - d) ** 2, 0) / (n - 1));
  const se = sd / Math.sqrt(n);
  return { before: before / n, after: after / n, d, se, z: se > 0 ? d / se : d === 0 ? 0 : Infinity * Math.sign(d) };
}

/** Measures besides the targets: label, figure, decimals. */
export const MEASURES: [string, (x: RunScore) => number, number][] = [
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
  ["Sacks per century", (x) => x.sacksPerCentury, 1],
];

/** Who rules where (sim/regional.ts), from 3000 BCE unless it says otherwise: label, figure, decimals. */
export const REGION_MEASURES: [string, (x: RunScore) => number, number][] = [
  ["Alluvium united % of the time", (x) => 100 * (x.regions?.united.alluvium ?? NaN), 0],
  ["Alluvium: hegemonies then interregna per 1000 y", (x) => x.regions?.interregna ?? NaN, 2],
  ["Egypt united % of the time", (x) => 100 * (x.regions?.united.egypt ?? NaN), 0],
  ["Largest power seated in Egypt, % of people", (x) => 100 * (x.regions?.power.egypt ?? NaN), 1],
  ["Largest power seated in Anatolia, % of people", (x) => 100 * (x.regions?.power.anatolia ?? NaN), 1],
  ["Largest power seated in Upper Mesopotamia, % of people", (x) => 100 * (x.regions?.power.upper ?? NaN), 1],
  ["Largest power seated in the Levant, % of people", (x) => 100 * (x.regions?.power.levant ?? NaN), 1],
  ["Levant under outside powers %", (x) => 100 * (x.regions?.levantOutside ?? NaN), 1],
  ["Levant under Egypt, most at once %", (x) => 100 * (x.regions?.levantEgypt ?? NaN), 1],
  ["Levant under Anatolia, most at once %", (x) => 100 * (x.regions?.levantAnatolia ?? NaN), 1],
  ["First city of 1,000, alluvium (year)", (x) => x.regions?.firstCity.alluvium ?? NaN, 0],
  ["First city of 1,000, Egypt (year)", (x) => x.regions?.firstCity.egypt ?? NaN, 0],
  ["First city of 1,000, Kura-Araxes (year)", (x) => x.regions?.firstCity.kura ?? NaN, 0],
  ["First city of 1,000, Turkmenistan (year)", (x) => x.regions?.firstCity.turkmen ?? NaN, 0],
  ["First city of 1,000, Anatolia (year)", (x) => x.regions?.firstCity.anatolia ?? NaN, 0],
  ["Opening: towns before the first king, alluvium (y)", (x) => x.regions?.opening?.townLead ?? NaN, 0],
  ["Opening: first state, alluvium (year)", (x) => x.regions?.opening?.firstState.alluvium ?? NaN, 0],
  ["Opening: first state, Egypt (year)", (x) => x.regions?.opening?.firstState.egypt ?? NaN, 0],
  ["Opening: early towns that fail %", (x) => 100 * (x.regions?.opening?.failed ?? NaN), 0],
  ["Opening: first city of 10,000 (year)", (x) => x.regions?.opening?.bigYear ?? NaN, 0],
  ["Opening: biggest burst of new states in a century", (x) => x.regions?.opening?.burst ?? NaN, 0],
  ["Opening: biggest town at the first king, alluvium", (x) => x.regions?.opening?.kingTown.alluvium ?? NaN, 0],
  ["Opening: biggest town at the first king, Egypt", (x) => x.regions?.opening?.kingTown.egypt ?? NaN, 0],
  ["Opening: people at year 500 over year 0", (x) => x.regions?.opening?.growth ?? NaN, 1],
];

/** The regional measures in one line, with the spread between seeds where every run looks alike or not. */
export function regionLine(results: RunScore[]): string {
  const parts = REGION_MEASURES.map(([label, f, dp]) => {
    const v = results.map(f).filter(Number.isFinite);
    const m = v.reduce((a, x) => a + x, 0) / Math.max(1, v.length);
    const sd = Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, v.length - 1));
    return `${label} ${v.length ? `${m.toFixed(dp)} ± ${sd.toFixed(dp)}` : "never"}`;
  });
  return `Regions (means over seeds ± spread between seeds): ${parts.join("; ")}.`;
}

/**
 * A comparison of two batches on the same seeds (batch --compare): per
 * measure, the mean before and after, the paired shift with its standard
 * error and z, bold where |z| >= zFlag(seeds). Targets show scores.
 */
export function comparisonTable(base: RunScore[], results: RunScore[], baseName: string): string[] {
  const names = base[0]?.targets.map((t) => t.name) ?? [];
  const seeds = results.filter((r) => base.some((b) => b.seed === r.seed)).length;
  const lines = [
    `## Compared with ${baseName}`,
    "",
    `Paired on ${seeds} shared seeds. Change is the mean of the per-seed differences ± its standard error; z = change / error. Bold: |z| >= ${zFlag(seeds).toFixed(1)}, a 1% chance per measure if nothing changed. Expect |z| < 2 from a no-op (a 0.1% parameter nudge); one flagged measure among ~40 is chance, two or more in a related group is a signal.`,
    "",
    "| Measure | Before | After | Change ± error | z |",
    "| --- | --- | --- | --- | --- |",
  ];
  const row = (label: string, f: (x: RunScore) => number, dp: number) => {
    const m = pairedMean(base, results, f);
    if (!Number.isFinite(m.d)) return;
    const flag = Math.abs(m.z) >= zFlag(seeds);
    const text = `${m.d >= 0 ? "+" : "−"}${Math.abs(m.d).toFixed(dp)} ± ${m.se.toFixed(dp)}`;
    lines.push(`| ${label} | ${m.before.toFixed(dp)} | ${m.after.toFixed(dp)} | ${flag ? `**${text}**` : text} | ${flag ? `**${m.z.toFixed(1)}**` : m.z.toFixed(1)} |`);
  };
  // By name: targets whose meaning changed were renamed (Dec 22, 2026), so an older batch's score never meets a new one's.
  for (const { name } of results[0]?.targets ?? []) {
    if (HIDDEN_TARGETS.has(name) || !names.includes(name)) continue;
    row(name, (x) => figure(x, x.targets.findIndex((y) => y.name === name)), 2);
  }
  for (const [label, f, dp] of [...MEASURES, ...REGION_MEASURES, ...VASSAL_MEASURES]) row(label, f, dp);
  return lines;
}

/** The vassal measures of a batch (docs/vassals-design.md): label, figure, decimals. Means over seeds. */
export const VASSAL_MEASURES: [string, (x: RunScore) => number, number][] = [
  ["Largest bloc ever, % of people", (x) => 100 * (x.vassals?.peak ?? NaN), 0],
  ["Empires (blocs of 10%+)", (x) => x.vassals?.empires ?? NaN, 1],
  ["Empire's rise, half to peak (y)", (x) => x.vassals?.rise ?? NaN, 0],
  ["Empire's fall, peak to half (y)", (x) => x.vassals?.fall ?? NaN, 0],
  ["Empires founded by ex-vassals", (x) => x.vassals?.risen ?? NaN, 1],
  ["People in vassal states %", (x) => 100 * (x.vassals?.share ?? NaN), 1],
  ["Most vassals at once", (x) => x.vassals?.most ?? NaN, 0],
  ["Submissions per century", (x) => x.vassals?.submissions ?? NaN, 0],
  ["Changes of side per century", (x) => x.vassals?.switches ?? NaN, 0],
  ["Annexations per century", (x) => x.vassals?.annexations ?? NaN, 0],
  ["Breaks per 100 y under kin", (x) => x.vassals?.breaksKin ?? NaN, 2],
  ["Breaks per 100 y under foreigners", (x) => x.vassals?.breaksForeign ?? NaN, 2],
  ["Breaks under a new king %", (x) => 100 * (x.vassals?.heirShare ?? NaN), 0],
];

/** Mean of a figure over the seeds that have it (JSON turns NaN into null). */
export function meanOf(results: RunScore[], f: (x: RunScore) => number): number {
  const xs = results.map(f).filter((x) => x !== null && Number.isFinite(x));
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
}

export function vassalLine(results: RunScore[]): string {
  return `Vassals (means over seeds): ${VASSAL_MEASURES.map(([label, f, dp]) => `${label} ${meanOf(results, f).toFixed(dp)}`).join("; ")}.`;
}

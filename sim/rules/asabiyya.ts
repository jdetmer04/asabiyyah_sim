import { hexScale, type SimConfig } from "../config";
import { frontierStrength } from "./culture";
import { capacityPerLabor } from "./production";
import type { SimContext } from "../state";

/**
 * Rule 5, cohesion (after Turchin's metaethnic frontier):
 *   dA = r_A A (1 - A) f - delta A (1 - f)
 * f is the frontier strength (frontierStrength in culture.ts): the cultural
 * distance to the most different differently-owned neighbour, relative to
 * cultureFrontierDist and capped at 1. A border between peoples is a full
 * frontier; one between rivals of the same culture barely counts. With
 * cultureFrontier off, f is 1 for any differently-owned neighbour and 0
 * otherwise: the original rule.
 * Applies to unclaimed land too (unclaimed cells bordering a polity are a
 * frontier). Unfarmed land (Ymax = 0) has nobody on it, so it never makes a
 * frontier: facing empty desert is not facing "others". A never drops below
 * asabiyyaMin, so logistic growth can restart.
 * Computed from this year's owners in one pass; cell order doesn't matter.
 */
export function asabiyya(ctx: SimContext, config: SimConfig): void {
  const { grid, map } = ctx;
  const { owner, A, culture } = ctx.state;
  const { Ymax } = ctx.statics;
  const rA = config.asabiyyaGrowth;
  const delta = config.asabiyyaDecay;
  const floor = config.asabiyyaMin;
  const press = config.pressure ? pressureScale(config) : null;
  const { P } = ctx.state;
  const { L } = ctx.statics;
  for (let i = 0; i < A.length; i++) {
    if (!map.land[i]) continue;
    const f = frontierStrength(map, grid, Ymax, owner, culture, config, i);
    const a = A[i];
    const d = press ? delta * (1 + config.pressureDecay * pressureAt(press, P[i], L[i])) : delta;
    A[i] = Math.max(floor, a + rA * a * (1 - a) * f - d * a * (1 - f));
  }
}

/**
 * Demographic pressure (docs/shocks-design.md, 6.5), from Rule 1 itself:
 *   pi = clamp((P - P*) / (K - P*), 0, 1),  P* = L ln(Ymax / (c L)),  K = x* L.
 * P* is where one more worker adds exactly c of food: past it, extra people
 * lower the surplus. So pi is 0 while growth still enriches the land and 1
 * at carrying capacity (normal-year Ymax; harvests act through Rule 1).
 * Since Ymax / L = 1 / laborPerFood, both bounds are fixed multiples of L.
 * With `pressure`, it speeds interior cohesion decay to delta (1 + kappa pi):
 * crowding, immiseration and elite competition erode solidarity (Turchin and
 * Nefedov; Goldstone).
 */
export function pressureScale(config: SimConfig): { peak: number; span: number } {
  const peak = Math.log(1 / (config.foodPerPerson * config.laborPerFood));
  return { peak, span: Math.max(1e-9, capacityPerLabor(config) - peak) };
}

export function pressureAt(scale: { peak: number; span: number }, P: number, L: number): number {
  if (!(L > 0)) return 0;
  const x = (P / L - scale.peak) / scale.span;
  return x <= 0 ? 0 : x >= 1 ? 1 : x;
}

/**
 * Local resistance R_j = R0 + rho P_j A_j (shared by Rule 4 and fission;
 * city people don't count, docs/cities-design.md, "As built"): the
 * resistance of the cell's cohesive people, so it grows with cell area as P
 * does. R0 is given per 10 km hex and scaled by cell area. (Scaling all of R to
 * a fixed area was tried: on the Mesopotamia box at 15 km, polities then
 * hardly ever split; see docs/core-rules.md, "Scale".)
 */
export function resistance(ctx: SimContext, config: SimConfig, j: number): number {
  const { P, A } = ctx.state;
  return config.baseResistance * hexScale(ctx.map.hexKm).area + config.resistancePerPerson * P[j] * A[j];
}

import { hexScale, type SimConfig } from "../config";
import { frontierStrength } from "./culture";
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
  for (let i = 0; i < A.length; i++) {
    if (!map.land[i]) continue;
    const f = frontierStrength(map, grid, Ymax, owner, culture, config, i);
    const a = A[i];
    A[i] = Math.max(floor, a + rA * a * (1 - a) * f - delta * a * (1 - f));
  }
}

/**
 * Local resistance R_j = R0 + rho P_j A_j (shared by Rule 4 and fission; with
 * walls on, P_j includes the cell's city people, docs/cities-design.md): the
 * resistance of the cell's cohesive people, so it grows with cell area as P
 * does. R0 is given per 10 km hex and scaled by cell area. (Scaling all of R to
 * a fixed area was tried: on the Mesopotamia box at 15 km, polities then
 * hardly ever split; see docs/core-rules.md, "Scale".)
 */
export function resistance(ctx: SimContext, config: SimConfig, j: number): number {
  const { P, A, urban } = ctx.state;
  // City people resist too (cities step 2, behind `walls`).
  const people = config.cities && config.walls && config.cityResistance ? P[j] + urban[j] : P[j];
  return config.baseResistance * hexScale(ctx.map.hexKm).area + config.resistancePerPerson * people * A[j];
}

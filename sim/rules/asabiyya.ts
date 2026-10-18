import { hexScale, type SimConfig } from "../config";
import type { SimContext } from "../state";

/**
 * Rule 5, cohesion (after Turchin's metaethnic frontier):
 *   frontier (a neighbor has a different owner):  dA = r_A A (1 - A)
 *   interior:                                     dA = -delta A
 * Applies to unclaimed land too (unclaimed cells bordering a polity are a
 * frontier). Unfarmed land (Ymax = 0) has nobody on it, so it never makes a
 * frontier: facing empty desert is not facing "others". A never drops below
 * asabiyyaMin, so logistic growth can restart.
 * Computed from this year's owners in one pass; cell order doesn't matter.
 */
export function asabiyya(ctx: SimContext, config: SimConfig): void {
  const { grid, map } = ctx;
  const { owner, A } = ctx.state;
  const { Ymax } = ctx.statics;
  const rA = config.asabiyyaGrowth;
  const delta = config.asabiyyaDecay;
  const floor = config.asabiyyaMin;
  for (let i = 0; i < A.length; i++) {
    if (!map.land[i]) continue;
    let frontier = false;
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbors[i * 6 + d];
      if (j >= 0 && map.land[j] && owner[j] !== owner[i] && (owner[j] !== 0 || Ymax[j] > 0)) {
        frontier = true;
        break;
      }
    }
    const a = A[i];
    A[i] = Math.max(floor, frontier ? a + rA * a * (1 - a) : a - delta * a);
  }
}

/**
 * Local resistance R_j = R0 + rho P_j A_j (shared by Rule 4 and fission): the
 * resistance of the cell's cohesive people, so it grows with cell area as P
 * does. R0 is given per 10 km hex and scaled by cell area. (Scaling all of R to
 * a fixed area was tried: on the Mesopotamia box at 15 km, polities then
 * hardly ever split; see docs/core-rules.md, "Scale".)
 */
export function resistance(ctx: SimContext, config: SimConfig, j: number): number {
  const { P, A } = ctx.state;
  return config.baseResistance * hexScale(ctx.map.hexKm).area + config.resistancePerPerson * P[j] * A[j];
}

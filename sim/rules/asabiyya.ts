import { hexScale, type SimConfig } from "../config";
import { frontierStrength } from "./culture";
import { blocCells } from "./vassals";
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
 * frontier: facing empty desert is not facing "others". With the outer
 * frontier, unfarmed land with herders does (see frontierStrength). A never
 * drops below asabiyyaMin, so logistic growth can restart. With offmapSteppe,
 * a settled edge cell backed by steppe beyond the map is a full frontier
 * (docs/urbanization-design.md, section 4.3).
 * With peaceDulls, a border inside a bloc is no frontier to a vassal: a people
 * under another's protection loses its solidarity (after Ibn Khaldun).
 * Computed from this year's owners in one pass; cell order doesn't matter.
 */
export function asabiyya(ctx: SimContext, config: SimConfig): void {
  const { grid, map } = ctx;
  const { owner, A, culture, P, herders } = ctx.state;
  const herd = config.pastoralists && config.outerFrontier && herders ? { P, H: herders } : undefined;
  const { Ymax } = ctx.statics;
  const steppe = config.offmapSteppe ? map.offmapSteppe : undefined;
  const bloc = blocCells(config, ctx.state);
  const rA = config.asabiyyaGrowth;
  const delta = config.asabiyyaDecay;
  const floor = config.asabiyyaMin;
  for (let i = 0; i < A.length; i++) {
    if (!map.land[i]) continue;
    // A settled cell backed by steppe beyond the map edge faces herders there: a full steppe-sown frontier.
    const f = herd && steppe && steppe[i] > 0 && herd.H[i] <= herd.P[i] ? 1 : frontierStrength(map, grid, Ymax, owner, culture, config, i, herd, bloc);
    const a = A[i];
    A[i] = Math.max(floor, a + rA * a * (1 - a) * f - delta * a * (1 - f));
  }
}

/**
 * Local resistance R_j = R0 + rho P_j A_j (shared by Rule 4 and fission;
 * city people don't count, docs/cities-design.md, "As built"): the
 * resistance of the cell's cohesive people, so it grows with cell area as P
 * does. R0 is given per 10 km hex and scaled by cell area. (Scaling all of R to
 * a fixed area was tried: on the Mesopotamia box at 15 km, polities then
 * hardly ever split; see docs/core-rules.md, "Scale".) With towns on, land that
 * gives to a town nobody rules is also defended by it (towns.ts).
 */
export function resistance(ctx: SimContext, config: SimConfig, j: number): number {
  const { P, A, owner, townHold } = ctx.state;
  const town = config.towns && townHold && owner[j] === 0 ? townHold[j] : 0;
  return config.baseResistance * hexScale(ctx.map.hexKm).area + config.resistancePerPerson * P[j] * A[j] + town;
}

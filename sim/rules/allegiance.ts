import type { SimConfig } from "../config";
import type { EventLog } from "../events";
import type { SimContext } from "../state";
import { polityById } from "./power";

/**
 * Rule 4: each cell goes to whoever projects the most power there, with
 * friction. Uses the fields from projectFields(); all switches are decided
 * on the same snapshot and applied together.
 *
 * - Unclaimed j joins its strongest adjacent polity k if Pi_k(j) > R_j,
 *   where R_j = R0 + rho P_j A_j. (R0, baseResistance, is our addition: without
 *   it empty land has R = 0 and is claimed out to the edge of every field.)
 * - Owned j switches to challenger k if Pi_k(j) > (1 + h) Pi_owner(j).
 *
 * Afterwards a polity that lost its center moves it to its highest-surplus
 * remaining cell; one left with no cells is absorbed by whoever took its last
 * cells. (Revolts and fission are Rule 5, milestone 4.)
 */
export function allegiance(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const { map } = ctx;
  const { owner, proj, P, A, S, polities } = ctx.state;
  const { bestK, bestPi } = ctx.scratch;
  const year = ctx.state.year;
  const n = owner.length;
  const takenBy = new Int32Array(polities.length + 1);

  const next = owner.slice();
  for (let j = 0; j < n; j++) {
    const k = bestK[j];
    if (k === 0 || !map.land[j]) continue;
    const cur = owner[j];
    if (cur === 0) {
      if (bestPi[j] > config.baseResistance + config.resistancePerPerson * P[j] * A[j]) next[j] = k;
    } else if (bestPi[j] > (1 + config.hysteresis) * proj[j]) {
      next[j] = k;
      takenBy[cur] = k;
    }
  }
  owner.set(next);

  // Per-polity cell count and best (highest-surplus) cell.
  const count = new Int32Array(polities.length + 1);
  const best = new Int32Array(polities.length + 1).fill(-1);
  for (let i = 0; i < n; i++) {
    const k = owner[i];
    if (k === 0) continue;
    count[k]++;
    if (best[k] < 0 || S[i] > S[best[k]]) best[k] = i;
  }

  for (const p of polities) {
    if (p.deathYear !== null) continue;
    if (count[p.id] === 0) {
      p.deathYear = year;
      p.power = 0;
      if (takenBy[p.id]) log.emit({ year, type: "absorbed", polity: p.id, by: takenBy[p.id] });
      else log.emit({ year, type: "died", polity: p.id });
    } else if (owner[p.center] !== p.id) {
      const from = p.center;
      p.center = best[p.id];
      log.emit({ year, type: "centerMoved", polity: p.id, from, to: p.center });
    }
  }
}

export { polityById };

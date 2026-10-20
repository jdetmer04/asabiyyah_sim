import type { SimConfig } from "../config";
import type { EventLog } from "../events";
import { ChangeKind, recordChange, type SimContext } from "../state";
import { resistance } from "./asabiyya";

/**
 * Rule 4: each cell goes to whoever projects the most power there, with
 * friction. Uses the fields from projectFields(); all switches are decided
 * on the same snapshot and applied together.
 *
 * - Unclaimed j joins its strongest adjacent polity k if Pi_k(j) > R_j,
 *   where R_j = R0 + rho P_j A_j, but only if j is farmed land (Ymax > 0):
 *   nobody rules empty desert or bare rock, so borders stop where farming
 *   stops instead of at a fixed reach. (Both the farmed-land rule and the
 *   small baseline R0 are our additions to the spec.)
 * - Owned j switches to challenger k if Pi_k(j) > (1 + h) Pi_owner(j).
 *
 * Returns, per polity id, who took its cells this pass (0 if nobody), for
 * settlePolities() to tell "absorbed" from "died".
 */
export function allegiance(ctx: SimContext, config: SimConfig): Int32Array {
  const { map } = ctx;
  const { owner, proj, polities } = ctx.state;
  const { bestK, bestPi } = ctx.scratch;
  const { Ymax } = ctx.statics;
  const n = owner.length;
  const takenBy = new Int32Array(polities.length + 1);

  const { change, year } = ctx.state;
  const next = owner.slice();
  for (let j = 0; j < n; j++) {
    const k = bestK[j];
    if (k === 0 || !map.land[j]) continue;
    const cur = owner[j];
    if (cur === 0) {
      if (Ymax[j] <= 0) continue;
      const R = resistance(ctx, config, j);
      if (bestPi[j] > R) {
        next[j] = k;
        recordChange(change, j, year, ChangeKind.Claimed, 0, bestPi[j], R);
      }
    } else if (bestPi[j] > (1 + config.hysteresis) * proj[j]) {
      next[j] = k;
      takenBy[cur] = k;
      recordChange(change, j, year, ChangeKind.Conquered, cur, bestPi[j], proj[j]);
    }
  }
  owner.set(next);
  return takenBy;
}

/**
 * After allegiance and fission: a polity with no cells dies (absorbed if
 * another polity took its last cells); one that lost its center moves it to
 * its highest-surplus remaining cell and takes an asabiyya penalty on all its
 * cells.
 */
export function settlePolities(ctx: SimContext, config: SimConfig, log: EventLog, takenBy: Int32Array): void {
  const { owner, S, A, polities } = ctx.state;
  const year = ctx.state.year;
  const n = owner.length;
  const count = new Int32Array(polities.length + 1);
  const best = new Int32Array(polities.length + 1).fill(-1);
  for (let i = 0; i < n; i++) {
    const k = owner[i];
    if (k === 0) continue;
    count[k]++;
    if (best[k] < 0 || S[i] > S[best[k]]) best[k] = i;
  }

  const penalized = new Uint8Array(polities.length + 1);
  for (const p of polities) {
    if (p.deathYear !== null) continue;
    if (count[p.id] === 0) {
      p.deathYear = year;
      p.power = 0;
      if (takenBy[p.id]) log.emit({ year, type: "absorbed", polity: p.id, by: takenBy[p.id], center: p.center });
      else log.emit({ year, type: "died", polity: p.id, center: p.center });
    } else if (owner[p.center] !== p.id) {
      const from = p.center;
      p.center = best[p.id];
      penalized[p.id] = 1;
      log.emit({ year, type: "centerMoved", polity: p.id, from, to: p.center });
    }
  }
  const keep = 1 - config.centerLossPenalty;
  for (let i = 0; i < n; i++) {
    if (penalized[owner[i]]) A[i] = Math.max(config.asabiyyaMin, A[i] * keep);
  }
}

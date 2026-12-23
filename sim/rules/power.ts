import type { SimConfig } from "../config";
import { hexScale } from "../config";
import { COST_UNIT_KM } from "./movement";
import { costSearch } from "./search";
import { hinterlandAt, kernel, polityReachKm } from "./hinterland";
import { capacityPerLabor, pressureShare } from "./production";
import { atPeace } from "./vassals";
import type { EventLog } from "../events";
import { ChangeKind, recordChange, type SimContext } from "../state";
import { CITY_REFOUND_REF, EXTRACTION_RATE, PROJECTION_FLOOR } from "../constants";

/**
 * Rule 3: polity formation and power projection.
 *
 * Polity ids start at 1, increase by one and are never reused, so the record
 * for polity k is always polities[k - 1] (dead polities stay in the list).
 */

/** Power_k = tau * sum over k's cells of S+ * A. */
export function computePower(ctx: SimContext): void {
  const { owner, S, A, polities } = ctx.state;
  const sums = new Float64Array(polities.length + 1);
  for (let i = 0; i < owner.length; i++) {
    const k = owner[i];
    if (k > 0 && S[i] > 0) sums[k] += S[i] * A[i];
  }
  for (const p of polities) p.power = p.deathYear === null ? EXTRACTION_RATE * sums[p.id] : 0;
}

/**
 * For every living polity k (in id order), a Dijkstra over the movement graph
 * from k's center gives d_k(j), and Pi_k(j) = Power_k exp(-d_k(j) / lambda)
 * (d and lambda in movement cost units, see COST_UNIT_KM),
 * cut off where Pi falls below PROJECTION_FLOOR (sim/constants.ts). Results land in:
 *   state.proj[j]      Pi of j's owner at j (0 if unreachable or unowned)
 *   scratch.bestK[j]   strongest polity *adjacent to j* other than its owner
 *   scratch.bestPi[j]  that polity's Pi at j
 * Ties keep the lower polity id.
 * Only k's own cells and the cells next to them read k's search, so it stops
 * once all of those are settled (an exact shortcut: nothing else changes).
 */
export function projectFields(ctx: SimContext, config: SimConfig): void {
  const { owner, proj, polities } = ctx.state;
  const { bestK, bestPi } = ctx.scratch;
  const floor = PROJECTION_FLOOR;
  proj.fill(0);
  bestK.fill(0);
  bestPi.fill(0);
  ctx.scratch.ownerAtField.set(owner);
  const source = [0];
  const pending = cellsNear(ctx);

  for (const p of polities) {
    if (p.deathYear !== null || p.power <= floor) continue;
    const k = p.id;
    const lambda = polityReachKm(ctx, config, p) / COST_UNIT_KM;
    source[0] = p.center;
    let left = pending[k];
    costSearch(ctx, k, source, lambda * Math.log(p.power / floor), (u, d) => {
      const pi = p.power * Math.exp(-d / lambda);
      if (owner[u] === k) proj[u] = pi;
      else if (touchesPolity(ctx, u, k)) {
        // An overlord and his vassals don't take each other's land; fellow vassals may, with vassalFeuds.
        if (pi > bestPi[u] && !atPeace(polities, k, owner[u], config.vassalFeuds)) {
          bestPi[u] = pi;
          bestK[u] = k;
        }
      } else return false;
      return --left === 0;
    });
  }
}

/** Per polity id: how many cells it owns or touches (owns a neighbor of). */
function cellsNear(ctx: SimContext): Int32Array {
  const { grid } = ctx;
  const { owner, polities } = ctx.state;
  const count = new Int32Array(polities.length + 1);
  const seen: number[] = [];
  for (let i = 0; i < owner.length; i++) {
    seen.length = 0;
    if (owner[i]) seen.push(owner[i]);
    for (let d = 0; d < 6; d++) {
      const nb = grid.neighbors[i * 6 + d];
      if (nb < 0) continue;
      const k = owner[nb];
      if (k && !seen.includes(k)) seen.push(k);
    }
    for (const k of seen) count[k]++;
  }
  return count;
}

/** Does polity k own a neighbor of cell j? */
function touchesPolity(ctx: SimContext, j: number, k: number): boolean {
  const { grid } = ctx;
  const { owner } = ctx.state;
  for (let d = 0; d < 6; d++) {
    const nb = grid.neighbors[j * 6 + d];
    if (nb >= 0 && owner[nb] === k) return true;
  }
  return false;
}

/**
 * Land pressure and the reach ramp, when on, narrow the pool (production.ts, hinterland.ts).
 * An unclaimed cell with surplus founds a polity with yearly probability
 * a p (S_pool - Theta_h) / Theta_h (compounded over the field interval), where
 * S_pool is the surplus of unclaimed land within reach (hinterland.ts) and
 * Theta_h is hinterlandThreshold: a city-state lives on a hinterland, not one
 * field. a is the cell's area relative to a 10 km hex, so founding per km^2
 * doesn't depend on hex size.
 * With `towns`, a king needs a town: one nobody has ruled yet takes a king with
 * its yearly kingChance (towns.ts), and a city whose state fell
 * founds a new one as before. Land without a town founds nothing.
 */
export function founding(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const { map } = ctx;
  const { owner, S, polities } = ctx.state;
  const { area } = hexScale(map.hexKm);
  const year = ctx.state.year;
  const towns = config.towns && config.cities; // without cities there are no towns to take a king
  const bar = config.hinterlandThreshold;
  const floor = config.foundingFloorShare * config.foundingThreshold * area;
  const k = kernel(ctx.grid, map.hexKm, config.hinterlandKm);
  let pool: ArrayLike<number> = S;
  if (config.landPressure) {
    const x = capacityPerLabor(config);
    const { L } = ctx.statics;
    const { P } = ctx.state;
    const taken = new Float32Array(S.length);
    for (let i = 0; i < S.length; i++) if (S[i] > 0) taken[i] = S[i] * pressureShare(config, x, P[i], L[i]);
    pool = taken;
  }
  for (let i = 0; i < owner.length; i++) {
    if (!map.land[i] || owner[i] !== 0) continue;
    // Cities outlive states: an unclaimed city with people re-founds a polity, whatever the surplus test says.
    const { cityAt, urban, cities } = ctx.state;
    const chance = towns && cityAt[i] ? cities[cityAt[i] - 1].kingChance : undefined;
    const city = !config.cities || !config.cityPersistence || !cityAt[i] ? 0 : chance !== undefined ? chance : (config.foundingProbability * urban[i]) / CITY_REFOUND_REF;
    // The founder's power is its own cell's surplus, not the pool's: below the floor it could never hold anything.
    const viable = !towns && S[i] >= floor;
    if (!viable && city <= 0) continue; // most cells: skip the sum below, the costly part
    // Pooled surplus over the threshold, as (value - bar) / bar.
    const value = S[i] > 0 ? hinterlandAt(map, ctx.grid, config, pool, owner, i, k) : 0;
    if ((value <= bar || !viable) && city <= 0) continue;
    const yearly = Math.min(1, (value > bar && viable ? (area * config.foundingProbability * (value - bar)) / bar : 0) + city);
    const prob = 1 - (1 - yearly) ** config.fieldInterval;
    if (ctx.rng.next() >= prob) continue;
    const id = ctx.state.nextPolityId++;
    polities.push({ id, center: i, birthYear: year, parentId: 0, deathYear: null, power: 0 });
    owner[i] = id;
    recordChange(ctx.state.change, i, year, ChangeKind.Founded, 0, value, bar);
    // A town's king starts with the villages next door that give to it.
    if (towns && cityAt[i])
      for (let d = 0; d < 6; d++) {
        const j = ctx.grid.neighbors[i * 6 + d];
        if (j < 0 || owner[j] || ctx.state.catchment[j] !== cityAt[i]) continue;
        owner[j] = id;
        recordChange(ctx.state.change, j, year, ChangeKind.Claimed, 0, value, bar);
      }
    log.emit({ year, type: "founded", polity: id, center: i });
  }
}

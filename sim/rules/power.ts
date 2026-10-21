import type { SimConfig } from "../config";
import { hexScale } from "../config";
import { COST_UNIT_KM } from "./movement";
import { costSearch } from "./search";
import { hinterlandAt } from "./hinterland";
import type { EventLog } from "../events";
import { ChangeKind, recordChange, type Polity, type SimContext } from "../state";

/**
 * Rule 3: polity formation and power projection.
 *
 * Polity ids start at 1, increase by one and are never reused, so the record
 * for polity k is always polities[k - 1] (dead polities stay in the list).
 */

export function polityById(ctx: SimContext, id: number): Polity {
  return ctx.state.polities[id - 1];
}

/** Power_k = tau * sum over k's cells of S+ * A. */
export function computePower(ctx: SimContext, config: SimConfig): void {
  const { owner, S, A, polities } = ctx.state;
  const sums = new Float64Array(polities.length + 1);
  for (let i = 0; i < owner.length; i++) {
    const k = owner[i];
    if (k > 0 && S[i] > 0) sums[k] += S[i] * A[i];
  }
  for (const p of polities) p.power = p.deathYear === null ? config.extractionRate * sums[p.id] : 0;
}

/**
 * For every living polity k (in id order), a Dijkstra over the movement graph
 * from k's center gives d_k(j), and Pi_k(j) = Power_k exp(-d_k(j) / lambda)
 * (d and lambda in movement cost units, see COST_UNIT_KM),
 * cut off where Pi falls below projectionFloor. Results land in:
 *   state.proj[j]      Pi of j's owner at j (0 if unreachable or unowned)
 *   scratch.bestK[j]   strongest polity *adjacent to j* other than its owner
 *   scratch.bestPi[j]  that polity's Pi at j
 * Ties keep the lower polity id.
 */
export function projectFields(ctx: SimContext, config: SimConfig): void {
  const { owner, proj, polities } = ctx.state;
  const { bestK, bestPi } = ctx.scratch;
  const lambda = config.adminReachKm / COST_UNIT_KM;
  const floor = config.projectionFloor;
  proj.fill(0);
  bestK.fill(0);
  bestPi.fill(0);
  ctx.scratch.ownerAtField.set(owner);
  const source = [0];

  for (const p of polities) {
    if (p.deathYear !== null || p.power <= floor) continue;
    const k = p.id;
    source[0] = p.center;
    costSearch(ctx, config, k, source, lambda * Math.log(p.power / floor), (u, d) => {
      const pi = p.power * Math.exp(-d / lambda);
      if (owner[u] === k) proj[u] = pi;
      else if (pi > bestPi[u] && touchesPolity(ctx, u, k)) {
        bestPi[u] = pi;
        bestK[u] = k;
      }
    });
  }
}

/** Does polity k own a neighbor of cell j? */
export function touchesPolity(ctx: SimContext, j: number, k: number): boolean {
  const { grid } = ctx;
  const { owner } = ctx.state;
  for (let d = 0; d < 6; d++) {
    const nb = grid.neighbors[j * 6 + d];
    if (nb >= 0 && owner[nb] === k) return true;
  }
  return false;
}

/**
 * An unclaimed cell with surplus S > theta founds a polity with yearly
 * probability p (S - theta) / theta (compounded over the field interval).
 * theta is per 10 km hex: a cell of a times that area compares S with
 * a theta, and its probability is a times higher, so founding per km^2 doesn't
 * depend on hex size.
 * With foundingHinterland (variant), the test is on S_pool, the surplus of
 * unclaimed land within reach (hinterland.ts), against hinterlandThreshold:
 * a city-state lives on a hinterland, not one field.
 */
export function founding(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const { map } = ctx;
  const { owner, S, polities } = ctx.state;
  const { area } = hexScale(map.hexKm);
  const theta = config.foundingThreshold * area;
  const year = ctx.state.year;
  const Th = config.hinterlandThreshold;
  for (let i = 0; i < owner.length; i++) {
    if (!map.land[i] || owner[i] !== 0) continue;
    // Surplus over threshold, as (value - bar) / bar.
    let value: number;
    let bar: number;
    if (config.foundingHinterland) {
      // Variant: the pooled surplus of unclaimed land within reach (hinterland.ts).
      value = S[i] > 0 ? hinterlandAt(map, ctx.grid, config, S, owner, i) : 0;
      bar = Th;
    } else {
      value = S[i];
      bar = theta;
    }
    // Cities outlive states: an unclaimed city with people re-founds a polity, whatever the surplus test says.
    const { cityAt, urban } = ctx.state;
    const city = config.cities && config.cityPersistence && cityAt[i] ? (config.foundingProbability * urban[i]) / config.cityRefoundRef : 0;
    if (value <= bar && city <= 0) continue;
    const yearly = Math.min(1, (value > bar ? (area * config.foundingProbability * (value - bar)) / bar : 0) + city);
    const prob = 1 - (1 - yearly) ** config.fieldInterval;
    if (ctx.rng.next() >= prob) continue;
    const id = ctx.state.nextPolityId++;
    polities.push({ id, center: i, birthYear: year, parentId: 0, deathYear: null, power: 0 });
    owner[i] = id;
    recordChange(ctx.state.change, i, year, ChangeKind.Founded, 0, value, bar);
    log.emit({ year, type: "founded", polity: id, center: i });
  }
}

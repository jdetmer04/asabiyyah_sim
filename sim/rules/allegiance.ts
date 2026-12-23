import { hexScale, type SimConfig } from "../config";
import type { EventLog } from "../events";
import { ChangeKind, recordChange, type SimContext } from "../state";
import { resistance } from "./asabiyya";
import { governed, governLimit, room, spare } from "./governors";
import { CENTER_LOSS_PENALTY, MICROSTATE_CELLS } from "../constants";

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
 * - Walls (docs/cities-design.md, step 2) raise both bars: (1 + h + omega W_j)
 *   Pi_owner(j) for an owned cell, (1 + omega W_j) R_j for an unclaimed one.
 *   A city taken by conquest is sacked: it loses sackLoss of its people and
 *   sackWallLoss of its walls.
 * - An overlord's protection raises it for a vassal's cells by `vassalGuard` (vassals.ts).
 * - With `governors`, a state takes only as many cities as it can govern; one it
 *   beats beyond that keeps a king of its own, as a vassal (governors.ts).
 * - With warCost, each conquest adds its price to the conqueror's war debt,
 *   paid by its heartland in warLosses() (war.ts).
 *
 * Returns, per polity id, who took its cells this pass (0 if nobody), for
 * settlePolities() to tell "absorbed" from "died".
 */
export function allegiance(ctx: SimContext, config: SimConfig, log: EventLog): Int32Array {
  const { map } = ctx;
  const { owner, proj, polities } = ctx.state;
  const { bestK, bestPi } = ctx.scratch;
  const { Ymax } = ctx.statics;
  const n = owner.length;
  const takenBy = new Int32Array(polities.length + 1);

  const { change, year, walls, urban, cityAt, catchment, cities } = ctx.state;
  const next = owner.slice();
  // Governors: cities each state still has room for; one beaten beyond that keeps a king of its own.
  const left = governed(config) ? room(ctx, config) : null;
  const beaten = new Map<number, number>();
  /** Whether k takes cell j, which it beats. Land goes with the city it feeds: without a governor for that city, k gets neither. */
  const takes = (j: number, k: number): boolean => {
    if (!left) return true;
    const c = cityAt[j] || catchment[j];
    const seat = c ? cities[c - 1].cell : -1;
    if (seat < 0 || owner[seat] === k || cityAt[seat] !== c) return true;
    if (left[k] > 0) {
      if (seat === j) left[k]--;
      return true;
    }
    if (seat === j || (!owner[seat] && atGates(ctx, config, j, seat))) beaten.set(seat, k);
    return false;
  };
  for (let j = 0; j < n; j++) {
    const k = bestK[j];
    if (k === 0 || !map.land[j]) continue;
    const cur = owner[j];
    if (cur === 0) {
      if (Ymax[j] <= 0) continue;
      const R = resistance(ctx, config, j);
      if (bestPi[j] > (1 + wallTerm(ctx, config, j)) * R && takes(j, k)) {
        next[j] = k;
        recordChange(change, j, year, ChangeKind.Claimed, 0, bestPi[j], R, walls[j]);
      }
    } else if (bestPi[j] > (1 + config.hysteresis + wallTerm(ctx, config, j) + guardTerm(ctx, config, cur)) * proj[j] && takes(j, k)) {
      next[j] = k;
      // War losses (war.ts): the defender's strength in cohesive people, owed by k's heartland.
      if (config.warCost && config.resistancePerPerson > 0) {
        const price = (config.warCostRate * proj[j] * (1 + wallTerm(ctx, config, j))) / config.resistancePerPerson;
        ctx.state.warDebt[k] = (ctx.state.warDebt[k] ?? 0) + price;
      }
      takenBy[cur] = k;
      recordChange(change, j, year, ChangeKind.Conquered, cur, bestPi[j], proj[j], walls[j]);
      if (cityAt[j] && config.cities && config.walls) {
        const lost = urban[j] * config.sackLoss;
        // Ruins are taken without an event; the log keeps sacks of real cities.
        if (urban[j] >= SACK_EVENT_MIN) log.emit({ year, type: "sacked", city: cityAt[j], polity: k, from: cur, center: j, lost });
        urban[j] -= lost;
        walls[j] = Math.max(0, walls[j] - config.sackWallLoss);
        const city = ctx.state.cities[cityAt[j] - 1];
        if (city.memory) city.memory *= 1 - config.sackMemoryLoss;
      }
    }
  }
  owner.set(next);
  for (const [seat, k] of beaten) spare(ctx, config, log, seat, k, governLimit(ctx, config, polities[k - 1]));
  return takenBy;
}

/**
 * Would the state that beats free town `seat`'s village j beat the town too? Its power fades on
 * the way to the gates as the town's own does on the way out (townHold), which saves a search.
 */
function atGates(ctx: SimContext, config: SimConfig, j: number, seat: number): boolean {
  const hold = ctx.state.townHold;
  if (!hold || !(hold[seat] > 0)) return true;
  return (ctx.scratch.bestPi[j] * hold[j]) / hold[seat] > (1 + wallTerm(ctx, config, seat)) * resistance(ctx, config, seat);
}

/** Cities smaller than this are sacked without an event. */
const SACK_EVENT_MIN = 500;

/** omega W_j: how much cell j's walls raise the bar for taking it (0 with walls off). */
function wallTerm(ctx: SimContext, config: SimConfig, j: number): number {
  return config.cities && config.walls ? config.wallStrength * ctx.state.walls[j] : 0;
}

/** How much an overlord's protection raises the bar for taking a vassal's land (vassals.ts). */
function guardTerm(ctx: SimContext, config: SimConfig, k: number): number {
  return ctx.state.polities[k - 1].overlord ? config.vassalGuard : 0;
}

/** What a challenger's Pi must beat to take cell j now: (1 + h + omega W) Pi_owner if owned, (1 + omega W) R if unclaimed. */
export function conquestBar(ctx: SimContext, config: SimConfig, j: number): number {
  const { owner, proj } = ctx.state;
  const w = wallTerm(ctx, config, j);
  return owner[j] ? (1 + config.hysteresis + w + guardTerm(ctx, config, owner[j])) * proj[j] : (1 + w) * resistance(ctx, config, j);
}

/**
 * After allegiance and fission: a polity with no cells dies (absorbed if
 * another polity took its last cells); one that lost its center moves it to
 * its largest remaining city (with cityPersistence), else its highest-surplus
 * remaining cell, and takes an asabiyya penalty on all its cells.
 */
export function settlePolities(ctx: SimContext, config: SimConfig, log: EventLog, takenBy: Int32Array): void {
  const { owner, S, A, polities } = ctx.state;
  const year = ctx.state.year;
  const n = owner.length;
  const count = new Int32Array(polities.length + 1);
  const total = new Float64Array(polities.length + 1);
  const best = new Int32Array(polities.length + 1).fill(-1);
  for (let i = 0; i < n; i++) {
    const k = owner[i];
    if (k === 0) continue;
    count[k]++;
    total[k] += Math.max(0, S[i]);
    if (best[k] < 0 || S[i] > S[best[k]]) best[k] = i;
  }

  // Cities outlive states: a polity that lost its capital moves to the largest city it still holds.
  const bigCity = new Int32Array(polities.length + 1).fill(-1);
  if (config.cities && config.cityPersistence) {
    const { cities, urban } = ctx.state;
    for (const c of cities) {
      const k = owner[c.cell];
      if (c.abandonedYear !== null || k === 0) continue;
      if (bigCity[k] < 0 || urban[c.cell] > urban[bigCity[k]]) bigCity[k] = c.cell;
    }
  }
  const penalized = new Uint8Array(polities.length + 1);
  // Microstates: a polity this small whose cells are too poor to found it lapses, as a breakaway group below theta does in fission.
  const lapseBelow = config.microstateLapseShare * config.foundingFloorShare * config.foundingThreshold * hexScale(ctx.map.hexKm).area;
  const lapsed = new Uint8Array(polities.length + 1);
  const lapsedTotal = new Float64Array(polities.length + 1);
  for (const p of polities) {
    if (p.deathYear !== null) continue;
    if (lapseBelow > 0 && count[p.id] > 0 && count[p.id] <= MICROSTATE_CELLS && total[p.id] < lapseBelow && bigCity[p.id] < 0) {
      lapsed[p.id] = 1;
      lapsedTotal[p.id] = total[p.id];
      p.deathYear = year;
      p.power = 0;
      log.emit({ year, type: "died", polity: p.id, center: p.center });
      continue;
    }
    if (count[p.id] === 0) {
      p.deathYear = year;
      p.power = 0;
      if (takenBy[p.id]) log.emit({ year, type: "absorbed", polity: p.id, by: takenBy[p.id], center: p.center });
      else log.emit({ year, type: "died", polity: p.id, center: p.center });
    } else if (owner[p.center] !== p.id) {
      const from = p.center;
      p.center = bigCity[p.id] >= 0 ? bigCity[p.id] : best[p.id];
      penalized[p.id] = 1;
      log.emit({ year, type: "centerMoved", polity: p.id, from, to: p.center });
    }
  }
  for (let i = 0; i < n; i++) {
    if (!lapsed[owner[i]]) continue;
    recordChange(ctx.state.change, i, year, ChangeKind.Dissolved, owner[i], lapsedTotal[owner[i]], lapseBelow);
    owner[i] = 0;
  }
  const keep = 1 - CENTER_LOSS_PENALTY;
  for (let i = 0; i < n; i++) {
    if (penalized[owner[i]]) A[i] = Math.max(config.asabiyyaMin, A[i] * keep);
  }
}

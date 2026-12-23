import type { SimConfig } from "../config";
import { hexScale } from "../config";
import type { EventLog } from "../events";
import type { City, SimContext } from "../state";
import { citySize } from "./cities";
import { spilledMemory } from "./hinterland";
import { COST_UNIT_KM } from "./movement";
import { capacityPerLabor, pressureShare } from "./production";
import { costSearch } from "./search";
import type { Dest } from "./tribute";
import { EXTRACTION_RATE, FOOD_PER_PERSON, KING_ALARM, KING_NEXT_DOOR, OPENING_YEARS, SPLIT_MEMORY_LOSS, SPLIT_RATE, TOWN_ABANDON_MIN, TOWN_FOUND_MIN, TOWN_MEMORY_MAX, TOWN_REACH } from "../constants";

/**
 * Towns before kings (docs/birth-of-cities-design.md; `towns`). A town is a
 * city nobody rules: a gathering place (shrine, market, storehouse) on
 * unclaimed land. One field pass:
 *
 * - Offerings: every unclaimed cell gives a share of its surplus, freely, to
 *   one town by gravity (size and travel cost, as tribute does under a king).
 *   The share runs from townShare / 2 to townShare with the town's know-how G.
 * - Defence: a town holds its villages against states as a state holds its
 *   cells, with the power its offerings buy (offerings x cohesion, fading over
 *   the reach its know-how gives). A king takes all the surplus and a town a
 *   fraction, so a king is stronger, land for land (asabiyya.ts, resistance).
 * - Splits (Johnson's scalar stress): a town above townLimit (1 + 9 G) people
 *   outgrows its institutions and splits with yearly probability
 *   SPLIT_RATE (size / limit - 1). Half its people found a daughter town in
 *   its own land, or go back to farming if there is nowhere to go, and both
 *   keep only part of the know-how. The two then compete for one hinterland,
 *   so either may starve and be abandoned (cities.ts).
 * - Tolls (`tolls`): what the goods passing a town leave there is its own, and
 *   counts for a new town beside a busy road (trade.ts).
 * - New towns: a cell whose free offerings (land not nearer, by the same
 *   gravity, to a standing town) could feed TOWN_FOUND_MIN people founds one
 *   with yearly probability a townRate (offerings / bar - 1), a its area.
 * - Kings: a town's yearly chance of its first king, read by founding
 *   (power.ts): kingRate (1 - (1 - crowding x hemmed-in)(1 - insecurity)(1 - G)),
 *   plus up to KING_NEXT_DOOR as states take its villages, in full once a share
 *   KING_ALARM of their surplus (by gravity) is lost: kings make kings, but a
 *   neighbour who takes little alarms few. Crowding makes kings only where there is
 *   nowhere to go (Carneiro 1970); G stands for institutions a king can take over.
 * - The opening: the first pass draws the towns already there, as if this
 *   founding had run for OPENING_YEARS: rich, well-connected places are likely,
 *   but which of them, and how old, is up to the seed.
 *
 * Know-how itself grows in cities.ts, with size and by contact; a town learns at
 * most TOWN_MEMORY_MAX by itself, so the first kings don't start with an empire's reach.
 */

/** A town's know-how: its own, or what it can borrow from a city nearby. 1 without cityMemory. */
export function knowHow(ctx: SimContext, config: SimConfig, city: City): number {
  return config.cityMemory ? Math.max(city.memory ?? 0, spilledMemory(ctx, config, city.cell)) : 1;
}

/** People a town with know-how G holds together. */
export const townLimit = (config: SimConfig, G: number): number => config.townLimit * (1 + 9 * G);

/** Share of surplus villages give a town with know-how G. */
const offering = (config: SimConfig, G: number): number => (config.townShare * (1 + G)) / 2;

/** Founding probability's (offerings / bar - 1) counts up to this, so the dice can be rolled before the costly sum. */
const RICHNESS_CAP = 4;

/**
 * Runs the pass and returns the towns as fed destinations for cities.ts.
 * `catchment` is set for the cells that give to one.
 */
export function towns(ctx: SimContext, config: SimConfig, log: EventLog): Dest[] {
  const s = ctx.state;
  const { grid, map } = ctx;
  const { owner, S, P, cityAt, catchment, insecurity, urban } = s;
  const { L } = ctx.statics;
  const { label } = ctx.scratch;
  const x = capacityPerLabor(config);
  const h = config.haulKm / COST_UNIT_KM;
  const commute = config.commuteKm / COST_UNIT_KM;
  const pull = h * config.cityAttraction;
  const free = s.cities.filter((c) => c.abandonedYear === null && c.holder === 0);
  const dests: Dest[] = free.map((c) => ({ cityId: c.id, cell: c.cell, tribute: 0, threat: 0, cells: 0, residents: 0, farmers: 0 }));

  // Offerings by gravity, as in tribute.ts: least d + pull ln(biggest / size). Nobody holds this land, so crossings cost full (k = -1).
  const size = free.map((c) => Math.max(TOWN_ABANDON_MIN, citySize(s, c.cell)));
  const lnMax = Math.log(Math.max(TOWN_ABANDON_MIN, ...size));
  /** What the smallest town is behind the biggest, in travel cost */
  const handicap = pull * (lnMax - Math.log(TOWN_ABANDON_MIN));
  const offset = size.map((z) => pull * (lnMax - Math.log(z)));
  const know = free.map((c) => knowHow(ctx, config, c));
  const share = know.map((G) => offering(config, G));
  const full = new Float64Array(dests.length); // surplus that could be taken (land pressure), and all of it
  const all = new Float64Array(dests.length);
  const kept = new Float64Array(dests.length); // surplus in reach, faded by distance: still the town's, and lost to states
  const lost = new Float64Array(dests.length);
  /** Per cell: travel cost to its town, less the pull of its size: a new town takes the cells it is nearer to than this. Infinity = no town reaches it */
  const taken = new Float64Array(owner.length).fill(Infinity);
  if (dests.length)
    costSearch(
      ctx,
      -1,
      dests.map((d) => d.cell),
      Math.max(...offset) + h * TOWN_REACH,
      (u, dist) => {
        const i = label[u];
        const d = dist - offset[i];
        if (d > h * TOWN_REACH) return;
        if (owner[u]) {
          if (S[u] > 0) lost[i] += S[u] * Math.exp(-d / h);
          return;
        }
        const dest = dests[i];
        taken[u] = dist - handicap;
        catchment[u] = dest.cityId;
        dest.cells++;
        dest.threat += insecurity[u];
        if (S[u] > 0) {
          const w = S[u] * Math.exp(-d / h);
          dest.tribute += share[i] * w;
          kept[i] += w;
          all[i] += S[u];
          full[i] += S[u] * pressureShare(config, x, P[u], L[u]);
        }
        if (config.nucleation && d <= commute) dest.residents += P[u];
      },
      { label, sourceLabels: dests.map((_, i) => i), sourceDist: offset },
    );

  // Tolls on passing goods are the town's own (trade.ts).
  const toll = config.tolls ? s.toll : undefined;
  if (toll) for (const d of dests) d.tribute += toll[d.cell];

  // Defence: each cell keeps the travel cost until its town's power is known.
  const hold = (s.townHold ??= new Float32Array(owner.length));
  hold.fill(0);
  if (dests.length) {
    const at = new Int32Array(s.cities.length + 1).fill(-1);
    free.forEach((c, i) => (at[c.id] = i));
    const reach = share.map((_, i) => (config.reachFloorKm + (config.adminReachKm - config.reachFloorKm) * know[i]) / COST_UNIT_KM);
    for (let u = 0; u < owner.length; u++) {
      const i = owner[u] || !catchment[u] ? -1 : at[catchment[u]];
      if (i >= 0) hold[u] = EXTRACTION_RATE * dests[i].tribute * s.A[dests[i].cell] * Math.exp(-(taken[u] + handicap - offset[i]) / reach[i]);
    }
  }

  dests.forEach((d, i) => {
    const crowd = all[i] > 0 ? full[i] / all[i] : 0;
    const threat = d.cells ? Math.min(1, d.threat / d.cells) : 0;
    const hem = ctx.statics.hemmed?.[d.cell] ?? 0;
    const c = free[i];
    if (c.kingChance === undefined || !config.kingRate) return;
    const alarm = lost[i] > 0 ? Math.min(1, lost[i] / (lost[i] + kept[i]) / KING_ALARM) : 0;
    c.kingChance = Math.min(1, config.kingRate * (1 - (1 - crowd * hem) * (1 - threat) * (1 - know[i])) + KING_NEXT_DOOR * alarm);
  });

  const add = (cell: number, memory: number): City => {
    const city: City = { id: s.cities.length + 1, cell, foundedYear: s.year, foundedBy: 0, holder: 0, tribute: 0, abandonedYear: null, memory, kingChance: 0 };
    s.cities.push(city);
    cityAt[cell] = city.id;
    return city;
  };

  // Splits. Cells are scanned once for all the towns that split.
  const splitting = new Map<number, { city: City; best: number; value: number }>();
  for (const c of free) {
    const over = citySize(s, c.cell) / townLimit(config, knowHow(ctx, config, c)) - 1;
    if (over <= 0) continue;
    if (ctx.rng.next() < 1 - (1 - Math.min(1, SPLIT_RATE * over)) ** config.fieldInterval) splitting.set(c.id, { city: c, best: -1, value: 0 });
  }
  if (splitting.size) {
    const at = new Map(free.map((c, i) => [c.id, i]));
    for (let u = 0; u < catchment.length; u++) {
      const x = catchment[u] ? splitting.get(catchment[u]) : undefined;
      if (!x || cityAt[u] || S[u] <= 0) continue;
      // Rich land some way off, so the daughter has villages of its own.
      const d = taken[u] + handicap - offset[at.get(x.city.id)!];
      const v = S[u] * (1 - Math.exp(-d / h));
      if (v > x.value) {
        x.value = v;
        x.best = u;
      }
    }
    for (const { city, best } of splitting.values()) {
      const left = urban[city.cell] / 2;
      urban[city.cell] -= left;
      city.memory = (city.memory ?? 0) * (1 - SPLIT_MEMORY_LOSS);
      if (best >= 0) urban[add(best, city.memory).cell] = left;
      else P[city.cell] += left;
      log.emit({ year: s.year, type: "townSplit", polity: 0, city: city.id, center: city.cell, daughter: best, left });
    }
  }

  // New towns, in cell order; at the first pass, those already there, in random order.
  const { area } = hexScale(map.hexKm);
  const floor = config.foundingFloorShare * config.foundingThreshold * area;
  const bar = TOWN_FOUND_MIN * FOOD_PER_PERSON;
  const chance = (rich: number, years: number) => 1 - (1 - Math.min(1, area * config.townRate * rich)) ** years;
  const mine: number[] = [];
  const near: number[] = [];
  /** Founds a town at i if its free offerings pass the roll. */
  const tryTown = (i: number, roll: number, years: number, age: number): void => {
    if (roll >= chance(RICHNESS_CAP, years)) return; // most cells: skip the search below, the costly part
    const give = offering(config, config.cityMemory ? spilledMemory(ctx, config, i) : 1);
    let value = toll ? toll[i] : 0;
    mine.length = near.length = 0;
    costSearch(ctx, -1, [i], h * TOWN_REACH, (u, d) => {
      if (owner[u] || d >= taken[u]) return;
      mine.push(u);
      near.push(d);
      if (S[u] > 0) value += S[u] * give * Math.exp(-d / h);
    });
    if (value <= bar || roll >= chance(Math.min(RICHNESS_CAP, value / bar - 1), years)) return;
    const city = add(i, age ? Math.min(TOWN_MEMORY_MAX, value / config.memoryFullPower) * (1 - Math.exp(-age / config.memoryYears)) : 0);
    let ahead = Infinity; // no second town on the same land this pass
    if (age) {
      city.foundedYear = s.year - age;
      urban[i] = Math.min(value / FOOD_PER_PERSON, townLimit(config, city.memory!));
      ahead = pull * Math.log(Math.max(1, urban[i] / TOWN_ABANDON_MIN));
    }
    mine.forEach((u, k) => (taken[u] = near[k] - ahead));
  };
  const sites: number[] = [];
  for (let i = 0; i < grid.cellCount; i++) if (map.land[i] && !owner[i] && !cityAt[i] && S[i] + (toll ? toll[i] : 0) >= floor) sites.push(i);
  if (s.year > config.fieldInterval) for (const i of sites) tryTown(i, ctx.rng.next(), config.fieldInterval, 0);
  else
    for (let n = sites.length; n > 0; n--) {
      const k = Math.floor(ctx.rng.next() * n);
      const i = sites[k];
      sites[k] = sites[n - 1];
      const age = 1 + Math.floor(ctx.rng.next() * OPENING_YEARS);
      tryTown(i, ctx.rng.next(), age, age);
    }
  return dests;
}

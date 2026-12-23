import type { SimConfig } from "../config";
import type { EventLog } from "../events";
import { ChangeKind, recordChange, type City, type Polity, type SimContext } from "../state";
import { cultureDistance } from "./culture";
import { polityMemory } from "./hinterland";
import { GOVERNOR_LOSS_YEARS, GOVERNOR_SHAPE } from "../constants";

/**
 * Governors take know-how (docs/birth-of-cities-design.md, "Second round";
 * `governors`, needs `vassals`). A king can only rule a city he can put a
 * governor in, and a court that can appoint, supply and check governors takes
 * long to build. A state rules directly at most
 *
 *   1 + governCities G^GOVERNOR_SHAPE   cities (rounded down),
 *
 * its capital included, G its capital's know-how (city memory).
 *
 * - Land goes with the city it feeds: a state without room takes neither a
 *   foreign city nor its villages (allegiance.ts). Without that, kings took all the
 *   fields and starved the towns they couldn't govern.
 * - A city it beats keeps its king, or gets one, and becomes a vassal of the
 *   victor (of his overlord, if he has one) with those villages. Nobody sacks
 *   it: it gave in. A free town gives in once the victor's power at its gates beats its own.
 * - A vassal is annexed only if there is room for its cities (vassals.ts).
 * - A state with more cities than it can govern (its capital was sacked or moved,
 *   or it grew that way) loses the one it holds most weakly about every
 *   GOVERNOR_LOSS_YEARS: the governor makes himself king, and a vassal.
 *
 * So hegemons over cities with their own kings come first and provinces later,
 * as Sargon's dynasty is said to have replaced local rulers with governors.
 * Costs nothing to speak of: it counts cities, and only cities pay.
 */
export const governed = (config: SimConfig): boolean => config.governors && config.vassals && config.cities;

/** How many cities polity p can rule directly. */
export function governLimit(ctx: SimContext, config: SimConfig, p: Polity): number {
  return Math.floor(1 + config.governCities * polityMemory(ctx, config, p) ** GOVERNOR_SHAPE + 1e-9);
}

/** Standing cities per polity id, by today's owners. */
export function citiesHeld(ctx: SimContext): Int32Array {
  const { cities, owner, polities } = ctx.state;
  const n = new Int32Array(polities.length + 1);
  for (const c of cities) if (c.abandonedYear === null) n[owner[c.cell]]++;
  return n;
}

/** Cities each state could still take this pass, for allegiance(). */
export function room(ctx: SimContext, config: SimConfig): Int32Array {
  const left = citiesHeld(ctx);
  for (const p of ctx.state.polities) left[p.id] = p.deathYear === null ? governLimit(ctx, config, p) - left[p.id] : 0;
  return left;
}

/** City `cell` was beaten by k, who has nobody to govern it. Call after the pass's other changes of hands. */
export function spare(ctx: SimContext, config: SimConfig, log: EventLog, cell: number, k: number, limit: number): void {
  const s = ctx.state;
  const from = s.owner[cell];
  const lord = s.polities[k - 1].overlord ?? k;
  if (from && s.polities[from - 1].center === cell) return bow(ctx, config, log, s.polities[from - 1], lord);
  crown(ctx, config, log, s.cities[s.cityAt[cell] - 1], lord, "spared", limit);
}

/** States with more cities than they can govern lose the one they hold most weakly. Runs once deaths and capitals are settled. */
export function overstretched(ctx: SimContext, config: SimConfig, log: EventLog): void {
  if (!governed(config)) return;
  const s = ctx.state;
  const held = citiesHeld(ctx);
  const chance = 1 - Math.exp(-config.fieldInterval / GOVERNOR_LOSS_YEARS);
  const over = new Map<number, City | null>();
  for (const p of s.polities)
    if (p.deathYear === null && held[p.id] > governLimit(ctx, config, p) && ctx.rng.next() < chance) over.set(p.id, null);
  if (!over.size) return;
  for (const c of s.cities) {
    const k = c.abandonedYear === null ? s.owner[c.cell] : 0;
    const weakest = over.get(k);
    if (weakest === undefined || s.polities[k - 1].center === c.cell) continue;
    if (!weakest || s.proj[c.cell] < s.proj[weakest.cell]) over.set(k, c);
  }
  for (const [k, city] of over) if (city) crown(ctx, config, log, city, s.polities[k - 1].overlord ?? k, "governor", governLimit(ctx, config, s.polities[k - 1]));
}

/** A new king in `city`, vassal of `lord`, with the villages that feed it and whoever held it or nobody holds. */
function crown(ctx: SimContext, config: SimConfig, log: EventLog, city: City, lord: number, cause: "spared" | "governor", limit: number): void {
  const s = ctx.state;
  const { owner, catchment, polities, year } = s;
  const from = owner[city.cell];
  const id = s.nextPolityId++;
  const p: Polity = { id, center: city.cell, birthYear: year, parentId: from, deathYear: null, power: 0 };
  polities.push(p);
  const cells: number[] = [];
  const seat = from ? polities[from - 1].center : -1;
  for (let i = 0; i < owner.length; i++) {
    if (i !== city.cell && (catchment[i] !== city.id || owner[i] !== from || i === seat)) continue;
    owner[i] = id;
    cells.push(i);
    recordChange(s.change, i, year, ChangeKind.Spared, from, lord, limit);
  }
  if (from) log.emit({ year, type: "split", polity: id, parent: from, cells, cause });
  else log.emit({ year, type: "founded", polity: id, center: city.cell });
  bow(ctx, config, log, p, lord);
}

/** v becomes a vassal of `lord`; its own vassals, if any, are freed by settleVassals(). */
function bow(ctx: SimContext, config: SimConfig, log: EventLog, v: Polity, lord: number): void {
  const { year, polities, owner, P, culture } = ctx.state;
  const foreign = Math.min(1, cultureDistance(culture, polities[lord - 1].center, v.center) / config.cultureFrontierDist);
  let people = 0;
  for (let i = 0; i < owner.length; i++) if (owner[i] === v.id) people += P[i];
  log.emit({ year, type: "submitted", polity: v.id, to: lord, from: v.overlord ?? 0, center: v.center, people, foreign });
  v.overlord = lord;
  v.vassalSince = year;
  v.hold = 1;
  v.foreign = foreign;
}

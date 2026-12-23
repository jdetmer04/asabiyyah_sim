import type { SimConfig } from "../config";
import type { City, SimContext } from "../state";
import type { EventLog } from "../events";
import { nucleationShare } from "./nucleation";
import { moveCapitals } from "./persistence";
import { memoryPull } from "./hinterland";
import { towns } from "./towns";
import { collectTribute, type Dest } from "./tribute";
import { buildWalls } from "./walls";
import { FOOD_PER_PERSON, TOWN_ABANDON_MIN, TOWN_MEMORY_MAX, URBAN_GROWTH } from "../constants";

/**
 * Cities (docs/cities-design.md): cities are where surplus goes. One field
 * pass of everything urban, in this order:
 *
 * - Capitals move to big cities (persistence.ts, `cityPersistence`).
 * - Tribute flows from each polity's cells to its cities by gravity, and a
 *   share on to the capital (tribute.ts).
 * - Nucleation: farmers near an insecure city live in it (nucleation.ts).
 * - A polity's capital is a tribute seat. It becomes a city once its tribute
 *   could feed cityFoundMin people. Cities never move.
 * - Urban people approach what tribute feeds, U* = T / c, at rate URBAN_GROWTH:
 *   dU = r_U (T - c U) / c, integrated exactly over the field interval. A
 *   city whose holder died, or that lost its hinterland, empties at that rate.
 * - A city below cityAbandonMin people whose tribute can't feed that many
 *   either is abandoned: its people rejoin the cell's farmers, its walls go,
 *   and its record stays (abandonedYear).
 * - Walls follow tribute and the catchment's insecurity (walls.ts, `walls`).
 * - City memory (`cityMemory`): a capital's rises with its state's power over
 *   ~memoryYears and sets the state's reach (hinterland.ts). Every city also
 *   learns from stronger ones, slower with distance; memory never falls.
 *
 * Tribute is surplus that nothing else uses (S = sigma Y, the set-aside), so
 * rural people are untouched. Cities alone affect no other rule; with walls
 * on, walls raise the bars in Rule 4.
 * Runs in the field pass after allegiance, fission and founding; polities in
 * id order, cities in id order.
 */
export function cities(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const s = ctx.state;
  const { owner, P, polities, cityAt, urban, catchment, walls, residents } = s;
  const c = FOOD_PER_PERSON;
  if (config.cityPersistence) moveCapitals(ctx, config, log);

  // Cities held by each polity.
  const held: number[][] = [];
  for (const city of s.cities) {
    city.tribute = 0;
    if (city.abandonedYear !== null) continue;
    city.holder = owner[city.cell];
    if (city.holder) (held[city.holder] ??= []).push(city.id);
    if (city.holder && city.kingChance !== undefined) delete city.kingChance; // it has known a king
  }

  const cellsHeld = new Int32Array(polities.length + 1);
  for (let i = 0; i < owner.length; i++) cellsHeld[owner[i]]++;

  catchment.fill(0);
  const fed: Dest[] = [];
  for (const p of polities) {
    if (p.deathYear !== null) continue;
    const { dests, seatCells } = collectTribute(ctx, config, p, held[p.id] ?? [], cellsHeld[p.id]);

    // Nucleation: the share of commuting farmers living in town follows the catchment's insecurity now.
    // Without walls nobody moves into town (Jack, Oct 21), even where devastation keeps insecurity tracked.
    for (const d of dests) {
      d.farmers = d.residents;
      d.residents *= config.walls ? nucleationShare(config, d.cells ? d.threat / d.cells : 0) : 0;
    }

    // A capital becomes a city once its tribute could feed cityFoundMin people.
    const seat = dests[0];
    if (!seat.cityId && seat.tribute / c >= config.cityFoundMin) {
      const city: City = { id: s.cities.length + 1, cell: p.center, foundedYear: s.year, foundedBy: p.id, holder: p.id, tribute: 0, abandonedYear: null };
      s.cities.push(city);
      cityAt[p.center] = city.id;
      seat.cityId = city.id;
      for (const u of seatCells) catchment[u] = city.id;
    }
    for (const d of dests) if (d.cityId) fed.push(d);
  }

  // Towns nobody rules: villages' offerings, splits and new towns.
  if (config.towns)
    for (const d of towns(ctx, config, log)) {
      d.farmers = d.residents;
      d.residents *= config.walls ? nucleationShare(config, d.cells ? d.threat / d.cells : 0) : 0;
      fed.push(d);
    }

  // Urban people relax toward T / c; walls follow tribute and insecurity.
  const relax = 1 - Math.exp(-URBAN_GROWTH * config.fieldInterval);
  // Farmers move into town at once when war comes, and leave at once when it passes.
  residents.fill(0);
  const byCity = new Map<number, Dest>();
  for (const d of fed) byCity.set(d.cityId, d);
  for (const city of s.cities) {
    if (city.abandonedYear !== null) continue;
    const d = byCity.get(city.id);
    if (!d && config.towns && !city.holder) continue; // a town founded this pass gathers from the next
    city.tribute = d?.tribute ?? 0;
    const target = (city.tribute * (config.tolls ? 1 - config.tradeShare : 1)) / c; // what it doesn't spend on goods
    urban[city.cell] += (target - urban[city.cell]) * relax;
    if (config.cityMemory) {
      const G = city.memory ?? 0;
      const holder = city.holder ? polities[city.holder - 1] : null;
      // Memory only rises: from its own state's power, and from stronger cities, slower with distance.
      // A town nobody rules learns from its own size, by the same measure.
      const strength = holder ? (holder.center === city.cell ? holder.power : 0) : config.towns ? city.tribute : 0;
      const own = strength > 0 ? Math.min(holder ? 1 : TOWN_MEMORY_MAX, strength / config.memoryFullPower) - G : 0;
      city.memory = G + Math.max(own, memoryPull(ctx, config, city.cell, G), 0) * (1 - Math.exp(-config.fieldInterval / config.memoryYears));
    }
    residents[city.cell] = d?.residents ?? 0;
    // A city that has shrunk below cityAbandonMin and can't grow back is abandoned: its people farm again.
    const least = config.towns && !city.holder ? TOWN_ABANDON_MIN : config.cityAbandonMin;
    if (citySize(s, city.cell) < least && target < least) {
      residents[city.cell] = 0;
      P[city.cell] += urban[city.cell];
      urban[city.cell] = 0;
      walls[city.cell] = 0;
      cityAt[city.cell] = 0;
      city.abandonedYear = s.year;
      city.holder = 0;
      continue;
    }
    if (config.walls) buildWalls(ctx, config, city, d && d.cells ? d.threat / d.cells : 0);
  }
  for (let i = 0; i < catchment.length; i++) if (catchment[i] && cityAt[s.cities[catchment[i] - 1].cell] === 0) catchment[i] = 0;
}

/** A city's size for gravity, capital moves and abandonment: its people, fed by tribute or farming nearby. */
export function citySize(s: SimContext["state"], cell: number): number {
  return s.urban[cell] + s.residents[cell];
}

import type { SimConfig } from "../config";
import type { City, SimContext } from "../state";
import { COST_UNIT_KM } from "./movement";
import { costSearch } from "./search";
import { cultureDistance } from "./culture";
import type { EventLog } from "../events";

/**
 * Cities (docs/cities-design.md): cities are where surplus goes.
 *
 * - A polity's capital is a tribute seat. It becomes a city once its tribute
 *   could feed cityFoundMin people. Cities never move.
 * - Tribute: each owned cell sends its positive surplus to one of its owner's
 *   cities (or seat), chosen by gravity: the one maximizing
 *   size^cityAttraction exp(-d / lambda), d the travel cost over the movement
 *   graph (the same search as power projection, only through its own land and
 *   rivers). It arrives as S+ exp(-d / lambda), with the same administrative
 *   reach lambda as power. Big cities draw land a small town is nearer to, so
 *   small towns starve: cumulative advantage, the usual route to Zipf-like
 *   city sizes.
 * - Every other city of a polity sends a share capitalShare of its tribute on
 *   to the capital, again decayed by exp(-d / lambda) over the distance
 *   between them: provincial cities can rival the capital, but surplus drifts
 *   toward it.
 * - Urban people approach what tribute feeds, U* = T / c, at rate urbanGrowth:
 *   dU = r_U (T - c U) / c, integrated exactly over the field interval. A
 *   city whose holder died, or that lost its hinterland, empties at that rate.
 * - Nucleation (step 5, `nucleation`): a share
 *   nucleationMax x min(1, I / nucleationInsecurity) of the farmers within
 *   commuteKm of a city live in it, I being the mean insecurity of its
 *   catchment now. Farmers move in when war is near and drift out when peace
 *   returns, even if old walls still stand. They
 *   still farm (and count in P), but they make the city big: the hypothesis
 *   that insecurity drives urbanization (contested Sumer vs secure Egypt).
 * - A city below cityAbandonMin people whose tribute can't feed that many
 *   either is abandoned: its people rejoin the cell's farmers, its walls go,
 *   and its record stays (abandonedYear).
 *
 * - Walls (step 2, `walls`): dW = g_W (1 - W) min(1, T / T_wall) I - delta_W W,
 *   where I is the mean insecurity of the city's catchment (with wallThreat;
 *   else 1): walls go up where there is war, and a city deep inside a
 *   secure realm lets them decay (half-life ~350 years). Walls raise the conquest bar
 *   (allegiance.ts).
 *
 * Tribute is surplus that nothing else uses (S = sigma Y, the set-aside), so
 * rural people are untouched. Cities alone affect no other rule; with walls
 * on, city people count in the city's resistance and walls in Rule 4.
 * Runs in the field pass after allegiance, fission and founding; polities in
 * id order, cities in id order.
 */

/** Insecurity averages losses over about this many years. */
export const INSECURITY_YEARS = 50;

/**
 * Insecurity: per cell, a moving average over ~INSECURITY_YEARS of "this cell
 * or a neighbour was lost by its owner this pass" (conquered or revolted;
 * claiming empty land doesn't count). Compares owners now with owners when
 * this pass's fields were computed, so call after allegiance and fission.
 */
export function updateInsecurity(ctx: SimContext, config: SimConfig): void {
  const { grid } = ctx;
  const { owner, insecurity } = ctx.state;
  const before = ctx.scratch.ownerAtField;
  const n = owner.length;
  const lost = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (before[i] !== 0 && owner[i] !== before[i]) lost[i] = 1;
  const keep = Math.exp(-config.fieldInterval / INSECURITY_YEARS);
  for (let i = 0; i < n; i++) {
    let hit = lost[i];
    for (let d = 0; d < 6 && !hit; d++) {
      const j = grid.neighbors[i * 6 + d];
      if (j >= 0 && lost[j]) hit = 1;
    }
    insecurity[i] = insecurity[i] * keep + hit * (1 - keep);
  }
}

/** Tribute from cells costlier than lambda * ln(1000) away is < 0.1% of their surplus: cut off there. */
const REACH_CUTOFF = Math.log(1000);

/** A tribute destination in one polity's search: a city, or (cityId 0) a capital that isn't a city yet. */
interface Dest {
  cityId: number;
  cell: number;
  tribute: number;
  threat: number;
  cells: number;
  /** Farmers living in it (nucleation) */
  residents: number;
}

export function cities(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const s = ctx.state;
  const { owner, S, P, polities, cityAt, urban, catchment, walls, insecurity, residents } = s;
  const commute = config.commuteKm / COST_UNIT_KM;
  const lambda = config.adminReachKm / COST_UNIT_KM;
  const c = config.foodPerPerson;
  const { label } = ctx.scratch;
  if (config.cityPersistence) moveCapitals(ctx, config, log);

  // Cities held by each polity.
  const held: number[][] = [];
  for (const city of s.cities) {
    city.tribute = 0;
    if (city.abandonedYear !== null) continue;
    city.holder = owner[city.cell];
    if (city.holder) (held[city.holder] ??= []).push(city.id);
  }

  catchment.fill(0);
  const fed: Dest[] = [];
  for (const p of polities) {
    if (p.deathYear !== null) continue;
    const k = p.id;
    // The capital comes first (a seat even before it is a city), then the other cities it holds.
    const capitalCity = cityAt[p.center];
    const dests: Dest[] = [{ cityId: capitalCity, cell: p.center, tribute: 0, threat: 0, cells: 0, residents: 0 }];
    for (const id of held[k] ?? []) if (id !== capitalCity) dests.push({ cityId: id, cell: s.cities[id - 1].cell, tribute: 0, threat: 0, cells: 0, residents: 0 });

    // Gravity: a cell pays the destination maximizing size^alpha exp(-d / lambda), i.e. minimizing
    // d + lambda alpha ln(sizeMax / size). Sizes are floored at cityAbandonMin, so a seat or a new city
    // still draws its own surroundings.
    const size = dests.map((d) => Math.max(config.cityAbandonMin, d.cityId ? citySize(s, d.cell) : 0));
    const lnMax = Math.log(Math.max(...size));
    const offset = size.map((z) => lambda * config.cityAttraction * (lnMax - Math.log(z)));
    const seatCells: number[] = [];
    costSearch(
      ctx,
      config,
      k,
      dests.map((d) => d.cell),
      Math.max(...offset) + lambda * REACH_CUTOFF,
      (u, dist) => {
        if (owner[u] !== k) return;
        const i = label[u];
        const dest = dests[i];
        if (dest.cityId) catchment[u] = dest.cityId;
        else seatCells.push(u);
        dest.threat += insecurity[u];
        dest.cells++;
        const d = dist - offset[i];
        if (S[u] > 0) dest.tribute += S[u] * Math.exp(-d / lambda);
        // Nucleation: farmers within a commute may live in the city (share set below, once the catchment's insecurity is known).
        if (config.nucleation && d <= commute) dest.residents += P[u];
      },
      { label, sourceLabels: dests.map((_, i) => i), sourceDist: offset, ownedOnly: true },
    );

    // The capital's cut of every other city's tribute, decayed over the distance between them.
    if (dests.length > 1) {
      const distTo = new Map<number, number>();
      costSearch(
        ctx,
        config,
        k,
        [p.center],
        lambda * REACH_CUTOFF,
        (u, d) => {
          if (cityAt[u] && owner[u] === k) distTo.set(cityAt[u], d);
        },
        { ownedOnly: true },
      );
      for (let i = 1; i < dests.length; i++) {
        const cut = config.capitalShare * dests[i].tribute;
        dests[i].tribute -= cut;
        const d = distTo.get(dests[i].cityId);
        if (d !== undefined) dests[0].tribute += cut * Math.exp(-d / lambda);
      }
    }

    // Nucleation: the share of commuting farmers living in town follows the catchment's insecurity now.
    for (const d of dests) {
      const insecure = d.cells ? d.threat / d.cells : 0;
      d.residents *= config.nucleationMax * Math.min(1, insecure / config.nucleationInsecurity);
    }

    // A capital becomes a city once its tribute could feed cityFoundMin people.
    const seat = dests[0];
    if (!seat.cityId && seat.tribute / c >= config.cityFoundMin) {
      const city: City = { id: s.cities.length + 1, cell: p.center, foundedYear: s.year, foundedBy: k, holder: k, tribute: 0, abandonedYear: null };
      s.cities.push(city);
      cityAt[p.center] = city.id;
      seat.cityId = city.id;
      for (const u of seatCells) catchment[u] = city.id;
    }
    for (const d of dests) if (d.cityId) fed.push(d);
  }

  // Urban people relax toward T / c; walls follow tribute and insecurity.
  const relax = 1 - Math.exp(-config.urbanGrowth * config.fieldInterval);
  const N = config.fieldInterval;
  residents.fill(0);
  const byCity = new Map<number, Dest>();
  for (const d of fed) byCity.set(d.cityId, d);
  for (const city of s.cities) {
    if (city.abandonedYear !== null) continue;
    const d = byCity.get(city.id);
    city.tribute = d?.tribute ?? 0;
    const target = city.tribute / c;
    urban[city.cell] += (target - urban[city.cell]) * relax;
    residents[city.cell] = d?.residents ?? 0;
    // A city that has shrunk below cityAbandonMin and can't grow back is abandoned: its people farm again.
    if (citySize(s, city.cell) < config.cityAbandonMin && target < config.cityAbandonMin) {
      residents[city.cell] = 0;
      P[city.cell] += urban[city.cell];
      urban[city.cell] = 0;
      walls[city.cell] = 0;
      cityAt[city.cell] = 0;
      city.abandonedYear = s.year;
      city.holder = 0;
      continue;
    }
    if (!config.walls) continue;
    // Walls: dW = a (1 - W) - delta_W W with a = g_W min(1, T / T_wall) I, integrated exactly over N years.
    const threatened = config.wallThreat ? (d && d.cells ? d.threat / d.cells : 0) : 1;
    const a = config.wallBuild * Math.min(1, city.tribute / config.wallTribute) * threatened;
    const rate = a + config.wallDecay;
    if (rate > 0) walls[city.cell] += (a / rate - walls[city.cell]) * (1 - Math.exp(-rate * N));
  }
  for (let i = 0; i < catchment.length; i++) if (catchment[i] && cityAt[s.cities[catchment[i] - 1].cell] === 0) catchment[i] = 0;
}

/** A capital moves to a city at least this many times its size, even within one culture (against flip-flopping). */
const CAPITAL_MOVE_MARGIN = 1.25;

/**
 * Cities outlive states (step 4): a polity moves its capital to a bigger city
 * it holds if that city is more than m(d) times the capital's size, where d
 * is the cultural distance between the two and
 *   m(d) = 1.25 + (capitalMoveForeign - 1.25) min(1, d / cultureFrontierDist).
 * A city of its own culture only has to be bigger; a fully foreign one must
 * be capitalMoveForeign (10) times bigger. A capital that isn't a city yet
 * counts as cityAbandonMin people. No asabiyya penalty: the move is chosen.
 * Assimilation then pulls the realm toward the new capital's culture.
 */
function moveCapitals(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const s = ctx.state;
  const { owner, urban, cityAt, culture, polities } = s;
  const best: number[] = [];
  for (const city of s.cities) {
    const k = owner[city.cell];
    if (city.abandonedYear !== null || k === 0 || urban[city.cell] < config.cityFoundMin) continue;
    const p = polities[k - 1];
    if (city.cell === p.center) continue;
    const capSize = Math.max(config.cityAbandonMin, cityAt[p.center] ? citySize(s, p.center) : 0);
    const x = Math.min(1, cultureDistance(culture, city.cell, p.center) / config.cultureFrontierDist);
    const m = CAPITAL_MOVE_MARGIN + (config.capitalMoveForeign - CAPITAL_MOVE_MARGIN) * x;
    if (citySize(s, city.cell) <= m * capSize) continue;
    if (best[k] === undefined || citySize(s, city.cell) > citySize(s, best[k])) best[k] = city.cell;
  }
  for (const p of polities) {
    const to = best[p.id];
    if (p.deathYear !== null || to === undefined) continue;
    log.emit({ year: s.year, type: "centerMoved", polity: p.id, from: p.center, to });
    p.center = to;
  }
}

/** A city's size for gravity, capital moves and abandonment: its people, fed by tribute or farming nearby. */
export function citySize(s: SimContext["state"], cell: number): number {
  return s.urban[cell] + s.residents[cell];
}

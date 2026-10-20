import type { SimConfig } from "../config";
import type { City, SimContext } from "../state";
import { COST_UNIT_KM } from "./movement";
import { costSearch } from "./search";

/**
 * Cities, step 1 of docs/cities-design.md: cities are where surplus goes.
 *
 * - Every living polity's capital is a city; a capital on a cell without
 *   one founds a city there. Cities never move and are never deleted.
 * - Tribute: each owned cell sends its positive surplus to the nearest city
 *   its owner holds (by travel cost over the movement graph, the same search
 *   as power projection, but only through its own land and rivers), arriving
 *   as S+ exp(-d / lambda) with the same administrative reach lambda as power.
 * - Every other city of a polity sends a share capitalShare of its tribute on
 *   to the capital, again decayed by exp(-d / lambda) over the distance
 *   between them: provincial cities can rival the capital, but surplus drifts
 *   toward it.
 * - Urban people approach what tribute feeds, U* = T / c, at rate urbanGrowth:
 *   dU = r_U (T - c U) / c, integrated exactly over the field interval. A
 *   city whose holder died, or that lost its hinterland, empties at that rate.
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

export function cities(ctx: SimContext, config: SimConfig): void {
  const s = ctx.state;
  const { owner, S, polities, cityAt, urban, catchment } = s;
  const lambda = config.adminReachKm / COST_UNIT_KM;
  const dMax = lambda * REACH_CUTOFF;

  // Capitals are cities.
  for (const p of polities) {
    if (p.deathYear !== null || cityAt[p.center] !== 0) continue;
    const city: City = { id: s.cities.length + 1, cell: p.center, foundedYear: s.year, foundedBy: p.id, holder: p.id, tribute: 0 };
    s.cities.push(city);
    cityAt[p.center] = city.id;
  }

  // Cities held by each polity (capital first, then by id).
  const held: number[][] = [];
  for (const c of s.cities) {
    c.holder = owner[c.cell];
    c.tribute = 0;
    if (c.holder === 0) continue;
    (held[c.holder] ??= []).push(c.id);
  }

  catchment.fill(0);
  const { label } = ctx.scratch;
  const tribute = new Float64Array(s.cities.length + 1);
  const threat = new Float64Array(s.cities.length + 1);
  const cells = new Int32Array(s.cities.length + 1);
  const { insecurity } = s;
  for (const p of polities) {
    const list = held[p.id];
    if (p.deathYear !== null || !list) continue;
    const k = p.id;
    const capital = cityAt[p.center];
    const ids = [capital, ...list.filter((c) => c !== capital)];
    const sources = ids.map((c) => s.cities[c - 1].cell);
    costSearch(
      ctx,
      config,
      k,
      sources,
      dMax,
      (u, d) => {
        if (owner[u] !== k) return;
        catchment[u] = label[u];
        threat[label[u]] += insecurity[u];
        cells[label[u]]++;
        if (S[u] > 0) tribute[label[u]] += S[u] * Math.exp(-d / lambda);
      },
      label,
      ids,
      true,
    );
    if (ids.length < 2) continue;
    // The capital's cut, over the distance from the capital to each city.
    const distTo = new Map<number, number>();
    costSearch(
      ctx,
      config,
      k,
      [p.center],
      dMax,
      (u, d) => {
        if (cityAt[u] && owner[u] === k) distTo.set(cityAt[u], d);
      },
      undefined,
      undefined,
      true,
    );
    for (const c of ids) {
      if (c === capital) continue;
      const cut = config.capitalShare * tribute[c];
      tribute[c] -= cut;
      const d = distTo.get(c);
      if (d !== undefined) tribute[capital] += cut * Math.exp(-d / lambda);
    }
  }

  // Urban people relax toward T / c.
  const relax = 1 - Math.exp(-config.urbanGrowth * config.fieldInterval);
  const N = config.fieldInterval;
  const { walls } = s;
  for (const c of s.cities) {
    c.tribute = tribute[c.id];
    const target = c.tribute / config.foodPerPerson;
    urban[c.cell] += (target - urban[c.cell]) * relax;
    if (!config.walls) continue;
    // Walls: dW = a (1 - W) - delta_W W with a = g_W min(1, T / T_wall), integrated exactly over N years.
    const threatened = config.wallThreat ? (cells[c.id] ? threat[c.id] / cells[c.id] : 0) : 1;
    const a = config.wallBuild * Math.min(1, c.tribute / config.wallTribute) * threatened;
    const rate = a + config.wallDecay;
    if (rate > 0) walls[c.cell] += (a / rate - walls[c.cell]) * (1 - Math.exp(-rate * N));
  }
}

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
 * Tribute is surplus that nothing else uses (S = sigma Y, the set-aside), so
 * rural people are untouched, and in this step urban people affect no other
 * rule: with cities on or off, P, A and owners are bit-identical.
 * Runs in the field pass after allegiance, fission and founding; polities in
 * id order, cities in id order.
 */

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
  for (const p of polities) {
    const list = held[p.id];
    if (p.deathYear !== null || !list) continue;
    const k = p.id;
    const capital = cityAt[p.center];
    const ids = [capital, ...list.filter((c) => c !== capital)];
    const cells = ids.map((c) => s.cities[c - 1].cell);
    costSearch(
      ctx,
      config,
      k,
      cells,
      dMax,
      (u, d) => {
        if (owner[u] !== k) return;
        catchment[u] = label[u];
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
  for (const c of s.cities) {
    c.tribute = tribute[c.id];
    const target = c.tribute / config.foodPerPerson;
    urban[c.cell] += (target - urban[c.cell]) * relax;
  }
}

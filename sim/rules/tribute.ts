import type { SimConfig } from "../config";
import type { Polity, SimContext } from "../state";
import { citySize } from "./cities";
import { capacityPerLabor, pressureShare } from "./production";
import { COST_UNIT_KM } from "./movement";
import { costSearch } from "./search";
import { CAPITAL_SHARE } from "../constants";

/**
 * Tribute (docs/cities-design.md): where a polity's surplus goes.
 *
 * - Each owned cell sends its positive surplus to one of its owner's cities
 *   (or seat), chosen by gravity: the one maximizing
 *   size^cityAttraction exp(-d / lambda), d the travel cost over the movement
 *   graph (the same search as power projection, only through its own land and
 *   rivers). It arrives as S+ exp(-d / lambda), with the same administrative
 *   reach lambda as power. Big cities draw land a small town is nearer to, so
 *   small towns starve: cumulative advantage, the usual route to Zipf-like
 *   city sizes.
 * - With `foodHaul`, lambda here is haulKm: grain's hauling distance, not the
 *   reach of orders, so gravity and the capital's cut work over it too.
 * - Every other city of a polity sends a share CAPITAL_SHARE of its tribute on
 *   to the capital, again decayed by exp(-d / lambda) over the distance
 *   between them: provincial cities can rival the capital, but surplus drifts
 *   toward it.
 */

/** Tribute from cells costlier than lambda * ln(1000) away is < 0.1% of their surplus: cut off there. */
const REACH_CUTOFF = Math.log(1000);

/** A tribute destination in one polity's search: a city, or (cityId 0) a capital that isn't a city yet. */
export interface Dest {
  cityId: number;
  cell: number;
  tribute: number;
  /** Sum of insecurity over its catchment cells */
  threat: number;
  cells: number;
  /** Farmers within a commute of it; nucleation.ts turns this into the share living in it */
  residents: number;
  /** Farmers within a commute (before nucleation's share) */
  farmers: number;
}

/**
 * Collects polity p's tribute into its capital (dests[0], a seat even before
 * it is a city) and the other cities it holds (`heldCities`, ids). Sets
 * `catchment` for cells paying a city; cells paying a seat that isn't a city
 * yet are returned in seatCells. `cellsHeld` is how many cells p owns: the
 * searches read only those, so they stop once all are settled (an exact shortcut).
 */
export function collectTribute(ctx: SimContext, config: SimConfig, p: Polity, heldCities: number[], cellsHeld: number): { dests: Dest[]; seatCells: number[] } {
  const s = ctx.state;
  const { owner, S, P, cityAt, catchment, insecurity } = s;
  const commute = config.commuteKm / COST_UNIT_KM;
  // Grain travels its own distance (foodHaul); otherwise as far as orders do.
  const lambda = (config.foodHaul ? config.haulKm : config.adminReachKm) / COST_UNIT_KM;
  const { label } = ctx.scratch;
  const x = capacityPerLabor(config);
  const { L } = ctx.statics;
  const k = p.id;
  const capitalCity = cityAt[p.center];
  const dests: Dest[] = [{ cityId: capitalCity, cell: p.center, tribute: 0, threat: 0, cells: 0, residents: 0, farmers: 0 }];
  for (const id of heldCities) if (id !== capitalCity) dests.push({ cityId: id, cell: s.cities[id - 1].cell, tribute: 0, threat: 0, cells: 0, residents: 0, farmers: 0 });

  // Gravity: a cell pays the destination maximizing size^alpha exp(-d / lambda), i.e. minimizing
  // d + lambda alpha ln(sizeMax / size). Sizes are floored at cityAbandonMin, so a seat or a new city
  // still draws its own surroundings.
  const size = dests.map((d) => Math.max(config.cityAbandonMin, d.cityId ? citySize(s, d.cell) : 0));
  const lnMax = Math.log(Math.max(...size));
  const offset = size.map((z) => lambda * config.cityAttraction * (lnMax - Math.log(z)));
  const seatCells: number[] = [];
  let left = cellsHeld;
  costSearch(
    ctx,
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
      if (S[u] > 0) dest.tribute += S[u] * pressureShare(config, x, P[u], L[u]) * Math.exp(-d / lambda);
      // Nucleation: farmers within a commute may live in the city (share set by nucleation.ts).
      if (config.nucleation && d <= commute) dest.residents += P[u];
      return --left === 0;
    },
    { label, sourceLabels: dests.map((_, i) => i), sourceDist: offset, ownedOnly: true },
  );

  // The capital's cut of every other city's tribute, decayed over the distance between them.
  if (dests.length > 1) {
    const distTo = new Map<number, number>();
    let toFind = dests.length - (capitalCity ? 0 : 1);
    costSearch(
      ctx,
      k,
      [p.center],
      lambda * REACH_CUTOFF,
      (u, d) => {
        if (!cityAt[u] || owner[u] !== k) return;
        distTo.set(cityAt[u], d);
        return --toFind === 0;
      },
      { ownedOnly: true },
    );
    for (let i = 1; i < dests.length; i++) {
      const cut = CAPITAL_SHARE * dests[i].tribute;
      dests[i].tribute -= cut;
      const d = distTo.get(dests[i].cityId);
      if (d !== undefined) dests[0].tribute += cut * Math.exp(-d / lambda);
    }
  }
  return { dests, seatCells };
}

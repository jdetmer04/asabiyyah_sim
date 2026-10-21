import type { SimContext } from "./state";

/** Whole-map numbers for the time-series plots. */
export interface SimStats {
  year: number;
  totalPopulation: number;
  /** Share of people living in cells with any river (irrigation) access */
  riverShare: number;
  /** Living polities */
  polityCount: number;
  /** Largest polity's share of total population */
  largestShare: number;
  /** Population-weighted mean asabiyya over owned cells */
  meanAsabiyya: number;
  /** People living in cities: fed by tribute (not counted in totalPopulation) plus farmers living in town (counted there) */
  urbanPopulation: number;
  /** Urban people as a share of all people */
  urbanShare: number;
  /** Biggest city's population */
  largestCity: number;
}

export function computeStats(ctx: SimContext): SimStats {
  const { P, owner, polities } = ctx.state;
  const { riverAccess } = ctx.statics;
  const { A } = ctx.state;
  const polityPop = new Float64Array(polities.length + 1);
  let total = 0;
  let river = 0;
  let ownedPop = 0;
  let ownedA = 0;
  for (let i = 0; i < P.length; i++) {
    total += P[i];
    if (riverAccess[i] > 0) river += P[i];
    polityPop[owner[i]] += P[i];
    if (owner[i]) {
      ownedPop += P[i];
      ownedA += P[i] * A[i];
    }
  }
  let urban = 0;
  let fed = 0;
  let largestCity = 0;
  for (const c of ctx.state.cities) {
    if (c.abandonedYear !== null) continue;
    const u = ctx.state.urban[c.cell] + ctx.state.residents[c.cell];
    fed += ctx.state.urban[c.cell];
    urban += u;
    largestCity = Math.max(largestCity, u);
  }
  let largest = 0;
  for (let k = 1; k < polityPop.length; k++) largest = Math.max(largest, polityPop[k]);
  return {
    year: ctx.state.year,
    totalPopulation: total,
    riverShare: total > 0 ? river / total : 0,
    polityCount: polities.filter((p) => p.deathYear === null).length,
    largestShare: total > 0 ? largest / total : 0,
    meanAsabiyya: ownedPop > 0 ? ownedA / ownedPop : 0,
    urbanPopulation: urban,
    urbanShare: total + fed > 0 ? urban / (total + fed) : 0,
    largestCity,
  };
}

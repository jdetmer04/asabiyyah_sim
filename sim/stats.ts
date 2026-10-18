import type { SimContext } from "./state";

/** Whole-map numbers for the time-series plots. */
export interface SimStats {
  year: number;
  totalPopulation: number;
  /** Share of people living in cells with any river (irrigation) access */
  riverShare: number;
}

export function computeStats(ctx: SimContext): SimStats {
  const { P } = ctx.state;
  const { riverAccess } = ctx.statics;
  let total = 0;
  let river = 0;
  for (let i = 0; i < P.length; i++) {
    total += P[i];
    if (riverAccess[i] > 0) river += P[i];
  }
  return { year: ctx.state.year, totalPopulation: total, riverShare: total > 0 ? river / total : 0 };
}

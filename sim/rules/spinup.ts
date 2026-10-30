import type { SimConfig } from "../config";
import type { SimContext } from "../state";
import { FOOD_PER_PERSON, SPIN_UP_YEARS } from "../constants";
import { herders, switching } from "./herders";
import { growth, migration } from "./population";
import { capacityPerLabor, capacityRoot, production } from "./production";

/**
 * Demographic spin-up (docs/urbanization-design.md, section 5): start at the
 * equilibrium of the year-0 land instead of at initialPopFraction of it.
 *   Farmers: P = K = x* L, Rule 2's equilibrium without harvests (u = 1 - sigma
 *   everywhere, so nobody migrates).
 *   Herders: their equilibrium on the pasture fields leave at P = K,
 *   G = Gmax (1 - pastureFarmShare fieldRoom): H = x_h Lh with
 *   1 - e^(-x_h) = (k / rho) x_h, rho = G / Gmax, k as capacityPerLabor's.
 * Then SPIN_UP_YEARS of Rules 1-2, herders and switching with average
 * weather (harvests at 1, no Rng draws, so the weather series still starts at
 * year 0), no raids, no devastation, no outsider identity for herders who settle, no asabiyya and no field pass: politics
 * starts from nothing at year 0, as without the spin-up. The year stays 0.
 */
export function spinUp(ctx: SimContext, config: SimConfig): void {
  const { P } = ctx.state;
  const { L } = ctx.statics;
  const x = capacityPerLabor(config);
  for (let i = 0; i < P.length; i++) P[i] = x * L[i];
  const ps = config.pastoralists ? ctx.statics.pasture : undefined;
  if (ps) {
    const k = (FOOD_PER_PERSON * config.laborPerFood) / (1 - config.setAsideShare);
    const H = new Float32Array(P.length);
    for (let i = 0; i < P.length; i++) {
      if (ps.Gmax[i] <= 0) continue;
      const rho = L[i] > 0 && ctx.statics.Ymax[i] > 0 ? 1 - config.pastureFarmShare * ps.fieldRoom[i] : 1;
      H[i] = rho > 0 ? capacityRoot(k / rho) * ps.Lh[i] : 0;
    }
    ctx.state.herders = H;
  }
  const calm: SimConfig = { ...config, harvests: false, devastation: false, raids: false, takeovers: false };
  for (let y = 0; y < SPIN_UP_YEARS; y++) {
    production(ctx, calm);
    growth(ctx, calm);
    migration(ctx, calm);
    if (ps) herders(ctx, calm);
    if (ps && calm.switching) switching(ctx, calm);
  }
}

import type { SimConfig } from "../config";
import type { SimContext } from "../state";
import { output } from "./production";

/**
 * Rule 2, growth: dP = r (Y (1 - sigma) - c P) / c.
 * A fixed share sigma of output (granaries, temples, elites) never turns into
 * population growth, so at equilibrium S = Y - cP = sigma Y > 0: there is
 * always a surplus for polities to extract (Rules 3-5). With sigma = 0 this
 * is the spec's original dP = r S / c, under which S -> 0 everywhere.
 * Logistic toward carrying capacity; P can't go negative (dP >= -r P).
 */
export function growth(ctx: SimContext, config: SimConfig): void {
  const { P } = ctx.state;
  const Y = ctx.scratch.Y;
  const k = config.growthRate / config.foodPerPerson;
  const keep = 1 - config.setAsideShare;
  const c = config.foodPerPerson;
  for (let i = 0; i < P.length; i++) {
    P[i] = Math.max(0, P[i] + k * (Y[i] * keep - c * P[i]));
  }
}

/**
 * Rule 2, migration down pressure gradients:
 *   u_i = c P_i / (Y_i + eps)
 *   flux i->j = m * max(0, u_i - u_j) * P_i / crossCost_ij
 * A cell's total outflow is capped at maxOutflowFraction of its people.
 * Flows are summed into a scratch buffer and applied at once, so cell order
 * doesn't matter.
 */
export function migration(ctx: SimContext, config: SimConfig): void {
  const { grid, map } = ctx;
  const { Ymax, L, crossCost } = ctx.statics;
  const { P } = ctx.state;
  const { u, dP } = ctx.scratch;
  const c = config.foodPerPerson;
  const eps = 1e-3;
  const n = P.length;

  // Empty cells (all sea, most desert) have u = 0; skip their output's exp.
  for (let i = 0; i < n; i++) u[i] = P[i] > 0 ? (c * P[i]) / (output(Ymax[i], L[i], P[i]) + eps) : 0;
  dP.fill(0);

  const out = new Float64Array(6);
  for (let i = 0; i < n; i++) {
    if (P[i] <= 0 || !map.land[i]) continue;
    let total = 0;
    for (let d = 0; d < 6; d++) {
      out[d] = 0;
      const j = grid.neighbors[i * 6 + d];
      if (j < 0) continue;
      const cost = crossCost[grid.edgeOf[i * 6 + d]];
      const diff = u[i] - u[j];
      if (diff <= 0 || !Number.isFinite(cost)) continue;
      out[d] = (config.migrationRate * diff * P[i]) / cost;
      total += out[d];
    }
    if (total <= 0) continue;
    const scale = Math.min(1, (config.maxOutflowFraction * P[i]) / total);
    for (let d = 0; d < 6; d++) {
      if (out[d] <= 0) continue;
      const f = out[d] * scale;
      dP[i] -= f;
      dP[grid.neighbors[i * 6 + d]] += f;
    }
  }

  for (let i = 0; i < n; i++) P[i] = Math.max(0, P[i] + dP[i]);
}

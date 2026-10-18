import type { SimConfig } from "../config";
import type { SimContext } from "../state";
import { output } from "./production";

/**
 * Rule 2, growth: dP = r S / c. Since S = Y - cP with Y <= Ymax, this is
 * logistic growth toward carrying capacity, and P can't go negative
 * (dP >= -r P for r <= 1).
 */
export function growth(ctx: SimContext, config: SimConfig): void {
  const { P, S } = ctx.state;
  const k = config.growthRate / config.foodPerPerson;
  for (let i = 0; i < P.length; i++) {
    P[i] = Math.max(0, P[i] + k * S[i]);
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

  for (let i = 0; i < n; i++) u[i] = (c * P[i]) / (output(Ymax[i], L[i], P[i]) + eps);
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

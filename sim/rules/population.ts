import type { SimConfig } from "../config";
import type { HexGrid } from "../grid";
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
  if (config.famine) return growthWithFamine(ctx, config);
  for (let i = 0; i < P.length; i++) {
    P[i] = Math.max(0, P[i] + k * (Y[i] * keep - c * P[i]));
  }
}

/** Famine's share over the last ~FAMINE_YEARS years (the overlay's moving sum). */
export const FAMINE_YEARS = 25;

/**
 * Growth plus famine (docs/shocks-design.md, F1): in a bad year people eat
 * the set-aside first (granaries, temple rations, seed grain); only a
 * shortfall beyond the whole harvest kills, and a share mu of the unfed die:
 *   dP_famine = -mu max(0, c P - Y) / c.
 * At carrying capacity famine starts when the harvest is 20% short (sigma);
 * at the surplus peak, 30% short. Records the losses for the overlay and
 * the famine events.
 */
function growthWithFamine(ctx: SimContext, config: SimConfig): void {
  const { P } = ctx.state;
  const Y = ctx.scratch.Y;
  const n = P.length;
  const k = config.growthRate / config.foodPerPerson;
  const keep = 1 - config.setAsideShare;
  const c = config.foodPerPerson;
  const mu = config.famineLethality;
  let fam = ctx.state.famine;
  if (!fam || fam.recent.length !== n) fam = ctx.state.famine = { recent: new Float32Array(n), sincePass: new Float32Array(n) };
  const { recent, sincePass } = fam;
  const fade = Math.exp(-1 / FAMINE_YEARS);
  for (let i = 0; i < n; i++) {
    const p = P[i];
    const short = c * p - Y[i];
    const dead = short > 0 ? Math.min(p, (mu * short) / c) : 0;
    P[i] = Math.max(0, p + k * (Y[i] * keep - c * p) - dead);
    if (dead > 0) {
      sincePass[i] += dead;
      recent[i] = recent[i] * fade + dead / p;
    } else if (recent[i] > 0) recent[i] *= fade;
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
  const { map } = ctx;
  const { Ymax, L } = ctx.statics;
  const { start, to, cost } = ctx.statics.migrationLinks;
  const { P } = ctx.state;
  const { u, dP } = ctx.scratch;
  const c = config.foodPerPerson;
  const m = config.migrationRate;
  const eps = 1e-3;
  const n = P.length;

  // Empty cells (all sea, most desert) have u = 0; skip their output's exp. With harvests, this year's.
  const harvest = config.harvests ? ctx.state.climate?.harvest : undefined;
  for (let i = 0; i < n; i++) u[i] = P[i] > 0 ? (c * P[i]) / ((harvest ? harvest[i] : 1) * output(Ymax[i], L[i], P[i]) + eps) : 0;
  dP.fill(0);

  const out = new Float64Array(6);
  for (let i = 0; i < n; i++) {
    if (P[i] <= 0 || !map.land[i]) continue;
    const q0 = start[i];
    const q1 = start[i + 1];
    let total = 0;
    for (let q = q0; q < q1; q++) {
      const diff = u[i] - u[to[q]];
      const f = diff > 0 ? (m * diff * P[i]) / cost[q] : 0;
      out[q - q0] = f;
      total += f;
    }
    if (total <= 0) continue;
    const scale = Math.min(1, (config.maxOutflowFraction * P[i]) / total);
    for (let q = q0; q < q1; q++) {
      if (out[q - q0] <= 0) continue;
      const f = out[q - q0] * scale;
      dP[i] -= f;
      dP[to[q]] += f;
    }
  }

  for (let i = 0; i < n; i++) P[i] = Math.max(0, P[i] + dP[i]);
}

/** Migration links: per cell, its neighbors with a finite crossing cost, in direction order (CSR: start, to, cost). */
export interface MigrationLinks {
  start: Int32Array;
  to: Int32Array;
  cost: Float32Array;
}

export function migrationLinks(grid: HexGrid, crossCost: Float32Array): MigrationLinks {
  const n = grid.cellCount;
  const start = new Int32Array(n + 1);
  const to: number[] = [];
  const cost: number[] = [];
  for (let i = 0; i < n; i++) {
    start[i] = to.length;
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbors[i * 6 + d];
      if (j < 0) continue;
      const k = crossCost[grid.edgeOf[i * 6 + d]];
      if (!Number.isFinite(k)) continue;
      to.push(j);
      cost.push(k);
    }
  }
  start[n] = to.length;
  return { start, to: Int32Array.from(to), cost: Float32Array.from(cost) };
}

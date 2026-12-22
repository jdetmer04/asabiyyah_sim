import type { SimConfig } from "../config";
import type { HexGrid } from "../grid";
import type { SimContext } from "../state";
import { output } from "./production";
import { FOOD_PER_PERSON, MAX_OUTFLOW_FRACTION } from "../constants";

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
  const k = config.growthRate / FOOD_PER_PERSON;
  const keep = 1 - config.setAsideShare;
  const c = FOOD_PER_PERSON;
  for (let i = 0; i < P.length; i++) {
    P[i] = Math.max(0, P[i] + k * (Y[i] * keep - c * P[i]));
  }
}

/**
 * Rule 2, migration down pressure gradients:
 *   u_i = c P_i / (Y_i + eps)
 *   flux i->j = m * max(0, u_i - u_j) * P_i / crossCost_ij
 * A cell's total outflow is capped at MAX_OUTFLOW_FRACTION of its people.
 * Flows are summed into a scratch buffer and applied at once, so cell order
 * doesn't matter.
 */
export function migration(ctx: SimContext, config: SimConfig): void {
  const { Ymax, L } = ctx.statics;
  const { P } = ctx.state;
  const { u } = ctx.scratch;
  const c = FOOD_PER_PERSON;
  const eps = 1e-3;
  const n = P.length;

  // Empty cells (all sea, most desert) have u = 0; skip their output's exp. With harvests, this year's.
  // With harvests or devastation, this year's Ymax scale (written by production).
  const scale = (config.harvests && ctx.state.climate) || config.devastation ? ctx.scratch.yieldScale : null;
  for (let i = 0; i < n; i++) u[i] = P[i] > 0 ? (c * P[i]) / ((scale ? scale[i] : 1) * output(Ymax[i], L[i], P[i]) + eps) : 0;
  migrate(ctx, P, config.migrationRate);
}

/**
 * Moves people (`pop`: farmers or herders) down the pressure gradient `ctx.scratch.u`, at rate `m`:
 * the flux and outflow cap of migration() above. With `enter` (herders: the cell's pasture), people
 * only move onto cells where `enter` is positive. Flows are summed into scratch.dP and applied at once.
 */
export function migrate(ctx: SimContext, pop: Float32Array, m: number, enter?: Float64Array): void {
  const { start, to, cost } = ctx.statics.migrationLinks;
  const { u, dP } = ctx.scratch;
  const n = pop.length;
  dP.fill(0);

  // Pressure as seen by those arriving: infinite where they may not enter, so nobody flows there.
  let uIn = u;
  if (enter) {
    uIn = ctx.scratch.uIn;
    for (let i = 0; i < n; i++) uIn[i] = enter[i] > 0 ? u[i] : Infinity;
  }
  // The links that carry people out of the cell, and how many.
  const out = new Float64Array(6);
  const goes = new Int32Array(6);
  for (let i = 0; i < n; i++) {
    if (pop[i] <= 0) continue; // sea cells have no links
    const ui = u[i];
    const pi = pop[i];
    const q0 = start[i];
    const q1 = start[i + 1];
    let total = 0;
    let k = 0;
    for (let q = q0; q < q1; q++) {
      const j = to[q];
      const diff = ui - uIn[j];
      if (diff > 0) {
        const f = (m * diff * pi) / cost[q];
        goes[k] = j;
        out[k++] = f;
        total += f;
      }
    }
    if (total <= 0) continue;
    const cap = (MAX_OUTFLOW_FRACTION * pi) / total;
    let left = dP[i];
    for (let q = 0; q < k; q++) {
      const f = cap < 1 ? out[q] * cap : out[q];
      left -= f;
      dP[goes[q]] += f;
    }
    dP[i] = left;
  }

  for (let i = 0; i < n; i++) pop[i] = Math.max(0, pop[i] + dP[i]);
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

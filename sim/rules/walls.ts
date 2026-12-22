import type { SimConfig } from "../config";
import type { City, SimContext } from "../state";

/**
 * Walls and insecurity (cities steps 2 and 5, docs/cities-design.md).
 *
 * - Insecurity: per cell, a moving average of whether it or a neighbour was
 *   lost by its owner in a field pass. Walls are built where it is high, and
 *   nucleation (nucleation.ts) draws farmers into town with it.
 * - Walls (`walls`): dW = g_W (1 - W) min(1, T / T_wall) I - delta_W W,
 *   where I is the mean insecurity of the city's catchment: walls go up where
 *   there is war, and a city deep inside a secure realm lets them decay
 *   (half-life ~350 years). Walls raise the conquest bar (allegiance.ts).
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
  // Raids (herders.ts) count as partly lost: raid / raidMax.
  const raid = config.pastoralists && config.raids ? ctx.state.raid : undefined;
  const rMax = Math.max(1e-9, config.raidMax);
  for (let i = 0; i < n; i++) {
    let hit: number = lost[i];
    if (raid && raid[i] > 0) hit = Math.max(hit, Math.min(1, raid[i] / rMax)); // shares from before raidMax was lowered can exceed it
    for (let d = 0; d < 6 && hit < 1; d++) {
      const j = grid.neighbors[i * 6 + d];
      if (j >= 0 && lost[j]) hit = 1;
    }
    insecurity[i] = insecurity[i] * keep + hit * (1 - keep);
  }
}

/**
 * Integrates a city's walls over one field interval: dW = a (1 - W) - delta_W W
 * with a = g_W min(1, T / T_wall) I, solved exactly over N years. `threat` is
 * the mean insecurity of its catchment.
 */
export function buildWalls(ctx: SimContext, config: SimConfig, city: City, threat: number): void {
  const { walls } = ctx.state;
  const a = config.wallBuild * Math.min(1, city.tribute / config.wallTribute) * threat;
  const rate = a + config.wallDecay;
  if (rate > 0) walls[city.cell] += (a / rate - walls[city.cell]) * (1 - Math.exp(-rate * config.fieldInterval));
}

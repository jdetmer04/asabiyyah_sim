import type { SimConfig } from "../config";
import type { SimContext } from "../state";
import { setCanalAccess } from "./climate";
import { capacityPerLabor, cellYield } from "./production";

/**
 * Canals as built capital (docs/urbanization-design.md, section 6). Static
 * riverAccess A becomes the ceiling of a stock a per cell, which Rule 1 reads
 * in its place (Ymax, L, the harvest's flood term, the pasture fields leave).
 * It starts at a0 = canalStart A everywhere (natural flood and levee
 * irrigation, which never silts away) and changes each field pass by
 *   da/dt = kappa (1 + gamma [owned]) u (A - a) - (delta0 (1 - u) + deltaI I)(a - a0),
 * u = min(1, P / K): labour on hand builds (faster where a state organizes
 * it), canals silt up where people leave (Adams' surveys) and are wrecked
 * where land keeps changing hands (insecurity I). K rises with a, so people
 * and canals ratchet up together (Boserup 1965).
 */
export function canals(ctx: SimContext, config: SimConfig): void {
  const { map, grid, statics } = ctx;
  const { riverAccess: A, access0, L } = statics;
  const s = ctx.state;
  let a = s.canals;
  if (!a || a.length !== A.length) {
    a = access0.slice();
    s.canals = a;
  }
  const x = capacityPerLabor(config);
  const dt = config.fieldInterval;
  const kappa = config.canalBuild;
  for (let i = 0; i < A.length; i++) {
    if (A[i] <= 0 || !map.land[i]) continue;
    const K = x * L[i];
    const u = K > 0 ? Math.min(1, s.P[i] / K) : 0;
    const build = kappa * (s.owner[i] ? 1 + config.canalStateBoost : 1) * u * (A[i] - a[i]);
    const decay = (config.canalSilt * (1 - u) + config.canalWreck * s.insecurity[i]) * (a[i] - access0[i]);
    a[i] = Math.min(A[i], Math.max(access0[i], a[i] + dt * (build - decay)));
  }
  applyCanals(ctx, config);
}

/** Writes the canal stock into Rule 1's statics (Ymax, L, harvest parts, pasture field room); after each update, a restore or a config change. */
export function applyCanals(ctx: SimContext, config: SimConfig): void {
  const a = ctx.state.canals;
  if (!config.canals || !a) return;
  const { map, grid, statics } = ctx;
  const { riverAccess: A, access0, Ymax, L } = statics;
  const ideal = config.yieldPerKm2 * (Math.sqrt(3) / 2) * map.hexKm * map.hexKm;
  for (let i = 0; i < A.length; i++) {
    if (A[i] <= 0 || !map.land[i]) continue;
    Ymax[i] = cellYield(map, grid, config, i, a[i]);
    L[i] = config.laborPerFood * Ymax[i];
    if (statics.climate) setCanalAccess(map, grid, config, statics.climate, i, a[i], access0[i], A[i]);
    if (statics.pasture) statics.pasture.fieldRoom[i] = Math.min(1, Ymax[i] / ideal);
  }
}

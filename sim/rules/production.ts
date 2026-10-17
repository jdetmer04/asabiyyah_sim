import type { SimConfig } from "../config";
import type { HexGrid } from "../grid";
import type { WorldMap } from "../map";
import type { DerivedStatics } from "../state";

/**
 * Rule 1, static part: each cell's maximum food output.
 *
 *   Ymax = yieldPerKm2 * area * ( f(rain) * g(slope) + beta * riverAccess )
 *
 * f ramps from 0 at rainMin to 1 at rainFull (rain-fed farming).
 * g falls off with slope: 1 / (1 + (slope / slopeScale)^2).
 * riverAccess is 0..1: cells touching a river edge get sqrt(flow / flowRef)
 * (capped at 1), which then spreads across flat land (canal irrigation),
 * multiplied by irrigationDecay per hex, up to irrigationReachKm.
 * L, the labor scale, is proportional to Ymax so carrying capacity is too.
 */
export function computeStatics(map: WorldMap, grid: HexGrid, config: SimConfig): DerivedStatics {
  const n = grid.cellCount;
  const Ymax = new Float32Array(n);
  const L = new Float32Array(n);
  const riverAccess = new Float32Array(n);

  // River access at the bank.
  for (let i = 0; i < n; i++) {
    if (!map.land[i]) continue;
    let flow = 0;
    for (let d = 0; d < 6; d++) {
      const e = grid.edgeOf[i * 6 + d];
      if (e >= 0) flow = Math.max(flow, map.riverFlow[e]);
    }
    if (flow > 0) riverAccess[i] = Math.min(1, Math.sqrt(flow / config.irrigationFlowRef));
  }

  // Spread across flat land, one hex per pass (Jacobi-style, so cell order doesn't matter).
  const steps = Math.round(config.irrigationReachKm / map.hexKm);
  const next = new Float32Array(n);
  for (let s = 0; s < steps; s++) {
    next.set(riverAccess);
    for (let i = 0; i < n; i++) {
      if (!map.land[i] || map.slope[i] > config.irrigationMaxSlope) continue;
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j >= 0) next[i] = Math.max(next[i], riverAccess[j] * config.irrigationDecay);
      }
    }
    riverAccess.set(next);
  }

  const areaKm2 = (Math.sqrt(3) / 2) * map.hexKm * map.hexKm;
  const rainSpan = Math.max(1e-6, config.rainFull - config.rainMin);
  for (let i = 0; i < n; i++) {
    if (!map.land[i]) continue;
    const f = Math.min(1, Math.max(0, (map.rainfall[i] - config.rainMin) / rainSpan));
    const g = 1 / (1 + (map.slope[i] / config.slopeScale) ** 2);
    Ymax[i] = config.yieldPerKm2 * areaKm2 * (f * g + config.irrigationBonus * riverAccess[i]);
    L[i] = config.laborPerFood * Ymax[i];
  }

  return { Ymax, L, riverAccess };
}

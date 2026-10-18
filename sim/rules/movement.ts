import type { SimConfig } from "../config";
import type { HexGrid } from "../grid";
import type { WorldMap } from "../map";

/**
 * Static per-edge crossing cost (>= 1), used by migration now and by the
 * power-projection Dijkstra in milestone 3:
 *
 *   crossCost = 1 + crossSlopeCost * meanSlope + riverCrossCost * min(1, sqrt(flow / riverCrossFlowRef))
 *
 * Infinity where either side is sea or off the map (no sea travel in v0).
 * Marsh will add to this once the map has a marsh layer.
 */
export function computeCrossCost(map: WorldMap, grid: HexGrid, config: SimConfig): Float32Array {
  const cost = new Float32Array(grid.edgeCount).fill(Infinity);
  for (let i = 0; i < grid.cellCount; i++) {
    for (let d = 0; d < 3; d++) {
      const j = grid.neighbors[i * 6 + d];
      if (j < 0 || !map.land[i] || !map.land[j]) continue;
      const e = i * 3 + d;
      const slope = (map.slope[i] + map.slope[j]) / 2;
      const river = Math.min(1, Math.sqrt(map.riverFlow[e] / config.riverCrossFlowRef));
      cost[e] = 1 + config.crossSlopeCost * slope + config.riverCrossCost * river;
    }
  }
  return cost;
}

import type { SimConfig } from "../config";
import { HEX_RADIUS, vertexCount, vertexId, type HexGrid } from "../grid";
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
  const { landCost, riverCost } = edgeCostParts(map, grid, config);
  const cost = new Float32Array(grid.edgeCount);
  for (let e = 0; e < cost.length; e++) cost[e] = landCost[e] + riverCost[e];
  return cost;
}

/** crossCost split into its terrain part and its river part (the part ownership can waive). */
function edgeCostParts(map: WorldMap, grid: HexGrid, config: SimConfig) {
  const landCost = new Float32Array(grid.edgeCount).fill(Infinity);
  const riverCost = new Float32Array(grid.edgeCount);
  for (let i = 0; i < grid.cellCount; i++) {
    for (let d = 0; d < 3; d++) {
      const j = grid.neighbors[i * 6 + d];
      if (j < 0 || !map.land[i] || !map.land[j]) continue;
      const e = i * 3 + d;
      landCost[e] = 1 + config.crossSlopeCost * ((map.slope[i] + map.slope[j]) / 2);
      riverCost[e] = config.riverCrossCost * Math.min(1, Math.sqrt(map.riverFlow[e] / config.riverCrossFlowRef));
    }
  }
  return { landCost, riverCost };
}

/**
 * The graph power projects over (Rule 3, "Movement costs"). Nodes are cells
 * (0..cellCount-1) and river vertices (cellCount + vertex id).
 *
 * - Cell to cell across an edge: landCost + riverCost, where riverCost is cut
 *   to ownedRiverFactor when the searching polity holds both banks.
 * - Cell to an adjacent river vertex (boarding) and back (alighting):
 *   riverBoardCost each way. Boarding + alighting is at least a full river
 *   crossing, so the network never becomes a free way across a contested river.
 * - Vertex to vertex along the river: per-edge travel cost, cheaper for
 *   bigger rivers; upstream costs riverUpstreamFactor times more.
 *
 * Cataract marks (from the paint tool) will cut vertices out of the network.
 */
export interface MoveGraph {
  landCost: Float32Array;
  riverCost: Float32Array;
  /** CSR: river vertex nodes (absolute ids) touching each cell */
  cellVertStart: Int32Array;
  cellVerts: Int32Array;
  /** CSR over vertex ids: cells touching each network vertex */
  vertCellStart: Int32Array;
  vertCells: Int32Array;
  /** Per vertex: downstream vertex on the network, or -1 */
  down: Int32Array;
  /** Per vertex: cost to travel to `down` */
  downCost: Float32Array;
  /** CSR over vertex ids: upstream network vertices */
  upStart: Int32Array;
  up: Int32Array;
  boardCost: number;
  upstreamFactor: number;
  nodeCount: number;
}

export function buildMoveGraph(map: WorldMap, grid: HexGrid, config: SimConfig): MoveGraph {
  const { landCost, riverCost } = edgeCostParts(map, grid, config);
  const n = grid.cellCount;
  const nv = vertexCount(map.width, map.height);

  // Network vertices: navigable flow with a downstream vertex.
  const down = new Int32Array(nv).fill(-1);
  const downCost = new Float32Array(nv);
  const onNet = new Uint8Array(nv);
  for (let v = 0; v < nv; v++) {
    const to = map.vertexDown[v];
    const flow = map.vertexFlow[v];
    if (to < 0 || flow < config.riverNavMinFlow) continue;
    const nav = Math.min(1, Math.sqrt(flow / config.riverNavFlowRef));
    down[v] = to;
    downCost[v] = (HEX_RADIUS * config.riverTravelCost) / Math.max(nav, 0.25);
    onNet[v] = onNet[to] = 1;
  }

  // Upstream adjacency (CSR).
  const upCount = new Int32Array(nv + 1);
  for (let v = 0; v < nv; v++) if (down[v] >= 0) upCount[down[v] + 1]++;
  for (let v = 0; v < nv; v++) upCount[v + 1] += upCount[v];
  const up = new Int32Array(upCount[nv]);
  const fill = upCount.slice(0, nv);
  for (let v = 0; v < nv; v++) if (down[v] >= 0) up[fill[down[v]]++] = v;

  // Cell <-> vertex incidence, only for network vertices on land cells.
  const cellVertStart = new Int32Array(n + 1);
  const vertCellCount = new Int32Array(nv + 1);
  for (let c = 0; c < n; c++) {
    if (!map.land[c]) continue;
    for (let k = 0; k < 6; k++) {
      const v = vertexId(grid, c, k);
      if (onNet[v]) {
        cellVertStart[c + 1]++;
        vertCellCount[v + 1]++;
      }
    }
  }
  for (let c = 0; c < n; c++) cellVertStart[c + 1] += cellVertStart[c];
  for (let v = 0; v < nv; v++) vertCellCount[v + 1] += vertCellCount[v];
  const cellVerts = new Int32Array(cellVertStart[n]);
  const vertCells = new Int32Array(vertCellCount[nv]);
  const vfill = vertCellCount.slice(0, nv);
  let o = 0;
  for (let c = 0; c < n; c++) {
    if (!map.land[c]) continue;
    for (let k = 0; k < 6; k++) {
      const v = vertexId(grid, c, k);
      if (!onNet[v]) continue;
      cellVerts[o++] = n + v;
      vertCells[vfill[v]++] = c;
    }
  }

  return {
    landCost,
    riverCost,
    cellVertStart,
    cellVerts,
    vertCellStart: vertCellCount,
    vertCells,
    down,
    downCost,
    upStart: upCount,
    up,
    boardCost: config.riverBoardCost,
    upstreamFactor: config.riverUpstreamFactor,
    nodeCount: n + nv,
  };
}

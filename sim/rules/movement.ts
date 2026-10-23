import { hexScale, REF_HEX_KM, type SimConfig } from "../config";
import { cellAt, HEX_RADIUS, vertexCount, vertexId, vertexPosition, type HexGrid } from "../grid";
import type { WorldMap } from "../map";

/**
 * All movement costs are in units of COST_UNIT_KM of flat land, so one flat
 * step costs hexKm / COST_UNIT_KM: 1 on the 10 km map, where the costs were
 * first tuned per hex, which keeps results there identical. Config gives
 * distances in km (adminReachKm, riverCrossKm, riverBoardKm).
 */
export const COST_UNIT_KM = REF_HEX_KM;

/**
 * Static per-edge crossing cost, used by migration and (split into parts) by
 * the power-projection Dijkstra:
 *
 *   crossCost = s (1 + crossSlopeCost * meanSlope + marshCrossCost * meanMarsh)
 *             + riverCrossKm / COST_UNIT_KM * min(1, sqrt(flow / riverCrossFlowRef))
 *
 * s = hexKm / COST_UNIT_KM is the step length: slope and marsh slow travel per
 * km, while a river crossing costs the same whatever the hex size. meanSlope
 * and meanMarsh average the two cells. Infinity where either side is sea or
 * off the map (no sea travel in v0).
 */
export function computeCrossCost(map: WorldMap, grid: HexGrid, config: SimConfig): Float32Array {
  const { landCost, riverCost } = edgeCostParts(map, grid, config);
  const cost = new Float32Array(grid.edgeCount);
  for (let e = 0; e < cost.length; e++) cost[e] = landCost[e] + riverCost[e];
  return cost;
}

/** crossCost split into its terrain part (slope, marsh) and its river part (the part ownership can waive). */
function edgeCostParts(map: WorldMap, grid: HexGrid, config: SimConfig) {
  const landCost = new Float32Array(grid.edgeCount).fill(Infinity);
  const riverCost = new Float32Array(grid.edgeCount);
  const marsh = config.marsh ? map.marsh : undefined;
  const { s } = hexScale(map.hexKm);
  const riverCross = config.riverCrossKm / COST_UNIT_KM;
  for (let i = 0; i < grid.cellCount; i++) {
    for (let d = 0; d < 3; d++) {
      const j = grid.neighbors[i * 6 + d];
      if (j < 0 || !map.land[i] || !map.land[j]) continue;
      const e = i * 3 + d;
      landCost[e] = 1 + config.crossSlopeCost * ((map.slope[i] + map.slope[j]) / 2);
      if (marsh) landCost[e] += config.marshCrossCost * ((marsh[i] + marsh[j]) / 2);
      landCost[e] *= s;
      riverCost[e] = riverCross * Math.min(1, Math.sqrt(map.riverFlow[e] / config.riverCrossFlowRef));
    }
  }
  return { landCost, riverCost };
}

/**
 * The graph power projects over (Rule 3, "Movement costs"). Nodes are cells
 * (0..cellCount-1) and river vertices (cellCount + vertex id).
 *
 * - Cell to cell across an edge: landCost + riverCost, where riverCost is cut
 *   to OWNED_RIVER_FACTOR when the searching polity holds both banks.
 * - Cell to an adjacent river vertex (boarding) and back (alighting):
 *   riverBoardKm each way. Boarding + alighting is at least a full river
 *   crossing, so the network never becomes a free way across a contested river.
 * - Vertex to vertex along the river: per-edge travel cost (riverTravelCost
 *   per km, cheaper for bigger rivers). Upstream, boats are towed or rowed
 *   (riverUpstreamFactor times the downstream cost) unless the prevailing wind
 *   blows upstream: see upstreamFactor().
 *
 * Cataract marks cut the network: a marked vertex has no downstream link, so
 * travel along the river stops there (boarding above and below still works).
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
  /** Per vertex: cost to travel from `down` back up to this vertex */
  upCost: Float64Array;
  /** CSR over vertex ids: upstream network vertices */
  upStart: Int32Array;
  up: Int32Array;
  boardCost: number;
  nodeCount: number;
  /**
   * Diagonal (second-ring) moves, per cell * 6 + d: the cell between
   * neighbors d and d+1 (-1 if off the map or unreachable), and the move's
   * cost when no river is involved (NaN if one of its 2-step paths crosses a
   * river edge, in which case ownership matters and the search computes it).
   */
  diagTarget: Int32Array;
  diagCost: Float32Array;
}

/** Diagonal step length relative to two neighbor steps: sqrt(3) / 2. */
export const DIAGONAL = Math.sqrt(3) / 2;

export function buildMoveGraph(map: WorldMap, grid: HexGrid, config: SimConfig): MoveGraph {
  const { landCost, riverCost } = edgeCostParts(map, grid, config);
  const n = grid.cellCount;
  const nv = vertexCount(map.width, map.height);

  // Network vertices: navigable flow with a downstream vertex.
  const { s } = hexScale(map.hexKm);
  const down = new Int32Array(nv).fill(-1);
  const downCost = new Float32Array(nv);
  const upCost = new Float64Array(nv);
  const onNet = new Uint8Array(nv);
  for (let v = 0; v < nv; v++) {
    const to = map.vertexDown[v];
    const flow = map.vertexFlow[v];
    if (to < 0 || flow < config.riverNavMinFlow || map.cataract?.[v]) continue;
    const nav = Math.min(1, Math.sqrt(flow / config.riverNavFlowRef));
    down[v] = to;
    downCost[v] = (HEX_RADIUS * s * config.riverTravelCost) / Math.max(nav, 0.25);
    upCost[v] = downCost[v] * upstreamFactor(map, grid, config, v, to);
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

  // Diagonal moves.
  const diagTarget = new Int32Array(n * 6).fill(-1);
  const diagCost = new Float32Array(n * 6);
  for (let u = 0; u < n; u++) {
    for (let d = 0; d < 6; d++) {
      const d2 = (d + 1) % 6;
      const a = grid.neighbors[u * 6 + d];
      const b = grid.neighbors[u * 6 + d2];
      if (a < 0 || b < 0) continue;
      const t = grid.neighbors[a * 6 + d2];
      if (t < 0) continue;
      const e = [grid.edgeOf[u * 6 + d], grid.edgeOf[a * 6 + d2], grid.edgeOf[u * 6 + d2], grid.edgeOf[b * 6 + d]];
      const viaA = landCost[e[0]] + landCost[e[1]];
      const viaB = landCost[e[2]] + landCost[e[3]];
      if (Math.min(viaA, viaB) === Infinity) continue;
      diagTarget[u * 6 + d] = t;
      const river = riverCost[e[0]] + riverCost[e[1]] + riverCost[e[2]] + riverCost[e[3]];
      diagCost[u * 6 + d] = river > 0 ? NaN : DIAGONAL * Math.min(viaA, viaB);
    }
  }

  return {
    landCost,
    riverCost,
    diagTarget,
    diagCost,
    cellVertStart,
    cellVerts,
    vertCellStart: vertCellCount,
    vertCells,
    down,
    downCost,
    upCost,
    upStart: upCount,
    up,
    boardCost: config.riverBoardKm / COST_UNIT_KM,
    nodeCount: n + nv,
  };
}

/** River course direction is measured over this many km downstream, not per hex edge (edges zigzag ±60° off the course). */
export const COURSE_KM = 40;

/**
 * Upstream cost multiplier for the river link v -> to (to is downstream).
 * The tailwind is the prevailing wind's component pointing upstream (m/s;
 * map.windX/Y at the link), along the river's course over the next COURSE_KM.
 * Sailing upstream needs a wind that beats the current: with tailwind >=
 * windAssistRef it costs the same as going downstream (factor 1); with none it
 * is towing or rowing (riverUpstreamFactor), linear in between. The Nile flows
 * north under a steady north wind; the Tigris and Euphrates flow south-east
 * with their north-westerly wind behind the current, so they are towed.
 * Downstream travel ignores the wind.
 */
export function upstreamFactor(map: WorldMap, grid: HexGrid, config: SimConfig, v: number, to: number): number {
  const towing = config.riverUpstreamFactor;
  if (!map.windX || !map.windY || config.windAssistRef <= 0) return towing;
  const [ax, ay] = vertexPosition(grid, v);
  const [bx, by] = vertexPosition(grid, to);
  const c = cellAt(grid, (ax + bx) / 2, (ay + by) / 2);
  if (c < 0) return towing;
  // Follow the river down from v for about COURSE_KM.
  const links = Math.max(1, Math.round(COURSE_KM / (map.hexKm * HEX_RADIUS)));
  let end = to;
  for (let k = 1; k < links && map.vertexDown[end] >= 0; k++) end = map.vertexDown[end];
  const [ex, ey] = vertexPosition(grid, end);
  const len = Math.hypot(ex - ax, ey - ay);
  if (len === 0) return towing;
  // Upstream points from the downstream end back to v.
  const tail = (map.windX[c] * (ax - ex) + map.windY[c] * (ay - ey)) / len;
  const assist = Math.min(1, Math.max(0, tail / config.windAssistRef));
  return towing - (towing - 1) * assist;
}

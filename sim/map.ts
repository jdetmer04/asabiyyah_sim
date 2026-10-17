import { createGrid, type HexGrid } from "./grid";

/**
 * Static world data, as produced by the map pipeline (tools/pipeline).
 * Per-cell arrays have length width * height; per-edge arrays have length
 * width * height * 3 (see grid.ts for edge indexing).
 */
export interface WorldMap {
  width: number;
  height: number;
  /** Approximate hex size in km, for display and parameter scaling. */
  hexKm: number;
  /** meters */
  elevation: Float32Array;
  /** mm per year */
  rainfall: Float32Array;
  /** rise over run, dimensionless */
  slope: Float32Array;
  /** 1 = land, 0 = sea */
  land: Uint8Array;
  /** 0 = no river; larger = bigger river */
  riverFlow: Float32Array;
  // Still to come in milestone 1: the river vertex network with flow
  // direction, marsh and cataract layers.
}

export function gridFor(map: WorldMap): HexGrid {
  return createGrid(map.width, map.height);
}

export function validateMap(map: WorldMap): void {
  const n = map.width * map.height;
  const perCell = { elevation: map.elevation, rainfall: map.rainfall, slope: map.slope, land: map.land };
  for (const [name, arr] of Object.entries(perCell)) {
    if (arr.length !== n) throw new Error(`map.${name} has length ${arr.length}, expected ${n}`);
  }
  if (map.riverFlow.length !== n * 3) {
    throw new Error(`map.riverFlow has length ${map.riverFlow.length}, expected ${n * 3}`);
  }
}

import { createGrid, vertexCount, type HexGrid } from "./grid";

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
  /**
   * Optional (maps built since Dec 22, 2026): per-cell floor, the low ground a river or canal runs on (m), and the share
   * of the cell that is floodplain, 0..1: flat and near the floor (tools/pipeline/sample.py). Missing = judged by mean slope.
   */
  floor?: Float32Array;
  floodplain?: Float32Array;
  /** 1 = land, 0 = sea */
  land: Uint8Array;
  /** Per edge: river flow in m^3/s, 0 = no river */
  riverFlow: Float32Array;
  /** Per vertex (see grid.ts vertexId): flow leaving the vertex, m^3/s */
  vertexFlow: Float32Array;
  /** Per vertex: downstream vertex id, or -1 where water leaves the map or reaches the sea */
  vertexDown: Int32Array;
  /** Optional per-cell longitude and latitude of the center (real maps only). */
  lon?: Float32Array;
  lat?: Float32Array;
  /** Optional named reference points, in hex-width world units. */
  landmarks?: Landmark[];
  /** Optional per-cell marsh fraction, 0 (dry) to 1 (open marsh); missing = no marsh. */
  marsh?: Float32Array;
  /** Optional per-cell oasis share, 0..1: the part of the hex watered by springs or groundwater; missing = none. */
  oasis?: Float32Array;
  /** Optional per-cell playa share, 0..1: salt flat of a closed basin, where nothing is farmed; missing = none. */
  playa?: Float32Array;
  /** Optional per-vertex cataract marks (1 = cuts the river travel network); missing = none. */
  cataract?: Uint8Array;
  /** Optional per-cell prevailing wind, m/s, in grid coordinates (x right, y down): the direction it blows toward. Missing = calm. */
  windX?: Float32Array;
  windY?: Float32Array;
  /** Optional per-cell growing degree days above 5 C per year (tools/pipeline/climate_layers.py); missing = warm everywhere. */
  gdd5?: Float32Array;
  /** Optional per-cell potential closed-forest share, 0..1; missing = no forest. */
  forest?: Float32Array;
  /** Optional per-cell ore mark: 1 where copper or tin was found (corrections/ores.json, from GlobaLID), else 0; missing = none. */
  ore?: Float32Array;
  /** Optional per-cell km of full pasture beyond the map behind an edge cell (corrections/steppe_edges.json); missing = none. */
  offmapSteppe?: Float32Array;
  /** Optional historical culture seeds for year 0; missing = random seeds. */
  cultureSeeds?: CultureSeed[];
  /**
   * Optional per-cell runoff from the pipeline's monthly water balance (tools/pipeline/runoff.py):
   * mm/yr in a normal year, and the extra runoff per extra mm of rain (0..1). Missing = the linear
   * rule in `runoff` (maps built before Oct 22, or with --runoff-model linear).
   */
  runoffMm?: Float32Array;
  runoffSlope?: Float32Array;
  /** Optional: how the pipeline turned rain into river flow (header params); missing = its defaults (RUNOFF_DEFAULTS). */
  runoff?: Runoff;
}

/** The pipeline's runoff rule: runoffCoef of the rain above thresholdMm runs off; rivers carry >= minFlow m^3/s. */
export interface Runoff {
  thresholdMm: number;
  coef: number;
  minFlow: number;
}

/** tools/pipeline/build_map.py defaults (--runoff-threshold, --runoff-coef, --min-flow). */
export const RUNOFF_DEFAULTS: Runoff = { thresholdMm: 200, coef: 0.5, minFlow: 15 };

/** A culture seed (tools/pipeline/corrections/cultures.json); x, y may lie off the map. */
export interface CultureSeed {
  name?: string;
  family?: string;
  culture: number[];
  x: number;
  y: number;
}

export interface Landmark {
  name: string;
  x: number;
  y: number;
}

export function gridFor(map: WorldMap): HexGrid {
  return createGrid(map.width, map.height);
}

export function validateMap(map: WorldMap): void {
  const n = map.width * map.height;
  const perCell = { elevation: map.elevation, rainfall: map.rainfall, slope: map.slope, floor: map.floor, floodplain: map.floodplain, land: map.land, marsh: map.marsh, oasis: map.oasis, playa: map.playa, runoffMm: map.runoffMm, runoffSlope: map.runoffSlope, windX: map.windX, windY: map.windY, gdd5: map.gdd5, forest: map.forest, ore: map.ore, offmapSteppe: map.offmapSteppe };
  for (const [name, arr] of Object.entries(perCell)) {
    if (arr && arr.length !== n) throw new Error(`map.${name} has length ${arr.length}, expected ${n}`);
  }
  if (map.riverFlow.length !== n * 3) {
    throw new Error(`map.riverFlow has length ${map.riverFlow.length}, expected ${n * 3}`);
  }
  const nv = vertexCount(map.width, map.height);
  for (const [name, arr] of Object.entries({ vertexFlow: map.vertexFlow, vertexDown: map.vertexDown, cataract: map.cataract })) {
    if (arr && arr.length !== nv) throw new Error(`map.${name} has length ${arr.length}, expected ${nv}`);
  }
}

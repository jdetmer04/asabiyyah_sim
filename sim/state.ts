import type { HexGrid } from "./grid";
import type { WorldMap } from "./map";
import type { Rng } from "./rng";

/** A polity is a label on a set of cells. Ids are stable and never reused. */
export interface Polity {
  id: number;
  /** Cell index of the capital. */
  center: number;
  birthYear: number;
  /** Polity this one split from, or 0. */
  parentId: number;
  /** Year it died, or null while alive. */
  deathYear: number | null;
  /** Cached from the last field pass. */
  power: number;
}

/** Static fields derived from the map and config (recomputed when config changes). */
export interface DerivedStatics {
  /** Maximum food output if fully worked */
  Ymax: Float32Array;
  /** Labor scale: people needed to work the land */
  L: Float32Array;
  /** 0..1 irrigation access from nearby rivers */
  riverAccess: Float32Array;
  /** Per edge: movement cost across it (Infinity = impassable) */
  crossCost: Float32Array;
}

/** Per-tick working buffers; never part of a snapshot. */
export interface Scratch {
  /** Output this tick */
  Y: Float32Array;
  /** Population pressure for migration */
  u: Float64Array;
  /** Migration deltas */
  dP: Float64Array;
}

export function createScratch(cellCount: number): Scratch {
  return { Y: new Float32Array(cellCount), u: new Float64Array(cellCount), dP: new Float64Array(cellCount) };
}

/** Dynamic state: everything a snapshot must capture. Struct of arrays. */
export interface DynamicState {
  year: number;
  /** Population */
  P: Float32Array;
  /** Surplus: production minus subsistence */
  S: Float32Array;
  /** Asabiyya (cohesion), 0 to 1 */
  A: Float32Array;
  /** Owning polity id, or 0 for unclaimed */
  owner: Int32Array;
  /** Owner's projected power here, cached each field pass */
  proj: Float32Array;
  polities: Polity[];
  nextPolityId: number;
}

export interface SimContext {
  readonly map: WorldMap;
  readonly grid: HexGrid;
  statics: DerivedStatics;
  readonly scratch: Scratch;
  readonly rng: Rng;
  state: DynamicState;
}

export function createDynamicState(cellCount: number): DynamicState {
  return {
    year: 0,
    P: new Float32Array(cellCount),
    S: new Float32Array(cellCount),
    A: new Float32Array(cellCount),
    owner: new Int32Array(cellCount),
    proj: new Float32Array(cellCount),
    polities: [],
    nextPolityId: 1,
  };
}

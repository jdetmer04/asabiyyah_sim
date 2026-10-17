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

/** Static per-cell values derived from the map at init (Rule 1 inputs). */
export interface DerivedStatics {
  /** Maximum food output if fully worked */
  Ymax: Float32Array;
  /** Labor scale: people needed to work the land */
  L: Float32Array;
  /** 0..1 irrigation access from nearby rivers */
  riverAccess: Float32Array;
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
  readonly statics: DerivedStatics;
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

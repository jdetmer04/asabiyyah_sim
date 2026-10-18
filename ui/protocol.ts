import type { CellInfo, SimConfig, SimStats, WorldMap } from "../sim/index";

/** Messages between the UI thread and the sim worker. */
export type ToWorker =
  | { type: "init"; map: WorldMap; config: Partial<SimConfig>; seed: number }
  | { type: "step"; years: number }
  | { type: "setConfig"; changes: Partial<SimConfig> }
  | { type: "reset"; seed: number }
  | { type: "query"; cell: number };

/** Dynamic per-cell fields the UI draws as overlays (copies, transferred). */
export interface Fields {
  P: Float32Array;
  S: Float32Array;
  owner: Int32Array;
  /** Owner's projected power per cell */
  proj: Float32Array;
  /** Asabiyya per cell */
  A: Float32Array;
}

export type FromWorker =
  | { type: "state"; stats: SimStats; fields: Fields; reset: boolean }
  | { type: "cell"; info: CellInfo };

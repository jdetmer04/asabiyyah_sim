import type { CellInfo } from "../sim/index";
import type { SimConfig, WorldMap } from "../sim/index";

/** Messages between the UI thread and the sim worker. */
export type ToWorker =
  | { type: "init"; map: WorldMap; config: Partial<SimConfig>; seed: number }
  | { type: "step"; years: number }
  | { type: "query"; cell: number };

export type FromWorker =
  | { type: "ready"; year: number }
  | { type: "stepped"; year: number }
  | { type: "cell"; info: CellInfo };

import type { ChronicleEntry, Regions } from "./chronicle";
import type { Board } from "./leaderboard";
import type { CityRecord } from "./names";
import type { CellInfo, SimConfig, SimEvent, SimStats, WorldMap } from "../sim/index";

/** Messages between the UI thread and the sim worker. */
export type ToWorker =
  | { type: "init"; map: WorldMap; config: Partial<SimConfig>; seed: number }
  | { type: "step"; years: number }
  | { type: "seek"; year: number }
  | { type: "setConfig"; changes: Partial<SimConfig> }
  | { type: "reset"; seed: number }
  | { type: "query"; cell: number }
  /** Asks for the trade routes as they stand (sent while that map mode shows) */
  | { type: "trade" };

/** Dynamic per-cell fields the UI draws as overlays (copies, transferred). */
export interface Fields {
  P: Float32Array;
  S: Float32Array;
  owner: Int32Array;
  /** The owner's overlord per cell (0 = it has none; vassals.ts) */
  overlord: Int32Array;
  /** Owner's projected power per cell */
  proj: Float32Array;
  /** Asabiyya per cell */
  A: Float32Array;
  /** Culture, one array per dimension */
  culture: Float32Array[];
  /** Year each cell last changed hands (0 = never) */
  changeYear: Int32Array;
  /** Urban population per cell (nonzero only on city cells) */
  urban: Float32Array;
  /** City id per cell (0 = none) */
  cityAt: Int32Array;
  /** City each cell sends its tribute to (0 = none) */
  catchment: Int32Array;
  /** Farmers living in each city (per city cell) */
  residents: Float32Array;
  /** Walls per cell, 0..1 */
  walls: Float32Array;
  /** Insecurity per cell, 0..1 */
  insecurity: Float32Array;
  /** This year's harvest per cell, Ymax over normal (all 1 with harvests off) */
  harvest: Float32Array;
  /** Herders per cell (all 0 with pastoralists off) */
  herders: Float32Array;
  /** Switching: herding's ~10-year relative advantage over farming, -1..1 (0 with switching off) */
  switchGap: Float32Array;
  /** Raids: share of each farmed cell's surplus taken by herders next door (0 with raids off) */
  raid: Float32Array;
  /** Settled outsiders per cell (0 with takeovers off) */
  outsiders: Float32Array;
  /** Canals: built irrigation access per cell (riverAccess itself with canals off) */
  canals: Float32Array;
  /** Capital cell of every living polity */
  capitals: Int32Array;
  /** The polity id of each entry in `capitals` */
  capitalIds: Int32Array;
  /** The year these fields describe */
  year: number;
}

export type FromWorker =
  | {
      type: "state";
      /** The request this answers */
      to: "init" | "reset" | "step" | "seek" | "setConfig";
      stats: SimStats;
      fields: Fields;
      /** Furthest year computed; the scrubber's range. */
      maxYear: number;
      /**
       * Events: if `replace`, the full list up to the current year (after a
       * reset or seek); otherwise only the events since the last message.
       */
      events: { replace: boolean; items: SimEvent[] };
      /** Full stats history up to the current year, sent with `replace`. */
      history?: SimStats[];
      /** Cities founded so far (ruins included), in id order; like `events`, full with `replace`, else only new ones. */
      cities: { replace: boolean; items: CityRecord[] };
      /** Leaderboards at the current year and records so far (ui/leaderboard.ts) */
      board: Board;
      /** Chronicle entries (ui/chronicle.ts), like `events`: full with `replace`, else only new ones */
      chronicle: { replace: boolean; items: ChronicleEntry[] };
    }
  /** Sent on init and reset, before the first state: what the run's place names are built from (ui/names.ts). */
  | { type: "world"; seed: number; culture: Float32Array[]; regions: Regions }
  | { type: "cell"; info: CellInfo }
  /** Trade routes: steps of x0, y0, x1, y1 (hex widths) and value a year (sim/rules/trade.ts) */
  | { type: "trade"; lines: Float32Array }
  /** A request failed; the run can't be trusted to continue */
  | { type: "error"; message: string };

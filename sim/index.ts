import { defaultConfig, type SimConfig } from "./config";
import { EventLog, type SimEvent } from "./events";
import { gridFor, validateMap, type WorldMap } from "./map";
import { Rng } from "./rng";
import { computeStatics } from "./statics";
import { cultureDistance, frontierStrength, seedCulture } from "./rules/culture";
import { createDynamicState, createScratch, type DynamicState, type Polity, type SimContext } from "./state";
import { computeStats, type SimStats } from "./stats";
import { tick } from "./tick";

export type { SimConfig } from "./config";
export type { SimEvent } from "./events";
export type { WorldMap } from "./map";
export { defaultConfig } from "./config";
export type { SimStats } from "./stats";
export { Timeline } from "./timeline";

/** Full dynamic state at one year; restoring it and replaying is deterministic. */
export interface Snapshot {
  year: number;
  P: Float32Array;
  S: Float32Array;
  A: Float32Array;
  owner: Int32Array;
  proj: Float32Array;
  culture: Float32Array[];
  polities: Polity[];
  nextPolityId: number;
  rng: [number, number, number, number];
}

export interface CellInfo {
  cell: number;
  elevation: number;
  rainfall: number;
  slope: number;
  land: boolean;
  /** Marsh fraction, 0..1 */
  marsh: number;
  Ymax: number;
  L: number;
  riverAccess: number;
  P: number;
  S: number;
  A: number;
  owner: number;
  proj: number;
  /** Culture vector */
  culture: number[];
  /** Rule 5 frontier strength, 0..1 */
  frontier: number;
  /** Cultural distance to the owner's capital (0 if unowned) */
  cultureToCapital: number;
  /** The owning polity, if any */
  polity: (Polity & { cells: number; population: number }) | null;
}

export interface Sim {
  readonly config: Readonly<SimConfig>;
  /** Change parameters live; static fields (Ymax, crossCost, ...) are recomputed. */
  setConfig(changes: Partial<SimConfig>): void;
  stats(): SimStats;
  readonly year: number;
  readonly events: readonly SimEvent[];
  step(years: number): void;
  snapshot(): Snapshot;
  restore(snap: Snapshot): void;
  query(cell: number): CellInfo;
  /** Read-only view of the dynamic state, for renderers. */
  readonly state: Readonly<DynamicState>;
}

/** Builds the sim's internal context at year 0. Exported for rule-level tests; apps use init(). */
export function createContext(map: WorldMap, cfg: SimConfig, seed: number): SimContext {
  validateMap(map);
  const grid = gridFor(map);
  const statics = computeStatics(map, grid, cfg);
  const ctx: SimContext = {
    map,
    grid,
    statics,
    scratch: createScratch(grid.cellCount, statics.moveGraph.nodeCount),
    rng: new Rng(seed),
    state: createDynamicState(grid.cellCount),
  };

  // Farming already established wherever land can feed people (spec open question: start condition).
  const { P, A } = ctx.state;
  for (let i = 0; i < grid.cellCount; i++) {
    P[i] = cfg.initialPopFraction * ctx.statics.L[i];
    if (map.land[i]) A[i] = cfg.initialAsabiyya;
  }
  seedCulture(ctx, cfg);
  return ctx;
}

export function init(map: WorldMap, config: Partial<SimConfig> = {}, seed = 1): Sim {
  const cfg: SimConfig = { ...defaultConfig, ...config };
  const log = new EventLog();
  const ctx = createContext(map, cfg, seed);
  const { grid } = ctx;

  return {
    config: cfg,
    get year() {
      return ctx.state.year;
    },
    get events() {
      return log.events;
    },
    get state() {
      return ctx.state;
    },

    setConfig(changes: Partial<SimConfig>) {
      Object.assign(cfg, changes);
      ctx.statics = computeStatics(map, grid, cfg);
    },

    stats() {
      return computeStats(ctx);
    },

    step(years: number) {
      for (let k = 0; k < years; k++) tick(ctx, cfg, log);
    },

    snapshot(): Snapshot {
      const s = ctx.state;
      return {
        year: s.year,
        P: s.P.slice(),
        S: s.S.slice(),
        A: s.A.slice(),
        owner: s.owner.slice(),
        proj: s.proj.slice(),
        culture: s.culture.map((c) => c.slice()),
        polities: s.polities.map((p) => ({ ...p })),
        nextPolityId: s.nextPolityId,
        rng: ctx.rng.getState(),
      };
    },

    restore(snap: Snapshot) {
      const s = ctx.state;
      s.year = snap.year;
      s.P.set(snap.P);
      s.S.set(snap.S);
      s.A.set(snap.A);
      s.owner.set(snap.owner);
      s.proj.set(snap.proj);
      snap.culture.forEach((c, k) => s.culture[k].set(c));
      s.polities = snap.polities.map((p) => ({ ...p }));
      s.nextPolityId = snap.nextPolityId;
      ctx.rng.setState(snap.rng);
      log.truncateAfter(snap.year);
    },

    query(cell: number): CellInfo {
      const s = ctx.state;
      return {
        cell,
        elevation: map.elevation[cell],
        rainfall: map.rainfall[cell],
        slope: map.slope[cell],
        land: map.land[cell] === 1,
        marsh: map.marsh?.[cell] ?? 0,
        Ymax: ctx.statics.Ymax[cell],
        L: ctx.statics.L[cell],
        riverAccess: ctx.statics.riverAccess[cell],
        P: s.P[cell],
        S: s.S[cell],
        A: s.A[cell],
        owner: s.owner[cell],
        proj: s.proj[cell],
        culture: s.culture.map((c) => c[cell]),
        frontier: frontierStrength(map, grid, ctx.statics.Ymax, s.owner, s.culture, cfg, cell),
        cultureToCapital: s.owner[cell] ? cultureDistance(s.culture, cell, s.polities[s.owner[cell] - 1].center) : 0,
        polity: polityInfo(s, s.owner[cell]),
      };
    },
  };
}

function polityInfo(s: DynamicState, id: number): CellInfo["polity"] {
  if (id === 0) return null;
  let cells = 0;
  let population = 0;
  for (let i = 0; i < s.owner.length; i++) {
    if (s.owner[i] !== id) continue;
    cells++;
    population += s.P[i];
  }
  return { ...s.polities[id - 1], cells, population };
}

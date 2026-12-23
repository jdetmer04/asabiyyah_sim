import type { HexGrid } from "./grid";
import type { WorldMap } from "./map";
import { MinHeap } from "./heap";
import type { Rng } from "./rng";
import type { MoveGraph } from "./rules/movement";
import type { MigrationLinks } from "./rules/population";
import type { ClimateState, ClimateStatics } from "./rules/climate";
import type { PastureStatics } from "./rules/herders";
import { CULTURE_DIMS, type ContactPairs } from "./rules/culture";

/**
 * A polity is a label on a set of cells. Ids start at 1 and are never reused;
 * polity k is always polities[k - 1], and dead ones stay in the list.
 */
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
  /** Vassals (vassals.ts), present only while it has an overlord: who, since when, his hold on it (1 = would submit now) and how foreign he is (0..1) */
  overlord?: number;
  vassalSince?: number;
  hold?: number;
  foreign?: number;
  /** Its ruler's temper (ln strength, 0 = average) and the year he took the throne; only with vassals on */
  temper?: number;
  crowned?: number;
  /** How often it has broken free of an overlord */
  rebellions?: number;
}

/**
 * A city (docs/cities-design.md): founded at a polity's capital once its
 * tribute can feed cityFoundMin people; never moved. Ids start at 1 and are
 * never reused; city c is always cities[c - 1]. Abandoned cities stay in the
 * list (abandonedYear set) for the history.
 */
export interface City {
  id: number;
  cell: number;
  foundedYear: number;
  /** The polity whose capital it was when founded (0: a town, founded by nobody) */
  foundedBy: number;
  /** Owner of its cell at the last field pass (0 = unclaimed) */
  holder: number;
  /** Tribute it received at the last field pass, food per year (after the capital's cut) */
  tribute: number;
  /** Year it was abandoned (shrank below cityAbandonMin), or null while it stands */
  abandonedYear: number | null;
  /** Towns (towns.ts): its yearly chance of a first king; set until it has one */
  kingChance?: number;
  /** City memory (cities.ts), 0..1: its institutions, built up by its people; set only with cityMemory on */
  memory?: number;
}

/** Static fields derived from the map and config (recomputed when config changes). */
export interface DerivedStatics {
  /** Maximum food output if fully worked */
  Ymax: Float32Array;
  /** Labor scale: people needed to work the land */
  L: Float32Array;
  /** 0..1 irrigation access from nearby rivers (with canals on, the ceiling of the canal stock) */
  riverAccess: Float32Array;
  /** River access at year 0 (production.ts): riverAccess, or canalStart of it with canals on */
  access0: Float32Array;
  /** Per cell: the river vertex its irrigation access comes from, or -1 (production.ts) */
  irrigationSource: Int32Array;
  /** Towns (hinterland.ts): how far good land here is hemmed in by poor, 0..1; only with towns on */
  hemmed?: Float32Array;
  /** Climate lattice, drainage and Rule 1 parts; only while harvests are on (climate.ts) */
  climate?: ClimateStatics;
  /** Per edge: movement cost across it (Infinity = impassable) */
  crossCost: Float32Array;
  /** Migration links (neighbors with a finite crossCost), derived from crossCost */
  migrationLinks: MigrationLinks;
  /** Graph that power projects over: cells, ownership-aware river crossings, river network */
  moveGraph: MoveGraph;
  /** Culture contact network (cells, weights) */
  contacts: ContactPairs;
  /** Pasture potential (herders.ts); only while pastoralists are on */
  pasture?: PastureStatics;
}

/** Per-tick working buffers; never part of a snapshot. */
export interface Scratch {
  /** Output this tick */
  Y: Float32Array;
  /** This year's Ymax over normal (harvest x devastation), written by production when either is on */
  yieldScale: Float32Array;
  /** Population pressure for migration */
  u: Float64Array;
  /** That pressure as arrivals see it (migrate) */
  uIn: Float64Array;
  /** Migration deltas */
  dP: Float64Array;
  /** Dijkstra: distance per graph node (Infinity between searches), visited list, queue */
  dist: Float64Array;
  touched: Int32Array;
  heap: MinHeap;
  /** Strongest adjacent challenger per cell and its projected power (Rule 4) */
  bestK: Int32Array;
  bestPi: Float32Array;
  /** Dijkstra: nearest-source label per graph node (tribute catchments) */
  label: Int32Array;
  /** Owners when the fields were computed (proj refers to these) */
  ownerAtField: Int32Array;
  /** Culture contact deltas (cell * CULTURE_DIMS + dim) and per-cell total rate */
  dC: Float64Array;
  cRate: Float64Array;
  /** This year's pasture per cell (herders.ts) */
  pasture: Float64Array;
}

export function createScratch(cellCount: number, nodeCount: number): Scratch {
  return {
    Y: new Float32Array(cellCount),
    yieldScale: new Float32Array(cellCount).fill(1),
    u: new Float64Array(cellCount),
    uIn: new Float64Array(cellCount),
    dP: new Float64Array(cellCount),
    dist: new Float64Array(nodeCount).fill(Infinity),
    touched: new Int32Array(nodeCount),
    heap: new MinHeap(4096),
    bestK: new Int32Array(cellCount),
    bestPi: new Float32Array(cellCount),
    label: new Int32Array(nodeCount),
    ownerAtField: new Int32Array(cellCount),
    dC: new Float64Array(cellCount * CULTURE_DIMS),
    cRate: new Float64Array(cellCount),
    pasture: new Float64Array(cellCount),
  };
}

/** How a cell last changed hands (ChangeRecord.kind). */
export const ChangeKind = {
  /** Never changed hands */
  None: 0,
  /** Unclaimed cell joined polity k: Pi_k > R */
  Claimed: 1,
  /** Taken from its owner: Pi_k > (1 + h) Pi_owner */
  Conquered: 2,
  /** Revolted (Pi_owner < R) and split off as a new polity */
  Split: 3,
  /** Revolted (Pi_owner < R), but too poor to found a polity: left unclaimed */
  Lapsed: 4,
  /** Founded a polity: S_pool > Theta_h */
  Founded: 5,
  /** A microstate (a polity of a few poor cells, no city) lapsed: surplus < the founding floor */
  Dissolved: 6,
  /** A vassal's land, now ruled directly by its overlord: his administration reaches it */
  Annexed: 7,
  /** A city whose victor or ruler had no governor for it: it has a king of its own, a vassal (governors.ts) */
  Spared: 8,
} as const;
export type ChangeKind = (typeof ChangeKind)[keyof typeof ChangeKind];

/**
 * Why each cell last changed hands, for the explain panel. Pure
 * bookkeeping: no rule reads it. `pi` is the winning side's figure and `vs`
 * what it had to beat:
 *   Claimed    pi = Pi_k,      vs = R (the bar was (1 + omega wall) R)
 *   Conquered  pi = Pi_k,      vs = Pi_owner (the bar was (1 + h + omega wall) vs)
 *   Split, Lapsed  pi = Pi_owner, vs = R (the owner's Pi fell below R)
 *   Founded    pi = S_pool,    vs = Theta_h (hinterland.ts)
 *   Annexed    pi = the overlord's administrative strength over the vassal's pride, vs = 1 (vassals.ts)
 *   Spared     pi = the new king's overlord (a polity id), vs = the cities the victor or old ruler can govern
 *   Dissolved  pi = the polity's surplus, vs = the lapse bar (founding floor x microstateLapseShare)
 */
export interface ChangeRecord {
  /** Year of the last change (0 = never) */
  year: Int32Array;
  kind: Uint8Array;
  /** Owner before the change (0 = unclaimed) */
  from: Int32Array;
  pi: Float32Array;
  vs: Float32Array;
  /** Walls of the cell at the change (they raised the bar) */
  wall: Float32Array;
}

function createChangeRecord(cellCount: number): ChangeRecord {
  return {
    year: new Int32Array(cellCount),
    kind: new Uint8Array(cellCount),
    from: new Int32Array(cellCount),
    pi: new Float32Array(cellCount),
    vs: new Float32Array(cellCount),
    wall: new Float32Array(cellCount),
  };
}

/** Records a change of hands at cell j. */
export function recordChange(c: ChangeRecord, j: number, year: number, kind: ChangeKind, from: number, pi: number, vs: number, wall = 0): void {
  c.year[j] = year;
  c.kind[j] = kind;
  c.from[j] = from;
  c.pi[j] = pi;
  c.vs[j] = vs;
  c.wall[j] = wall;
}

/**
 * Dynamic state: everything a snapshot must capture. Struct of arrays.
 * snapshot() and restore() copy it generically (copyState, restoreState),
 * so a new field here is snapshotted automatically. Fields may be numbers,
 * typed arrays, arrays (of typed arrays, numbers or plain records) and plain
 * objects of those (like `change`).
 */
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
  /** Culture: CULTURE_DIMS arrays, one per dimension */
  culture: Float32Array[];
  /** Why each cell last changed hands (explain panel only) */
  change: ChangeRecord;
  polities: Polity[];
  nextPolityId: number;
  cities: City[];
  /** City id per cell, 0 = none */
  cityAt: Int32Array;
  /** Urban population per cell (people fed by tribute, not farming; only city cells), separate from P */
  urban: Float32Array;
  /** City each owned cell sent its tribute to at the last field pass, 0 = none */
  catchment: Int32Array;
  /** Farmers living in each city (per city cell; they are counted in P of the cells they farm), from nucleation */
  residents: Float32Array;
  /** Walls per cell, 0 (none) to 1 (a full circuit); only city cells build them */
  walls: Float32Array;
  /** Per polity id: war losses still owed by its heartland, in cohesive people (war.ts) */
  warDebt: number[];
  /** Insecurity per cell, 0..1: moving average (~50 y) of whether it or a neighbour was lost by its owner in a field pass */
  insecurity: Float32Array;
  /**
   * The climate (climate.ts): present only once harvests have been on, so a
   * run without them snapshots (and hashes) exactly as before.
   */
  climate?: ClimateState;
  /** With harvests: each cell's surplus averaged over ~surplusMemory years; the field pass reads it (tick.ts) */
  surplusMean?: Float32Array;
  /** Herders per cell (herders.ts): present only once pastoralists have been on, so a run without them hashes as before */
  herders?: Float32Array;
  /** Switching (herders.ts): per cell, the ~switchMemory-year average of herding's relative advantage over farming, -1..1 */
  switchGap?: Float32Array;
  /** Raids (herders.ts): per farmed cell, the share of its surplus herders next door take each year (set each field pass) */
  raid?: Float32Array;
  /** Raids: food per year each raiding cell takes, set each field pass (herders.ts) */
  raidIncome?: Float32Array;
  /** Takeovers: per cell, farmers who settled from herding and still hold an outsider identity (fades over ~outsiderYears; herders.ts) */
  outsiders?: Float32Array;
  /** Towns (towns.ts): per unclaimed cell, how hard its town defends it, in the same units as a state's projected power; present only with towns on */
  townHold?: Float32Array;
  /** Trade (trade.ts): per cell, the yearly toll of the town there, or of one that would stand there; and what its mines and forests earn. Present only with tolls on */
  toll?: Float32Array;
  earned?: Float32Array;
  /** Canals (canals.ts): per cell, the built irrigation access, canalStart x riverAccess up to riverAccess; present only with canals on */
  canals?: Float32Array;
}

export interface SimContext {
  readonly map: WorldMap;
  readonly grid: HexGrid;
  statics: DerivedStatics;
  readonly scratch: Scratch;
  readonly rng: Rng;
  /** The run's seed (the climate stream is seeded from it) */
  readonly seed: number;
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
    culture: Array.from({ length: CULTURE_DIMS }, () => new Float32Array(cellCount)),
    change: createChangeRecord(cellCount),
    polities: [],
    nextPolityId: 1,
    cities: [],
    cityAt: new Int32Array(cellCount),
    urban: new Float32Array(cellCount),
    catchment: new Int32Array(cellCount),
    walls: new Float32Array(cellCount),
    residents: new Float32Array(cellCount),
    insecurity: new Float32Array(cellCount),
    warDebt: [],
  };
}

/** A deep copy of `v`: typed arrays, arrays and plain objects are copied, primitives kept. */
export function copyState<T>(v: T): T {
  if (ArrayBuffer.isView(v)) return (v as unknown as Float32Array).slice() as T;
  if (Array.isArray(v)) return v.map(copyState) as T;
  if (v !== null && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v)) out[k] = copyState((v as Record<string, unknown>)[k]);
    return out as T;
  }
  return v;
}

/**
 * Restores `src` (a copy from copyState) into `dst` in place: typed arrays are
 * overwritten (so references to them stay valid), everything else replaced
 * by a fresh copy. Keys of src that dst lacks are ignored.
 */
export function restoreState(dst: object, src: object): void {
  const d = dst as Record<string, unknown>;
  for (const [k, v] of Object.entries(src)) {
    if (!(k in d)) continue;
    const cur = d[k];
    if (ArrayBuffer.isView(v) && ArrayBuffer.isView(cur)) (cur as Float32Array).set(v as Float32Array);
    else if (Array.isArray(v) && Array.isArray(cur) && v.length === cur.length && v.every((x) => ArrayBuffer.isView(x))) v.forEach((x, i) => (cur[i] as Float32Array).set(x as Float32Array));
    else if (v !== null && typeof v === "object" && !Array.isArray(v) && cur !== null && typeof cur === "object") restoreState(cur, v);
    else d[k] = copyState(v);
  }
}

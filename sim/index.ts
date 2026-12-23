import { defaultConfig, type SimConfig } from "./config";
import { EventLog, type SimEvent } from "./events";
import { gridFor, validateMap, type WorldMap } from "./map";
import { Rng } from "./rng";
import { computeStatics } from "./statics";
import { resistance } from "./rules/asabiyya";
import { conquestBar } from "./rules/allegiance";
import { computeHarvest, floodAt, rainFactor } from "./rules/climate";
import { cultureDistance, frontierStrength, seedCulture } from "./rules/culture";
import { ChangeKind, copyState, createDynamicState, createScratch, restoreState, type City, type DerivedStatics, type DynamicState, type Polity, type SimContext } from "./state";
import { computeStats, type SimStats } from "./stats";
import { tick } from "./tick";
import { applyCanals } from "./rules/canals";
import { EXTRACTION_RATE } from "./constants";
import { capacityPerLabor, coastKm, pressureShare, thermalFactor } from "./rules/production";
import { citiesHeld, governed, governLimit } from "./rules/governors";
import { blocCells } from "./rules/vassals";
import { polityReachKm } from "./rules/hinterland";
import { trade, type CityTrade, type Trade } from "./rules/trade";
import type { HexGrid } from "./grid";

export type { SimConfig } from "./config";
export type { SimEvent } from "./events";
export type { WorldMap } from "./map";
export { defaultConfig } from "./config";
export type { SimStats } from "./stats";
export { Timeline } from "./timeline";
export { ChangeKind } from "./state";
export type { CityTrade, Trade } from "./rules/trade";

/** Full dynamic state at one year, plus the Rng; restoring it and replaying is deterministic. */
export interface Snapshot extends DynamicState {
  rng: [number, number, number, number];
}

/** A city, as the inspector shows it. */
export interface CityInfo extends City {
  urban: number;
  /** Farmers living in it (nucleation) */
  residents: number;
  walls: number;
  /** Capital of its holder */
  isCapital: boolean;
  /** Cells that sent it tribute at the last pass */
  catchmentCells: number;
}

/** Why a cell last changed hands (see ChangeRecord in sim/state.ts for what pi and vs mean per kind). */
export interface CellChange {
  year: number;
  kind: ChangeKind;
  /** Owner before (0 = unclaimed) */
  from: number;
  /** Owner after (the current owner if nothing has happened since; 0 = unclaimed) */
  to: number;
  pi: number;
  vs: number;
  /** Walls at the change */
  wall: number;
}

/** A polity's power, Power = tau sum(S+ A), split into its parts. */
export interface PowerBreakdown {
  /** Sum of positive surplus over its cells */
  surplus: number;
  /** Surplus-weighted mean asabiyya: Power / (tau surplus) */
  cohesion: number;
  /** tau */
  extraction: number;
  /** Plain mean asabiyya over its cells */
  meanAsabiyya: number;
  /** The share of power from its 10% most powerful cells */
  topDecileShare: number;
}

export interface CellInfo {
  cell: number;
  elevation: number;
  rainfall: number;
  slope: number;
  land: boolean;
  /** Marsh fraction, 0..1 */
  marsh: number;
  /** Oasis (spring-fed) share, 0..1 */
  oasis: number;
  /** Playa (salt flat) share, 0..1 */
  playa: number;
  Ymax: number;
  L: number;
  riverAccess: number;
  /** Land pressure: the share of this cell's surplus that can be taken; null with it off */
  pressure: number | null;
  /** Administrative reach here this year, km: the owner's with city memory, else the ramp's; null otherwise */
  reachKm: number | null;
  /** Canals (canals.ts): built irrigation access, its ceiling (riverAccess) and the natural share it never falls below; null with canals off or off river land */
  canals: { built: number; ceiling: number; start: number } | null;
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
  polity: (Polity & { cells: number; population: number; breakdown: PowerBreakdown; warDebt: number; /** Ids of the states that pay it tribute */ vassals: number[]; /** Cities it rules directly, and how many it can (null without governors or annexCap) */ cities: { held: number; limit: number | null } }) | null;
  /** The last change of hands, or null if the cell never changed hands */
  change: CellChange | null;
  /** The city on this cell, if any */
  city: CityInfo | null;
  /** What the city on this cell would buy, and what passes by it (trade.ts); null without a city or goods to buy */
  trade: CityTrade | null;
  /** The city this cell sent its tribute to at the last pass, if any */
  feeds: CityInfo | null;
  /** This year's harvest (Ymax over normal) and its rain and flood parts; null with harvests off */
  harvest: { total: number; rain: number; flood: number } | null;
  /** Devastation's output factor, 1 - epsilon I; null with devastation off */
  devastation: number | null;
  /** Map layers' parts of Ymax (docs/urbanization-design.md, section 4): growing-season factor, farmable share left by forest, fish food a year, km of steppe beyond the map edge; each null with its switch off or without the layer */
  layers: { cold: number | null; forest: number | null; fish: number | null; steppeKm: number | null };
  /** Herders here, this year's pasture and its potential (food/yr); null with pastoralists off */
  herders: { H: number; pasture: number; Gmax: number; gap: number | null; raid: number; outsiders: number } | null;
  /** What it would take to change hands now: the strongest neighbour's Pi here and the bar it must beat (R if unclaimed, (1 + h) Pi_owner if owned); null before the first field pass */
  now: { challenger: number; challengerPi: number; bar: number; R: number } | null;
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
  /** Trade routes as the state stands (trade.ts); worked out when asked for, never part of the history. */
  trade(): Trade;
  /** Read-only view of the dynamic state, for renderers. */
  readonly state: Readonly<DynamicState>;
  /** Static fields derived from the map and config (recomputed by setConfig). */
  readonly statics: Readonly<DerivedStatics>;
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
    seed,
    state: createDynamicState(grid.cellCount),
  };

  // Farming already established wherever land can feed people (spec open question: start condition).
  const { P, A } = ctx.state;
  for (let i = 0; i < grid.cellCount; i++) {
    P[i] = cfg.initialPopFraction * ctx.statics.L[i];
    if (map.land[i]) A[i] = cfg.initialAsabiyya;
  }
  seedCulture(ctx, cfg);
  if (cfg.canals) ctx.state.canals = ctx.statics.access0.slice();
  return ctx;
}

export function init(map: WorldMap, config: Partial<SimConfig> = {}, seed = 1): Sim {
  const cfg: SimConfig = { ...defaultConfig, ...config };
  const log = new EventLog();
  const ctx = createContext(map, cfg, seed);
  const { grid } = ctx;
  /** This year's trade, kept until the state or the settings change */
  let traded: Trade | null = null;
  const tradeNow = (): Trade => (traded ??= trade(ctx, cfg));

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
    get statics() {
      return ctx.statics;
    },

    setConfig(changes: Partial<SimConfig>) {
      Object.assign(cfg, changes);
      ctx.statics = computeStatics(map, grid, cfg);
      traded = null;
      applyCanals(ctx, cfg);
    },

    stats() {
      return computeStats(ctx);
    },

    step(years: number) {
      for (let k = 0; k < years; k++) tick(ctx, cfg, log);
      traded = null;
    },

    trade: tradeNow,

    snapshot(): Snapshot {
      return { ...copyState(ctx.state), rng: ctx.rng.getState() };
    },

    restore(snap: Snapshot) {
      const { rng, ...state } = snap;
      // Optional state (climate, surplusMean) exists only once its mechanism has run: drop what
      // the snapshot lacks and copy in what the state lacks, then restore the rest in place.
      const dst = ctx.state as unknown as Record<string, unknown>;
      for (const k of Object.keys(dst)) if (!(k in state)) delete dst[k];
      // The climate's arrays change size with the lattice, so it is always replaced, never copied in place.
      for (const [k, v] of Object.entries(state)) if (!(k in dst) || k === "climate") dst[k] = copyState(v);
      restoreState(ctx.state, state);
      ctx.rng.setState(rng);
      // Challengers are from the last field pass computed, which may lie in this state's future.
      ctx.scratch.bestK.fill(0);
      ctx.scratch.bestPi.fill(0);
      applyCanals(ctx, cfg);
      log.truncateAfter(snap.year);
      traded = null;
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
        oasis: map.oasis?.[cell] ?? 0,
        playa: map.playa?.[cell] ?? 0,
        Ymax: ctx.statics.Ymax[cell],
        L: ctx.statics.L[cell],
        riverAccess: ctx.statics.riverAccess[cell],
        pressure: cfg.landPressure ? pressureShare(cfg, capacityPerLabor(cfg), s.P[cell], ctx.statics.L[cell]) : null,
        reachKm: cfg.cityMemory && s.owner[cell] ? Math.round(polityReachKm(ctx, cfg, s.polities[s.owner[cell] - 1])) : null,
        canals: cfg.canals && s.canals && ctx.statics.riverAccess[cell] > 0 ? { built: s.canals[cell], ceiling: ctx.statics.riverAccess[cell], start: ctx.statics.access0[cell] } : null,
        P: s.P[cell],
        S: s.S[cell],
        A: s.A[cell],
        owner: s.owner[cell],
        proj: s.proj[cell],
        culture: s.culture.map((c) => c[cell]),
        frontier: frontierStrength(map, grid, ctx.statics.Ymax, s.owner, s.culture, cfg, cell, cfg.pastoralists && s.herders ? { P: s.P, H: s.herders } : undefined, blocCells(cfg, s)),
        cultureToCapital: s.owner[cell] ? cultureDistance(s.culture, cell, s.polities[s.owner[cell] - 1].center) : 0,
        polity: polityInfo(ctx, cfg, s.owner[cell]),
        change: cellChange(s, cell),
        city: cityInfo(s, s.cityAt[cell]),
        trade: s.cityAt[cell] ? (tradeNow().cities.find((c) => c.city === s.cityAt[cell] && c.buys.length > 0) ?? null) : null,
        feeds: cityInfo(s, s.catchment[cell]),
        now: challenge(ctx, cfg, cell),
        harvest: harvestInfo(ctx, cfg, cell),
        devastation: cfg.devastation && map.land[cell] ? 1 - cfg.devastationLoss * s.insecurity[cell] : null,
        layers: layerInfo(map, grid, cfg, cell),
        herders: ctx.statics.pasture && map.land[cell] ? { H: s.herders?.[cell] ?? 0, pasture: ctx.scratch.pasture[cell], Gmax: ctx.statics.pasture.Gmax[cell], gap: cfg.switching && s.switchGap ? s.switchGap[cell] : null, raid: cfg.raids && s.raid ? s.raid[cell] : 0, outsiders: s.outsiders?.[cell] ?? 0 } : null,
      };
    },
  };
}

function layerInfo(map: WorldMap, grid: HexGrid, cfg: SimConfig, cell: number): CellInfo["layers"] {
  const land = map.land[cell] === 1;
  const km = cfg.fishing && land ? coastKm(map, grid, cell) : 0;
  return {
    cold: cfg.thermal && map.gdd5 && land ? thermalFactor(cfg, map.gdd5[cell]) : null,
    forest: cfg.forest && map.forest && land ? 1 - cfg.forestUncleared * map.forest[cell] : null,
    fish: km > 0 ? cfg.fishYieldPerKm * km : null,
    steppeKm: cfg.offmapSteppe && map.offmapSteppe && map.offmapSteppe[cell] > 0 ? map.offmapSteppe[cell] : null,
  };
}

function polityInfo(ctx: SimContext, config: SimConfig, id: number): CellInfo["polity"] {
  if (id === 0) return null;
  const s = ctx.state;
  let cells = 0;
  let population = 0;
  let surplus = 0;
  let sumA = 0;
  const parts: number[] = [];
  for (let i = 0; i < s.owner.length; i++) {
    if (s.owner[i] !== id) continue;
    cells++;
    population += s.P[i];
    sumA += s.A[i];
    const sp = Math.max(0, s.S[i]);
    surplus += sp;
    parts.push(sp * s.A[i]);
  }
  // Power is cached at the last field pass; recompute it from today's cells so the parts add up.
  const raw = parts.reduce((a, b) => a + b, 0);
  parts.sort((a, b) => b - a);
  const top = parts.slice(0, Math.max(1, Math.round(parts.length / 10))).reduce((a, b) => a + b, 0);
  const breakdown: PowerBreakdown = {
    surplus,
    cohesion: surplus > 0 ? raw / surplus : 0,
    extraction: EXTRACTION_RATE,
    meanAsabiyya: cells ? sumA / cells : 0,
    topDecileShare: raw > 0 ? top / raw : 0,
  };
  return { ...s.polities[id - 1], cells, population, breakdown, warDebt: s.warDebt[id] ?? 0, vassals: s.polities.filter((p) => p.overlord === id && p.deathYear === null).map((p) => p.id), cities: { held: citiesHeld(ctx)[id], limit: governed(config) || (config.annexCap && config.vassals && config.cities) ? governLimit(ctx, config, s.polities[id - 1]) : null } };
}

function harvestInfo(ctx: SimContext, cfg: SimConfig, cell: number): CellInfo["harvest"] {
  const st = ctx.statics.climate;
  const cs = ctx.state.climate;
  if (!st || !cs || !ctx.map.land[cell]) return null;
  if (cs.z.length !== st.nodes + st.inflowVertex.length) return null; // the lattice was just resized; next year draws new weather
  // Recompute this year's river flow (a working buffer, stale after a restore) without touching the state.
  computeHarvest(ctx.map, cfg, { ...cs, harvest: new Float32Array(cs.harvest.length) }, st);
  return { total: cs.harvest[cell], rain: rainFactor(st, cs, cfg, cell), flood: floodAt(ctx, cell) };
}

function cityInfo(s: DynamicState, id: number): CityInfo | null {
  if (id === 0) return null;
  const c = s.cities[id - 1];
  let catchmentCells = 0;
  for (let i = 0; i < s.catchment.length; i++) if (s.catchment[i] === id) catchmentCells++;
  const holder = s.owner[c.cell];
  return { ...c, urban: s.urban[c.cell], residents: s.residents[c.cell], walls: s.walls[c.cell], isCapital: holder > 0 && s.polities[holder - 1].center === c.cell, catchmentCells };
}

function cellChange(s: DynamicState, cell: number): CellChange | null {
  const c = s.change;
  if (c.kind[cell] === ChangeKind.None) return null;
  return { year: c.year[cell], kind: c.kind[cell] as ChangeKind, from: c.from[cell], to: s.owner[cell], pi: c.pi[cell], vs: c.vs[cell], wall: c.wall[cell] };
}

/**
 * The contest at a cell as of the last field pass. Challenger fields live in
 * scratch, so this is exact right after a pass and stale (but indicative)
 * in the years between; after a restore it is empty until the next pass.
 */
function challenge(ctx: SimContext, cfg: SimConfig, cell: number): CellInfo["now"] {
  const { bestK, bestPi } = ctx.scratch;
  const s = ctx.state;
  if (!ctx.map.land[cell]) return null;
  const R = resistance(ctx, cfg, cell);
  const bar = conquestBar(ctx, cfg, cell);
  // The challenger may have taken the cell in that pass; then nobody is challenging it yet.
  const k = bestK[cell] === s.owner[cell] ? 0 : bestK[cell];
  return { challenger: k, challengerPi: k ? bestPi[cell] : 0, bar, R };
}

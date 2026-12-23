/**
 * Qualitative validation against docs/core-rules.md ("Validation targets").
 * A RunRecorder samples a run every few decades; scoreRun() turns the samples
 * into per-target numbers and pass/fail. Thresholds are deliberately loose:
 * the targets are patterns across seeds, not dates.
 *
 * "Egypt united" is scored only on maps that contain the Nile valley
 * (near_east); elsewhere the target is left out.
 */
import { RegionRecorder, breakups, type RegionScore } from "./regional";
import { cellCenter, type HexGrid } from "./grid";
import type { WorldMap } from "./map";
import type { Sim, SimEvent } from "./index";
import { capacityPerLabor } from "./rules/production";
import { blocOf } from "./rules/vassals";

export const SAMPLE_EVERY = 25;
/** A polity is "significant" for lifetimes if it ever held this share of all people at a sample. */
const SIGNIFICANT_SHARE = 0.01;
/** Lifetimes at least this long (years) count as long-lived (about a dynasty or more). */
const LONG_LIVED = 300;
/** Synchrony is measured on tiles of about this size (km). */
const TILE_KM = 300;
/**
 * Synchrony ignores the start, when every cell begins at the same asabiyya. Phase 2's measures start here too, after the
 * initial growth. A year of the run, not of the recorder: one that starts later (batches, at SCORE_FROM) skips nothing more.
 */
const SYNCHRONY_FROM = 500;
/** Cultural distance (0..1 of cultureFrontierDist) below which an overlord counts as kin. */
const KIN = 0.25;
/** An empire, for the vassal measures: a bloc that ever held this share of all people. */
const EMPIRE_SHARE = 0.1;
/** City measures and highland resistance start at this year of the run. */
const CITIES_FROM = 300;

// Phase 2 measures and bars (docs/shocks-design.md, section 4; Jack, Oct 21).
/** Population swing and phi_P use tiles holding at least this share of the map's carrying capacity. */
const HEAVY_TILE = 0.02;
/** Population swing: the median tile's largest fall from a running peak must reach this. */
const SWING_BAR = 0.25;
/** Collapse synchrony: collapses of polities this far apart (km, between capitals) are compared. */
const COLLAPSE_KM = 600;
/** Collapse synchrony: far-apart collapses within one sample of each other, relative to chance, at most this. */
const COLLAPSE_SYNC_BAR = 1.5;
/** A significant polity collapses when it dies or falls below this share of its peak people. */
const COLLAPSE_FALL = 0.5;
/** State lifetimes: the median of significant polities must lie in this range (years). */
const LIFETIME_RANGE: readonly [number, number] = [150, 450];
/** Alluvial density (guard): the alluvium's mean people over its carrying capacity, from SYNCHRONY_FROM, at least this. */
const DENSITY_BAR = 0.6;
/**
 * Stasis: the share of polity windows without border change (polities of STASIS_MIN_CELLS+) must lie in this range. The floor is ~0.8x the
 * Oct 2026 baseline (16.6%). The ceiling, twice the floor, is a judgement (Dec 22): there is no historical figure, but a stiller map isn't a better one.
 */
const STASIS_RANGE: readonly [number, number] = [0.13, 0.26];
/** Stasis counts polities of at least this many cells (a one- or two-cell polity never changes hands, so it only pads the share). */
const STASIS_MIN_CELLS = 3;

// Phase 3 measures (docs/pastoralists-design.md, section 9). Reported only, no bars yet.
/** "Akkad moment": one polity holds at least this share of a region's people. */
const HEGEMONY_SHARE = 0.75;
/** The dry margins: land with this much rain (mm/yr), the steppe and the zone of uncertainty, where herders will live. */
const MARGIN_RAIN: readonly [number, number] = [100, 300];

/** Regions the targets talk about, as cell masks. */
export interface Regions {
  /** Southern alluvium: low (< 60 m) land in 28.5–34°N, 43.5–49.5°E (the Mesopotamia box, so the near_east map's Gulf coasts stay out). */
  core: Uint8Array;
  /**
   * Highlands: land above 700 m (Zagros, Taurus foothills). Unfarmed land is
   * included, but highland resistance is a share of people, so it counts for
   * nothing there.
   */
  highland: Uint8Array;
  /** Egypt: land from the First Cataract (24.05°N) to the sea, 29–33.6°E. Only the Nile valley, the Faiyum and the delta are farmed there. Empty off the near_east map. */
  egypt: Uint8Array;
  /** Number of land cells in `egypt` (0: the Egypt target isn't scored). */
  egyptCells: number;
  /** Dry margins: land with MARGIN_RAIN rain (Phase 3; where herders will live). The recorder leaves out land watered by rivers or oases (the alluvium gets ~100–150 mm). */
  margin: Uint8Array;
}

/** Minimum land cells for the map to count as containing Egypt. */
const MIN_EGYPT_CELLS = 50;
/** Egypt united: share of the scored years one bloc must hold HEGEMONY_SHARE of it. */
const EGYPT_BAR = 0.5;

export function regions(map: WorldMap): Regions {
  const n = map.land.length;
  const core = new Uint8Array(n);
  const highland = new Uint8Array(n);
  const egypt = new Uint8Array(n);
  const margin = new Uint8Array(n);
  let egyptCells = 0;
  if (!map.lat || !map.lon) throw new Error("validation needs a map with lat/lon");
  for (let i = 0; i < n; i++) {
    if (!map.land[i]) continue;
    const lat = map.lat[i];
    const lon = map.lon[i];
    if (map.elevation[i] < 60 && lat >= 28.5 && lat < 34 && lon > 43.5 && lon < 49.5) core[i] = 1;
    if (map.elevation[i] > 700) highland[i] = 1;
    if (map.rainfall[i] >= MARGIN_RAIN[0] && map.rainfall[i] < MARGIN_RAIN[1]) margin[i] = 1;
    if (lat >= 24.05 && lat < 31.8 && lon > 29 && lon < 33.6) {
      egypt[i] = 1;
      egyptCells++;
    }
  }
  if (egyptCells < MIN_EGYPT_CELLS) {
    egypt.fill(0);
    egyptCells = 0;
  }
  return { core, highland, egypt, egyptCells, margin };
}

interface Sample {
  year: number;
  /** Largest single polity's share of core population, and its id (0 if nobody holds any) */
  coreLargest: number;
  coreLeader: number;
  /** Polities holding >= 5% of core population */
  coreSignificant: number;
  /** Largest polity's share of all population */
  largest: number;
  /** Highland population ruled by polities centered in the lowlands, as a share of highland population */
  highlandForeign: number;
  /** Largest single polity's share of Egypt's population (0 off the near_east map), and its id */
  egyptLargest: number;
  egyptLeader: number;
  /** People (farmers and herders) on the rain-fed dry margins (Regions.margin, no river or oasis water), and their share of all people */
  marginPeople: number;
  marginShare: number;
  /** Herders' share of all people, and of the margins' people (0 with pastoralists off) */
  herderShare: number;
  marginHerderShare: number;
  /** Raids: people-weighted mean raid share over farmers (0 without raids) */
  raidLoad: number;
  /** Settled outsiders as a share of farmers, all and in the alluvium */
  outsiderShare: number;
  coreOutsiderShare: number;
  /** Urban people (tribute-fed and resident) as a share of highland people */
  highlandUrban: number;
  /** Biggest city's people */
  largestCity: number;
  /** Rank-size (Zipf) slope of cities with >= RANK_SIZE_MIN people, NaN with fewer than 5 */
  rankSize: number;
  /** Urban people as a share of all people in the alluvium, and in Egypt */
  coreUrban: number;
  egyptUrban: number;
  /** The alluvium's people over its static carrying capacity */
  coreDensity: number;
}

/** Cities this big or bigger enter the rank-size fit. */
const RANK_SIZE_MIN = 1000;

/** Slope of ln(size) on ln(rank) by least squares (Zipf's law: about -1). NaN for fewer than 5 sizes. */
export function rankSizeSlope(sizes: number[]): number {
  const s = sizes.filter((x) => x > 0).sort((a, b) => b - a);
  if (s.length < 5) return NaN;
  const xs = s.map((_, i) => Math.log(i + 1));
  const ys = s.map((v) => Math.log(v));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return num / den;
}

export class RunRecorder {
  readonly samples: Sample[] = [];
  private readonly regions: Regions;
  /** Per edge: consecutive years it has been a border between two polities. */
  private readonly borderAge: Int32Array;
  /** Over all samples: long-lived (>= 200y) polity borders, and how many lie on big rivers. */
  longBorders = 0;
  longBordersOnRiver = 0;
  /** Over all samples: owned-owned edges, and how many are big-river edges (the "chance" rate). */
  ownedEdges = 0;
  ownedRiverEdges = 0;
  /** Per polity id: largest share of all people it held at any sample. */
  peakShare: number[] = [];
  /** Stasis: polity-windows (between consecutive samples, polity alive at both) and how many had no border change. */
  stasisWindows = 0;
  stasisStill = 0;
  private prevOwner: Int32Array | null = null;
  readonly regional: RegionRecorder;

  /** Per sample (from SYNCHRONY_FROM): population-weighted mean asabiyya per tile (NaN where a tile has nobody). */
  readonly tileA: Float64Array[] = [];
  /** Per sample (from SYNCHRONY_FROM): people per tile. */
  readonly tileP: Float64Array[] = [];
  /** Per sample (from SYNCHRONY_FROM), on each tile's rain-fed dry margins: herders' share of people (NaN without people) and the slow (decadal + centennial) rain anomaly (NaN without climate). */
  readonly tileMarginHerders: Float64Array[] = [];
  readonly tileMarginRain: Float64Array[] = [];
  /** The alluvium's static carrying capacity (set at the first sample). */
  private coreK = 0;
  /** The alluvium's carrying capacity now: the year-0 value, unless canals (canals.ts) change L as the run goes. */
  private coreKNow(sim: Sim): number {
    if (!sim.config.canals) return this.coreK;
    const x = capacityPerLabor(sim.config);
    const { L } = sim.statics;
    let K = 0;
    for (let i = 0; i < L.length; i++) if (this.regions.core[i]) K += x * L[i];
    return K;
  }

  /** Tiles holding >= HEAVY_TILE of the map's carrying capacity (set at the first sample). */
  heavyTiles: number[] = [];
  /** Per polity id: most people it held at any sample. */
  private peakPeople: number[] = [];
  /** Per polity id: 1 once its first collapse is recorded (or it collapsed before SYNCHRONY_FROM). */
  private collapsed: number[] = [];
  /** First collapses of significant polities from SYNCHRONY_FROM: sample year and capital position (km). */
  readonly collapses: Collapse[] = [];
  private readonly tileOf: Int32Array;
  private readonly tileCount: number;

  /**
   * `from`: the year this recorder starts at. Sample years are re-based to it
   * and scoreRun() scores events and polities from it on, so a recorder
   * attached at year `from` scores the stretch after it as if it were a run
   * starting at year 0 (scripts/transient.ts). 0 for a whole run.
   */
  constructor(
    private readonly map: WorldMap,
    private readonly grid: HexGrid,
    readonly from = 0,
  ) {
    this.regions = regions(map);
    this.regional = new RegionRecorder(map);
    this.borderAge = new Int32Array(grid.edgeCount);
    // Square-ish tiles of TILE_KM over the grid (rows are 0.866 hex widths apart).
    const tw = Math.max(1, Math.round(TILE_KM / map.hexKm));
    const th = Math.max(1, Math.round(TILE_KM / (map.hexKm * 0.866)));
    const cols = Math.ceil(grid.width / tw);
    this.tileCount = cols * Math.ceil(grid.height / th);
    this.tileOf = new Int32Array(grid.cellCount);
    for (let i = 0; i < grid.cellCount; i++) {
      const row = Math.floor(i / grid.width);
      this.tileOf[i] = Math.floor(row / th) * cols + Math.floor((i - row * grid.width) / tw);
    }
  }

  /** Tiles holding >= HEAVY_TILE of the map's static carrying capacity K = x* L. */
  private findHeavyTiles(sim: Sim): void {
    const x = capacityPerLabor(sim.config);
    const { L } = sim.statics;
    const K = new Float64Array(this.tileCount);
    let total = 0;
    for (let i = 0; i < L.length; i++) {
      if (this.regions.core[i]) this.coreK += x * L[i];
      K[this.tileOf[i]] += x * L[i];
      total += x * L[i];
    }
    for (let t = 0; t < this.tileCount; t++) if (total > 0 && K[t] >= HEAVY_TILE * total) this.heavyTiles.push(t);
  }

  /**
   * A significant polity's first collapse: the first sample at which it is
   * dead or holds fewer than COLLAPSE_FALL of its peak people. Recorded from
   * SYNCHRONY_FROM; one per polity.
   */
  private recordCollapses(sim: Sim, pop: Float64Array): void {
    const year = sim.year - this.from;
    const km = this.map.hexKm;
    for (const p of sim.state.polities) {
      const k = p.id;
      if (this.collapsed[k]) continue;
      const peak = Math.max(this.peakPeople[k] ?? 0, pop[k]);
      this.peakPeople[k] = peak;
      if ((this.peakShare[k] ?? 0) < SIGNIFICANT_SHARE) continue;
      if (p.deathYear === null && pop[k] >= COLLAPSE_FALL * peak) continue;
      this.collapsed[k] = 1;
      if (sim.year < SYNCHRONY_FROM) continue;
      const [cx, cy] = cellCenter(this.grid, p.center);
      this.collapses.push({ year, x: cx * km, y: cy * km });
    }
  }

  /** Margins cycle (Phase 3): per tile, herders' share on the dry margins and the slow rain anomaly there. */
  private sampleMargins(sim: Sim): void {
    const { margin } = this.regions;
    const { P } = sim.state;
    const H = sim.state.herders;
    const st = sim.statics.climate;
    const cs = sim.state.climate;
    const { riverAccess } = sim.statics;
    const ppl = new Float64Array(this.tileCount);
    const herd = new Float64Array(this.tileCount);
    const z = new Float64Array(this.tileCount);
    const cells = new Float64Array(this.tileCount);
    const wd = Math.sqrt(Math.max(0, sim.config.shockDecadal));
    const wc = Math.sqrt(Math.max(0, sim.config.shockCentennial));
    for (let i = 0; i < P.length; i++) {
      if (!margin[i] || riverAccess[i] > 0 || (this.map.oasis?.[i] ?? 0)) continue;
      const t = this.tileOf[i];
      const h = H ? H[i] : 0;
      ppl[t] += P[i] + h;
      herd[t] += h;
      if (st && cs) {
        let zi = 0;
        for (let k = 0; k < 4; k++) {
          const node = st.nodeOf[i * 4 + k];
          zi += st.nodeWeight[i * 4 + k] * (wd * cs.decadal[node] + wc * cs.centennial[node]);
        }
        z[t] += zi;
        cells[t]++;
      }
    }
    this.tileMarginHerders.push(herd.map((x, t) => (ppl[t] > 0 ? x / ppl[t] : NaN)));
    this.tileMarginRain.push(z.map((x, t) => (cells[t] > 0 ? x / cells[t] : NaN)));
  }

  /** Per overlord: its bloc's share of all people at each sample at which it had vassals or had had them */
  readonly blocs = new Map<number, { year: number; share: number }[]>();
  /** Vassal-years seen, under kin (cultural distance < KIN) and foreign overlords; people under overlords per sample; most vassals at once */
  vassalYears = { kin: 0, foreign: 0 };
  readonly vassalShare: number[] = [];
  mostVassals = 0;

  private sampleVassals(sim: Sim, pop: Float64Array, bloc: Float64Array, total: number): void {
    const n = new Map<number, number>();
    let under = 0;
    for (const p of sim.state.polities) {
      if (p.deathYear !== null || !p.overlord) continue;
      under += pop[p.id];
      n.set(p.overlord, (n.get(p.overlord) ?? 0) + 1);
      this.vassalYears[p.foreign! < KIN ? "kin" : "foreign"] += SAMPLE_EVERY;
    }
    this.vassalShare.push(total > 0 ? under / total : 0);
    for (const [k, count] of n) {
      this.mostVassals = Math.max(this.mostVassals, count);
      if (!this.blocs.has(k)) this.blocs.set(k, []);
    }
    for (const [k, series] of this.blocs) series.push({ year: sim.year, share: total > 0 ? bloc[k] / total : 0 });
  }

  /** Call every SAMPLE_EVERY years. */
  sample(sim: Sim): void {
    this.regional.sample(sim);
    const { P, owner, polities } = sim.state;
    const { core, highland, egypt, margin } = this.regions;
    const { riverAccess } = sim.statics;
    const { map, grid } = this;
    if (!this.heavyTiles.length) this.findHeavyTiles(sim);
    const nPol = polities.length + 1;
    const corePop = new Float64Array(nPol);
    const townPop: number[] = [];
    const { catchment } = sim.state;
    const egyptPop = new Float64Array(nPol);
    let egyptTotal = 0;
    const pop = new Float64Array(nPol);
    let coreTotal = 0;
    let total = 0;
    let hlTotal = 0;
    let hlForeign = 0;
    let marginPeople = 0;
    let raidSum = 0;
    let hlUrban = 0;
    const raid = sim.state.raid;
    const O = sim.state.outsiders;
    let outs = 0;
    let coreOuts = 0;
    let herders = 0;
    let marginHerders = 0;
    const H = sim.state.herders;
    for (let i = 0; i < P.length; i++) {
      const k = owner[i];
      total += P[i];
      const h = H ? H[i] : 0;
      herders += h;
      if (raid) raidSum += raid[i] * P[i];
      if (O) {
        outs += O[i];
        if (core[i]) coreOuts += O[i];
      }
      if (highland[i] && map.land[i]) hlUrban += sim.state.urban[i] + sim.state.residents[i];
      if (margin[i] && riverAccess[i] === 0 && !(map.oasis?.[i] ?? 0)) {
        marginPeople += P[i] + h;
        marginHerders += h;
      }
      pop[k] += P[i];
      if (core[i]) {
        coreTotal += P[i];
        corePop[k] += P[i];
        // A town nobody rules is a city-state too (towns.ts).
        if (!k && sim.config.towns && catchment[i]) townPop[catchment[i]] = (townPop[catchment[i]] ?? 0) + P[i];
      }
      if (egypt[i]) {
        egyptTotal += P[i];
        egyptPop[k] += P[i];
      }
      if (highland[i] && map.land[i]) {
        hlTotal += P[i];
        if (k && map.elevation[polities[k - 1].center] < 400) hlForeign += P[i];
      }
    }
    // Unity is judged by blocs: an overlord with his vassals is one power (vassals.ts). Without vassals a bloc is a polity.
    const byBloc = (x: Float64Array): Float64Array => {
      if (!vassalState) return x;
      const out = new Float64Array(nPol);
      for (let k = 1; k < nPol; k++) if (x[k]) out[blocOf(polities, k)] += x[k];
      return out;
    };
    const vassalState = sim.config.vassals;
    const coreBloc = byBloc(corePop);
    const egyptBloc = byBloc(egyptPop);
    const popBloc = byBloc(pop);
    if (vassalState) this.sampleVassals(sim, pop, popBloc, total);
    let coreLargest = 0;
    let coreSignificant = coreTotal > 0 ? townPop.filter((x) => x / coreTotal >= 0.05).length : 0;
    let largest = 0;
    let egyptLargest = 0;
    let coreLeader = 0;
    let egyptLeader = 0;
    for (let k = 1; k < nPol; k++) {
      if (total > 0) this.peakShare[k] = Math.max(this.peakShare[k] ?? 0, pop[k] / total);
      if (egyptTotal > 0 && egyptBloc[k] / egyptTotal > egyptLargest) {
        egyptLargest = egyptBloc[k] / egyptTotal;
        egyptLeader = k;
      }
      if (coreTotal > 0) {
        if (coreBloc[k] / coreTotal > coreLargest) coreLeader = k;
        coreLargest = Math.max(coreLargest, coreBloc[k] / coreTotal);
        if (corePop[k] / coreTotal >= 0.05) coreSignificant++;
      }
      if (total > 0) largest = Math.max(largest, popBloc[k] / total);
    }
    this.recordCollapses(sim, pop);
    const { urban, residents, cities } = sim.state;
    let coreUrban = 0;
    let coreFed = 0;
    let egyptUrban = 0;
    let egyptFed = 0;
    const sizes: number[] = [];
    for (const c of cities) {
      if (c.abandonedYear !== null) continue;
      const u = urban[c.cell] + residents[c.cell];
      if (u >= RANK_SIZE_MIN) sizes.push(u);
      if (core[c.cell]) {
        coreUrban += u;
        coreFed += urban[c.cell];
      }
      if (egypt[c.cell]) {
        egyptUrban += u;
        egyptFed += urban[c.cell];
      }
    }
    this.samples.push({
      largestCity: sizes.length ? Math.max(...sizes) : Math.max(0, ...cities.map((c) => urban[c.cell] + residents[c.cell])),
      rankSize: rankSizeSlope(sizes),
      // Resident farmers are already in the region's P; tribute-fed people aren't.
      coreUrban: coreUrban / Math.max(1, coreFed + coreTotal),
      egyptUrban: egyptUrban / Math.max(1, egyptFed + egyptTotal),
      year: sim.year - this.from,
      coreLargest,
      coreLeader,
      coreDensity: this.coreKNow(sim) > 0 ? coreTotal / this.coreKNow(sim) : 0,
      coreSignificant,
      largest,
      highlandForeign: hlTotal > 0 ? hlForeign / hlTotal : 0,
      egyptLargest,
      egyptLeader,
      marginPeople,
      marginShare: total + herders > 0 ? marginPeople / (total + herders) : 0,
      herderShare: total + herders > 0 ? herders / (total + herders) : 0,
      marginHerderShare: marginPeople > 0 ? marginHerders / marginPeople : 0,
      raidLoad: total > 0 ? raidSum / total : 0,
      outsiderShare: total > 0 ? outs / total : 0,
      coreOutsiderShare: coreTotal > 0 ? coreOuts / coreTotal : 0,
      // Residents are already in P; tribute-fed people aren't.
      highlandUrban: hlTotal > 0 ? hlUrban / (hlTotal + hlUrban) : 0,
    });

    if (sim.year >= SYNCHRONY_FROM) {
      const { A } = sim.state;
      const w = new Float64Array(this.tileCount);
      const a = new Float64Array(this.tileCount);
      for (let i = 0; i < P.length; i++) {
        if (!map.land[i] || P[i] <= 0) continue;
        w[this.tileOf[i]] += P[i];
        a[this.tileOf[i]] += P[i] * A[i];
      }
      this.tileA.push(a.map((x, t) => (w[t] > 0 ? x / w[t] : NaN)));
      this.tileP.push(w);
      this.sampleMargins(sim);
    }

    // Stasis: which polities' territory changed since the last sample.
    if (this.prevOwner) {
      const changed = new Uint8Array(nPol);
      const cells = new Int32Array(nPol);
      const prev = this.prevOwner;
      for (let i = 0; i < owner.length; i++) {
        if (owner[i] < nPol) cells[owner[i]]++;
        if (owner[i] === prev[i]) continue;
        if (owner[i] < nPol) changed[owner[i]] = 1;
        if (prev[i] < nPol) changed[prev[i]] = 1;
      }
      for (const p of polities) {
        if (p.deathYear !== null || p.birthYear > sim.year - SAMPLE_EVERY || cells[p.id] < STASIS_MIN_CELLS) continue;
        this.stasisWindows++;
        if (!changed[p.id]) this.stasisStill++;
      }
    }
    this.prevOwner = owner.slice();

    // Border ages and river frontiers.
    for (let i = 0; i < grid.cellCount; i++) {
      for (let d = 0; d < 3; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j < 0) continue;
        const e = i * 3 + d;
        const a = owner[i];
        const b = owner[j];
        if (!a || !b) {
          this.borderAge[e] = 0;
          continue;
        }
        const river = map.riverFlow[e] >= 100;
        this.ownedEdges++;
        if (river) this.ownedRiverEdges++;
        if (a !== b) {
          this.borderAge[e] += SAMPLE_EVERY;
          if (this.borderAge[e] >= 200) {
            this.longBorders++;
            if (river) this.longBordersOnRiver++;
          }
        } else this.borderAge[e] = 0;
      }
    }
  }
}

/** A significant polity's first collapse (RunRecorder.collapses). */
export interface Collapse {
  year: number;
  /** Capital position, km */
  x: number;
  y: number;
}

export interface TargetResult {
  name: string;
  pass: boolean;
  value: string;
  /**
   * Continuous score with 1 on the bar and higher better: value / bar for
   * "at least" targets, bar / value (capped at SCORE_CAP) for "at most" ones.
   * For a range, the nearer edge. Batch reports judge a target by the median over seeds.
   */
  score?: number;
  /** Passes on nearly every seed whatever changes, so it warns of breakage but doesn't rank changes: reports list it apart. */
  guard?: true;
}

/** Scores of "at most" targets are capped here, so a near-zero value doesn't swamp a median. */
const SCORE_CAP = 10;

export interface RunScore {
  seed: number;
  years: number;
  targets: TargetResult[];
  /** "Interesting to watch" (spec open question) */
  birthsPerCentury: number;
  largestShareSd: number;
  /** Lifetimes of significant polities (peak >= SIGNIFICANT_SHARE of all people) */
  lifetimes: Lifetimes;
  /**
   * Synchrony of cohesion cycles across ~300 km tiles, Loreau and de
   * Mazancourt's phi: var(sum of tile series) / (sum of tile SDs)^2, from 0
   * (tiles rise and fall independently or in compensation) to 1 (all in step).
   * Tile series are population-weighted mean asabiyya, sampled every
   * SAMPLE_EVERY years after SYNCHRONY_FROM.
   */
  synchrony: number;
  /** City measures, means over samples from year 300 (cities.ts) */
  urban: UrbanScore;
  /** Share of polity-windows (SAMPLE_EVERY years, polity alive throughout) with no border change at all */
  stasis: number;
  /** Phase 2 measures (docs/shocks-design.md, section 4), from SYNCHRONY_FROM */
  population: PopulationScore;
  /** Cities sacked per century */
  sacksPerCentury: number;
  /** Share of polities founded (not split) on rain-fed land: no river access, marsh or oasis */
  rainfedFoundings: number;
  /** Phase 3 measures (docs/pastoralists-design.md, section 9) */
  /** Phase 3; missing in reports written before Oct 22, 2026 */
  outsiders: OutsiderScore;
  /** Overlords and vassals (docs/vassals-design.md); only with vassals on */
  vassals?: VassalScore;
  /** Who rules where (sim/regional.ts); missing in reports written before Dec 22, 2026 */
  regions?: RegionScore;
}

export interface VassalScore {
  /** Mean share of all people living in vassal states */
  share: number;
  /** Most vassals one overlord had at once */
  most: number;
  /** Largest share of all people one bloc ever held */
  peak: number;
  /** Blocs that ever held EMPIRE_SHARE of all people, with the median years from half their peak up to it, and from it down to half */
  empires: number;
  rise: number;
  fall: number;
  /** Per century */
  submissions: number;
  switches: number;
  annexations: number;
  /** Times a vassal broke free per 100 vassal-years, under kin and under foreign overlords, and the share of all such breaks under a new king */
  breaksKin: number;
  breaksForeign: number;
  heirShare: number;
  /** Empires whose founding state had once been a vassal itself */
  risen: number;
}

export interface OutsiderScore {
  /** "Akkad moment": longest stretch (years) one polity held >= HEGEMONY_SHARE of the alluvium's people */
  coreHegemony: number;
  /** The same for Egypt (0 off the near_east map) */
  egyptHegemony: number;
  /** Mean share of all people living on the dry margins, from SYNCHRONY_FROM */
  marginShare: number;
  /** Largest fall of the margins' people from a running peak, from SYNCHRONY_FROM (0..1) */
  marginFall: number;
  /** Mean herders' share of all people, and of the margins' people, from SYNCHRONY_FROM */
  herderShare: number;
  marginHerderShare: number;
  /** Means over samples from SYNCHRONY_FROM: farmers' raid load, settled outsiders' share (all, alluvium), highland urban share */
  raidLoad: number;
  outsiderShare: number;
  coreOutsiderShare: number;
  highlandUrban: number;
  /**
   * Margins cycle: median over tiles (with margin people at every sample) of the
   * correlation between herders' share of the margins' people and the slow rain
   * anomaly there. Negative = droughts turn people to herding. NaN without
   * herders or climate.
   */
  marginCycle: number;
  /** Takeovers (events), how many took a whole state, how many founded a significant polity (>= SIGNIFICANT_SHARE of all people at a sample), and how many founded one that later held >= 50% of the alluvium's or Egypt's people */
  takeovers: number;
  wholeTakeovers: number;
  significantTakeovers: number;
  coreTakeovers: number;
}

export interface UrbanScore {
  /** Biggest city at any sample */
  largestEver: number;
  /** Mean over samples of the biggest city */
  meanLargest: number;
  /** Mean rank-size slope (samples with at least 5 cities of RANK_SIZE_MIN) */
  rankSize: number;
  /** Mean urban share of people, alluvium and Egypt (0 off the near_east map) */
  coreShare: number;
  egyptShare: number;
}

export interface PopulationScore {
  /** Median over heavy tiles of each tile's largest fall from a running peak (0..1) */
  swing: number;
  /** Heavy tiles (>= HEAVY_TILE of the map's carrying capacity) */
  tiles: number;
  /** phi over heavy tiles' population series */
  synchrony: number;
  /** First collapses of significant polities */
  collapses: number;
  /** Pairs of collapses more than COLLAPSE_KM apart, and their timing relative to chance (1 = independent) */
  farPairs: number;
  collapseSync: number;
}

export interface Lifetimes {
  /** Significant polities born during the run */
  count: number;
  /** Median lifetime in years (polities still alive at the end count up to the end) */
  median: number;
  /** How many lasted at least LONG_LIVED years */
  longLived: number;
  /** Longest lifetime in years */
  longest: number;
}

function vassalScore(rec: RunRecorder, sim: Sim, events: readonly SimEvent[], span: number): VassalScore {
  const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
  const centuries = Math.max(1, span) / 100;
  const once = new Set<number>();
  for (const e of sim.events) if (e.type === "submitted") once.add(e.polity);
  const broke = events.filter((e) => e.type === "freed" && e.cause === "broke") as Extract<SimEvent, { type: "freed" }>[];
  const rises: number[] = [];
  const falls: number[] = [];
  let peak = 0;
  let empires = 0;
  let risen = 0;
  for (const [k, series] of rec.blocs) {
    let top = series[0];
    for (const x of series) if (x.share > top.share) top = x;
    peak = Math.max(peak, top.share);
    if (top.share < EMPIRE_SHARE) continue;
    empires++;
    if (once.has(k)) risen++;
    let from = series[0].year;
    for (const x of series) if (x.year < top.year && x.share < top.share / 2) from = x.year;
    rises.push(top.year - from);
    const end = series.find((x) => x.year > top.year && x.share < top.share / 2);
    if (end) falls.push(end.year - top.year); // an empire still standing at the end has not fallen
  }
  const count = (f: (e: SimEvent) => boolean) => events.filter(f).length / centuries;
  return {
    share: mean(rec.vassalShare),
    most: rec.mostVassals,
    peak,
    empires,
    rise: median(rises),
    fall: median(falls),
    submissions: count((e) => e.type === "submitted" && !e.from),
    switches: count((e) => e.type === "submitted" && e.from > 0),
    annexations: count((e) => e.type === "absorbed" && !!e.annexed),
    breaksKin: (100 * broke.filter((e) => e.foreign < KIN).length) / Math.max(1, rec.vassalYears.kin),
    breaksForeign: (100 * broke.filter((e) => e.foreign >= KIN).length) / Math.max(1, rec.vassalYears.foreign),
    heirShare: broke.length ? broke.filter((e) => e.heir).length / broke.length : NaN,
    risen,
  };
}

/** Scores a finished run. `densestInCore` is computed from the final state. */
export function scoreRun(seed: number, sim: Sim, rec: RunRecorder, map: WorldMap, origin = rec): RunScore {
  const { core, egypt, egyptCells } = regions(map);
  const s = rec.samples;
  // City-states first and Egypt are about the start of state formation: `origin` records from the run's start.
  const whole = origin.samples;
  // Samples from year y of the run (sample years count from the recorder's start).
  const after = (y: number) => s.filter((x) => x.year + rec.from >= y);
  // Years since the recorder started, and the events since then.
  const span = sim.year - rec.from;
  const events = rec.from ? sim.events.filter((e) => e.year >= rec.from) : sim.events;

  // 1. Alluvial concentration: densest 100 cells, share in the alluvium (or, on
  // maps with the Nile, in the alluvium or Egypt: the spec's "and along the Nile").
  const cells: number[] = [];
  for (let i = 0; i < map.land.length; i++) if (map.land[i]) cells.push(i);
  cells.sort((a, b) => sim.state.P[b] - sim.state.P[a]);
  const top = cells.slice(0, 100);
  const inCore = top.filter((i) => core[i] || egypt[i]).length / top.length;

  // 2. City-states before territorial states.
  const firstLarge = whole.find((x) => x.coreLargest >= 0.5)?.year ?? Infinity;
  const before = whole.filter((x) => x.year >= 100 && x.year < firstLarge);
  const meanCityStates = before.length ? before.reduce((a, x) => a + x.coreSignificant, 0) / before.length : 0;

  // 3. Unites, then breaks up: one bloc holds half the alluvium for a century, and later nobody does for a century (regional.ts).
  // Until Dec 22, 2026: a rise to 50% and a fall below 25%, a bar set for single states, which vassals made nearly unreachable.
  const episodes = breakups(s.map((x) => ({ year: x.year, leader: x.coreLeader, share: x.coreLargest })));
  const peakCore = Math.max(0, ...s.map((x) => x.coreLargest));

  // 4. Highland resistance: highland people mostly not ruled from the lowlands.
  const late = after(CITIES_FROM);
  const foreign = late.length ? late.reduce((a, x) => a + x.highlandForeign, 0) / late.length : 0;

  // 6. Rivers as frontiers: long-lived borders on big rivers vs chance.
  const riverRate = rec.ownedRiverEdges / Math.max(1, rec.ownedEdges);
  const longRate = rec.longBordersOnRiver / Math.max(1, rec.longBorders);
  const riverX = riverRate > 0 ? longRate / riverRate : 0;

  const births = events.filter((e) => e.type === "founded" || e.type === "split" || e.type === "takeover").length;
  const shares = s.map((x) => x.largest);
  const mean = shares.reduce((a, b) => a + b, 0) / Math.max(1, shares.length);
  const sd = Math.sqrt(shares.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, shares.length));

  // 5. Egypt united: one bloc holds HEGEMONY_SHARE of Egypt's people for at least half the scored years. Dynastic Egypt was one
  // kingdom for some four fifths of 3000-1000 BCE, so this is loose. Until Dec 22, 2026 it had to unite sooner and for longer
  // than the alluvium in the same run, so a change that united the alluvium failed Egypt.
  const egyptUnity = unity(s, (x) => x.egyptLargest, HEGEMONY_SHARE);

  const fmtYear = (y: number) => (y === Infinity ? "never" : `year ${y}`);
  const population = populationScore(rec);
  const life = lifetimes(sim, rec);
  const stasis = rec.stasisStill / Math.max(1, rec.stasisWindows);
  const [lifeMin, lifeMax] = LIFETIME_RANGE;
  const [stasisMin, stasisMax] = STASIS_RANGE;
  const fromMid = after(SYNCHRONY_FROM);
  const density = fromMid.length ? fromMid.reduce((a, x) => a + x.coreDensity, 0) / fromMid.length : 0;
  const egyptTarget: TargetResult[] = egyptCells
    ? [
        {
          name: "Egypt united",
          pass: egyptUnity.share >= EGYPT_BAR,
          score: egyptUnity.share / EGYPT_BAR,
          value: `one power held 75% of Egypt ${(100 * egyptUnity.share).toFixed(0)}% of the time (first ${fmtYear(egyptUnity.first)}, longest spell ${egyptUnity.longest} y)`,
        },
      ]
    : [];
  return {
    seed,
    years: span,
    targets: [
      {
        name: "Alluvial concentration",
        guard: true,
        pass: inCore >= 0.8,
        score: inCore / 0.8,
        value: `${(100 * inCore).toFixed(0)}% of densest 100 cells in the alluvium${egyptCells ? " or Egypt" : ""}`,
      },
      {
        name: "City-states before territorial states",
        pass: firstLarge >= 300 && meanCityStates >= 3,
        // Both parts must clear their bars; the weaker one scores.
        score: Math.min(firstLarge / 300, meanCityStates / 3),
        value: `first >50% of alluvium: ${fmtYear(firstLarge)}; ${meanCityStates.toFixed(1)} sizeable polities there before`,
      },
      {
        name: "Unites, then breaks up",
        pass: episodes >= 1,
        score: episodes,
        value: `${episodes} times a century of one power, then a century of none; peak hold ${(100 * peakCore).toFixed(0)}% of alluvium`,
      },
      {
        name: "Highland resistance",
        pass: foreign <= 0.3,
        score: Math.min(SCORE_CAP, 0.3 / Math.max(foreign, 1e-9)),
        value: `${(100 * foreign).toFixed(0)}% of highland people ruled from the lowlands (mean from year ${Math.max(rec.from, CITIES_FROM)})`,
      },
      {
        name: "Rivers as frontiers",
        guard: true,
        pass: riverX >= 1.5,
        score: riverX / 1.5,
        value: `long-lived borders on big rivers ${riverX.toFixed(2)}x chance`,
      },
      ...egyptTarget,
      // Phase 2 targets, then guards (docs/shocks-design.md, section 4).
      {
        name: "Population swing",
        guard: true,
        pass: population.swing >= SWING_BAR,
        score: population.swing / SWING_BAR,
        value: `median tile's largest fall ${(100 * population.swing).toFixed(0)}% (${population.tiles} tiles, from year ${Math.max(rec.from, SYNCHRONY_FROM)})`,
      },
      {
        name: "Collapse synchrony",
        pass: population.collapseSync <= COLLAPSE_SYNC_BAR,
        score: Math.min(SCORE_CAP, COLLAPSE_SYNC_BAR / Math.max(population.collapseSync, 1e-9)),
        value: `far-apart collapses within ${SAMPLE_EVERY} y of each other ${population.collapseSync.toFixed(2)}x chance (${population.collapses} collapses, ${population.farPairs} pairs > ${COLLAPSE_KM} km)`,
      },
      {
        name: "State lifetimes",
        pass: life.median >= lifeMin && life.median <= lifeMax,
        score: life.median > 0 ? Math.min(life.median / lifeMin, lifeMax / life.median) : 0,
        value: `median ${life.median} y over ${life.count} significant polities (range ${lifeMin}-${lifeMax})`,
      },
      {
        name: "Alluvial density",
        guard: true,
        pass: density >= DENSITY_BAR,
        score: density / DENSITY_BAR,
        value: `the alluvium holds ${(100 * density).toFixed(0)}% of its carrying capacity on average from year ${Math.max(rec.from, SYNCHRONY_FROM)}`,
      },
      {
        name: "Stasis in range",
        pass: stasis >= stasisMin && stasis <= stasisMax,
        score: stasis > 0 ? Math.min(stasis / stasisMin, stasisMax / stasis) : 0,
        value: `${(100 * stasis).toFixed(1)}% of ${SAMPLE_EVERY}-year polity windows without border change (range ${100 * stasisMin}-${100 * stasisMax}%)`,
      },
    ],
    birthsPerCentury: (100 * births) / Math.max(1, span),
    largestShareSd: sd,
    lifetimes: life,
    synchrony: synchrony(rec.tileA),
    urban: urbanScore(after(CITIES_FROM)),
    stasis,
    population,
    sacksPerCentury: (100 * events.filter((e) => e.type === "sacked").length) / Math.max(1, span),
    rainfedFoundings: rainfedShare(sim, map, events),
    outsiders: outsiderScore(s, after(SYNCHRONY_FROM), rec, events),
    ...(sim.config.vassals ? { vassals: vassalScore(rec, sim, events, span) } : {}),
    regions: origin.regional.score(rec.from),
  };
}

/** Phase 3 measures, reported only (docs/pastoralists-design.md, section 9). */
function outsiderScore(s: Sample[], mid: Sample[], rec: RunRecorder, events: readonly SimEvent[]): OutsiderScore {
  const taken = events.filter((e) => e.type === "takeover");
  const ids = new Set(taken.map((e) => e.polity));
  const core = new Set<number>();
  for (const x of s) {
    if (x.coreLargest >= 0.5 && ids.has(x.coreLeader)) core.add(x.coreLeader);
    if (x.egyptLargest >= 0.5 && ids.has(x.egyptLeader)) core.add(x.egyptLeader);
  }
  let share = 0;
  let herders = 0;
  let marginHerders = 0;
  for (const x of mid) {
    share += x.marginShare;
    herders += x.herderShare;
    marginHerders += x.marginHerderShare;
  }
  return {
    coreHegemony: hegemony(s, (x) => x.coreLargest, (x) => x.coreLeader),
    egyptHegemony: hegemony(s, (x) => x.egyptLargest, (x) => x.egyptLeader),
    marginShare: mid.length ? share / mid.length : 0,
    marginFall: largestFall(mid.map((x) => x.marginPeople)),
    herderShare: mid.length ? herders / mid.length : 0,
    raidLoad: mid.length ? mid.reduce((a, x) => a + x.raidLoad, 0) / mid.length : 0,
    outsiderShare: mid.length ? mid.reduce((a, x) => a + x.outsiderShare, 0) / mid.length : 0,
    coreOutsiderShare: mid.length ? mid.reduce((a, x) => a + x.coreOutsiderShare, 0) / mid.length : 0,
    highlandUrban: mid.length ? mid.reduce((a, x) => a + x.highlandUrban, 0) / mid.length : 0,
    marginHerderShare: mid.length ? marginHerders / mid.length : 0,
    marginCycle: marginCycle(rec),
    takeovers: taken.length,
    wholeTakeovers: taken.filter((e) => e.type === "takeover" && e.whole).length,
    significantTakeovers: [...ids].filter((k) => (rec.peakShare[k] ?? 0) >= SIGNIFICANT_SHARE).length,
    coreTakeovers: core.size,
  };
}

/** Median, the mean of the middle two for an even count; NaN for none. */
export function median(xs: readonly number[]): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length & 1 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** See OutsiderScore.marginCycle. */
function marginCycle(rec: RunRecorder): number {
  const hs = rec.tileMarginHerders;
  const zs = rec.tileMarginRain;
  if (hs.length < 4) return NaN;
  const cors: number[] = [];
  for (let t = 0; t < hs[0].length; t++) {
    const x = hs.map((v) => v[t]);
    const y = zs.map((v) => v[t]);
    if (x.some((v) => !Number.isFinite(v)) || y.some((v) => !Number.isFinite(v))) continue;
    const mx = x.reduce((a, b) => a + b, 0) / x.length;
    const my = y.reduce((a, b) => a + b, 0) / y.length;
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    for (let k = 0; k < x.length; k++) {
      sxy += (x[k] - mx) * (y[k] - my);
      sxx += (x[k] - mx) ** 2;
      syy += (y[k] - my) ** 2;
    }
    if (sxx > 0 && syy > 0) cors.push(sxy / Math.sqrt(sxx * syy));
  }
  return median(cors);
}

/** Longest stretch (years) in which one and the same polity held >= HEGEMONY_SHARE of a region's people. */
function hegemony(samples: Sample[], share: (x: Sample) => number, leader: (x: Sample) => number): number {
  let longest = 0;
  let run = 0;
  let prev = 0;
  for (const x of samples) {
    const k = share(x) >= HEGEMONY_SHARE ? leader(x) : 0;
    run = k && k === prev ? run + 1 : k ? 1 : 0;
    prev = k;
    longest = Math.max(longest, run * SAMPLE_EVERY);
  }
  return longest;
}

function rainfedShare(sim: Sim, map: WorldMap, events: readonly SimEvent[]): number {
  const { riverAccess } = sim.statics;
  let n = 0;
  let rainfed = 0;
  for (const e of events) {
    if (e.type !== "founded") continue;
    n++;
    const c = e.center;
    if (riverAccess[c] < 0.05 && !(map.marsh?.[c] ?? 0) && !(map.oasis?.[c] ?? 0)) rainfed++;
  }
  return n ? rainfed / n : 0;
}

function urbanScore(s: Sample[]): UrbanScore {
  const mean = (f: (x: Sample) => number, xs = s) => (xs.length ? xs.reduce((a, x) => a + f(x), 0) / xs.length : 0);
  const fitted = s.filter((x) => !Number.isNaN(x.rankSize));
  return {
    largestEver: Math.max(0, ...s.map((x) => x.largestCity)),
    meanLargest: mean((x) => x.largestCity),
    rankSize: fitted.length ? mean((x) => x.rankSize, fitted) : NaN,
    coreShare: mean((x) => x.coreUrban),
    egyptShare: mean((x) => x.egyptUrban),
  };
}

function lifetimes(sim: Sim, rec: RunRecorder): Lifetimes {
  const spans: number[] = [];
  for (const p of sim.state.polities) {
    // Polities born before the recorder started are left out (their lifetimes would be cut off at the start).
    if (p.birthYear < rec.from || (rec.peakShare[p.id] ?? 0) < SIGNIFICANT_SHARE) continue;
    spans.push((p.deathYear ?? sim.year) - p.birthYear);
  }
  spans.sort((a, b) => a - b);
  return {
    count: spans.length,
    median: spans.length ? median(spans) : 0,
    longLived: spans.filter((y) => y >= LONG_LIVED).length,
    longest: spans.length ? spans[spans.length - 1] : 0,
  };
}

function populationScore(rec: RunRecorder): PopulationScore {
  const tiles = rec.heavyTiles;
  const falls = tiles.map((t) => largestFall(rec.tileP.map((x) => x[t])));
  const sync = collapseSynchrony(rec.collapses, rec.tileP.length);
  return {
    swing: falls.length ? median(falls) : 0,
    tiles: tiles.length,
    synchrony: synchrony(rec.tileP.map((x) => Float64Array.from(tiles, (t) => x[t]))),
    collapses: rec.collapses.length,
    ...sync,
  };
}

/** Largest fall from a running peak, 1 - x(t) / max(x(s), s <= t); 0 for a series that never falls. */
export function largestFall(series: number[]): number {
  let peak = 0;
  let fall = 0;
  for (const x of series) {
    peak = Math.max(peak, x);
    if (peak > 0) fall = Math.max(fall, 1 - x / peak);
  }
  return fall;
}

/**
 * Collapse synchrony: over pairs of collapses more than COLLAPSE_KM apart,
 * the share within one sample (SAMPLE_EVERY years) of each other, divided by
 * the share expected if collapse samples were drawn at random from the
 * `samples` sample times, (3N - 2) / N^2. 1 = no shared clock, higher = in
 * step. With no far pairs there's no evidence of a shared clock: 1.
 */
export function collapseSynchrony(collapses: Collapse[], samples: number): { farPairs: number; collapseSync: number } {
  let pairs = 0;
  let close = 0;
  for (let i = 0; i < collapses.length; i++) {
    for (let j = i + 1; j < collapses.length; j++) {
      const a = collapses[i];
      const b = collapses[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) <= COLLAPSE_KM) continue;
      pairs++;
      if (Math.abs(a.year - b.year) <= SAMPLE_EVERY) close++;
    }
  }
  const N = Math.max(1, samples);
  const chance = Math.min(1, (3 * N - 2) / (N * N));
  return { farPairs: pairs, collapseSync: pairs ? close / pairs / chance : 1 };
}

/** Loreau-de Mazancourt synchrony over tile series (tiles with a gap are left out). */
export function synchrony(series: Float64Array[]): number {
  if (series.length < 2) return 0;
  const tiles = series[0].length;
  let sumSd = 0;
  const total = new Float64Array(series.length);
  for (let t = 0; t < tiles; t++) {
    if (series.some((x) => Number.isNaN(x[t]))) continue;
    let m = 0;
    for (const x of series) m += x[t];
    m /= series.length;
    let v = 0;
    for (const x of series) v += (x[t] - m) ** 2;
    sumSd += Math.sqrt(v / series.length);
    series.forEach((x, k) => (total[k] += x[t]));
  }
  if (sumSd === 0) return 0;
  const m = total.reduce((a, b) => a + b, 0) / total.length;
  const v = total.reduce((a, b) => a + (b - m) ** 2, 0) / total.length;
  return v / (sumSd * sumSd);
}

/**
 * Unification of a region from samples of its largest polity's share: first
 * sample year at >= `bar`, the longest run of consecutive samples there (in
 * years), and the share of samples there.
 */
function unity(samples: Sample[], share: (x: Sample) => number, bar: number): { first: number; longest: number; share: number } {
  let first = Infinity;
  let longest = 0;
  let run = 0;
  let count = 0;
  for (const x of samples) {
    if (share(x) >= bar) {
      first = Math.min(first, x.year);
      run++;
      count++;
      longest = Math.max(longest, run * SAMPLE_EVERY);
    } else run = 0;
  }
  return { first, longest, share: samples.length ? count / samples.length : 0 };
}

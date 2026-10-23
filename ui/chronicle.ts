import type { SimEvent } from "../sim/index";
import { hexScale } from "../sim/config";
import type { HexGrid } from "../sim/grid";
import type { WorldMap } from "../sim/map";
import type { MoveGraph } from "../sim/rules/movement";
import { seedDistances } from "../sim/rules/culture";
import type { DynamicState } from "../sim/state";
import { titleRank } from "./names";

/**
 * The chronicle: headline moments read from the run (display only; the sim
 * never imports this). Title changes, regional king lists, unifications and
 * obituaries come from samples taken every CHRONICLE_EVERY years in the
 * worker (fixed years, so playback speed can't change them), plus the event
 * log for how a state ended. The chronicle is a pure function of the samples
 * and the events, so a rewritten future (a config change) is handled by
 * dropping later samples and replaying the rest.
 *
 * Regions: kingship is regional, so a state in Egypt never "takes kingship"
 * from one in Sumer. Each land cell belongs to the culture seed nearest it by
 * terrain cost (seeds are the map's, cultures.json); tiny regions merge into
 * their next-nearest seed. A map without seeds is one region.
 */

export const CHRONICLE_EVERY = 5;
/** Regions smaller than this (land cells) merge into their next-nearest seed */
const MIN_REGION_CELLS = 100;
/** Samples a new size class must hold before it's announced (10 years) */
const RANK_HOLD = 2;
/** Kingship of a region: hold the most people there, at least this share of them... */
const KING_SHARE = 1 / 3;
/** ...and at least this many people... */
const KING_MIN_PEOPLE = 10_000;
/** ...for this many samples in a row (25 years) */
const KING_HOLD = 5;
/** Unity: one state holds this share of a region's people for UNITE_HOLD samples; it ends below UNITE_END */
const UNITE_SHARE = 0.75;
const UNITE_HOLD = 2;
const UNITE_END = 0.5;
/** City sizes whose first crossing is a chronicle line (the largest seen is ~29,000; Uruk c. 3000 BCE is put at ~40,000) */
const CITY_MARKS = [10_000, 20_000, 30_000, 40_000];

export interface Regions {
  /** Region per cell, -1 at sea */
  of: Int32Array;
  /** Each region's seed culture (for its name); one region with culture [0, 0, 0] without seeds */
  cultures: number[][];
}

/**
 * Culture regions: each land cell joins the seed nearest it by terrain cost,
 * the same distances the sim blends year-0 culture by (seedCulture), so the
 * region is the seed with the most weight in the cell's culture and every
 * region is one connected area. (Nearest by culture vector was tried first
 * and rejected: a borderland's blend of two seeds can sit closest to a third,
 * distant one, which scattered 1,593 Near East cells into stray pieces.)
 * Land no seed reaches (islands: culture spreads over land only, so their
 * culture is empty) takes the region of the nearest reachable land, counted
 * in hex steps across sea.
 */
export function cultureRegions(map: WorldMap, grid: HexGrid, moveGraph: MoveGraph): Regions {
  const land = map.land;
  const seeds = map.cultureSeeds ?? [];
  const n = land.length;
  const of = new Int32Array(n).fill(-1);
  const whole = (): Regions => {
    for (let i = 0; i < n; i++) if (land[i]) of[i] = 0;
    return { of, cultures: [[0, 0, 0]] };
  };
  if (seeds.length === 0) return whole();
  const { s } = hexScale(map.hexKm);
  const dist = seeds.map((seed) => seedDistances(map, grid, moveGraph, seed, s));
  /** The allowed seed nearest by terrain (ties go to the lower seed), or -1 if none reaches the cell. */
  const nearest = (i: number, allowed: (k: number) => boolean) => {
    let best = -1;
    let bd = Infinity;
    for (let k = 0; k < seeds.length; k++)
      if (allowed(k) && dist[k][i] < bd) {
        bd = dist[k][i];
        best = k;
      }
    return best;
  };
  const seedOf = new Int32Array(n).fill(-1);
  const count = new Array(seeds.length).fill(0);
  for (let i = 0; i < n; i++) {
    if (!land[i]) continue;
    seedOf[i] = nearest(i, () => true);
    if (seedOf[i] >= 0) count[seedOf[i]]++;
  }
  const kept = (k: number) => count[k] >= MIN_REGION_CELLS;
  if (!count.some((_, k) => kept(k))) return whole();
  // Number the kept seeds in seed order.
  const index = new Int32Array(seeds.length).fill(-1);
  const cultures: number[][] = [];
  for (let k = 0; k < seeds.length; k++)
    if (kept(k)) {
      index[k] = cultures.length;
      cultures.push(seeds[k].culture.slice(0, 3));
    }
  for (let i = 0; i < n; i++) if (land[i] && seedOf[i] >= 0) of[i] = index[kept(seedOf[i]) ? seedOf[i] : nearest(i, kept)];
  // Unreached land: breadth-first from all reached land (in cell order, so ties resolve the same way), across sea and land.
  const queue: number[] = [];
  const from = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++)
    if (of[i] >= 0) {
      from[i] = of[i];
      queue.push(i);
    }
  for (let q = 0; q < queue.length; q++) {
    const u = queue[q];
    for (let d = 0; d < 6; d++) {
      const v = grid.neighbors[u * 6 + d];
      if (v < 0 || from[v] >= 0) continue;
      from[v] = from[u];
      queue.push(v);
    }
  }
  for (let i = 0; i < n; i++) if (land[i] && of[i] < 0) of[i] = from[i];
  return { of, cultures };
}

/** One sample: living polities with land, and each region's leading polity. */
export interface ChronicleSample {
  year: number;
  ids: Int32Array;
  people: Float32Array;
  cells: Int32Array;
  centers: Int32Array;
  /** Per region: polity with the most people there (0 = none), its people, and all people there */
  leader: Int32Array;
  leaderPeople: Float32Array;
  regionPeople: Float32Array;
  /** The biggest standing city's cell, people and holder (-1, 0, 0 if none) */
  bigCity: number;
  bigCityPeople: number;
  bigCityHolder: number;
}

export function takeSample(s: Readonly<DynamicState>, regions: Regions): ChronicleSample {
  const m = s.polities.length + 1;
  const people = new Float64Array(m);
  const cells = new Int32Array(m);
  const R = regions.cultures.length;
  const regionPeople = new Float32Array(R);
  const byRegion: Map<number, number>[] = Array.from({ length: R }, () => new Map());
  for (let i = 0; i < s.owner.length; i++) {
    const r = regions.of[i];
    if (r < 0) continue;
    regionPeople[r] += s.P[i];
    const k = s.owner[i];
    if (!k) continue;
    people[k] += s.P[i];
    cells[k]++;
    byRegion[r].set(k, (byRegion[r].get(k) ?? 0) + s.P[i]);
  }
  const live = s.polities.filter((p) => p.deathYear === null && cells[p.id] > 0);
  const leader = new Int32Array(R);
  const leaderPeople = new Float32Array(R);
  for (let r = 0; r < R; r++)
    // Map order is insertion order (cell index order), so ties resolve the same way every time; break them by id anyway.
    for (const [k, v] of byRegion[r]) if (v > leaderPeople[r] || (v === leaderPeople[r] && k < leader[r])) {
      leader[r] = k;
      leaderPeople[r] = v;
    }
  let bigCity = -1;
  let bigCityPeople = 0;
  for (const c of s.cities) {
    if (c.abandonedYear !== null) continue;
    const people = s.urban[c.cell] + s.residents[c.cell];
    if (people > bigCityPeople) {
      bigCity = c.cell;
      bigCityPeople = people;
    }
  }
  return {
    year: s.year,
    bigCity,
    bigCityPeople,
    bigCityHolder: bigCity >= 0 ? s.owner[bigCity] : 0,
    ids: Int32Array.from(live, (p) => p.id),
    people: Float32Array.from(live, (p) => people[p.id]),
    cells: Int32Array.from(live, (p) => cells[p.id]),
    centers: Int32Array.from(live, (p) => p.center),
    leader,
    leaderPeople,
    regionPeople,
  };
}

/** How a state ended. */
export type Ending = { cause: "absorbed"; by: number } | { cause: "collapsed" } | { cause: "outsiders"; by: number };

export type ChronicleEntry =
  /** Reached (or fell back to) a size class: 1 kingdom, 2 empire */
  | { year: number; kind: "title"; polity: number; rank: 1 | 2; rising: boolean; cell: number; first?: boolean }
  /** Took the kingship of a region, from `from` (0 = the first king there) */
  | { year: number; kind: "kingship"; region: number; polity: number; from: number; cell: number }
  | { year: number; kind: "unite"; region: number; polity: number; cell: number; first?: boolean }
  /** The first city ever to reach `mark` people */
  | { year: number; kind: "city"; cell: number; people: number; mark: number; polity: number }
  | { year: number; kind: "disunite"; region: number; polity: number; cell: number }
  /** A state that was ever a kingdom or bigger died */
  | {
      year: number;
      kind: "obit";
      polity: number;
      born: number;
      peakPeople: number;
      peakCells: number;
      peakRank: 1 | 2;
      /** Regions it ever held the kingship of, in the order it took them */
      kingships: number[];
      ending: Ending;
      cell: number;
    };

interface Track {
  announced: number;
  pending: number;
  pendingCount: number;
  peakPeople: number;
  peakCells: number;
  peakRank: number;
  center: number;
  kingships: number[];
}

interface RegionTrack {
  king: number;
  candidate: number;
  count: number;
  united: number;
  uniteCandidate: number;
  uniteCount: number;
}

/**
 * Builds the chronicle from samples in year order. `truncateAfter` drops
 * samples after a year and replays the rest (the events must then be the
 * ones up to that year, as Timeline gives after a config change).
 */
export class Chronicler {
  private readonly samples: ChronicleSample[] = [];
  private tracks = new Map<number, Track>();
  private regionTracks: RegionTrack[] = [];
  private entries: ChronicleEntry[] = [];
  /** Events read so far, and what they say about endings */
  private eventsRead = 0;
  private endings = new Map<number, Ending>();
  private takenWhole = new Map<number, { year: number; by: number }>();
  /** Firsts: the highest title any state has reached, regions ever united, city marks passed */
  private topRank = 0;
  private everUnited = new Set<number>();
  private cityMarks = 0;

  constructor(
    private readonly regionCount: number,
    private readonly hexKm: number,
    /** Birth year of a polity id */
    private readonly born: (id: number) => number,
  ) {
    this.reset();
  }

  /** Adds a sample (if its year is a sample year not yet taken) and the chronicle entries it settles. */
  add(sample: ChronicleSample, events: readonly SimEvent[]): void {
    if (sample.year % CHRONICLE_EVERY !== 0) return;
    const last = this.samples[this.samples.length - 1];
    if (last && sample.year <= last.year) return;
    this.samples.push(sample);
    this.process(sample, events);
  }

  truncateAfter(year: number, events: readonly SimEvent[]): void {
    while (this.samples.length && this.samples[this.samples.length - 1].year > year) this.samples.pop();
    this.reset();
    for (const s of this.samples) this.process(s, events);
  }

  /** Year of the latest sample, or -1 */
  get lastYear(): number {
    return this.samples.length ? this.samples[this.samples.length - 1].year : -1;
  }

  /** Entries up to `year`, in order. */
  upTo(year: number): ChronicleEntry[] {
    let n = this.entries.length;
    while (n > 0 && this.entries[n - 1].year > year) n--;
    return this.entries.slice(0, n);
  }

  private reset(): void {
    this.tracks = new Map();
    this.regionTracks = Array.from({ length: this.regionCount }, () => ({ king: 0, candidate: 0, count: 0, united: 0, uniteCandidate: 0, uniteCount: 0 }));
    this.entries = [];
    this.eventsRead = 0;
    this.endings = new Map();
    this.takenWhole = new Map();
    this.topRank = 0;
    this.everUnited = new Set();
    this.cityMarks = 0;
  }

  private process(s: ChronicleSample, events: readonly SimEvent[]): void {
    const y = s.year;
    const out = this.entries;
    // Polities: size classes and peaks.
    const index = new Map<number, number>();
    for (let k = 0; k < s.ids.length; k++) {
      const id = s.ids[k];
      index.set(id, k);
      const rank = titleRank(s.cells[k], this.hexKm);
      let t = this.tracks.get(id);
      if (!t) {
        // Born at its size: no announcement (a big revolt shows as a split event).
        t = { announced: rank, pending: rank, pendingCount: 0, peakPeople: 0, peakCells: 0, peakRank: rank, center: s.centers[k], kingships: [] };
        this.tracks.set(id, t);
      }
      t.peakPeople = Math.max(t.peakPeople, s.people[k]);
      t.peakCells = Math.max(t.peakCells, s.cells[k]);
      t.center = s.centers[k];
      if (rank === t.announced) t.pendingCount = 0;
      else {
        t.pendingCount = rank === t.pending ? t.pendingCount + 1 : 1;
        t.pending = rank;
        if (t.pendingCount >= RANK_HOLD) {
          const from = t.announced;
          t.announced = rank;
          t.pendingCount = 0;
          // Rising to kingdom or empire for the first time, or falling from empire; falling to a small state, or regaining a title, isn't news.
          if (rank > t.peakRank) {
            out.push({ year: y, kind: "title", polity: id, rank: rank as 1 | 2, rising: true, cell: t.center, ...(rank > this.topRank ? { first: true } : {}) });
            this.topRank = Math.max(this.topRank, rank);
          }
          else if (from === 2 && rank === 1) out.push({ year: y, kind: "title", polity: id, rank: 1, rising: false, cell: t.center });
        }
      }
      t.peakRank = Math.max(t.peakRank, t.announced);
    }
    // Regions: kingship and unity.
    for (let r = 0; r < this.regionCount; r++) {
      const rt = this.regionTracks[r];
      const lead = s.leader[r];
      const share = s.regionPeople[r] > 0 ? s.leaderPeople[r] / s.regionPeople[r] : 0;
      const li = lead ? index.get(lead) : undefined;
      const cell = li !== undefined ? s.centers[li] : -1;
      if (lead && lead !== rt.king && share >= KING_SHARE && s.leaderPeople[r] >= KING_MIN_PEOPLE) {
        rt.count = lead === rt.candidate ? rt.count + 1 : 1;
        rt.candidate = lead;
        if (rt.count >= KING_HOLD) {
          out.push({ year: y, kind: "kingship", region: r, polity: lead, from: rt.king, cell });
          rt.king = lead;
          rt.count = 0;
          this.tracks.get(lead)!.kingships.push(r);
        }
      } else rt.count = 0;
      if (rt.united) {
        if (lead !== rt.united || share < UNITE_END) {
          const t = this.tracks.get(rt.united);
          out.push({ year: y, kind: "disunite", region: r, polity: rt.united, cell: t ? t.center : cell });
          rt.united = 0;
        }
      } else if (lead && share >= UNITE_SHARE) {
        rt.uniteCount = lead === rt.uniteCandidate ? rt.uniteCount + 1 : 1;
        rt.uniteCandidate = lead;
        if (rt.uniteCount >= UNITE_HOLD) {
          out.push({ year: y, kind: "unite", region: r, polity: lead, cell, ...(this.everUnited.has(r) ? {} : { first: true }) });
          this.everUnited.add(r);
          rt.united = lead;
          rt.uniteCount = 0;
        }
      } else rt.uniteCount = 0;
    }
    // The first city of each size.
    while (this.cityMarks < CITY_MARKS.length && s.bigCityPeople >= CITY_MARKS[this.cityMarks]) {
      out.push({ year: y, kind: "city", cell: s.bigCity, people: s.bigCityPeople, mark: CITY_MARKS[this.cityMarks], polity: s.bigCityHolder });
      this.cityMarks++;
    }
    // Endings from the event log, then obituaries for the states that were ever a kingdom or bigger.
    const died: number[] = [];
    for (; this.eventsRead < events.length && events[this.eventsRead].year <= y; this.eventsRead++) {
      const e = events[this.eventsRead];
      if (e.type === "takeover" && e.whole) this.takenWhole.set(e.parent, { year: e.year, by: e.polity });
      else if (e.type === "absorbed" || e.type === "died") {
        const tw = this.takenWhole.get(e.polity);
        const ending: Ending = tw && tw.year === e.year ? { cause: "outsiders", by: tw.by } : e.type === "absorbed" ? { cause: "absorbed", by: e.by } : { cause: "collapsed" };
        this.endings.set(e.polity, ending);
        died.push(e.polity);
      }
    }
    for (const id of died) {
      const t = this.tracks.get(id);
      if (!t || t.peakRank < 1) continue;
      out.push({ year: y, kind: "obit", polity: id, born: this.born(id), peakPeople: t.peakPeople, peakCells: t.peakCells, peakRank: t.peakRank as 1 | 2, kingships: t.kingships.slice(), ending: this.endings.get(id)!, cell: t.center });
      this.tracks.delete(id);
    }
  }
}

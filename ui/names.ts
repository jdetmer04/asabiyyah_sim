import type { HexGrid } from "../sim/grid";
import type { SimEvent } from "../sim/index";

/**
 * Names for places and polities (display only; the sim never imports this).
 *
 * Every land cell gets a name, a pure function of (seed, cell, the cell's
 * year-0 culture), built once per run in cell index order so collisions
 * resolve the same way however the run is watched, seeked or replayed. The
 * sound of a name comes from a blend of invented phonologies, weighted by
 * where the cell's culture sits, so neighbours sound related and distant
 * regions differ. Names are invented on purpose: real ones (Ur, Uruk) would
 * tell the viewer which places "should" matter.
 *
 * A polity is named after a place: the city nearest its founding seat
 * (within PLACE_RADIUS hexes, any city founded by its birth year, ruins
 * included), else the seat itself. Earlier polities seated at the same place
 * give it an ordinal: "Kharan III" is the third state seated at Kharan.
 * Everything here reads the event log, city records and capitals the worker
 * already sends, so a name never changes when the run is seeked.
 */

/** One invented sound system: syllables are onset + vowel (+ coda), with an optional ending. */
interface Phonology {
  /** Where it sits in culture space (unit vector; cultures lie within ~0.75 of the origin) */
  anchor: [number, number, number];
  onsets: string[];
  vowels: string[];
  /** Codas close a syllable; "" means an open syllable */
  codas: string[];
  endings: string[];
}

/** Six phonologies on the culture axes (±x, ±y, ±z); they mean nothing beyond sounding different. */
const PHONOLOGIES: Phonology[] = [
  { anchor: [1, 0, 0], onsets: ["k", "t", "r", "z", "g", "sh", "d", "kh"], vowels: ["a", "i", "u", "a"], codas: ["r", "n", "sh", "k", "", ""], endings: ["ar", "ush", "ik", "an"] },
  { anchor: [-1, 0, 0], onsets: ["l", "m", "n", "h", "y", "s", "v"], vowels: ["a", "e", "i", "o", "ai"], codas: ["l", "n", "", "", ""], endings: ["el", "ana", "is", "ene"] },
  { anchor: [0, 1, 0], onsets: ["p", "b", "m", "n", "t", "s", "w", "h", "f"], vowels: ["a", "e", "o", "u"], codas: ["", "", "", "t"], endings: ["et", "ope", "u", "ef"] },
  { anchor: [0, -1, 0], onsets: ["kh", "t", "ts", "ch", "q", "b", "v", "r"], vowels: ["a", "e", "o", "y"], codas: ["sht", "rk", "nd", "z", "", ""], endings: ["and", "esh", "ruz", "ov"] },
  { anchor: [0, 0, 1], onsets: ["d", "b", "n", "m", "s", "r", "k", "y"], vowels: ["aa", "ii", "u", "a", "i"], codas: ["m", "n", "b", "", ""], endings: ["um", "ad", "ina", "at"] },
  { anchor: [0, 0, -1], onsets: ["g", "d", "l", "n", "z", "s", "h", "m"], vowels: ["a", "u", "i", "e"], codas: ["g", "l", "n", "r", "", ""], endings: ["unu", "ag", "ra", "il"] },
];
/** Softmax sharpness of the phonology weights over culture (higher: sharper regional borders) */
const PHONOLOGY_SHARPNESS = 6;
/** Tries per cell before a clash falls back to a prefixed name */
const NAME_TRIES = 12;
const CLASH_PREFIXES = ["Upper", "Lower", "New", "Old", "Great", "Little"];

/** A 32-bit hash of a few integers (splitmix-style mixing). */
function hash(...xs: number[]): number {
  let h = 0x9e3779b9;
  for (const x of xs) {
    h = Math.imul(h ^ (x | 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}

/** A tiny deterministic stream from a hash, for building one name. */
function stream(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(xs: T[], r: number): T => xs[Math.floor(r * xs.length)];

/** Weights of the phonologies for a culture vector (sum to 1). */
export function phonologyWeights(c: ArrayLike<number>): number[] {
  const len = Math.hypot(c[0], c[1], c[2]);
  const e = PHONOLOGIES.map((p) => (len > 0 ? Math.exp((PHONOLOGY_SHARPNESS * (p.anchor[0] * c[0] + p.anchor[1] * c[1] + p.anchor[2] * c[2])) / Math.max(len, 0.3)) : 1));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / sum);
}

function weightedIndex(w: number[], r: number): number {
  let acc = 0;
  for (let k = 0; k < w.length; k++) {
    acc += w[k];
    if (r < acc) return k;
  }
  return w.length - 1;
}

/** One candidate name: a main phonology, with the occasional syllable from another (the blend). */
export function makeName(weights: number[], h: number): string {
  const rnd = stream(h);
  const main = PHONOLOGIES[weightedIndex(weights, rnd())];
  const syllables = 1 + weightedIndex([0.2, 0.55, 0.25], rnd());
  let s = "";
  for (let k = 0; k < syllables; k++) {
    const ph = rnd() < 0.8 ? main : PHONOLOGIES[weightedIndex(weights, rnd())];
    const last = k === syllables - 1;
    s += pick(ph.onsets, rnd()) + pick(ph.vowels, rnd());
    if (last || rnd() < 0.3) s += pick(ph.codas, rnd());
  }
  if (syllables < 3 && rnd() < 0.45) {
    const end = pick(main.endings, rnd());
    // No doubled letter or vowel pile-up at the join.
    const vowel = (ch: string) => "aeiouy".includes(ch);
    const a = s[s.length - 1];
    s += a === end[0] || (vowel(a) && vowel(end[0])) ? end.slice(1) : end;
  }
  if (s.length < 3) s += pick(main.endings, rnd());
  return s[0].toUpperCase() + s.slice(1);
}

/**
 * A name for every land cell ("" at sea), unique within the run: cells in
 * index order, each trying a hash chain of candidates and, if all clash,
 * a prefixed one ("Upper X").
 */
export function cellNames(land: ArrayLike<number>, culture: ArrayLike<number>[], seed: number): string[] {
  const n = land.length;
  const out: string[] = new Array(n).fill("");
  const used = new Set<string>();
  const c = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    if (!land[i]) continue;
    for (let d = 0; d < 3; d++) c[d] = culture[d] ? culture[d][i] : 0;
    const w = phonologyWeights(c);
    let name = "";
    for (let t = 0; t < NAME_TRIES && !name; t++) {
      const cand = makeName(w, hash(seed, i, t));
      if (!used.has(cand)) name = cand;
    }
    for (let t = 0; !name; t++) {
      const cand = `${CLASH_PREFIXES[t % CLASH_PREFIXES.length]} ${makeName(w, hash(seed, i, Math.floor(t / CLASH_PREFIXES.length)))}`;
      if (!used.has(cand)) name = cand;
    }
    used.add(name);
    out[i] = name;
  }
  return out;
}

/** How a polity came to be, from its birth event. */
export type Origin = "founded" | "split" | "takeover";

export interface PolityName {
  id: number;
  birthYear: number;
  origin: Origin;
  /** The polity it split from or was taken from (0 if founded) */
  parent: number;
  /** Capital cell at its birth */
  seat: number;
  /** The cell it is named after: a city near its seat, or the seat */
  place: number;
  /** 1 for the first polity named after this place, 2 for the second, ... */
  ordinal: number;
}

/** A city's cell and founding year (all cities founded so far, ruins included; ids in order). */
export interface CityRecord {
  cell: number;
  foundedYear: number;
}

/** How far (hexes) from its seat a polity looks for a city to be named after */
export const PLACE_RADIUS = 2;

const ROMAN: [number, string][] = [
  [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
  [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
];
export function roman(n: number): string {
  let s = "";
  for (const [v, r] of ROMAN)
    while (n >= v) {
      s += r;
      n -= v;
    }
  return s;
}

/**
 * Polity names for one run, built incrementally from the event log. Call
 * `sync` after each worker message; `reset` when the log is replaced (a
 * seek or config change can rewrite the future, and ids with it).
 */
export class PolityNames {
  private readonly polities = new Map<number, PolityName>();
  /** Births whose seat isn't known yet (a split's seat is its first capital), in id order */
  private births: { id: number; year: number; origin: Origin; parent: number; seat: number }[] = [];
  /** First capital seen per polity: the `from` of its first move, or its last capital at death */
  private readonly firstCenter = new Map<number, number>();
  private processed = 0;
  /** Earliest city founding year per cell */
  private readonly cityYear = new Map<number, number>();
  private citiesSeen = 0;
  private readonly placeCount = new Map<number, number>();

  constructor(
    private readonly grid: HexGrid,
    private cells: string[],
  ) {}

  /** Starts over (new run, or the event log was replaced); `cells` is the new run's cell names, if it changed. */
  reset(cells?: string[]): void {
    if (cells) this.cells = cells;
    this.polities.clear();
    this.births = [];
    this.firstCenter.clear();
    this.processed = 0;
    this.cityYear.clear();
    this.citiesSeen = 0;
    this.placeCount.clear();
  }

  /** The name of a cell ("" at sea). */
  cell(i: number): string {
    return this.cells[i] ?? "";
  }

  /**
   * Takes in new events and cities. `capitalOf` gives the current capital of
   * living polities: a split's seat when it has neither moved nor died.
   */
  sync(events: readonly SimEvent[], cities: readonly CityRecord[], capitalOf: (id: number) => number): void {
    for (; this.citiesSeen < cities.length; this.citiesSeen++) {
      const c = cities[this.citiesSeen];
      if (!this.cityYear.has(c.cell)) this.cityYear.set(c.cell, c.foundedYear);
    }
    for (; this.processed < events.length; this.processed++) {
      const e = events[this.processed];
      switch (e.type) {
        case "founded":
          this.births.push({ id: e.polity, year: e.year, origin: "founded", parent: 0, seat: e.center });
          break;
        case "takeover":
          this.births.push({ id: e.polity, year: e.year, origin: "takeover", parent: e.parent, seat: e.center });
          break;
        case "split":
          this.births.push({ id: e.polity, year: e.year, origin: "split", parent: e.parent, seat: -1 });
          break;
        case "centerMoved":
          if (!this.firstCenter.has(e.polity)) this.firstCenter.set(e.polity, e.from);
          break;
        case "absorbed":
        case "died":
          if (!this.firstCenter.has(e.polity)) this.firstCenter.set(e.polity, e.center);
          break;
      }
    }
    // Name births in id order (ordinals count earlier ones), stopping at the first whose seat is unknown.
    let k = 0;
    for (; k < this.births.length; k++) {
      const b = this.births[k];
      const seat = b.seat >= 0 ? b.seat : (this.firstCenter.get(b.id) ?? capitalOf(b.id));
      if (seat < 0) break;
      const place = this.placeFor(seat, b.year);
      const ordinal = (this.placeCount.get(place) ?? 0) + 1;
      this.placeCount.set(place, ordinal);
      this.polities.set(b.id, { id: b.id, birthYear: b.year, origin: b.origin, parent: b.parent, seat, place, ordinal });
    }
    this.births = this.births.slice(k);
  }

  /** The nearest city to `seat` within PLACE_RADIUS founded by `year` (earliest-founded on a tie, then lowest cell), else the seat. */
  private placeFor(seat: number, year: number): number {
    let ring = [seat];
    const seen = new Set(ring);
    for (let r = 0; r <= PLACE_RADIUS; r++) {
      let best = -1;
      let bestYear = Infinity;
      for (const c of ring) {
        const y = this.cityYear.get(c);
        if (y !== undefined && y <= year && (y < bestYear || (y === bestYear && c < best))) {
          best = c;
          bestYear = y;
        }
      }
      if (best >= 0) return best;
      const next: number[] = [];
      for (const c of ring)
        for (let d = 0; d < 6; d++) {
          const j = this.grid.neighbors[c * 6 + d];
          if (j >= 0 && !seen.has(j)) {
            seen.add(j);
            next.push(j);
          }
        }
      ring = next;
    }
    return seat;
  }

  /** The place most polities have been seated at so far (ties: lowest cell), with how many. */
  mostSeated(): { place: number; count: number } | null {
    let best: { place: number; count: number } | null = null;
    for (const [place, count] of this.placeCount) if (!best || count > best.count || (count === best.count && place < best.place)) best = { place, count };
    return best;
  }

  get(id: number): PolityName | undefined {
    return this.polities.get(id);
  }

  /** Short name, "Kharan" or "Kharan III"; "#id" until known. */
  name(id: number): string {
    const p = this.polities.get(id);
    if (!p) return `#${id}`;
    const base = this.cells[p.place] || `#${id}`;
    return p.ordinal > 1 ? `${base} ${roman(p.ordinal)}` : base;
  }
}

/** Area bars (km²) for a polity's title */
const CITY_STATE_MAX_KM2 = 20_000;
const EMPIRE_MIN_KM2 = 50_000;

/** Size class from area: 0 small (chiefdom or city-state), 1 kingdom, 2 empire. */
export function titleRank(cells: number, hexKm: number): 0 | 1 | 2 {
  const km2 = cells * hexKm * hexKm * (Math.sqrt(3) / 2);
  return km2 >= EMPIRE_MIN_KM2 ? 2 : km2 >= CITY_STATE_MAX_KM2 ? 1 : 0;
}

/** A title from size, with its article: a chiefdom (small, no city), a city-state, a kingdom, an empire. */
export function polityTitle(cells: number, hexKm: number, hasCity: boolean): string {
  const r = titleRank(cells, hexKm);
  return r === 2 ? "an empire" : r === 1 ? "a kingdom" : hasCity ? "a city-state" : "a chiefdom";
}

/** An invented name for a culture region (ui/chronicle.ts), in the sound of its seed culture. */
export function regionName(culture: ArrayLike<number>, seed: number, region: number): string {
  return makeName(phonologyWeights(culture), hash(seed, region, 0x5eed));
}

/** "the third state seated at Kharan, a revolt from Sumu in year 412" and the like. */
export function polityOrigin(names: PolityNames, id: number): string {
  const p = names.get(id);
  if (!p) return "";
  // The first state at a place needs no "first state seated at".
  const nth = p.ordinal > 1 ? `the ${ordinalWord(p.ordinal)} state seated at ${names.cell(p.place)}, ` : "";
  switch (p.origin) {
    case "founded":
      return `${nth}founded in year ${p.birthYear}`;
    case "split":
      return `${nth}a revolt from ${names.name(p.parent)} in year ${p.birthYear}`;
    case "takeover":
      return `${nth}an outsider dynasty that took it from ${names.name(p.parent)} in year ${p.birthYear}`;
  }
}

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
function ordinalWord(n: number): string {
  if (n <= ORDINALS.length) return ORDINALS[n - 1];
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}

import type { DynamicState } from "../sim/state";

/**
 * Leaderboards and records (display only; the sim never imports this).
 *
 * Leaders are read from the state at the current year, so they're the same
 * however the run got there. Records ("biggest ever") are a running maximum
 * over samples taken every RECORD_EVERY years in the worker, never per
 * message: how many years a message covers depends on playback speed, and
 * records must not. Seeking back forgets samples after the current year
 * only when the future is rewritten (a config change); otherwise the
 * replayed past is the one already sampled.
 */

/** Years between record samples (the stats interval, sim/timeline.ts). */
export const RECORD_EVERY = 5;
/** Rows per leaderboard */
export const LEADERS = 10;

export interface PolityRow {
  id: number;
  people: number;
  cells: number;
  /** Capital cell */
  center: number;
}

export interface CityRow {
  id: number;
  cell: number;
  /** People fed by tribute plus farmers living in town */
  people: number;
  /** Polity holding it, 0 = unclaimed */
  holder: number;
}

/** One record: who (a polity id or city cell), how much, and when it was set. */
export interface RecordEntry {
  value: number;
  year: number;
  /** Polity id (polity records) or 0 */
  polity: number;
  /** City cell (city record) or the polity's capital then */
  cell: number;
}

export interface Records {
  /** Most people in one polity */
  polityPeople: RecordEntry | null;
  /** Most cells held by one polity */
  polityCells: RecordEntry | null;
  /** Most people in one city */
  city: RecordEntry | null;
}

export interface Board {
  polities: PolityRow[];
  cities: CityRow[];
  /** Records as of the latest sample at or before the current year */
  records: Records;
  /** Longest-lived polity so far: id and years (from the state, no sampling needed) */
  longestLived: { polity: number; years: number; alive: boolean } | null;
}

/** The top `n` by `value`, ties broken by `id` (lowest first), so the order never depends on how ties were met. */
function top<T>(rows: T[], n: number, value: (r: T) => number, id: (r: T) => number): T[] {
  return rows.sort((a, b) => value(b) - value(a) || id(a) - id(b)).slice(0, n);
}

/** Living polities by people. */
export function topPolities(s: Readonly<DynamicState>, n = LEADERS): PolityRow[] {
  return top(polityRows(s), n, (r) => r.people, (r) => r.id);
}

/** Every living polity holding land, unsorted. */
function polityRows(s: Readonly<DynamicState>): PolityRow[] {
  const people = new Float64Array(s.polities.length + 1);
  const cells = new Int32Array(s.polities.length + 1);
  for (let i = 0; i < s.owner.length; i++) {
    const k = s.owner[i];
    if (!k) continue;
    people[k] += s.P[i];
    cells[k]++;
  }
  const rows: PolityRow[] = [];
  for (const p of s.polities) if (p.deathYear === null && cells[p.id] > 0) rows.push({ id: p.id, people: people[p.id], cells: cells[p.id], center: p.center });
  return rows;
}

/** Standing cities by people. */
export function topCities(s: Readonly<DynamicState>, n = LEADERS): CityRow[] {
  const rows: CityRow[] = [];
  for (const c of s.cities) {
    if (c.abandonedYear !== null) continue;
    rows.push({ id: c.id, cell: c.cell, people: s.urban[c.cell] + s.residents[c.cell], holder: s.owner[c.cell] });
  }
  return top(rows, n, (r) => r.people, (r) => r.id);
}

/** The longest-lived polity born so far (living ones count up to `year`); ties go to the older. */
export function longestLived(s: Readonly<DynamicState>): Board["longestLived"] {
  let best: Board["longestLived"] = null;
  for (const p of s.polities) {
    const years = (p.deathYear ?? s.year) - p.birthYear;
    if (!best || years > best.years) best = { polity: p.id, years, alive: p.deathYear === null };
  }
  return best;
}

const better = (a: RecordEntry | null, b: RecordEntry | null) => (b && (!a || b.value > a.value) ? b : a);

/**
 * Records as a running maximum over samples. Each sample keeps the records
 * as of its year, so the records at any year are a lookup, and dropping
 * samples after a year (`truncateAfter`) is all a rewritten future needs.
 */
export class RecordBook {
  private readonly byYear = new Map<number, Records>();
  private last = -1;

  /** Samples the state if its year is a sample year not yet taken. Samples must come in year order. */
  sample(s: Readonly<DynamicState>): void {
    const y = s.year;
    if (y % RECORD_EVERY !== 0 || this.byYear.has(y)) return;
    const prev = this.last >= 0 ? this.byYear.get(this.last)! : { polityPeople: null, polityCells: null, city: null };
    const rows = polityRows(s);
    const [p] = top(rows.slice(), 1, (r) => r.people, (r) => r.id);
    const [big] = top(rows, 1, (r) => r.cells, (r) => r.id);
    const [c] = topCities(s, 1);
    this.byYear.set(y, {
      polityPeople: better(prev.polityPeople, p ? { value: p.people, year: y, polity: p.id, cell: p.center } : null),
      polityCells: better(prev.polityCells, big ? { value: big.cells, year: y, polity: big.id, cell: big.center } : null),
      city: better(prev.city, c ? { value: c.people, year: y, polity: c.holder, cell: c.cell } : null),
    });
    this.last = y;
  }

  /** Forgets samples after `year` (the future was rewritten). */
  truncateAfter(year: number): void {
    for (const y of [...this.byYear.keys()]) if (y > year) this.byYear.delete(y);
    this.last = -1;
    for (const y of this.byYear.keys()) this.last = Math.max(this.last, y);
  }

  /** Records as of `year`: the latest sample at or before it. */
  at(year: number): Records {
    for (let y = Math.floor(year / RECORD_EVERY) * RECORD_EVERY; y >= 0; y -= RECORD_EVERY) {
      const r = this.byYear.get(y);
      if (r) return r;
    }
    return { polityPeople: null, polityCells: null, city: null };
  }
}

/** Everything the leaderboard panel shows at the state's year. */
export function board(s: Readonly<DynamicState>, records: RecordBook): Board {
  return { polities: topPolities(s), cities: topCities(s), records: records.at(s.year), longestLived: longestLived(s) };
}

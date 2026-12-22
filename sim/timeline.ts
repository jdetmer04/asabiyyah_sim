import type { SimConfig } from "./config";
import type { SimEvent } from "./events";
import type { Sim, Snapshot } from "./index";
import type { SimStats } from "./stats";
import { SNAPSHOT_INTERVAL } from "./constants";

/** Years between stats samples kept for the plots (matches the field interval). */
const STATS_EVERY = 5;
/** Snapshots stay every SNAPSHOT_INTERVAL years only this close to the furthest year computed... */
export const DENSE_SNAPSHOT_YEARS = 500;
/** ...and further back, only every this many intervals (200 years at the default 50): seeking there replays up to that far. */
export const SPARSE_SNAPSHOT_FACTOR = 4;

/**
 * Run history on top of a Sim: a full snapshot every `SNAPSHOT_INTERVAL`
 * years over the last DENSE_SNAPSHOT_YEARS (every SPARSE_SNAPSHOT_FACTOR
 * intervals before that, to bound memory) and a stats sample every few years, for everything computed so far
 * (up to `maxYear`). Seeking restores the nearest earlier snapshot and
 * replays forward; the sim is deterministic, so the replayed history is the
 * one that was computed before. Changing config discards everything after
 * the current year, since that future would now differ (setting values it already
 * has discards nothing). Each config is kept
 * with the year it took effect, so replaying the years before a change uses
 * the config they were first computed with.
 *
 * The timeline keeps the event history itself (the sim's own log loses
 * events when a later snapshot is restored directly).
 */
export class Timeline {
  private readonly snapshots = new Map<number, Snapshot>();
  private readonly stats = new Map<number, SimStats>();
  /** Every event computed so far, up to maxYear, in order. */
  private readonly history: SimEvent[] = [];
  /** Every config of this history, with the year it took effect, in order; the last is the newest (the sliders'). */
  private readonly configs: { from: number; config: SimConfig }[];
  /** The entry of `configs` the sim has now */
  private live = 0;
  /** Furthest year computed in this history. */
  maxYear: number;

  constructor(readonly sim: Sim) {
    this.maxYear = sim.year;
    this.configs = [{ from: sim.year, config: { ...sim.config } }];
    this.record();
  }

  get year(): number {
    return this.sim.year;
  }

  step(years: number): void {
    for (let k = 0; k < years; k++) {
      this.advance();
      const y = this.sim.year;
      if (y > this.maxYear) {
        // First time this year is computed: keep its events.
        const ev = this.sim.events;
        let i = ev.length;
        while (i > 0 && ev[i - 1].year === y) i--;
        for (; i < ev.length; i++) this.history.push(ev[i]);
        this.maxYear = y;
      }
      this.record();
    }
  }

  /** Events up to the current year, in order. */
  events(): SimEvent[] {
    const y = this.sim.year;
    let n = this.history.length;
    while (n > 0 && this.history[n - 1].year > y) n--;
    return this.history.slice(0, n);
  }

  /** Moves to `year` (clamped to 0..maxYear) by restoring and replaying. */
  seek(year: number): void {
    const target = Math.max(0, Math.min(this.maxYear, Math.round(year)));
    if (target === this.sim.year) return;
    let base = 0;
    for (const y of this.snapshots.keys()) if (y <= target && y > base) base = y;
    // Replaying forward from the current year is cheaper when it's closer.
    if (!(this.sim.year < target && this.sim.year >= base)) this.sim.restore(this.snapshots.get(base)!);
    while (this.sim.year < target) this.advance();
    this.useConfigOf(target);
  }

  /** One year, under the config that applies to it. */
  private advance(): void {
    this.useConfigOf(this.sim.year);
    this.sim.step(1);
  }

  /** Gives the sim the config in force from `year` on. */
  private useConfigOf(year: number): void {
    let k = this.configs.length - 1;
    while (k > 0 && this.configs[k].from > year) k--;
    if (k === this.live) return;
    this.sim.setConfig(this.configs[k].config);
    this.live = k;
  }

  setConfig(changes: Partial<SimConfig>): void {
    const newest = this.configs[this.configs.length - 1].config;
    if (Object.entries(changes).every(([k, v]) => newest[k as keyof SimConfig] === v)) return;
    const now = this.sim.year;
    // Changes apply on top of the newest config, which the sliders show, even after a rewind to an older one.
    const config = { ...newest, ...changes };
    while (this.configs.length && this.configs[this.configs.length - 1].from >= now) this.configs.pop();
    this.configs.push({ from: now, config });
    this.live = this.configs.length - 1;
    this.sim.setConfig(config);
    for (const y of [...this.snapshots.keys()]) if (y > now) this.snapshots.delete(y);
    for (const y of [...this.stats.keys()]) if (y > now) this.stats.delete(y);
    while (this.history.length && this.history[this.history.length - 1].year > now) this.history.pop();
    this.maxYear = now;
    // The current year's snapshot (if any) still describes this state.
  }

  /** Stats samples from year 0 up to the current year, in order. */
  statsHistory(): SimStats[] {
    const out: SimStats[] = [];
    for (const [y, s] of this.stats) if (y <= this.sim.year) out.push(s);
    return out.sort((a, b) => a.year - b.year);
  }

  snapshotCount(): number {
    return this.snapshots.size;
  }

  private record(): void {
    const y = this.sim.year;
    const every = SNAPSHOT_INTERVAL;
    if (y % every === 0 && !this.snapshots.has(y) && this.keeps(y)) {
      this.snapshots.set(y, this.sim.snapshot());
      // Thin out snapshots that have fallen behind the dense window.
      if (y === this.maxYear) for (const old of [...this.snapshots.keys()]) if (!this.keeps(old)) this.snapshots.delete(old);
    }
    if (y % STATS_EVERY === 0) this.stats.set(y, this.sim.stats());
  }

  /** Whether a snapshot at year y is kept: recent ones every interval, older ones sparser. */
  private keeps(y: number): boolean {
    return y > this.maxYear - DENSE_SNAPSHOT_YEARS || y % (SNAPSHOT_INTERVAL * SPARSE_SNAPSHOT_FACTOR) === 0;
  }
}

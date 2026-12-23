/**
 * Who rules where: regional measures for batch reports (Jack's list of what
 * looks wrong, Dec 22, 2026: Egypt, the Levant's great powers, Anatolia, an
 * early game that always goes the same way). Read-only: no rule reads a place.
 *
 * Regions are latitude/longitude boxes, rough on purpose. A bloc is an
 * overlord with his vassals; its seat is the overlord's capital.
 */
import type { Sim } from "./index";
import type { WorldMap } from "./map";
import { regions as validationRegions } from "./validation";
import { blocOf } from "./rules/vassals";

export const REGION_NAMES = ["alluvium", "egypt", "levant", "anatolia", "upper", "kura", "turkmen"] as const;
export type RegionName = (typeof REGION_NAMES)[number];

/** [name, south, north, west, east]; the alluvium and Egypt are validation.ts's regions. First match wins. */
const BOXES: [RegionName, number, number, number, number][] = [
  ["levant", 29.5, 36.8, 34, 38.3],
  ["anatolia", 36.8, 41.6, 26, 38.3],
  ["upper", 34.5, 38, 38.3, 45],
  ["kura", 38.4, 42, 43.5, 50],
  ["turkmen", 36.5, 40, 54, 62],
];
/** A city, for the first one in each region: urban people and farmers living in town */
const CITY = 1000;
/** Unity and hegemony: one bloc holds at least this share of a region's people */
const UNITED = 0.5;
/** Hegemonies and interregna shorter than this are wobbles, not eras (years) */
const ERA = 100;

export interface RegionScore {
  /** Share of the time one bloc held half the region's people */
  united: Record<RegionName, number>;
  /** Largest bloc seated in the region at any time, as a share of all people */
  power: Record<RegionName, number>;
  /** Mean share of the Levant's people under a bloc seated elsewhere; the most at once under Egypt and under Anatolia */
  levantOutside: number;
  levantEgypt: number;
  levantAnatolia: number;
  /** Year of the run the first city of CITY people stood; absent if never */
  firstCity: Partial<Record<RegionName, number>>;
  /** The alluvium's hegemonies (one bloc, 100+ years) followed by an interregnum (nobody, 100+ years), per 1,000 years */
  interregna: number;
  /** The opening (docs/birth-of-cities-design.md); missing in reports written before the evening of Dec 22, 2026 */
  opening?: OpeningScore;
}

/** How cities and states are born: figures for the design's predictions. Null: it never happened. */
export interface OpeningScore {
  /** Years from the alluvium's first town or city (or year 0, if later) to its first state (negative: the king came first) */
  townLead: number | null;
  /** Year of the first state, per region */
  firstState: Partial<Record<RegionName, number>>;
  /** Share of the towns and cities founded in years 1-300 that were abandoned within 200 years */
  failed: number | null;
  /** The first city of 10,000: when, and in which region ("elsewhere" outside them) */
  bigYear: number | null;
  bigRegion: RegionName | "elsewhere" | null;
  /** Most states a region with at most 3 gained within a century */
  burst: number;
  /** People in the biggest town or city of the region when its first state appeared */
  kingTown: Partial<Record<RegionName, number>>;
  /** All people at year 500 over those at year 0 (first sample) */
  growth: number | null;
}

interface RegionSample {
  year: number;
  /** Per region: the strongest bloc's share of its people, and its id */
  top: number[];
  leader: number[];
  /** Per region: the largest bloc seated there, share of all people */
  seat: number[];
  /** Per region of the seat: share of the Levant's people it holds */
  levant: number[];
  /** Per region: living states seated there */
  states: number[];
  people: number;
}
/** The city whose first appearance dates a region's rise */
const BIG_CITY = 10_000;

const R = REGION_NAMES.length;
const at = (name: RegionName): number => REGION_NAMES.indexOf(name);

export class RegionRecorder {
  private readonly region: Int8Array;
  private readonly samples: RegionSample[] = [];
  private readonly firstCity: Partial<Record<RegionName, number>> = {};
  private readonly kingTown: Partial<Record<RegionName, number>> = {};
  private big: { year: number; region: RegionName | "elsewhere" } | null = null;
  private sim: Sim | null = null;

  constructor(map: WorldMap) {
    const n = map.land.length;
    this.region = new Int8Array(n).fill(-1);
    const known = validationRegions(map);
    for (let i = 0; i < n; i++) {
      if (!map.land[i]) continue;
      const [lat, lon] = [map.lat![i], map.lon![i]];
      if (known.core[i]) this.region[i] = at("alluvium");
      else if (known.egypt[i]) this.region[i] = at("egypt");
      else {
        const box = BOXES.find(([, s, no, w, e]) => lat >= s && lat < no && lon >= w && lon < e);
        if (box) this.region[i] = at(box[0]);
      }
    }
  }

  sample(sim: Sim): void {
    const { P, owner, polities, cities, urban, residents } = sim.state;
    const { region } = this;
    const nPol = polities.length + 1;
    const held = new Float64Array(nPol * R);
    const all = new Float64Array(nPol);
    const people = new Float64Array(R);
    let total = 0;
    for (let i = 0; i < P.length; i++) {
      total += P[i];
      const r = region[i];
      if (r >= 0) people[r] += P[i];
      if (!owner[i]) continue;
      const b = blocOf(polities, owner[i]);
      all[b] += P[i];
      if (r >= 0) held[b * R + r] += P[i];
    }
    const x: RegionSample = { year: sim.year, top: new Array(R).fill(0), leader: new Array(R).fill(0), seat: new Array(R).fill(0), levant: new Array(R).fill(0), states: new Array(R).fill(0), people: total };
    this.sim = sim;
    for (const p of polities) if (p.deathYear === null && region[p.center] >= 0) x.states[region[p.center]]++;
    const L = at("levant");
    for (let b = 1; b < nPol; b++) {
      if (!all[b]) continue;
      const seat = region[polities[b - 1].center];
      if (seat >= 0 && total > 0) x.seat[seat] = Math.max(x.seat[seat], all[b] / total);
      if (seat >= 0 && people[L] > 0) x.levant[seat] += held[b * R + L] / people[L];
      for (let r = 0; r < R; r++) {
        const share = people[r] > 0 ? held[b * R + r] / people[r] : 0;
        if (share > x.top[r]) {
          x.top[r] = share;
          x.leader[r] = b;
        }
      }
    }
    this.samples.push(x);
    const biggest = new Array<number>(R).fill(0);
    for (const c of cities) {
      const r = region[c.cell];
      const size = c.abandonedYear === null ? urban[c.cell] + residents[c.cell] : 0;
      if (size >= BIG_CITY) this.big ??= { year: sim.year, region: r < 0 ? "elsewhere" : REGION_NAMES[r] };
      if (r >= 0) biggest[r] = Math.max(biggest[r], size);
      if (r < 0 || c.abandonedYear !== null || urban[c.cell] + residents[c.cell] < CITY) continue;
      this.firstCity[REGION_NAMES[r]] ??= sim.year;
    }
    REGION_NAMES.forEach((name, r) => {
      if (x.states[r]) this.kingTown[name] ??= biggest[r];
    });
  }

  /** Scores from year `from`; first cities over the whole run. */
  score(from: number): RegionScore {
    const s = this.samples.filter((x) => x.year >= from);
    const n = Math.max(1, s.length);
    const per = (f: (r: number) => number) => Object.fromEntries(REGION_NAMES.map((name, r) => [name, f(r)])) as Record<RegionName, number>;
    const max = (f: (x: RegionSample) => number) => s.reduce((a, x) => Math.max(a, f(x)), 0);
    const L = at("levant");
    const core = at("alluvium");
    return {
      united: per((r) => s.filter((x) => x.top[r] >= UNITED).length / n),
      power: per((r) => max((x) => x.seat[r])),
      levantOutside: s.reduce((a, x) => a + x.levant.reduce((t, v, r) => (r === L ? t : t + v), 0), 0) / n,
      levantEgypt: max((x) => x.levant[at("egypt")]),
      levantAnatolia: max((x) => x.levant[at("anatolia")]),
      firstCity: { ...this.firstCity },
      opening: this.opening(),
      interregna: interregna(s.map((x) => ({ year: x.year, leader: x.leader[core], share: x.top[core] }))),
    };
  }

  private opening(): OpeningScore {
    const { samples, region, sim } = this;
    const firstState: Partial<Record<RegionName, number>> = {};
    for (const e of sim?.events ?? []) if (e.type === "founded" && region[e.center] >= 0) firstState[REGION_NAMES[region[e.center]]] ??= e.year;
    const cities = sim?.state.cities ?? [];
    const core = cities.filter((c) => region[c.cell] === at("alluvium")).map((c) => c.foundedYear);
    const early = cities.filter((c) => c.foundedYear > 0 && c.foundedYear <= 300);
    const gone = early.filter((c) => c.abandonedYear !== null && c.abandonedYear - c.foundedYear <= 200);
    const step = samples.length > 1 ? samples[1].year - samples[0].year : 1;
    const later = samples.find((x) => x.year >= 500);
    return {
      townLead: core.length && firstState.alluvium !== undefined ? firstState.alluvium - Math.max(0, Math.min(...core)) : null,
      firstState,
      failed: early.length ? gone.length / early.length : null,
      bigYear: this.big?.year ?? null,
      bigRegion: this.big?.region ?? null,
      burst: Math.max(...REGION_NAMES.map((_, r) => burst(samples.map((x) => x.states[r]), step))),
      kingTown: { ...this.kingTown },
      growth: later && samples[0].people > 0 ? later.people / samples[0].people : null,
    };
  }
}

/** Most states gained within a century by a region that had at most 3 (`counts` per sample, `step` years apart). */
export function burst(counts: readonly number[], step: number): number {
  const reach = Math.round(100 / step);
  let most = 0;
  counts.forEach((n, k) => {
    if (n <= 3) for (let j = k + 1; j <= k + reach && j < counts.length; j++) most = Math.max(most, counts[j] - n);
  });
  return most;
}

/**
 * "Unites, then breaks up", per 1,000 years: a hegemony (one and the same
 * bloc holds UNITED of the region for ERA years) followed later by an
 * interregnum (no bloc does, for ERA years). A frozen map scores 0 whether
 * one power rules or none, and so does churn too quick for either.
 */
export function interregna(s: { year: number; leader: number; share: number }[]): number {
  return s.length < 2 ? 0 : (1000 * breakups(s)) / (s.length * (s[1].year - s[0].year));
}

/** How many times it did: the count behind `interregna`. */
export function breakups(s: { year: number; leader: number; share: number }[]): number {
  if (s.length < 2) return 0;
  const step = s[1].year - s[0].year;
  let count = 0;
  let hegemony = false;
  let run = 0;
  let who = -1;
  for (const x of s) {
    const now = x.share >= UNITED ? x.leader : 0;
    run = now === who ? run + step : step;
    who = now;
    if (run < ERA) continue;
    if (who) hegemony = true;
    else if (hegemony) {
      count++;
      hegemony = false;
    }
  }
  return count;
}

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
}

const R = REGION_NAMES.length;
const at = (name: RegionName): number => REGION_NAMES.indexOf(name);

export class RegionRecorder {
  private readonly region: Int8Array;
  private readonly samples: RegionSample[] = [];
  private readonly firstCity: Partial<Record<RegionName, number>> = {};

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
    const x: RegionSample = { year: sim.year, top: new Array(R).fill(0), leader: new Array(R).fill(0), seat: new Array(R).fill(0), levant: new Array(R).fill(0) };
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
    for (const c of cities) {
      const r = region[c.cell];
      if (r < 0 || c.abandonedYear !== null || urban[c.cell] + residents[c.cell] < CITY) continue;
      this.firstCity[REGION_NAMES[r]] ??= sim.year;
    }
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
      interregna: interregna(s.map((x) => ({ year: x.year, leader: x.leader[core], share: x.top[core] }))),
    };
  }
}

/**
 * "Unites, then breaks up", per 1,000 years: a hegemony (one and the same
 * bloc holds UNITED of the region for ERA years) followed later by an
 * interregnum (no bloc does, for ERA years). A frozen map scores 0 whether
 * one power rules or none, and so does churn too quick for either.
 */
export function interregna(s: { year: number; leader: number; share: number }[]): number {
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
  return (1000 * count) / (s.length * step);
}

/**
 * Qualitative validation against docs/core-rules.md ("Validation targets").
 * A RunRecorder samples a run every few decades; scoreRun() turns the samples
 * into per-target numbers and pass/fail. Thresholds are deliberately loose:
 * the targets are patterns across seeds, not dates.
 *
 * Not covered here: "Egypt unifies easily" (needs the Near East map).
 */
import type { HexGrid } from "./grid";
import type { WorldMap } from "./map";
import type { Sim } from "./index";

export const SAMPLE_EVERY = 25;

/** Regions the targets talk about, as cell masks. */
export interface Regions {
  /** Southern alluvium: low (< 60 m), south of 34°N, east of 43.5°E. */
  core: Uint8Array;
  /** Highlands: farmed land above 700 m (Zagros, Taurus foothills). */
  highland: Uint8Array;
}

export function regions(map: WorldMap): Regions {
  const n = map.land.length;
  const core = new Uint8Array(n);
  const highland = new Uint8Array(n);
  if (!map.lat || !map.lon) throw new Error("validation needs a map with lat/lon");
  for (let i = 0; i < n; i++) {
    if (!map.land[i]) continue;
    if (map.elevation[i] < 60 && map.lat[i] < 34 && map.lon[i] > 43.5) core[i] = 1;
    if (map.elevation[i] > 700) highland[i] = 1;
  }
  return { core, highland };
}

interface Sample {
  year: number;
  /** Largest single polity's share of core population */
  coreLargest: number;
  /** Polities holding >= 5% of core population */
  coreSignificant: number;
  /** Largest polity's share of all population */
  largest: number;
  /** Highland population ruled by polities centered in the lowlands, as a share of highland population */
  highlandForeign: number;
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

  constructor(
    private readonly map: WorldMap,
    private readonly grid: HexGrid,
  ) {
    this.regions = regions(map);
    this.borderAge = new Int32Array(grid.edgeCount);
  }

  /** Call every SAMPLE_EVERY years. */
  sample(sim: Sim): void {
    const { P, owner, polities } = sim.state;
    const { core, highland } = this.regions;
    const { map, grid } = this;
    const nPol = polities.length + 1;
    const corePop = new Float64Array(nPol);
    const pop = new Float64Array(nPol);
    let coreTotal = 0;
    let total = 0;
    let hlTotal = 0;
    let hlForeign = 0;
    for (let i = 0; i < P.length; i++) {
      const k = owner[i];
      total += P[i];
      pop[k] += P[i];
      if (core[i]) {
        coreTotal += P[i];
        corePop[k] += P[i];
      }
      if (highland[i] && map.land[i]) {
        hlTotal += P[i];
        if (k && map.elevation[polities[k - 1].center] < 400) hlForeign += P[i];
      }
    }
    let coreLargest = 0;
    let coreSignificant = 0;
    let largest = 0;
    for (let k = 1; k < nPol; k++) {
      if (coreTotal > 0) {
        coreLargest = Math.max(coreLargest, corePop[k] / coreTotal);
        if (corePop[k] / coreTotal >= 0.05) coreSignificant++;
      }
      if (total > 0) largest = Math.max(largest, pop[k] / total);
    }
    this.samples.push({
      year: sim.year,
      coreLargest,
      coreSignificant,
      largest,
      highlandForeign: hlTotal > 0 ? hlForeign / hlTotal : 0,
    });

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

export interface TargetResult {
  name: string;
  pass: boolean;
  value: string;
}

export interface RunScore {
  seed: number;
  years: number;
  targets: TargetResult[];
  /** "Interesting to watch" (spec open question) */
  birthsPerCentury: number;
  largestShareSd: number;
}

/** Scores a finished run. `densestInCore` is computed from the final state. */
export function scoreRun(seed: number, sim: Sim, rec: RunRecorder, map: WorldMap): RunScore {
  const { core } = regions(map);
  const s = rec.samples;
  const after = (y: number) => s.filter((x) => x.year >= y);

  // 1. Alluvial concentration: densest 100 cells, share in the core.
  const cells: number[] = [];
  for (let i = 0; i < map.land.length; i++) if (map.land[i]) cells.push(i);
  cells.sort((a, b) => sim.state.P[b] - sim.state.P[a]);
  const top = cells.slice(0, 100);
  const inCore = top.filter((i) => core[i]).length / top.length;

  // 2. City-states before territorial states.
  const firstLarge = s.find((x) => x.coreLargest >= 0.5)?.year ?? Infinity;
  const before = s.filter((x) => x.year >= 100 && x.year < firstLarge);
  const meanCityStates = before.length ? before.reduce((a, x) => a + x.coreSignificant, 0) / before.length : 0;

  // 3. Consolidation, then fragmentation: core largest share >= 50%, later < 25%.
  let episodes = 0;
  let unified = false;
  for (const x of s) {
    if (!unified && x.coreLargest >= 0.5) unified = true;
    else if (unified && x.coreLargest < 0.25) {
      episodes++;
      unified = false;
    }
  }
  const peakCore = Math.max(0, ...s.map((x) => x.coreLargest));

  // 4. Highland resistance: highland people mostly not ruled from the lowlands.
  const late = after(300);
  const foreign = late.length ? late.reduce((a, x) => a + x.highlandForeign, 0) / late.length : 0;

  // 6. Rivers as frontiers: long-lived borders on big rivers vs chance.
  const riverRate = rec.ownedRiverEdges / Math.max(1, rec.ownedEdges);
  const longRate = rec.longBordersOnRiver / Math.max(1, rec.longBorders);
  const riverX = riverRate > 0 ? longRate / riverRate : 0;

  const births = sim.events.filter((e) => e.type === "founded" || e.type === "split").length;
  const shares = s.map((x) => x.largest);
  const mean = shares.reduce((a, b) => a + b, 0) / Math.max(1, shares.length);
  const sd = Math.sqrt(shares.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, shares.length));

  const fmtYear = (y: number) => (y === Infinity ? "never" : `year ${y}`);
  return {
    seed,
    years: sim.year,
    targets: [
      { name: "Alluvial concentration", pass: inCore >= 0.8, value: `${(100 * inCore).toFixed(0)}% of densest 100 cells in the alluvium` },
      {
        name: "City-states before territorial states",
        pass: firstLarge >= 300 && meanCityStates >= 3,
        value: `first >50% of alluvium: ${fmtYear(firstLarge)}; ${meanCityStates.toFixed(1)} sizeable polities there before`,
      },
      {
        name: "Consolidation, then fragmentation",
        pass: episodes >= 1,
        value: `${episodes} unify-then-break episodes; peak hold ${(100 * peakCore).toFixed(0)}% of alluvium`,
      },
      {
        name: "Highland resistance",
        pass: foreign <= 0.3,
        value: `${(100 * foreign).toFixed(0)}% of highland people ruled from the lowlands (mean after year 300)`,
      },
      {
        name: "Rivers as frontiers",
        pass: riverX >= 1.5,
        value: `long-lived borders on big rivers ${riverX.toFixed(2)}x chance`,
      },
    ],
    birthsPerCentury: (100 * births) / Math.max(1, sim.year),
    largestShareSd: sd,
  };
}

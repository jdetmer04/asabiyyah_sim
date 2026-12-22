import type { SimConfig } from "../config";
import { cellCenter, vertexCount, vertexId, type HexGrid } from "../grid";
import { RUNOFF_DEFAULTS, type Runoff, type WorldMap } from "../map";
import { Rng } from "../rng";
import type { SimContext } from "../state";
import { cellParts } from "./production";

/**
 * Harvests: the yearly climate input (docs/shocks-design.md, section 6.1).
 *
 * Rain: a lattice of nodes every shockScaleKm draws an anomaly z each year,
 * the sum of a fresh draw, a ~10-year AR(1) (shockDecadal of the variance)
 * and a ~100-year AR(1) (shockCentennial). Cells interpolate z bilinearly
 * from their four nodes, renormalized so every cell has unit variance, and
 * rain is multiplied by h = exp(s_R z - s_R^2 / 2) (mean 1).
 *
 * Floods follow from the rain: each year's runoff, rain above the pipeline's
 * threshold, is accumulated down the drainage tree (map.vertexDown) the way
 * the pipeline built river flow, plus off-map inflows, each with its own
 * anomaly series of spread inflowCv. The flood index F_v is that flow over
 * the normal year's. Off-map inflows are found from the map itself: water at
 * a vertex that its own runoff and the flow from upstream don't explain (the
 * Nile, and rivers entering across the map's edge).
 *
 * The harvest of a cell is Rule 1's Ymax for this year's rain and flood over
 * its normal Ymax. Marsh food and oasis springs don't vary.
 *
 * The draws come from their own Rng (seeded from the run seed), so a seed's
 * weather is the same whatever happens politically (Jack, Oct 21).
 */

/** Salt for the climate stream's seed, so it differs from the politics stream. */
const CLIMATE_SALT = 0x0c11a7e5;
/** Memory of the decadal and centennial components, years. */
const DECADAL_YEARS = 10;
const CENTENNIAL_YEARS = 100;
const SECONDS_PER_YEAR = 365.25 * 24 * 3600;

export interface ClimateStatics {
  /** Lattice node count (inflows' series follow the nodes in the state arrays) */
  nodes: number;
  /** Per cell: its four nodes and their weights, divided by sqrt(sum w^2) (land cells only) */
  nodeOf: Int32Array;
  nodeWeight: Float32Array;
  thresholdMm: number;
  /** Off-map inflows with their own series: entry vertex and m^3/s */
  inflowVertex: Int32Array;
  inflowFlow: Float64Array;
  /**
   * The yearly flood is only read at irrigation sources, so flow is summed
   * between them: every runoff cell, inflow and steady trickle that reaches
   * irrigated land is added to the first source downstream of it, and each
   * source passes its flow on to the next. `sources` are vertices, upstream
   * first; `sourceIndex` maps a vertex to its place there (-1 if not one).
   */
  sources: Int32Array;
  sourceIndex: Int32Array;
  nextSource: Int32Array;
  steadyAtSource: Float64Array;
  inflowSource: Int32Array;
  /** Runoff entries: a cell, a source its water reaches, and the share of its six corners that drain there */
  runoffCell: Int32Array;
  runoffSource: Int32Array;
  runoffShare: Float64Array;
  /**
   * Runoff cells that aren't farmed only feed the flood, which averages over
   * whole catchments: they take their nearest node's rain multiplier
   * (per runoff cell, the node; -1 for farmed cells, which get their own).
   */
  runoffNode: Int32Array;
  /** m^3/s of runoff per mm of rain above the threshold, per cell (linear rule) */
  runoffPerMm: number;
  /**
   * With the map's water-balance runoff: per runoff cell, m^3/s in a normal
   * year and m^3/s per unit of rain multiplier above 1 (the marginal runoff
   * times the cell's rain). This year's runoff is max(0, base + gain (h - 1)).
   */
  runoffBase?: Float64Array;
  runoffGain?: Float64Array;
  /** Per source: flow in a normal year (all anomalies 1) */
  normalFlow: Float64Array;
  /**
   * Per farmed cell (index into `farmed`), Rule 1 (production.ts) folded into
   * constants: harvest = a f + b access (1 - f) + c, with f = clamp(rain h /
   * span - fOffset) and access = min(1, ra F) + o (1 - ...).
   */
  farmed: Int32Array;
  farmRain: Float32Array;
  farmA: Float32Array;
  farmB: Float32Array;
  farmC: Float32Array;
  farmAccess: Float32Array;
  farmOasis: Float32Array;
  farmSource: Int32Array;
  fOffset: number;
  /**
   * Mean-preserving (Jack, Oct 21): 1 / the cell's long-run mean harvest, so
   * variability changes no cell's average yield (the clamped rain ramp would
   * otherwise raise the margins' and lower wet land's; Jensen's inequality).
   */
  farmNorm: Float32Array;
  /** With canals: per cell its index in `farmed` (-1 if none), and per farmed cell farmNorm at the start access, and the mean output there and at the ceiling (canalMeans) */
  farmOf?: Int32Array;
  canalNorm0?: Float32Array;
  canalMean0?: Float32Array;
  canalMean1?: Float32Array;
  /** Working buffers: rain multiplier per cell, flow per source */
  rain: Float32Array;
  flow: Float64Array;
}

/** The climate's dynamic state (DynamicState.climate, present only while harvests are on). */
export interface ClimateState {
  /** The climate Rng's state */
  rng: Uint32Array;
  /** Per lattice node, then per inflow: this year's anomaly z (unit variance) and its decadal and centennial parts */
  z: Float32Array;
  decadal: Float32Array;
  centennial: Float32Array;
  /** Per cell: this year's Ymax over the normal year's (1 off farmland) */
  harvest: Float32Array;
}

export function computeClimateStatics(map: WorldMap, grid: HexGrid, config: SimConfig, Ymax: Float32Array, riverAccess: Float32Array, irrigationSource: Int32Array, ceiling?: Float32Array): ClimateStatics {
  const n = grid.cellCount;
  const runoff = map.runoff ?? RUNOFF_DEFAULTS;

  // Lattice over the map in km.
  const step = config.shockScaleKm;
  const widthKm = (grid.width + 0.5) * map.hexKm;
  const heightKm = grid.height * (Math.sqrt(3) / 2) * map.hexKm;
  const cols = Math.floor(widthKm / step) + 2;
  const rows = Math.floor(heightKm / step) + 2;
  const nodeOf = new Int32Array(n * 4);
  const nodeWeight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    if (!map.land[i]) continue;
    const [x, y] = cellCenter(grid, i);
    const fx = (x * map.hexKm) / step;
    const fy = (y * map.hexKm) / step;
    const cx = Math.floor(fx);
    const cy = Math.floor(fy);
    const tx = fx - cx;
    const ty = fy - cy;
    const w = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty];
    const norm = Math.sqrt(w.reduce((a, b) => a + b * b, 0));
    const ids = [cy * cols + cx, cy * cols + cx + 1, (cy + 1) * cols + cx, (cy + 1) * cols + cx + 1];
    for (let k = 0; k < 4; k++) {
      nodeOf[i * 4 + k] = ids[k];
      nodeWeight[i * 4 + k] = w[k] / norm;
    }
  }

  const nv = vertexCount(grid.width, grid.height);
  const { inflowVertex, inflowFlow, steadyInflow } = offMapWater(map, grid, runoff, nv);
  const order = drainageOrder(map.vertexDown, nv);

  // Sources, upstream first, and for every vertex draining into one the first source at or below it.
  const down = map.vertexDown;
  const sourceIndex = new Int32Array(nv).fill(-1);
  for (let i = 0; i < n; i++) if (irrigationSource[i] >= 0) sourceIndex[irrigationSource[i]] = 0;
  const sources = order.filter((v) => sourceIndex[v] === 0);
  sources.forEach((v, k) => (sourceIndex[v] = k));
  const target = new Int32Array(nv).fill(-1);
  for (let q = order.length - 1; q >= 0; q--) {
    const v = order[q];
    target[v] = sourceIndex[v] >= 0 ? sourceIndex[v] : down[v] >= 0 ? target[down[v]] : -1;
  }
  const nextSource = Int32Array.from(sources, (v) => (down[v] >= 0 ? target[down[v]] : -1));
  const steadyAtSource = new Float64Array(sources.length);
  for (let v = 0; v < nv; v++) if (steadyInflow[v] > 0 && target[v] >= 0) steadyAtSource[target[v]] += steadyInflow[v];
  // A cell's runoff is split over its six corners, as the pipeline does: one entry per source it reaches.
  const runoffCell: number[] = [];
  const runoffSource: number[] = [];
  const runoffShare: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!map.land[i] || !(map.rainfall[i] > 0)) continue;
    const first = runoffCell.length;
    for (let k = 0; k < 6; k++) {
      const t = target[vertexId(grid, i, k)];
      if (t < 0) continue;
      let q = first;
      while (q < runoffCell.length && runoffSource[q] !== t) q++;
      if (q === runoffCell.length) {
        runoffCell.push(i);
        runoffSource.push(t);
        runoffShare.push(0);
      }
      runoffShare[q] += 1 / 6;
    }
  }

  // Rule 1's parts for this year's harvest.
  const farmed: number[] = [];
  for (let i = 0; i < n; i++) if (Ymax[i] > 0) farmed.push(i);
  const nf = farmed.length;
  const [farmRain, farmA, farmB, farmC, farmAccess, farmOasis] = Array.from({ length: 6 }, () => new Float32Array(nf));
  const farmSource = new Int32Array(nf);
  const span = Math.max(1e-6, config.rainFull - config.rainMin);
  farmed.forEach((i, q) => {
    const g = 1 / (1 + (map.slope[i] / config.slopeScale) ** 2);
    const f = Math.min(1, Math.max(0, (map.rainfall[i] - config.rainMin) / span));
    const o = config.oasis && map.oasis ? map.oasis[i] : 0;
    // The farmed share and the food harvests don't vary (marsh, fish): production.ts.
    const { farmed: dry, fixed } = cellParts(map, grid, config, i);
    const access = riverAccess[i] + o * (1 - riverAccess[i]);
    const normal = dry * (f * g + config.irrigationBonus * access * (1 - f)) + fixed;
    const k = normal > 0 ? 1 / normal : 0;
    farmRain[q] = map.rainfall[i] / span;
    farmA[q] = dry * g * k;
    farmB[q] = dry * config.irrigationBonus * k;
    farmC[q] = normal > 0 ? fixed * k : 1;
    farmAccess[q] = riverAccess[i];
    farmOasis[q] = o;
    farmSource[q] = irrigationSource[i] >= 0 ? sourceIndex[irrigationSource[i]] : -1;
  });
  const isFarmed = new Uint8Array(n);
  for (const i of farmed) isFarmed[i] = 1;

  const areaM2 = (Math.sqrt(3) / 2) * (map.hexKm * 1000) ** 2;
  const st: ClimateStatics = {
    nodes: cols * rows,
    nodeOf,
    nodeWeight,
    thresholdMm: runoff.thresholdMm,
    inflowVertex,
    inflowFlow,
    sources: Int32Array.from(sources),
    sourceIndex,
    nextSource,
    steadyAtSource,
    inflowSource: Int32Array.from(inflowVertex, (v) => target[v]),
    runoffCell: Int32Array.from(runoffCell),
    runoffSource: Int32Array.from(runoffSource),
    runoffShare: Float64Array.from(runoffShare),
    runoffNode: Int32Array.from(runoffCell, (i) => {
      if (isFarmed[i]) return -1;
      let best = 0;
      for (let k = 1; k < 4; k++) if (nodeWeight[i * 4 + k] > nodeWeight[i * 4 + best]) best = k;
      return nodeOf[i * 4 + best];
    }),
    runoffPerMm: ((runoff.coef / 1000) * areaM2) / SECONDS_PER_YEAR,
    ...(map.runoffMm && map.runoffSlope
      ? {
          runoffBase: Float64Array.from(runoffCell, (i, q) => (runoffShare[q] * (map.runoffMm![i] / 1000) * areaM2) / SECONDS_PER_YEAR),
          runoffGain: Float64Array.from(runoffCell, (i, q) => (runoffShare[q] * ((map.runoffSlope![i] * map.rainfall[i]) / 1000) * areaM2) / SECONDS_PER_YEAR),
        }
      : {}),
    normalFlow: new Float64Array(sources.length),
    farmed: Int32Array.from(farmed),
    farmRain,
    farmA,
    farmB,
    farmC,
    farmAccess,
    farmOasis,
    farmSource,
    fOffset: config.rainMin / span,
    farmNorm: new Float32Array(farmed.length).fill(1),
    rain: new Float32Array(n).fill(1),
    flow: new Float64Array(sources.length),
  };
  yearFlow(map, st, null, null, st.normalFlow);
  st.farmNorm.set(rememberedNorm(map, config, st, n));
  if (ceiling) canalMeans(map, grid, config, st, n, ceiling);
  return st;
}

/** A farmed cell's normal-year output with river access ra, in units of yieldPerKm2 x area (Rule 1, production.ts). */
function normalOutput(map: WorldMap, grid: HexGrid, config: SimConfig, i: number, ra: number): number {
  const span = Math.max(1e-6, config.rainFull - config.rainMin);
  const g = 1 / (1 + (map.slope[i] / config.slopeScale) ** 2);
  const f = Math.min(1, Math.max(0, (map.rainfall[i] - config.rainMin) / span));
  const o = config.oasis && map.oasis ? map.oasis[i] : 0;
  const { farmed: dry, fixed } = cellParts(map, grid, config, i);
  return dry * (f * g + config.irrigationBonus * (ra + o * (1 - ra)) * (1 - f)) + fixed;
}

/**
 * With canals (canals.ts): the mean output of each canal cell at its start
 * access and at its ceiling, so setCanalAccess keeps harvests mean-preserving
 * as the stock grows (interpolated linearly between the two; exact but for
 * the flood's cap at full access).
 */
function canalMeans(map: WorldMap, grid: HexGrid, config: SimConfig, st: ClimateStatics, n: number, ceiling: Float32Array): void {
  const { farmed, farmA, farmB, farmC, farmAccess, farmNorm } = st;
  const nf = farmed.length;
  const farmOf = new Int32Array(n).fill(-1);
  const m0 = new Float32Array(nf);
  const m1 = new Float32Array(nf);
  const saved = [farmA, farmB, farmC, farmAccess].map((a) => a.slice());
  for (let q = 0; q < nf; q++) {
    const i = farmed[q];
    farmOf[i] = q;
    m0[q] = normalOutput(map, grid, config, i, farmAccess[q]) / farmNorm[q];
    setParts(map, grid, config, st, q, ceiling[i]);
  }
  // meanNorm samples computeHarvest, which applies farmNorm: sample with it at 1, as the first pass does.
  const norm0 = farmNorm.slice();
  farmNorm.fill(1);
  const norm1 = meanNorm(map, config, st, n);
  farmNorm.set(norm0);
  for (let q = 0; q < nf; q++) m1[q] = normalOutput(map, grid, config, farmed[q], ceiling[farmed[q]]) / norm1[q];
  [farmA, farmB, farmC, farmAccess].forEach((a, k) => a.set(saved[k]));
  st.farmOf = farmOf;
  st.canalNorm0 = norm0;
  st.canalMean0 = m0;
  st.canalMean1 = m1;
}

/** Rule 1's parts of farmed cell q (index into st.farmed) at river access ra, normalized to that access's normal year. */
function setParts(map: WorldMap, grid: HexGrid, config: SimConfig, st: ClimateStatics, q: number, ra: number): void {
  const i = st.farmed[q];
  const { farmed: dry, fixed } = cellParts(map, grid, config, i);
  const normal = normalOutput(map, grid, config, i, ra);
  const k = normal > 0 ? 1 / normal : 0;
  const g = 1 / (1 + (map.slope[i] / config.slopeScale) ** 2);
  st.farmA[q] = dry * g * k;
  st.farmB[q] = dry * config.irrigationBonus * k;
  st.farmC[q] = normal > 0 ? fixed * k : 1;
  st.farmAccess[q] = ra;
}

/** Canals (canals.ts): cell i's harvest parts at canal stock a, between its start a0 and ceiling A, still mean-preserving. */
export function setCanalAccess(map: WorldMap, grid: HexGrid, config: SimConfig, st: ClimateStatics, i: number, a: number, a0: number, A: number): void {
  const q = st.farmOf?.[i] ?? -1;
  if (q < 0 || !st.canalMean0 || !st.canalMean1) return;
  setParts(map, grid, config, st, q, a);
  if (a === a0) {
    st.farmNorm[q] = st.canalNorm0![q]; // not recomputed: rounding would make a replay from year 0 drift
    return;
  }
  const t = A > a0 ? (a - a0) / (A - a0) : 0;
  const mean = st.canalMean0[q] + (st.canalMean1[q] - st.canalMean0[q]) * t;
  st.farmNorm[q] = mean > 0 ? normalOutput(map, grid, config, i, a) / mean : 1;
}

/** The last meanNorm() and everything it read, so a slider that doesn't touch harvests needn't sample 200 years again (~0.3 s). */
let lastNorm: { map: WorldMap; scalars: number[]; arrays: ArrayLike<number>[]; norm: Float32Array } | null = null;

function rememberedNorm(map: WorldMap, config: SimConfig, st: ClimateStatics, cellCount: number): Float32Array {
  const scalars = [config.shockScaleKm, config.rainCv, config.inflowCv, st.fOffset];
  const arrays = [st.farmed, st.farmRain, st.farmA, st.farmB, st.farmC, st.farmAccess, st.farmOasis, st.farmSource, st.sources];
  const same = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  };
  if (lastNorm && lastNorm.map === map && same(lastNorm.scalars, scalars) && lastNorm.arrays.every((a, k) => same(a, arrays[k]))) return lastNorm.norm;
  const norm = meanNorm(map, config, st, cellCount);
  // Copies: canals rewrite these arrays in place.
  lastNorm = { map, scalars, arrays: arrays.map((a) => Float64Array.from(a)), norm: norm.slice() };
  return norm;
}

/** Irrigated cells' mean harvest is sampled over this many years of weather from its own seed. */
const MEAN_YEARS = 200;
const MEAN_SEED = 0x6d65616e;
/** Rain-fed cells' mean is integrated over z on [-Z_SPAN, Z_SPAN] in steps of Z_STEP. */
const Z_SPAN = 6;
const Z_STEP = 0.1;

/**
 * 1 / each farmed cell's mean harvest.
 * - Without river access, the harvest is linear in the rain-fed factor
 *   f(R h), and a cell's z is a standard normal, so the mean is integrated
 *   exactly (trapezoid rule over the normal density).
 * - With river access, the flood comes from many cells' rain and the
 *   inflows, so the mean is sampled: MEAN_YEARS of weather with only the
 *   yearly part drawn (the decadal and centennial parts don't change a
 *   year's distribution, but would make the sample converge far more slowly).
 *   Irrigated harvests vary less, so the sample is close.
 */
function meanNorm(map: WorldMap, config: SimConfig, st: ClimateStatics, cellCount: number): Float32Array {
  const { farmed, farmRain, farmA, farmB, farmC, farmOasis, farmSource, fOffset } = st;
  const norm = new Float32Array(farmed.length).fill(1);
  const s = config.rainCv;
  const zs: number[] = [];
  const ws: number[] = [];
  for (let z = -Z_SPAN; z <= Z_SPAN + 1e-9; z += Z_STEP) {
    zs.push(Math.exp(s * z - (s * s) / 2));
    ws.push(Math.exp(-(z * z) / 2) * (Math.abs(Math.abs(z) - Z_SPAN) < 1e-9 ? 0.5 : 1));
  }
  const wSum = ws.reduce((a, b) => a + b, 0);
  let irrigated = false;
  for (let q = 0; q < farmed.length; q++) {
    if (farmSource[q] >= 0) {
      irrigated = true;
      continue;
    }
    let mean = 0;
    for (let k = 0; k < zs.length; k++) {
      const fr = farmRain[q] * zs[k] - fOffset;
      const f = fr < 0 ? 0 : fr > 1 ? 1 : fr;
      mean += ws[k] * (farmA[q] * f + farmB[q] * farmOasis[q] * (1 - f) + farmC[q]);
    }
    mean /= wSum;
    if (mean > 0) norm[q] = 1 / mean;
  }
  if (!irrigated) return norm;
  const yearly = { ...config, shockDecadal: 0, shockCentennial: 0 };
  const cs = createClimateState(st, cellCount, MEAN_SEED);
  const sum = new Float64Array(farmed.length);
  // Antithetic pairs: each year's weather and its mirror image (every anomaly negated).
  for (let y = 0; y < MEAN_YEARS; y++) {
    if (y % 2 === 0) drawWeather(cs, yearly);
    else for (let k = 0; k < cs.z.length; k++) cs.z[k] = -cs.z[k];
    computeHarvest(map, yearly, cs, st);
    for (let q = 0; q < farmed.length; q++) if (farmSource[q] >= 0) sum[q] += cs.harvest[farmed[q]];
  }
  for (let q = 0; q < farmed.length; q++) if (farmSource[q] >= 0 && sum[q] > 0) norm[q] = MEAN_YEARS / sum[q];
  return norm;
}

/**
 * Off-map water: flow at a vertex that its own runoff and the flow from
 * upstream don't explain (the pipeline's inflows, and rivers entering across
 * the map's edge). Runoff is split over a cell's six corners, as the pipeline
 * does, so the residual is exact. Inflows of at least minFlow get their own
 * anomaly series; smaller ones stay steady. Water that leaves the map at once
 * is ignored.
 */
function offMapWater(map: WorldMap, grid: HexGrid, runoff: Runoff, nv: number): { inflowVertex: Int32Array; inflowFlow: Float64Array; steadyInflow: Float64Array } {
  const perCorner = ((runoff.coef / 1000) * ((Math.sqrt(3) / 2) * (map.hexKm * 1000) ** 2)) / 6 / SECONDS_PER_YEAR;
  const perCornerMm = perCorner / runoff.coef;
  const local = new Float64Array(nv);
  for (let i = 0; i < grid.cellCount; i++) {
    if (!map.land[i]) continue;
    if (map.runoffMm) {
      const r = map.runoffMm[i];
      if (r > 0) for (let k = 0; k < 6; k++) local[vertexId(grid, i, k)] += r * perCornerMm;
      continue;
    }
    const mm = map.rainfall[i] - runoff.thresholdMm;
    if (mm > 0) for (let k = 0; k < 6; k++) local[vertexId(grid, i, k)] += mm * perCorner;
  }
  const fromUp = new Float64Array(nv);
  for (let v = 0; v < nv; v++) if (map.vertexDown[v] >= 0) fromUp[map.vertexDown[v]] += map.vertexFlow[v];
  const steadyInflow = new Float64Array(nv);
  const entries: number[] = [];
  const flows: number[] = [];
  for (let v = 0; v < nv; v++) {
    const extra = map.vertexFlow[v] - local[v] - fromUp[v];
    if (extra <= 0 || map.vertexDown[v] < 0) continue;
    if (extra >= runoff.minFlow) {
      entries.push(v);
      flows.push(extra);
    } else steadyInflow[v] = extra;
  }
  return { inflowVertex: Int32Array.from(entries), inflowFlow: Float64Array.from(flows), steadyInflow };
}

/** Vertices in drainage order: every vertex comes after all the vertices that drain into it. */
function drainageOrder(down: Int32Array, nv: number): Int32Array {
  const into = new Int32Array(nv);
  for (let v = 0; v < nv; v++) if (down[v] >= 0) into[down[v]]++;
  const order = new Int32Array(nv);
  let head = 0;
  let tail = 0;
  for (let v = 0; v < nv; v++) if (into[v] === 0) order[tail++] = v;
  while (head < tail) {
    const d = down[order[head++]];
    if (d >= 0 && --into[d] === 0) order[tail++] = d;
  }
  return order.subarray(0, tail);
}

/**
 * This year's river flow at each irrigation source, for rain multipliers h
 * (per cell) and inflow multipliers e (null: a normal year).
 */
function yearFlow(map: WorldMap, st: ClimateStatics, h: Float32Array | null, e: Float64Array | null, out: Float64Array): void {
  out.set(st.steadyAtSource);
  for (let k = 0; k < st.inflowVertex.length; k++) if (st.inflowSource[k] >= 0) out[st.inflowSource[k]] += st.inflowFlow[k] * (e ? e[k] : 1);
  const { runoffCell, runoffSource, runoffShare, runoffPerMm, thresholdMm, nextSource, runoffBase, runoffGain } = st;
  if (runoffBase && runoffGain) {
    for (let q = 0; q < runoffCell.length; q++) {
      const f = runoffBase[q] + (h ? h[runoffCell[q]] - 1 : 0) * runoffGain[q];
      if (f > 0) out[runoffSource[q]] += f;
    }
  } else for (let q = 0; q < runoffCell.length; q++) {
    const i = runoffCell[q];
    const mm = map.rainfall[i] * (h ? h[i] : 1) - thresholdMm;
    if (mm > 0) out[runoffSource[q]] += mm * runoffPerMm * runoffShare[q];
  }
  for (let k = 0; k < out.length; k++) if (nextSource[k] >= 0) out[nextSource[k]] += out[k];
}

/**
 * A fresh climate state, the stream seeded from the run seed. The decadal
 * and centennial parts start from their long-run spread (unit normal), so
 * the weather is as variable in its first century as later.
 */
function createClimateState(st: ClimateStatics, cellCount: number, seed: number): ClimateState {
  const m = st.nodes + st.inflowVertex.length;
  const rng = new Rng((seed ^ CLIMATE_SALT) >>> 0);
  const start = normals(rng, 2 * m);
  const cs: ClimateState = {
    rng: new Uint32Array(4),
    z: new Float32Array(m),
    decadal: Float32Array.from({ length: m }, (_, k) => start[2 * k]),
    centennial: Float32Array.from({ length: m }, (_, k) => start[2 * k + 1]),
    harvest: new Float32Array(cellCount).fill(1),
  };
  cs.rng.set(rng.getState());
  return cs;
}

/** `count` standard normals by Box-Muller, in pairs. */
function normals(rng: Rng, count: number): Float64Array {
  const out = new Float64Array(count + (count & 1));
  for (let k = 0; k < out.length; k += 2) {
    const r = Math.sqrt(-2 * Math.log(1 - rng.next()));
    const t = 2 * Math.PI * rng.next();
    out[k] = r * Math.cos(t);
    out[k + 1] = r * Math.sin(t);
  }
  return out;
}

/**
 * Once a year, before production: draws this year's weather and computes
 * every cell's harvest. Creates the climate state the first time (or anew
 * if the lattice changed size).
 */
export function climate(ctx: SimContext, config: SimConfig): void {
  const st = ctx.statics.climate;
  if (!st) return;
  let cs = ctx.state.climate;
  if (!cs || cs.z.length !== st.nodes + st.inflowVertex.length || cs.harvest.length !== ctx.grid.cellCount) {
    cs = createClimateState(st, ctx.grid.cellCount, ctx.seed);
    ctx.state.climate = cs;
  }
  drawWeather(cs, config);
  computeHarvest(ctx.map, config, cs, st);
}

/** Advances every node's and inflow's anomaly by one year, in index order (nodes, then inflows). */
function drawWeather(cs: ClimateState, config: SimConfig): void {
  const rng = new Rng(0);
  rng.setState([cs.rng[0], cs.rng[1], cs.rng[2], cs.rng[3]]);
  let wd = Math.max(0, config.shockDecadal);
  let wc = Math.max(0, config.shockCentennial);
  if (wd + wc > 1) {
    const s = wd + wc;
    wd /= s;
    wc /= s;
  }
  const ww = Math.sqrt(Math.max(0, 1 - wd - wc)); // rounding can leave shares that sum to 1 a hair above it
  const ad = Math.exp(-1 / DECADAL_YEARS);
  const ac = Math.exp(-1 / CENTENNIAL_YEARS);
  const sd = Math.sqrt(1 - ad * ad);
  const sc = Math.sqrt(1 - ac * ac);
  const m = cs.z.length;
  const draws = normals(rng, 3 * m);
  for (let k = 0; k < m; k++) {
    cs.decadal[k] = ad * cs.decadal[k] + sd * draws[3 * k + 1];
    cs.centennial[k] = ac * cs.centennial[k] + sc * draws[3 * k + 2];
    cs.z[k] = ww * draws[3 * k] + Math.sqrt(wd) * cs.decadal[k] + Math.sqrt(wc) * cs.centennial[k];
  }
  cs.rng.set(rng.getState());
}

/** Rain multiplier h of cell i this year. */
export function rainFactor(st: ClimateStatics, cs: ClimateState, config: SimConfig, i: number): number {
  let z = 0;
  for (let k = 0; k < 4; k++) z += st.nodeWeight[i * 4 + k] * cs.z[st.nodeOf[i * 4 + k]];
  const s = config.rainCv;
  return Math.exp(s * z - (s * s) / 2);
}

/**
 * This year's harvest per cell, from the climate state: rain multipliers,
 * the flood index at each irrigated cell's source, and Rule 1 (production.ts)
 * with them. Writes cs.harvest (farmed cells; the rest stay 1) and the
 * working buffers st.rain and st.flow.
 */
export function computeHarvest(map: WorldMap, config: SimConfig, cs: ClimateState, st: ClimateStatics): void {
  const { rain, nodeOf, nodeWeight, farmed, runoffCell, runoffNode } = st;
  const s = config.rainCv;
  const shift = (s * s) / 2;
  for (let q = 0; q < farmed.length; q++) {
    const i = farmed[q];
    const b = i * 4;
    const z = nodeWeight[b] * cs.z[nodeOf[b]] + nodeWeight[b + 1] * cs.z[nodeOf[b + 1]] + nodeWeight[b + 2] * cs.z[nodeOf[b + 2]] + nodeWeight[b + 3] * cs.z[nodeOf[b + 3]];
    rain[i] = Math.exp(s * z - shift);
  }
  const nodeRain = new Float64Array(st.nodes);
  for (let k = 0; k < st.nodes; k++) nodeRain[k] = Math.exp(s * cs.z[k] - shift);
  for (let q = 0; q < runoffCell.length; q++) if (runoffNode[q] >= 0) rain[runoffCell[q]] = nodeRain[runoffNode[q]];
  const e = new Float64Array(st.inflowVertex.length);
  const sF = config.inflowCv;
  for (let k = 0; k < e.length; k++) e[k] = Math.exp(sF * cs.z[st.nodes + k] - (sF * sF) / 2);
  yearFlow(map, st, rain, e, st.flow);

  const { harvest } = cs;
  const { flow, normalFlow, farmRain, farmA, farmB, farmC, farmAccess, farmOasis, farmSource, fOffset, farmNorm } = st;
  for (let q = 0; q < farmed.length; q++) {
    let ra = farmAccess[q];
    const k = farmSource[q];
    if (k >= 0 && normalFlow[k] > 0) {
      const F = flow[k] / normalFlow[k];
      ra = Math.min(1, ra * F);
    }
    const fr = farmRain[q] * rain[farmed[q]] - fOffset;
    const f = fr < 0 ? 0 : fr > 1 ? 1 : fr;
    const access = ra + farmOasis[q] * (1 - ra);
    harvest[farmed[q]] = (farmA[q] * f + farmB[q] * access * (1 - f) + farmC[q]) * farmNorm[q];
  }
}

/** This year's flood index F at a cell's irrigation source (1 without one), after computeHarvest. */
export function floodAt(ctx: SimContext, i: number): number {
  const st = ctx.statics.climate;
  const v = ctx.statics.irrigationSource[i];
  const k = st && v >= 0 ? st.sourceIndex[v] : -1;
  return st && k >= 0 && st.normalFlow[k] > 0 ? st.flow[k] / st.normalFlow[k] : 1;
}

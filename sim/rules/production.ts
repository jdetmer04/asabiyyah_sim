import { hexScale, type SimConfig } from "../config";
import { edgeCorners, vertexId, type HexGrid } from "../grid";
import type { WorldMap } from "../map";
import type { SimContext } from "../state";
import { FOOD_PER_PERSON } from "../constants";

/**
 * Rule 1, static part: each cell's maximum food output.
 *
 *   Ymax = yieldPerKm2 * area * ( (1 - marsh) * (1 - playa) * farm + marsh * marshYield )  (plus the map layers below)
 *   farm = f(rain) * g(slope) + beta * access * (1 - f),  access = riverAccess + oasis (1 - riverAccess)
 * Irrigation tops up the water rain doesn't supply, so it doesn't stack on
 * rain-fed yield (core-rules.md, Rule 1, "Revised").
 *
 * f ramps from 0 at rainMin to 1 at rainFull (rain-fed farming).
 * g falls off with slope: 1 / (1 + (slope / slopeScale)^2).
 * riverAccess is 0..1: cells touching a river edge get sqrt(flow / flowRef)
 * (capped at 1), which then spreads across flat land (canal irrigation),
 * multiplied by irrigationDecay per 10 km, up to irrigationReachKm. Canals
 * run level, so water spreads only to cells whose floor is less than
 * CANAL_RISE_M above the floor it left the river at, and it reaches only a
 * cell's floodplain (map.floodplain: flat ground near the floor), so access is
 * finally times that share: the whole cell on the alluvium, the valley floor
 * between its cliffs on the Nile, next to nothing in a gorge. Maps without
 * the layer judge by mean slope instead: canals on cells below
 * irrigationSlopeScale, access times 1 / (1 + (slope / irrigationSlopeScale)^2).
 * The marsh share of a cell feeds people by fishing, buffalo and rice
 * instead, at marshYield whatever the rain or rivers: about 40% of what
 * irrigated farmland feeds (Ma'dan vs irrigated-farmer densities, 1950s).
 * The oasis share of a cell (map.oasis: springs and groundwater, from
 * corrections/oases.json) is fully irrigated whatever the rain or rivers:
 * Jericho, the Damascus Ghouta, Palmyra, the Egyptian oases, Dilmun.
 * The playa share of a cell (map.playa: salt flats of closed basins, from
 * corrections/playas.json) grows nothing whatever the water, and canals
 * don't spread onto a cell that is mostly playa: the Kavir, Namak, Gavkhouni.
 * Map layers (docs/urbanization-design.md, section 4), each behind a switch:
 * the farmed part is times t = coldYieldFloor + (1 - coldYieldFloor)
 * ramp(gdd5; gddLow, gddFull) (`thermal`: cold seasons feed fewer people), and
 * the farmable share loses forestUncleared of the cell's potential closed
 * forest (`forest`); sea-coast cells get fishYieldPerKm per km of coast
 * whatever the rain (`fishing`). See cellParts.
 * L, the labor scale, is proportional to Ymax so carrying capacity is too.
 */
export interface ProductionStatics {
  Ymax: Float32Array;
  L: Float32Array;
  riverAccess: Float32Array;
  /** River access at year 0: riverAccess, or canalStart of it with canals on (the same array when off) */
  access0: Float32Array;
  /**
   * Per cell, the river vertex its access comes from (the upstream end of the
   * bank edge it spread from), or -1 without river access. Floods vary
   * irrigated yield through it (climate.ts).
   */
  irrigationSource: Int32Array;
}

/** Canals climb no higher than this above the river they leave (m), as the floodplain itself (FLOODPLAIN_RISE_M in tools/pipeline/sample.py). */
const CANAL_RISE_M = 15;

export function computeProductionStatics(map: WorldMap, grid: HexGrid, config: SimConfig): ProductionStatics {
  const n = grid.cellCount;
  const Ymax = new Float32Array(n);
  const L = new Float32Array(n);
  const riverAccess = new Float32Array(n);
  const source = new Int32Array(n).fill(-1);
  const playaAt = (i: number) => (config.playa ? (map.playa?.[i] ?? 0) : 0);

  const { floor, floodplain } = map;

  // River access at the bank.
  for (let i = 0; i < n; i++) {
    if (!map.land[i]) continue;
    let flow = 0;
    for (let d = 0; d < 6; d++) {
      const e = grid.edgeOf[i * 6 + d];
      if (e >= 0 && map.riverFlow[e] > flow) {
        flow = map.riverFlow[e];
        source[i] = upstreamEnd(map, grid, i, d);
      }
    }
    if (flow > 0) riverAccess[i] = floodplain ? Math.sqrt(flow / config.irrigationFlowRef) : Math.min(1, Math.sqrt(flow / config.irrigationFlowRef));
  }

  // Spread across flat land, one hex per pass (Jacobi-style, so cell order doesn't matter).
  const steps = Math.round(config.irrigationReachKm / map.hexKm);
  // irrigationDecay is per 10 km: per hex it is decay^(hexKm / 10).
  const { s: hexS } = hexScale(map.hexKm);
  const decay = hexS === 1 ? config.irrigationDecay : config.irrigationDecay ** hexS;
  // The floor each cell's water left its river at.
  const from = floor ? floor.slice() : new Float32Array(0);
  const nextFrom = from.slice();
  const next = new Float32Array(n);
  const nextSource = new Int32Array(n);
  for (let s = 0; s < steps; s++) {
    next.set(riverAccess);
    nextSource.set(source);
    nextFrom.set(from);
    for (let i = 0; i < n; i++) {
      if (!map.land[i] || playaAt(i) >= 0.5) continue;
      if (!floor && map.slope[i] > config.irrigationSlopeScale) continue;
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j < 0 || (floor && floor[i] > from[j] + CANAL_RISE_M)) continue;
        const a = riverAccess[j] * decay;
        if (a > next[i]) {
          next[i] = a;
          nextSource[i] = source[j];
          if (floor) nextFrom[i] = from[j];
        }
      }
    }
    riverAccess.set(next);
    source.set(nextSource);
    from.set(nextFrom);
  }
  for (let i = 0; i < n; i++) riverAccess[i] = floodplain ? Math.min(1, riverAccess[i]) * floodplain[i] : riverAccess[i] / (1 + (map.slope[i] / config.irrigationSlopeScale) ** 2);

  // With canals (canals.ts), riverAccess is the ceiling and year 0 starts at canalStart of it.
  const access0 = config.canals ? riverAccess.map((a) => config.canalStart * a) : riverAccess;
  for (let i = 0; i < n; i++) {
    if (!map.land[i]) continue;
    Ymax[i] = cellYield(map, grid, config, i, access0[i]);
    L[i] = config.laborPerFood * Ymax[i];
  }

  return { Ymax, L, riverAccess, access0, irrigationSource: source };
}

/** Rule 1's Ymax for land cell i with river access ra (riverAccess, or the canal stock). */
export function cellYield(map: WorldMap, grid: HexGrid, config: SimConfig, i: number, ra: number): number {
  const areaKm2 = (Math.sqrt(3) / 2) * map.hexKm * map.hexKm;
  const rainSpan = Math.max(1e-6, config.rainFull - config.rainMin);
  const f = Math.min(1, Math.max(0, (map.rainfall[i] - config.rainMin) / rainSpan));
  const g = 1 / (1 + (map.slope[i] / config.slopeScale) ** 2);
  const o = config.oasis ? (map.oasis?.[i] ?? 0) : 0;
  const access = ra + o * (1 - ra);
  // Canals supply only the water rain doesn't.
  const farm = f * g + config.irrigationBonus * access * (1 - f);
  const { farmed, fixed } = cellParts(map, grid, config, i);
  return config.yieldPerKm2 * areaKm2 * (farmed * farm + fixed);
}

/**
 * Rule 1's weights for cell i, in units of ideal flat rain-fed land per km^2:
 * Ymax = yieldPerKm2 * area * (farmed * farm + fixed).
 *   farmed = (1 - marsh)(1 - playa)(1 - forestUncleared forest) t
 *   fixed  = marsh * marshYield + fish (food that harvests don't vary)
 * Shared with the harvest (climate.ts), so a year's harvest scales the same farmed part.
 */
export function cellParts(map: WorldMap, grid: HexGrid, config: SimConfig, i: number): { farmed: number; fixed: number } {
  const m = config.marsh ? (map.marsh?.[i] ?? 0) : 0;
  const p = config.playa ? (map.playa?.[i] ?? 0) : 0;
  const forest = config.forest ? (map.forest?.[i] ?? 0) : 0;
  const t = config.thermal && map.gdd5 ? thermalFactor(config, map.gdd5[i]) : 1;
  let fixed = m * config.marshYield;
  if (config.fishing && config.fishYieldPerKm > 0) {
    const km = coastKm(map, grid, i);
    if (km > 0) fixed += (config.fishYieldPerKm * km) / (config.yieldPerKm2 * (Math.sqrt(3) / 2) * map.hexKm * map.hexKm);
  }
  return { farmed: (1 - m) * (1 - p) * (1 - config.forestUncleared * forest) * t, fixed };
}

/** Growing-season factor: coldYieldFloor at or below gddLow degree days, 1 from gddFull, linear between. */
export function thermalFactor(config: SimConfig, gdd: number): number {
  const span = Math.max(1e-6, config.gddFull - config.gddLow);
  const r = Math.min(1, Math.max(0, (gdd - config.gddLow) / span));
  return config.coldYieldFloor + (1 - config.coldYieldFloor) * r;
}

/** Km of sea coast on a land cell: its sea-facing sides, each hexKm / sqrt(3) long (hexKm is the flat-to-flat width). */
export function coastKm(map: WorldMap, grid: HexGrid, i: number): number {
  if (!map.land[i]) return 0;
  let sides = 0;
  for (let d = 0; d < 6; d++) {
    const j = grid.neighbors[i * 6 + d];
    if (j >= 0 && !map.land[j]) sides++;
  }
  return (sides * map.hexKm) / Math.sqrt(3);
}

/** The upstream end of cell i's edge in direction d: the vertex that drains across it (its flow is the edge's). */
function upstreamEnd(map: WorldMap, grid: HexGrid, i: number, d: number): number {
  const [ka, kb] = edgeCorners(d);
  const a = vertexId(grid, i, ka);
  const b = vertexId(grid, i, kb);
  return map.vertexDown[b] === a ? b : a;
}

/** Output of a cell with population p: Y = Ymax (1 - exp(-p / L)). */
export function output(Ymax: number, L: number, p: number): number {
  return L > 0 && p > 0 ? Ymax * (1 - Math.exp(-p / L)) : 0;
}

/**
 * Rule 1, per tick: Y = Ymax (1 - e^(-P/L)), S = Y - c P. With harvests or
 * devastation, Ymax is this year's: times the harvest (climate.ts) and
 * 1 - epsilon I, I the cell's insecurity (land that keeps changing hands loses
 * fields, canals and people's time to war: docs/shocks-design.md, D1). The
 * scale goes to scratch.yieldScale for migration. L stays.
 * Writes S into state and Y into scratch.
 */
export function production(ctx: SimContext, config: SimConfig): void {
  const { Ymax, L } = ctx.statics;
  const { P, S } = ctx.state;
  const Y = ctx.scratch.Y;
  const c = FOOD_PER_PERSON;
  const harvest = config.harvests ? ctx.state.climate?.harvest : undefined;
  if (!harvest && !config.devastation) {
    for (let i = 0; i < P.length; i++) {
      Y[i] = output(Ymax[i], L[i], P[i]);
      S[i] = Y[i] - c * P[i];
    }
    return;
  }
  const scale = ctx.scratch.yieldScale;
  const loss = config.devastation ? config.devastationLoss : 0;
  const { insecurity } = ctx.state;
  for (let i = 0; i < P.length; i++) {
    const k = (harvest ? harvest[i] : 1) * (1 - loss * insecurity[i]);
    scale[i] = k;
    Y[i] = k * output(Ymax[i], L[i], P[i]);
    S[i] = Y[i] - c * P[i];
  }
}


/**
 * Land pressure (docs/urbanization-design.md, "Founding sweep"): the share of
 * a cell's surplus that can be taken from it, min(1, (P / K) / pressureFull),
 * K = x L. Sparse settlers grow far more than they eat, but with free land
 * next door nobody can make them hand it over (Carneiro 1970). 1 with the
 * switch off.
 */
export function pressureShare(config: SimConfig, x: number, P: number, L: number): number {
  if (!config.landPressure) return 1;
  return L > 0 ? Math.min(1, P / (x * L * config.pressureFull)) : 0;
}

/**
 * Carrying capacity as a multiple of L: the x > 0 with (1 - sigma)(1 - e^(-x)) = c (L / Ymax) x,
 * i.e. 1 - e^(-x) = k x with k = FOOD_PER_PERSON * laborPerFood / (1 - setAsideShare). K = x * L.
 * Returns 0 if k >= 1 (land can never feed its workers).
 */
export function capacityPerLabor(config: SimConfig): number {
  const k = (FOOD_PER_PERSON * config.laborPerFood) / (1 - config.setAsideShare);
  if (k >= 1 || k <= 0) return 0;
  // f(x) = 1 - e^-x - k x is positive on (0, x*) and negative after; bisect on (0, 1/k].
  let lo = 1e-9;
  let hi = 1 / k;
  for (let n = 0; n < 60; n++) {
    const mid = (lo + hi) / 2;
    if (1 - Math.exp(-mid) - k * mid > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

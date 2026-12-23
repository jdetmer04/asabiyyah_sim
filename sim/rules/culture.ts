import { hexScale, type SimConfig } from "../config";
import { cellAt, cellCenter, type HexGrid } from "../grid";
import { MinHeap } from "../heap";
import type { WorldMap } from "../map";
import type { SimContext } from "../state";
import type { MoveGraph } from "./movement";
import { CULTURE_SEED_COUNT } from "../constants";

/**
 * Culture (docs/culture-design.md): CULTURE_DIMS floats per cell. Only the
 * distance between two cells' cultures means anything. Culture changes by
 * contact with neighbours, slow random drift, and assimilation by the ruling
 * state; Rule 5 grows asabiyya in proportion to the cultural distance across
 * a border (see frontierStrength).
 */
export const CULTURE_DIMS = 3;
/** Width (movement cost units, 10 km each) over which neighbouring seed cultures blend at the start. */
const SEED_BLEND = 3;
/** Random seed cultures are drawn in a ball of this radius (historical families sit at 0.6). */
const RANDOM_RADIUS = 0.6;

/** Pairs of cells in contact, with a weight = 1 / one-way travel cost between them. */
export interface ContactPairs {
  a: Int32Array;
  b: Int32Array;
  w: Float32Array;
}

/**
 * Contact network: adjacent land cells (1 / terrain cost; rivers don't divide
 * a culture) plus cells joined by a river link (2 / round-trip cost of the
 * link, so a river you can sail both ways mixes more than one you tow up).
 */
export function contactPairs(grid: HexGrid, g: MoveGraph): ContactPairs {
  const a: number[] = [];
  const b: number[] = [];
  const w: number[] = [];
  for (let i = 0; i < grid.cellCount; i++) {
    for (let d = 0; d < 3; d++) {
      const j = grid.neighbors[i * 6 + d];
      const cost = g.landCost[i * 3 + d];
      if (j < 0 || !Number.isFinite(cost)) continue;
      a.push(i);
      b.push(j);
      w.push(1 / cost);
    }
  }
  for (let v = 0; v < g.down.length; v++) {
    const t = g.down[v];
    if (t < 0) continue;
    const wr = 2 / (g.downCost[v] + g.upCost[v]);
    for (let p = g.vertCellStart[v]; p < g.vertCellStart[v + 1]; p++) {
      for (let q = g.vertCellStart[t]; q < g.vertCellStart[t + 1]; q++) {
        if (g.vertCells[p] === g.vertCells[q]) continue;
        a.push(g.vertCells[p]);
        b.push(g.vertCells[q]);
        w.push(wr);
      }
    }
  }
  return { a: Int32Array.from(a), b: Int32Array.from(b), w: Float32Array.from(w) };
}

interface Seed {
  x: number;
  y: number;
  culture: number[];
}

/**
 * Year 0: each seed's culture spreads over the map by terrain cost (one
 * Dijkstra per seed on landCost; seeds off the map enter across its edge),
 * and each cell blends the seeds by softmin of their distances, so borders
 * start soft and follow mountains, marsh and desert. Seeds come from the map
 * (historical, `cultureSeeds` in the .chmap header) or, with
 * a map without seeds, are placed at random farmed
 * cells with random cultures (only when config.culture is on, since that uses
 * the sim's Rng).
 */
export function seedCulture(ctx: SimContext, config: SimConfig): void {
  const { map, grid } = ctx;
  const n = grid.cellCount;
  const C = ctx.state.culture;
  for (const arr of C) arr.fill(0);
  let seeds: Seed[] = map.cultureSeeds ?? [];
  if (seeds.length === 0) {
    if (!config.culture) return;
    seeds = randomSeeds(ctx);
  }
  if (seeds.length === 0) return;

  const { s } = hexScale(map.hexKm);
  const g = ctx.statics.moveGraph;
  const dist = seeds.map((seed) => seedDistances(map, grid, g, seed, s));
  const wsum = new Float64Array(n);
  const acc = Array.from({ length: CULTURE_DIMS }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    let dmin = Infinity;
    for (const d of dist) dmin = Math.min(dmin, d[i]);
    if (dmin === Infinity) continue;
    for (let k = 0; k < seeds.length; k++) {
      const wt = Math.exp(-(dist[k][i] - dmin) / SEED_BLEND);
      wsum[i] += wt;
      for (let c = 0; c < CULTURE_DIMS; c++) acc[c][i] += wt * seeds[k].culture[c];
    }
  }
  for (let i = 0; i < n; i++) if (wsum[i] > 0) for (let c = 0; c < CULTURE_DIMS; c++) C[c][i] = acc[c][i] / wsum[i];
}

function randomSeeds(ctx: SimContext): Seed[] {
  const { map, grid, rng } = ctx;
  const farmed: number[] = [];
  for (let i = 0; i < grid.cellCount; i++) if (map.land[i] && ctx.statics.Ymax[i] > 0) farmed.push(i);
  const seeds: Seed[] = [];
  for (let k = 0; k < CULTURE_SEED_COUNT && farmed.length; k++) {
    const cell = farmed[Math.floor(rng.next() * farmed.length)];
    let v: number[];
    do v = Array.from({ length: CULTURE_DIMS }, () => (2 * rng.next() - 1) * RANDOM_RADIUS);
    while (Math.hypot(...v) > RANDOM_RADIUS);
    const [x, y] = cellCenter(grid, cell);
    seeds.push({ x, y, culture: v });
  }
  return seeds;
}

/** Terrain-cost distance from a seed to every cell (Infinity across sea). Exported for the UI's culture regions (ui/chronicle.ts). */
export function seedDistances(map: WorldMap, grid: HexGrid, g: MoveGraph, seed: Seed, s: number): Float64Array {
  const n = grid.cellCount;
  const dist = new Float64Array(n).fill(Infinity);
  const heap = new MinHeap(1024);
  const start = cellAt(grid, seed.x, seed.y);
  if (start >= 0) {
    dist[start] = 0;
    heap.push(0, start);
  } else {
    // Off the map: enter at every land cell on the edge, at flat-land cost from the seed.
    for (let i = 0; i < n; i++) {
      if (!map.land[i]) continue;
      let edge = false;
      for (let d = 0; d < 6; d++) if (grid.neighbors[i * 6 + d] < 0) edge = true;
      if (!edge) continue;
      const [x, y] = cellCenter(grid, i);
      dist[i] = Math.hypot(x - seed.x, y - seed.y) * s;
      heap.push(dist[i], i);
    }
  }
  while (heap.size) {
    const du = heap.topKey();
    const u = heap.pop();
    if (du > dist[u]) continue;
    for (let d = 0; d < 6; d++) {
      const v = grid.neighbors[u * 6 + d];
      const e = grid.edgeOf[u * 6 + d];
      if (v < 0 || e < 0) continue;
      const nd = du + g.landCost[e];
      if (nd < dist[v]) {
        dist[v] = nd;
        heap.push(nd, v);
      }
    }
  }
  return dist;
}

/**
 * Every fieldInterval years (dt), in order: contact, drift, assimilation.
 *   contact:  c_i += kappa dt sum_j w_ij P_j / (P_i + P_j) (c_j - c_i)
 *             (big populations assimilate small ones; each cell's total rate is capped at 1/2)
 *   drift:    each living polity's capital: c += sigma sqrt(dt) u, u uniform with unit variance
 *   rulers:   owned c_i += min(1, gamma dt) (c_capital - c_i)
 * Drift happens at capitals, not in every cell: per-cell noise strong enough
 * to make regions diverge turns neighbouring cells into noise. With drift at
 * capitals and assimilation, a realm changes as one, so two separated states
 * of one culture slowly drift apart while contact across their border pulls
 * them back together. Unpeopled cells (P = 0) give no culture but take it:
 * an empty cell beside a peopled one moves toward it at the full contact
 * rate, so empty land slowly takes its neighbours' culture.
 */
export function culture(ctx: SimContext, config: SimConfig): void {
  const { grid, rng } = ctx;
  const { P, owner, polities } = ctx.state;
  const C = ctx.state.culture;
  const pairs = ctx.statics.contacts;
  const { dC, cRate } = ctx.scratch;
  const n = grid.cellCount;
  const dt = config.fieldInterval;
  const k = config.cultureContact * dt;

  dC.fill(0);
  cRate.fill(0);
  for (let q = 0; q < pairs.a.length; q++) {
    const a = pairs.a[q];
    const b = pairs.b[q];
    const tot = P[a] + P[b];
    if (tot <= 0) continue;
    const ra = (k * pairs.w[q] * P[b]) / tot;
    const rb = (k * pairs.w[q] * P[a]) / tot;
    cRate[a] += ra;
    cRate[b] += rb;
    for (let c = 0; c < CULTURE_DIMS; c++) {
      const diff = C[c][b] - C[c][a];
      dC[a * CULTURE_DIMS + c] += ra * diff;
      dC[b * CULTURE_DIMS + c] -= rb * diff;
    }
  }
  for (let i = 0; i < n; i++) {
    if (cRate[i] <= 0) continue;
    const scale = Math.min(1, 0.5 / cRate[i]);
    for (let c = 0; c < CULTURE_DIMS; c++) C[c][i] += scale * dC[i * CULTURE_DIMS + c];
  }

  // Drift at living polities' capitals, in id order (each draws CULTURE_DIMS numbers from the sim's Rng).
  const amp = config.cultureDrift * Math.sqrt(dt) * Math.sqrt(3);
  if (amp > 0) {
    for (const p of polities) {
      if (p.deathYear !== null) continue;
      for (let c = 0; c < CULTURE_DIMS; c++) C[c][p.center] += amp * (2 * rng.next() - 1);
    }
  }

  // Rulers assimilate their lands toward the capital's culture.
  const g = Math.min(1, config.cultureAssimilation * dt);
  if (g > 0) {
    for (let i = 0; i < n; i++) {
      const o = owner[i];
      if (!o || P[i] <= 0) continue;
      const cap = polities[o - 1].center;
      for (let c = 0; c < CULTURE_DIMS; c++) C[c][i] += g * (C[c][cap] - C[c][i]);
    }
  }
}

/** Distance between two cells' cultures. */
export function cultureDistance(C: readonly Float32Array[], i: number, j: number): number {
  let s = 0;
  for (let c = 0; c < CULTURE_DIMS; c++) {
    const d = C[c][i] - C[c][j];
    s += d * d;
  }
  return Math.sqrt(s);
}

/**
 * Rule 5 frontier strength of cell i, 0..1: over farmed neighbours with a
 * different owner (empty desert is never a frontier), the largest
 *   f_min + (1 - f_min) min(1, cultural distance / cultureFrontierDist),
 * f_min = cultureFrontierMin; 0 with no such neighbour. Any border between
 * rivals breeds some cohesion; a border between peoples breeds the most.
 * (With f_min = 0, same-culture borders decayed cohesion to the floor and
 * polities fell apart into one-cell states.) Without the cultural frontier
 * (config.cultureFrontier off), 1 if there is any such neighbour.
 *
 * The outer frontier (config.outerFrontier, with herders: Phase 3,
 * docs/pastoralists-design.md, section 6.1): unfarmed land with herders on it
 * (at least one person) counts like farmed land, so a desert edge that people
 * graze is a frontier and empty desert still isn't. Between a pastoral cell
 * (most of its people herd) and a farming one, the border is a
 * full frontier at any cultural distance: the steppe-sown edge is a border between peoples even
 * where both speak related languages (the Sumerians' Martu "who know no
 * grain"). Only that edge counts: a scaled share difference (as first built)
 * added a little cohesion to every border between farmers, a hidden cut in
 * cohesion decay.
 *
 * With `bloc` (config.peaceDulls; blocCells in vassals.ts), a vassal's border with its
 * overlord or with another of his vassals is no frontier: he keeps the peace there. The
 * overlord's own people, who do the fighting, still feel theirs.
 */
export function frontierStrength(
  map: WorldMap,
  grid: HexGrid,
  Ymax: Float32Array,
  owner: Int32Array,
  C: readonly Float32Array[],
  config: SimConfig,
  i: number,
  herd?: { P: Float32Array; H: Float32Array },
  bloc?: Int32Array,
): number {
  const outer = config.outerFrontier && herd ? herd : null;
  // A cell is pastoral when most of its people herd.
  const pastoralI = outer ? outer.H[i] > outer.P[i] : false;
  let f = 0;
  for (let d = 0; d < 6; d++) {
    const j = grid.neighbors[i * 6 + d];
    if (j < 0 || !map.land[j] || owner[j] === owner[i]) continue;
    if (bloc && bloc[i] && bloc[j] === bloc[i] && owner[i] !== bloc[i]) continue;
    if (owner[j] === 0 && Ymax[j] <= 0 && !(outer && outer.H[j] >= 1)) continue;
    if (!config.cultureFrontier) return 1;
    const fMin = config.cultureFrontierMin;
    let dist = cultureDistance(C, i, j);
    // The steppe-sown edge (a pastoral cell beside a farming one) is a full frontier at any cultural distance.
    const edge = outer && pastoralI !== outer.H[j] > outer.P[j];
    f = Math.max(f, fMin + (1 - fMin) * (edge ? 1 : Math.min(1, dist / config.cultureFrontierDist)));
    if (f >= 1) return 1;
  }
  return f;
}

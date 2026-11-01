import type { SimConfig } from "../config";
import { cellCenter, type HexGrid } from "../grid";
import type { WorldMap } from "../map";
import type { Polity, SimContext } from "../state";

/**
 * Hinterland surplus (how founding works): the surplus a
 * would-be capital at cell i could draw on, pooled over unclaimed land around it,
 *
 *   S_pool(i) = sum_j S_j+ exp(-dist_ij / lambda),  j unclaimed, dist_ij <= 3 lambda,
 *
 * with straight-line distance in km and lambda hinterlandKm, a scale of its
 * own: how far a would-be capital's land runs, not how far orders reach.
 * It's an area sum, so it means the same at any hex size. A city-state lives
 * on the land within reach, not on one field: an extensive rain-fed plain can
 * pool as much as a narrow strip of irrigated land.
 */

/** Neighbourhood offsets (dcol, drow, weight) for even and odd rows; odd-r offset rows shift, so the two differ. */
export interface Kernel {
  even: Float64Array; // triples
  odd: Float64Array;
}

/** Know-how a capital at `cell` draws from standing cities: the strongest G exp(-km / memorySpillKm); 0 with spillover off. */
export function spilledMemory(ctx: SimContext, config: SimConfig, cell: number): number {
  const km = config.memorySpillKm;
  if (km <= 0) return 0;
  const { grid, map } = ctx;
  const [x0, y0] = cellCenter(grid, cell);
  let best = 0;
  for (const c of ctx.state.cities) {
    const G = c.memory ?? 0;
    if (c.abandonedYear !== null || G <= best) continue;
    const [x, y] = cellCenter(grid, c.cell);
    best = Math.max(best, G * Math.exp(-(Math.hypot(x - x0, y - y0) * map.hexKm) / km));
  }
  return best;
}

/** With memoryDelay, the strongest pull on a city of memory G: (G' - G) exp(-km / memoryContactKm) over standing cities. */
export function memoryPull(ctx: SimContext, config: SimConfig, cell: number, G: number): number {
  const { grid, map } = ctx;
  const [x0, y0] = cellCenter(grid, cell);
  let best = 0;
  for (const c of ctx.state.cities) {
    const gap = (c.memory ?? 0) - G;
    if (c.abandonedYear !== null || gap <= best) continue;
    const [x, y] = cellCenter(grid, c.cell);
    best = Math.max(best, gap * Math.exp(-(Math.hypot(x - x0, y - y0) * map.hexKm) / config.memoryContactKm));
  }
  return best;
}

/** Polity p's reach (km): with cityMemory, from reachFloorKm to adminReachKm with its capital's memory; else adminReachKm. */
export function polityReachKm(ctx: SimContext, config: SimConfig, p: Polity): number {
  const s = ctx.state;
  if (!config.cityMemory) return config.adminReachKm;
  const id = s.cityAt[p.center];
  const G = Math.max(id ? (s.cities[id - 1].memory ?? 0) : 0, spilledMemory(ctx, config, p.center));
  return config.reachFloorKm + (config.adminReachKm - config.reachFloorKm) * G;
}

const kernels = new Map<string, Kernel>();

/**
 * Offsets (dcol, drow, exp(-km / reachKm)) of every cell within `cutoff`
 * reachKm (3 for the founding hinterland), for cells in even rows (`even`)
 * and odd rows (`odd`). Cached per grid, reach and cutoff.
 */
export function kernel(grid: HexGrid, hexKm: number, reachKm: number, cutoff = 3): Kernel {
  const key = `${grid.width}x${grid.height}:${hexKm}:${reachKm}:${cutoff}`;
  const cached = kernels.get(key);
  if (cached) return cached;
  const maxKm = cutoff * reachKm;
  const rows = Math.ceil(maxKm / (hexKm * 0.866)) + 1;
  const cols = Math.ceil(maxKm / hexKm) + 1;
  const build = (row0: number): Float64Array => {
    // Odd-r offset positions in hex widths: odd rows shift half a hex right, rows are sqrt(3)/2 apart.
    const col0 = 0;
    const x0 = col0 + (row0 & 1 ? 0.5 : 0);
    const y0 = row0 * 0.8660254037844386;
    const out: number[] = [];
    for (let dr = -rows; dr <= rows; dr++) {
      for (let dc = -cols; dc <= cols; dc++) {
        // Positions only: an imaginary grid big enough for any offset (x, y in hex widths).
        const r = row0 + dr;
        const x = col0 + dc + (r & 1 ? 0.5 : 0);
        const y = r * 0.8660254037844386;
        const km = Math.hypot(x - x0, y - y0) * hexKm;
        if (km <= maxKm) out.push(dc, dr, Math.exp(-km / reachKm));
      }
    }
    return Float64Array.from(out);
  };
  // Row parity of the reference rows: any even and any odd row (the grid is at least 2 rows).
  const k = { even: build(0), odd: build(1) };
  kernels.set(key, k);
  return k;
}

/** S_pool at cell i: pooled positive surplus of unclaimed land within 3 lambda. Callers looping over cells pass the kernel once (`k`) instead of looking it up per cell. */
export function hinterlandAt(map: WorldMap, grid: HexGrid, config: SimConfig, S: ArrayLike<number>, owner: ArrayLike<number>, i: number, k = kernel(grid, map.hexKm, config.hinterlandKm)): number {
  const { width, height } = grid;
  const row = Math.floor(i / width);
  const col = i - row * width;
  const offs = row & 1 ? k.odd : k.even;
  let sum = 0;
  for (let q = 0; q < offs.length; q += 3) {
    const r = row + offs[q + 1];
    const c = col + offs[q];
    if (r < 0 || r >= height || c < 0 || c >= width) continue;
    const j = r * width + c;
    if (owner[j] === 0 && S[j] > 0) sum += S[j] * offs[q + 2];
  }
  return sum;
}

/** S_pool for every land cell (0 elsewhere), for the overlay. */
export function hinterlandSurplus(map: WorldMap, grid: HexGrid, config: SimConfig, S: ArrayLike<number>, owner: ArrayLike<number>): Float32Array {
  const out = new Float32Array(grid.cellCount);
  const k = kernel(grid, map.hexKm, config.hinterlandKm);
  for (let i = 0; i < out.length; i++) if (map.land[i]) out[i] = hinterlandAt(map, grid, config, S, owner, i, k);
  return out;
}

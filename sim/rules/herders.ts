import type { SimConfig } from "../config";
import type { HexGrid } from "../grid";
import type { WorldMap } from "../map";
import type { SimContext } from "../state";
import { rainFactor } from "./climate";
import { capacityPerLabor, output } from "./production";

/**
 * Herders (docs/pastoralists-design.md, sections 4–5): a second population per
 * cell, living on pasture rather than fields. Step 1: they grow and move, and
 * no other rule reads them yet.
 *
 * Pasture potential, a second product of Rule 1:
 *   Gmax = yieldPerKm2 * area * pastureYield * q(rain) * (1 - marsh) * (1 - playa)
 * q = rain / pastureRainFull, capped at 1 (forage grows in proportion to
 * rain; Le Houerou and Hoste 1977), and 0 below pastureRainMin. No slope term:
 * flocks graze slopes no one can plough, which puts herders on mountains.
 * Nothing below pastureRainMin: before the camel (c. 1000 BCE) herds had to
 * drink every one to three days, so the deep desert was empty. Marsh has its
 * own people (marshYield), and salt flats grow nothing.
 * Lh = laborPerFood * Gmax, as for farmland, so herders' carrying capacity is
 * capacityPerLabor * Lh.
 */
export interface PastureStatics {
  /** Pasture potential per cell, food per year (0 off pasture) */
  Gmax: Float32Array;
  /** Herders' labor scale */
  Lh: Float32Array;
  /** Share of the cell that fields could take at most, 0..1: Ymax over ideal flat rain-fed land, capped at 1 */
  fieldRoom: Float32Array;
}

export function computePastureStatics(map: WorldMap, grid: HexGrid, config: SimConfig, Ymax: Float32Array): PastureStatics {
  const n = grid.cellCount;
  const Gmax = new Float32Array(n);
  const Lh = new Float32Array(n);
  const fieldRoom = new Float32Array(n);
  const ideal = config.yieldPerKm2 * (Math.sqrt(3) / 2) * map.hexKm * map.hexKm; // ideal flat rain-fed land, as production.ts
  for (let i = 0; i < n; i++) {
    if (!map.land[i]) continue;
    const r = map.rainfall[i];
    const q = r >= config.pastureRainMin ? Math.min(1, r / config.pastureRainFull) : 0;
    const wet = (1 - (map.marsh?.[i] ?? 0)) * (1 - (config.playa ? (map.playa?.[i] ?? 0) : 0));
    Gmax[i] = ideal * config.pastureYield * q * wet;
    Lh[i] = config.laborPerFood * Gmax[i];
    fieldRoom[i] = Math.min(1, Ymax[i] / ideal);
  }
  return { Gmax, Lh, fieldRoom };
}

/**
 * This year's pasture per cell, written into `G`: Gmax, less what fields take
 * (pastureFarmShare of the field room, in proportion to how full the cell's
 * farmland is: fields first, stubble and fallow for the flocks), times this
 * year's rain (rain only: floods water fields, not the steppe).
 */
export function pasture(ctx: SimContext, config: SimConfig, G: Float64Array): void {
  const { P } = ctx.state;
  const { Ymax, L } = ctx.statics;
  const { Gmax, fieldRoom } = ctx.statics.pasture!;
  const st = ctx.statics.climate;
  const cs = ctx.state.climate;
  const rain = config.harvests && st && cs;
  const x = capacityPerLabor(config);
  const a = config.pastureFarmShare;
  for (let i = 0; i < G.length; i++) {
    if (Gmax[i] <= 0) {
      G[i] = 0;
      continue;
    }
    const K = x * L[i];
    const full = K > 0 && Ymax[i] > 0 ? Math.min(1, P[i] / K) : 0;
    G[i] = Gmax[i] * (1 - a * fieldRoom[i] * full) * (rain ? rainFactor(st, cs, config, i) : 1);
  }
}

/**
 * Herders' year: growth as Rule 2 (dH = r (Yh (1 - sigma) - c H) / c with
 * Yh = G (1 - e^(-H/Lh))), then migration down the same pressure gradient as
 * farmers, at herderMigration times the farmers' rate (flocks move; the
 * seasonal round is folded into one yearly average per cell), but never onto
 * land without pasture. Creates the
 * herders the first time (initialPopFraction of Lh, as farmers start).
 */
export function herders(ctx: SimContext, config: SimConfig): void {
  const ps = ctx.statics.pasture;
  if (!ps) return;
  const n = ctx.grid.cellCount;
  let H = ctx.state.herders;
  if (!H || H.length !== n) {
    H = new Float32Array(n);
    for (let i = 0; i < n; i++) H[i] = config.initialPopFraction * ps.Lh[i];
    ctx.state.herders = H;
  }
  const { u, dP } = ctx.scratch;
  const G = ctx.scratch.pasture;
  pasture(ctx, config, G);
  const { Lh } = ps;
  const c = config.foodPerPerson;
  const k = config.growthRate / c;
  const keep = 1 - config.setAsideShare;

  // Growth.
  for (let i = 0; i < n; i++) {
    if (H[i] <= 0 && G[i] <= 0) continue;
    const Y = output(G[i], Lh[i], H[i]);
    H[i] = Math.max(0, H[i] + k * (Y * keep - c * H[i]));
  }

  // Migration (as population.ts, on H and pasture).
  const eps = 1e-3;
  for (let i = 0; i < n; i++) u[i] = H[i] > 0 ? (c * H[i]) / (output(G[i], Lh[i], H[i]) + eps) : 0;
  dP.fill(0);
  const { start, to, cost } = ctx.statics.migrationLinks;
  const m = config.migrationRate * config.herderMigration;
  const out = new Float64Array(6);
  for (let i = 0; i < n; i++) {
    if (H[i] <= 0 || !ctx.map.land[i]) continue;
    const q0 = start[i];
    const q1 = start[i + 1];
    let total = 0;
    for (let q = q0; q < q1; q++) {
      // Herders don't drive their flocks where nothing grows.
      const diff = G[to[q]] > 0 ? u[i] - u[to[q]] : 0;
      const f = diff > 0 ? (m * diff * H[i]) / cost[q] : 0;
      out[q - q0] = f;
      total += f;
    }
    if (total <= 0) continue;
    const s = Math.min(1, (config.maxOutflowFraction * H[i]) / total);
    for (let q = q0; q < q1; q++) {
      if (out[q - q0] <= 0) continue;
      dP[i] -= out[q - q0] * s;
      dP[to[q]] += out[q - q0] * s;
    }
  }
  for (let i = 0; i < n; i++) H[i] = Math.max(0, H[i] + dP[i]);
}

/**
 * Switching livelihoods (Rowton's dimorphic society; docs/pastoralists-design.md,
 * section 5.3): people move between farming and herding within a cell toward
 * whichever pays a worker more. Returns are marginal products,
 *   farming: dY/dP = Ymax k / L e^(-P/L), k this year's harvest x devastation,
 *   herding: dYh/dH = G / Lh e^(-H/Lh),
 * compared as a relative gap g = (herd - farm) / (herd + farm) in -1..1 and
 * averaged over ~switchMemory years (people don't give up their fields after
 * one bad season). Each year switchRate g of the farmers turn to herding if
 * g > 0, or switchRate |g| of the herders settle if g < 0.
 * Both livelihoods share laborPerFood, so at their own carrying capacities
 * the returns are equal and nobody switches: only droughts (which cut
 * rain-fed harvests far more than pasture), devastation, or emptied farmland
 * move people. Only cells that can both farm and graze switch.
 */
export function switching(ctx: SimContext, config: SimConfig): void {
  const ps = ctx.statics.pasture;
  const H = ctx.state.herders;
  if (!ps || !H) return;
  const n = ctx.grid.cellCount;
  let gap = ctx.state.switchGap;
  if (!gap || gap.length !== n) {
    gap = new Float32Array(n);
    ctx.state.switchGap = gap;
  }
  const { P } = ctx.state;
  const { Ymax, L } = ctx.statics;
  const { Gmax, Lh } = ps;
  const G = ctx.scratch.pasture;
  const scale = config.harvests || config.devastation ? ctx.scratch.yieldScale : null;
  const a = 1 / Math.max(1, config.switchMemory);
  const s = config.switchRate;
  for (let i = 0; i < n; i++) {
    if (Ymax[i] <= 0 || Gmax[i] <= 0) continue;
    const farm = ((scale ? scale[i] : 1) * Ymax[i] * Math.exp(-P[i] / L[i])) / L[i];
    const herd = (G[i] * Math.exp(-H[i] / Lh[i])) / Lh[i];
    const g = farm + herd > 0 ? (herd - farm) / (herd + farm) : 0;
    gap[i] += (g - gap[i]) * a;
    if (gap[i] > 0) {
      const f = s * gap[i] * P[i];
      P[i] -= f;
      H[i] += f;
    } else {
      const f = -s * gap[i] * H[i];
      H[i] -= f;
      P[i] += f;
    }
  }
}

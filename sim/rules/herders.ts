import { hexScale, type SimConfig } from "../config";
import type { HexGrid } from "../grid";
import type { WorldMap } from "../map";
import type { SimContext } from "../state";
import { rainFactor } from "./climate";
import type { EventLog } from "../events";
import { ChangeKind, recordChange } from "../state";
import { conquestBar } from "./allegiance";
import { kernel, type Kernel } from "./hinterland";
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
  const raided = config.raids ? ctx.state.raidIncome : undefined;
  for (let i = 0; i < n; i++) {
    if (H[i] <= 0 && G[i] <= 0) continue;
    const Y = output(G[i], Lh[i], H[i]) + (raided ? raided[i] : 0);
    H[i] = Math.max(0, H[i] + k * (Y * keep - c * H[i]));
  }

  // Migration (as population.ts, on H and pasture).
  const eps = 1e-3;
  for (let i = 0; i < n; i++) u[i] = H[i] > 0 ? (c * H[i]) / (output(G[i], Lh[i], H[i]) + eps) : 0;
  dP.fill(0);
  // With settleMigration: farmers' pressure next door, where herders may go to settle (see below).
  const settle = config.switching && config.settleMigration;
  const uf = settle ? farmPressure(ctx, config) : null;
  const into = settle ? new Float64Array(n) : null;
  const { start, to, cost } = ctx.statics.migrationLinks;
  const m = config.migrationRate * config.herderMigration;
  const out = new Float64Array(6);
  const asFarmers = new Uint8Array(6);
  for (let i = 0; i < n; i++) {
    if (H[i] <= 0 || !ctx.map.land[i]) continue;
    const q0 = start[i];
    const q1 = start[i + 1];
    let total = 0;
    for (let q = q0; q < q1; q++) {
      const j = to[q];
      // Herders don't drive their flocks where nothing grows...
      let diff = G[j] > 0 ? u[i] - u[j] : 0;
      asFarmers[q - q0] = 0;
      // ... but may go to farm there, if farming next door eases their want more.
      if (uf && uf[j] >= 0 && u[i] - uf[j] > diff) {
        diff = u[i] - uf[j];
        asFarmers[q - q0] = 1;
      }
      const f = diff > 0 ? (m * diff * H[i]) / cost[q] : 0;
      out[q - q0] = f;
      total += f;
    }
    if (total <= 0) continue;
    const s = Math.min(1, (config.maxOutflowFraction * H[i]) / total);
    for (let q = q0; q < q1; q++) {
      if (out[q - q0] <= 0) continue;
      dP[i] -= out[q - q0] * s;
      if (asFarmers[q - q0]) into![to[q]] += out[q - q0] * s;
      else dP[to[q]] += out[q - q0] * s;
    }
  }
  for (let i = 0; i < n; i++) H[i] = Math.max(0, H[i] + dP[i]);
  if (into) {
    const { P } = ctx.state;
    const O = config.takeovers ? ctx.state.outsiders : undefined;
    for (let i = 0; i < n; i++) {
      if (into[i] <= 0) continue;
      P[i] += into[i];
      if (O) O[i] += into[i];
    }
  }
}

/**
 * Farmers' migration pressure c P / Y per farmed cell (as population.ts, with
 * this year's harvest and devastation), -1 where nothing can be farmed. Herders
 * whose own pressure is higher may move in and settle as farmers
 * (settleMigration): the Amorites coming into Babylonia as migrants, laborers
 * and mercenaries, most of all when their pasture failed. A farmed cell below
 * carrying capacity (emptied by war, drought or devastation) has low
 * pressure and draws them.
 */
function farmPressure(ctx: SimContext, config: SimConfig): Float64Array {
  const { P } = ctx.state;
  const { Ymax, L } = ctx.statics;
  const scale = config.harvests || config.devastation ? ctx.scratch.yieldScale : null;
  const c = config.foodPerPerson;
  const uf = new Float64Array(P.length).fill(-1);
  for (let j = 0; j < P.length; j++) {
    if (Ymax[j] <= 0) continue;
    uf[j] = (c * P[j]) / ((scale ? scale[j] : 1) * output(Ymax[j], L[j], P[j]) + 1e-3);
  }
  return uf;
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
  // With takeovers: settled herders keep an outsider identity (state.outsiders) for a few generations.
  let O = ctx.state.outsiders;
  if (config.takeovers && (!O || O.length !== n)) {
    O = new Float32Array(n);
    ctx.state.outsiders = O;
  }
  const track = config.takeovers ? O : undefined;
  for (let i = 0; i < n; i++) {
    if (Ymax[i] <= 0 || Gmax[i] <= 0) continue;
    const farm = ((scale ? scale[i] : 1) * Ymax[i] * Math.exp(-P[i] / L[i])) / L[i];
    const herd = (G[i] * Math.exp(-H[i] / Lh[i])) / Lh[i];
    const g = farm + herd > 0 ? (herd - farm) / (herd + farm) : 0;
    gap[i] += (g - gap[i]) * a;
    if (gap[i] > 0) {
      const f = s * gap[i] * P[i];
      // Settled outsiders among those who go back to herding leave with them.
      if (track && P[i] > 0) track[i] -= (f * track[i]) / P[i];
      P[i] -= f;
      H[i] += f;
    } else {
      const f = -s * gap[i] * H[i];
      H[i] -= f;
      P[i] += f;
      if (track) track[i] += f;
    }
  }
  if (track) {
    // Identity fades over ~outsiderYears (Ibn Khaldun's three or four generations); never more than the cell's farmers.
    const keep = Math.exp(-1 / Math.max(1, config.outsiderYears));
    for (let i = 0; i < n; i++) if (track[i] > 0) track[i] = Math.min(P[i], track[i] * keep);
  }
}

/**
 * Raids (docs/pastoralists-design.md, section 6.2; Khazanov: herders need the
 * sown). Field pass: each farmed cell's raid share, the part of its surplus
 * that herders take each year,
 *   raid_i = raidMax T_i / (T_i + Pi_owner(i) + R_i),
 * with T_i the tribal strength within reach (tribalStrength). A strong state
 * deters raids (Shu-Sin's wall, the Middle Kingdom's forts); unclaimed
 * farmland is raided freely. The food goes to the raiders in proportion to
 * their part of T_i, estimated from this pass's average surplus and paid out
 * yearly until the next pass (state.raidIncome, read by herders()). Writes
 * state.raid and state.raidIncome.
 */
export function raidShares(ctx: SimContext, config: SimConfig): void {
  const H = ctx.state.herders;
  if (!H) return;
  const { grid, map } = ctx;
  const n = grid.cellCount;
  if (!ctx.state.raid || ctx.state.raid.length !== n) ctx.state.raid = new Float32Array(n);
  if (!ctx.state.raidIncome || ctx.state.raidIncome.length !== n) ctx.state.raidIncome = new Float32Array(n);
  const raid = ctx.state.raid;
  const income = ctx.state.raidIncome;
  raid.fill(0);
  income.fill(0);
  const { P, A, S, owner, proj } = ctx.state;
  const { Ymax } = ctx.statics;
  const atField = ctx.scratch.ownerAtField;
  const rho = config.resistancePerPerson;
  const R0 = config.baseResistance * hexScale(map.hexKm).area;
  const k = kernel(grid, map.hexKm, config.herderReachKm, TRIBAL_CUTOFF);
  const w = raiderWeights(ctx);
  const near = withinReach(ctx, w, TRIBAL_CUTOFF * config.herderReachKm);
  const { width, height } = grid;
  for (let i = 0; i < n; i++) {
    if (!near[i] || !map.land[i] || Ymax[i] <= 0) continue;
    const T = tribalStrength(ctx, config, k, w, i, owner[i]);
    if (T <= 0) continue;
    const pi = owner[i] !== 0 && owner[i] === atField[i] ? proj[i] : 0;
    const R = R0 + rho * P[i] * A[i];
    raid[i] = (config.raidMax * T) / (T + pi + R);
    const take = raid[i] * Math.max(0, S[i]);
    if (take <= 0) continue;
    // Pay the raiders: each pastoral cell's share of T.
    const target = owner[i];
    const row = Math.floor(i / width);
    const col = i - row * width;
    const offs = row & 1 ? k.odd : k.even;
    const f = (take * rho) / T;
    for (let q = 0; q < offs.length; q += 3) {
      const r = row + offs[q + 1];
      const c = col + offs[q];
      if (r < 0 || r >= height || c < 0 || c >= width) continue;
      const j = r * width + c;
      if (w[j] > 0 && (target === 0 || owner[j] !== target)) income[j] += f * w[j] * offs[q + 2];
    }
  }
}

/**
 * Cells within `km` (straight line) of some raider: a multi-source
 * breadth-first search over hex steps. A path of hex steps is at most 2/sqrt(3)
 * times the straight line (plus one step for rounding), so this keeps every
 * cell within km and a few more. Only a speed-up: cells outside can't be raided.
 */
function withinReach(ctx: SimContext, w: Float64Array, km: number): Uint8Array {
  const { grid, map } = ctx;
  const n = grid.cellCount;
  const steps = Math.ceil((km / map.hexKm) * (2 / Math.sqrt(3))) + 1;
  const dist = new Int32Array(n).fill(-1);
  let frontier: number[] = [];
  for (let j = 0; j < n; j++) if (w[j] > 0) {
    dist[j] = 0;
    frontier.push(j);
  }
  for (let s = 1; s <= steps && frontier.length; s++) {
    const next: number[] = [];
    for (const u of frontier) {
      for (let d = 0; d < 6; d++) {
        const v = grid.neighbors[u * 6 + d];
        if (v >= 0 && dist[v] < 0) {
          dist[v] = s;
          next.push(v);
        }
      }
    }
    frontier = next;
  }
  const near = new Uint8Array(n);
  for (let j = 0; j < n; j++) near[j] = dist[j] >= 0 ? 1 : 0;
  return near;
}

/**
 * Tribal strength sums herders out to this many herderReachKm. 2 rather than
 * the founding hinterland's 3: about 2.3 times fewer cells per sum, and raids
 * cost ~35% of run time at 3 (Oct 22). The tail beyond carries ~a quarter of
 * an even field's weight, so raids are that much weaker than at 3.
 */
export const TRIBAL_CUTOFF = 2;

/** Per cell, H A where most people herd (a raider), else 0. */
export function raiderWeights(ctx: SimContext): Float64Array {
  const H = ctx.state.herders!;
  const { P, A } = ctx.state;
  const w = new Float64Array(H.length);
  for (let j = 0; j < H.length; j++) if (H[j] > P[j]) w[j] = H[j] * A[j];
  return w;
}

/**
 * Tribal strength at cell i against `target` (0 = unclaimed): rho * sum of
 * H_j A_j exp(-dist / herderReachKm) over pastoral cells j (most people herd)
 * within TRIBAL_CUTOFF herderReachKm (straight-line km, as the founding hinterland) not
 * held by the target. In the same units as local resistance. A confederation
 * gathers warriors from far around: donkeys and flocks move fast, so the reach
 * is wider than a state's lambda. `w` is raiderWeights(). With `inside`
 * (takeovers: state.outsiders), settled outsiders anywhere within reach count
 * too, at full cohesion, even inside the target: the Amorite and Kassite
 * settlers and mercenaries who seized power from within.
 */
export function tribalStrength(ctx: SimContext, config: SimConfig, k: Kernel, w: Float64Array, i: number, target: number, inside?: Float32Array): number {
  const { width, height } = ctx.grid;
  const { owner } = ctx.state;
  const row = Math.floor(i / width);
  const col = i - row * width;
  const offs = row & 1 ? k.odd : k.even;
  let sum = 0;
  for (let q = 0; q < offs.length; q += 3) {
    const r = row + offs[q + 1];
    const c = col + offs[q];
    if (r < 0 || r >= height || c < 0 || c >= width) continue;
    const j = r * width + c;
    if (w[j] > 0 && (target === 0 || owner[j] !== target)) sum += w[j] * offs[q + 2];
    if (inside && inside[j] > 0) sum += inside[j] * offs[q + 2];
  }
  return config.resistancePerPerson * sum;
}

/**
 * Yearly, right after production: raided cells lose raid_i of their positive
 * surplus (output and surplus both fall, so growth and power feel it). The
 * raiders' food is paid from state.raidIncome (set each field pass).
 */
export function raidHarvest(ctx: SimContext, _config: SimConfig): void {
  const raid = ctx.state.raid;
  if (!raid) return;
  const { S } = ctx.state;
  const Y = ctx.scratch.Y;
  for (let i = 0; i < raid.length; i++) {
    if (raid[i] <= 0 || S[i] <= 0) continue;
    const take = raid[i] * S[i];
    Y[i] -= take;
    S[i] -= take;
  }
}

/**
 * Outsider takeovers (docs/pastoralists-design.md, section 6.3; Ibn Khaldun).
 * Field pass, after fission: an owned cell falls to the tribes when their
 * strength there (tribalStrength against its owner, settled outsiders
 * included) passes takeoverHardness times the bar a challenging polity must
 * pass in Rule 4, (1 + h + omega W) Pi_owner (walls count): ruling is harder
 * than raiding. Herders are thin, so this happens only where a state's power has
 * collapsed: the Gutians after Akkad, the Amorites with Ur III, the Kassites
 * after the Hittite sack, the Hyksos in the Second Intermediate Period.
 *
 * Each connected group of fallen cells (same old owner) becomes a new polity
 * (parentId = the old owner, event "takeover") whose cells take the tribes'
 * cohesion: A = max(A, the H-weighted mean A of the herders within reach).
 * If the group holds the old capital, the whole polity passes to the new
 * dynasty: all its cells change hands, its capital stays, and the old polity
 * dies (settlePolities). The land keeps its culture, so the rulers are
 * absorbed, not the ruled. A group whose surplus is below theta (as fission)
 * stays with its owner: there is nothing there worth ruling.
 * Groups are found in cell-index order, so ids are deterministic.
 */
export function takeovers(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const H = ctx.state.herders;
  if (!H) return;
  const { grid, map } = ctx;
  const { owner, A, S, polities, change } = ctx.state;
  const { ownerAtField } = ctx.scratch;
  const year = ctx.state.year;
  const n = owner.length;
  const k = kernel(grid, map.hexKm, config.herderReachKm, TRIBAL_CUTOFF);
  const w = raiderWeights(ctx);
  const O = ctx.state.outsiders;
  const seed = Float64Array.from(w);
  if (O) for (let j = 0; j < n; j++) seed[j] += O[j];
  const near = withinReach(ctx, seed, TRIBAL_CUTOFF * config.herderReachKm);
  const fallen = new Uint8Array(n);
  const tribeA = new Float32Array(n);
  const { width, height } = grid;
  for (let j = 0; j < n; j++) {
    const o = owner[j];
    if (!near[j] || o === 0 || ownerAtField[j] !== o) continue;
    const T = tribalStrength(ctx, config, k, w, j, o, O);
    if (T <= config.takeoverHardness * conquestBar(ctx, config, j)) continue;
    fallen[j] = 1;
    // The tribes' cohesion: H-weighted mean A of the raiders within reach.
    const row = Math.floor(j / width);
    const col = j - row * width;
    const offs = row & 1 ? k.odd : k.even;
    let hw = 0;
    let haw = 0;
    for (let q = 0; q < offs.length; q += 3) {
      const r = row + offs[q + 1];
      const c = col + offs[q];
      if (r < 0 || r >= height || c < 0 || c >= width) continue;
      const i = r * width + c;
      if (w[i] > 0 && owner[i] !== o) {
        hw += H[i] * offs[q + 2];
        haw += w[i] * offs[q + 2];
      }
      if (O && O[i] > 0) {
        hw += O[i] * offs[q + 2];
        haw += O[i] * offs[q + 2];
      }
    }
    tribeA[j] = hw > 0 ? haw / hw : 0;
  }

  const seen = new Uint8Array(n);
  const stack: number[] = [];
  const group: number[] = [];
  const theta = config.foundingThreshold * hexScale(map.hexKm).area;
  for (let start = 0; start < n; start++) {
    if (!fallen[start] || seen[start]) continue;
    const parent = owner[start];
    group.length = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const c = stack.pop()!;
      group.push(c);
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbors[c * 6 + d];
        if (j >= 0 && fallen[j] && !seen[j] && owner[j] === parent) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    group.sort((a, b) => a - b);
    let total = 0;
    let a = 0;
    for (const c of group) {
      total += Math.max(0, S[c]);
      a += tribeA[c];
    }
    if (total < theta) continue;
    a /= group.length;
    const old = polities[parent - 1];
    const whole = group.includes(old.center);
    let center = group[0];
    for (const c of group) if (S[c] > S[center]) center = c;
    if (config.cities && config.cityPersistence) {
      let city = -1;
      for (const c of group) if (ctx.state.cityAt[c] && (city < 0 || ctx.state.urban[c] > ctx.state.urban[city])) city = c;
      if (city >= 0) center = city;
    }
    if (whole) center = old.center;
    const id = ctx.state.nextPolityId++;
    polities.push({ id, center, birthYear: year, parentId: parent, deathYear: null, power: 0 });
    const cells = whole ? [] : group;
    if (whole) for (let c = 0; c < n; c++) if (owner[c] === parent) cells.push(c);
    for (const c of cells) {
      owner[c] = id;
      A[c] = Math.max(A[c], a);
      if (O) O[c] = 0; // the outsiders rule now
      recordChange(change, c, year, ChangeKind.Split, parent, ctx.state.proj[c], 0);
    }
    log.emit({ year, type: "takeover", polity: id, parent, center, cells: cells.length, whole });
  }
}

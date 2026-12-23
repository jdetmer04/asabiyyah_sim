import type { SimConfig } from "../config";
import { TRADE_BLOCK_KM, TRADE_DISTANCE_POWER, TRADE_LOCAL_KM, TRADE_OPEN_SEA, TRADE_RIVER, TRADE_SEA, TRADE_SIGHT_KM } from "../constants";
import { cellCenter, vertexPosition } from "../grid";
import { MinHeap } from "../heap";
import type { DerivedStatics, SimContext } from "../state";
import { COST_UNIT_KM } from "./movement";

/**
 * Trade (docs/trade-design.md): where metal and timber travel, from the state
 * as it stands. It draws no random numbers. Without `tolls` nothing reads it but
 * the map and the inspector (step 1); with them, collectTolls writes what it earns.
 *
 * - Sources: cells with ore (map.ore) and with forest, grouped into blocks of
 *   TRADE_BLOCK_KM; each block sells from one cell near its middle, with the
 *   weight of all of it (ore cells, or forest area).
 * - Travel: by land as people walk (slope, marsh, river crossings), by river,
 *   and by sea: cheap within sight of land, as dear as land beyond it.
 * - Demand: each city spends `tradeShare` of its tribute, half on each good,
 *   split over all sources by gravity: weight / (cost + TRADE_LOCAL_KM) ^ TRADE_DISTANCE_POWER.
 * - Tolls (`tolls`, step 2): the money goes back along the road. Every town the
 *   goods pass (within one cell of it, on land, river or sea) keeps `tollShare`
 *   of what comes by, and what is left goes to the block's mines and forests. So
 *   trade makes no food: it moves some from the big cities to gates and mines.
 *
 * The best paths from a source don't change with history, so each block is
 * searched once, when first asked for; after that a year's trade is only sums.
 */

export const GOODS = ["metal", "timber"] as const;

/** One block of sources of one good, and the cheapest way from it to everywhere. */
interface Source {
  good: 0 | 1;
  cell: number;
  weight: number;
  /** The block's source cells and the share of its earnings each gets */
  cells: number[];
  shares: number[];
  /** Per node (trade graph): cost to bring goods here, km of flat land; Infinity = unreachable */
  cost: Float32Array;
  /** Per node: the node before it on the way from the source, -1 at the source */
  from: Int32Array;
  /** Reachable nodes, nearest first */
  order: Int32Array;
}

export interface TradeNet {
  sources: Source[];
  /** Nodes are the cells, then the navigable river vertices listed here */
  vertices: Int32Array;
}

export interface CityTrade {
  city: number;
  /** What it spends on each good a year (food), and where most of it comes from */
  buys: { good: (typeof GOODS)[number]; value: number; from: number; km: number }[];
  /** Goods for other cities that pass within one cell of it, value a year */
  passing: number;
  /** What it keeps of that as tolls (0 with tolls off) */
  toll: number;
}

export interface Trade {
  year: number;
  /** Per cell: value of all goods carried through it a year, or along the river beside it */
  flow: Float32Array;
  /** Steps of the routes: x0, y0, x1, y1 (hex widths), value a year */
  lines: Float32Array;
  cities: CityTrade[];
  /** Per land cell: a year's toll for the town there, or for one that would stand there; 0 in reach of another town's gates (tolls only) */
  toll: Float32Array;
  /** Per cell: what its mines and forests earn a year (tolls only) */
  earned: Float32Array;
}

/** Sources of one good grouped into blocks: the marked cell nearest each block's weighted middle, with the block's total weight. */
export function sourceBlocks(ctx: SimContext, layer: Float32Array | undefined): Pick<Source, "cell" | "weight" | "cells" | "shares">[] {
  const { grid, map } = ctx;
  if (!layer) return [];
  const size = TRADE_BLOCK_KM / map.hexKm;
  const blocks = new Map<number, { cells: number[]; x: number; y: number; weight: number }>();
  for (let i = 0; i < grid.cellCount; i++) {
    if (!map.land[i] || !(layer[i] > 0)) continue;
    const [x, y] = cellCenter(grid, i);
    const key = Math.floor(y / size) * 10_000 + Math.floor(x / size);
    let b = blocks.get(key);
    if (!b) blocks.set(key, (b = { cells: [], x: 0, y: 0, weight: 0 }));
    b.cells.push(i);
    b.x += layer[i] * x;
    b.y += layer[i] * y;
    b.weight += layer[i];
  }
  return [...blocks.values()].map((b) => {
    let cell = -1;
    let best = Infinity;
    for (const i of b.cells) {
      const [x, y] = cellCenter(grid, i);
      // Rich cells count as nearer, so a block's few scattered trees don't stand for its forest.
      const d = Math.hypot(x - b.x / b.weight, y - b.y / b.weight) + size * (1 - layer[i]);
      if (d < best) [best, cell] = [d, i];
    }
    return { cell, weight: b.weight, cells: b.cells, shares: b.cells.map((i) => layer[i] / b.weight) };
  });
}

/** Per sea cell: 1 within TRADE_SIGHT_KM of land, else 0. */
export function inSight(ctx: SimContext): Uint8Array {
  const { grid, map } = ctx;
  const near = new Uint8Array(grid.cellCount);
  let edge: number[] = [];
  for (let i = 0; i < near.length; i++) if (map.land[i]) edge.push(i);
  for (let ring = Math.max(1, Math.round(TRADE_SIGHT_KM / map.hexKm)); ring > 0; ring--) {
    const next: number[] = [];
    for (const i of edge)
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j >= 0 && !map.land[j] && !near[j]) {
          near[j] = 1;
          next.push(j);
        }
      }
    edge = next;
  }
  return near;
}

/** Searches every source once. Costs in km of flat land. */
export function buildTradeNet(ctx: SimContext): TradeNet {
  const { grid, map } = ctx;
  const g = ctx.statics.moveGraph;
  const n = grid.cellCount;
  const at = new Int32Array(g.nodeCount - n).fill(-1);
  const list: number[] = [];
  for (let v = 0; v < at.length; v++)
    if (g.down[v] >= 0 || g.upStart[v + 1] > g.upStart[v]) {
      at[v] = n + list.length;
      list.push(v);
    }
  const vertices = Int32Array.from(list);
  const near = inSight(ctx);
  const board = g.boardCost * COST_UNIT_KM;
  const seaKm = (i: number) => map.hexKm * (near[i] ? TRADE_SEA : TRADE_OPEN_SEA);

  const search = (source: number): Pick<Source, "cost" | "from" | "order"> => {
    const dist = new Float64Array(n + vertices.length).fill(Infinity);
    const from = new Int32Array(dist.length).fill(-1);
    const heap = new MinHeap();
    const relax = (u: number, v: number, d: number): void => {
      if (d >= dist[v]) return;
      dist[v] = d;
      from[v] = u;
      heap.push(d, v);
    };
    const order: number[] = [];
    const done = new Uint8Array(dist.length);
    dist[source] = 0;
    heap.push(0, source);
    while (heap.size) {
      const d = heap.topKey();
      const u = heap.pop();
      if (done[u]) continue;
      done[u] = 1;
      order.push(u);
      if (u < n) {
        for (let dir = 0; dir < 6; dir++) {
          const j = grid.neighbors[u * 6 + dir];
          if (j < 0) continue;
          const e = grid.edgeOf[u * 6 + dir];
          if (map.land[u] && map.land[j]) relax(u, j, d + (g.landCost[e] + g.riverCost[e]) * COST_UNIT_KM);
          else if (map.land[u]) relax(u, j, d + board + seaKm(j));
          else relax(u, j, d + seaKm(u) + (map.land[j] ? board : 0));
        }
        for (let q = g.cellVertStart[u]; q < g.cellVertStart[u + 1]; q++) relax(u, at[g.cellVerts[q] - n], d + board);
      } else {
        const v = vertices[u - n];
        for (let q = g.vertCellStart[v]; q < g.vertCellStart[v + 1]; q++) relax(u, g.vertCells[q], d + board);
        if (g.down[v] >= 0) relax(u, at[g.down[v]], d + g.downCost[v] * COST_UNIT_KM * TRADE_RIVER);
        for (let q = g.upStart[v]; q < g.upStart[v + 1]; q++) relax(u, at[g.up[q]], d + g.upCost[g.up[q]] * COST_UNIT_KM * TRADE_RIVER);
      }
    }
    return { cost: Float32Array.from(dist), from, order: Int32Array.from(order) };
  };

  const sources: Source[] = [];
  [map.ore, map.forest].forEach((layer, good) => {
    for (const b of sourceBlocks(ctx, layer)) sources.push({ good: good as 0 | 1, ...b, ...search(b.cell) });
  });
  return { sources, vertices };
}

/** The network of this map and these travel settings, built when first asked for (statics are remade when a setting changes). */
const nets = new WeakMap<DerivedStatics, TradeNet>();
export function tradeNet(ctx: SimContext): TradeNet {
  let net = nets.get(ctx.statics);
  if (!net) nets.set(ctx.statics, (net = buildTradeNet(ctx)));
  return net;
}

/** Per node: which buyer's gates it lies at (index + 1), 0 = none: a town's cell and the six around it, with the rivers they touch. The oldest town has it. */
function gates(ctx: SimContext, net: TradeNet, buyers: { cell: number }[]): Int32Array {
  const { grid } = ctx;
  const n = grid.cellCount;
  const g = ctx.statics.moveGraph;
  const gate = new Int32Array(n + net.vertices.length);
  const claim = (u: number, b: number): void => {
    if (!gate[u]) gate[u] = b;
  };
  buyers.forEach((c, b) => (gate[c.cell] = b + 1));
  const at = new Map<number, number>();
  net.vertices.forEach((v, q) => at.set(v + n, n + q));
  buyers.forEach((c, b) => {
    const zone = [c.cell];
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbors[c.cell * 6 + d];
      if (j >= 0) zone.push(j);
    }
    for (const i of zone) {
      claim(i, b + 1);
      for (let q = g.cellVertStart[i]; q < g.cellVertStart[i + 1]; q++) claim(at.get(g.cellVerts[q])!, b + 1);
    }
  });
  return gate;
}

export function trade(ctx: SimContext, config: SimConfig, lines = true): Trade {
  const { grid, state: s } = ctx;
  const net = tradeNet(ctx);
  const { sources, vertices } = net;
  const n = grid.cellCount;
  const buyers = s.cities.filter((c) => c.abandonedYear === null && c.tribute > 0);
  const nodes = n + vertices.length;
  /** Value through each node, and along each step whichever way: key lower node * nodes + higher */
  const through = new Float64Array(nodes);
  const steps = new Map<number, number>();
  /** What each city has carried to itself */
  const own = new Map<number, number>();
  const cities: CityTrade[] = buyers.map((c) => ({ city: c.id, buys: [], passing: 0, toll: 0 }));
  const rate = config.tolls ? config.tollShare : 0;
  const gate = config.tolls ? gates(ctx, net, buyers) : null;
  const earned = new Float32Array(n);

  // Each buyer's pull on each source, per good.
  const wants = sources.map(() => new Float64Array(buyers.length));
  buyers.forEach((c, b) => {
    for (const good of [0, 1] as const) {
      let sum = 0;
      sources.forEach((src, k) => {
        if (src.good !== good || src.cost[c.cell] === Infinity) return;
        wants[k][b] = src.weight / (src.cost[c.cell] + TRADE_LOCAL_KM) ** TRADE_DISTANCE_POWER;
        sum += wants[k][b];
      });
      if (!sum) continue;
      const spend = (config.tradeShare * c.tribute) / 2;
      let top = -1;
      sources.forEach((src, k) => {
        if (src.good !== good) return;
        wants[k][b] *= spend / sum;
        if (wants[k][b] > 0 && (top < 0 || wants[k][b] > wants[top][b])) top = k;
      });
      cities[b].buys.push({ good: GOODS[good], value: spend, from: sources[top].cell, km: Math.round(sources[top].cost[c.cell]) });
      own.set(c.cell, (own.get(c.cell) ?? 0) + spend);
    }
  });

  // Carry each source's sales back along its paths, farthest node first, so every node is visited once.
  // With tolls each town it passes keeps its share, and the block earns the rest.
  const load = new Float64Array(nodes);
  sources.forEach((src, k) => {
    buyers.forEach((c, b) => (load[c.cell] += wants[k][b]));
    for (let q = src.order.length - 1; q >= 0; q--) {
      const u = src.order[q];
      let v = load[u];
      if (!v) continue;
      load[u] = 0;
      through[u] += v;
      const p = src.from[u];
      if (p < 0) {
        if (gate) src.cells.forEach((i, m) => (earned[i] += v * src.shares[m]));
        continue;
      }
      if (gate && gate[p] && gate[p] !== gate[u]) {
        cities[gate[p] - 1].toll += rate * v;
        v -= rate * v;
      }
      load[p] += v;
      if (!lines) continue;
      const key = Math.min(p, u) * nodes + Math.max(p, u);
      steps.set(key, (steps.get(key) ?? 0) + v);
    }
  });

  const flow = new Float32Array(n);
  for (let i = 0; i < n; i++) flow[i] = through[i];
  const g = ctx.statics.moveGraph;
  for (let q = 0; q < vertices.length; q++) {
    const v = vertices[q];
    for (let r = g.vertCellStart[v]; r < g.vertCellStart[v + 1]; r++) flow[g.vertCells[r]] = Math.max(flow[g.vertCells[r]], through[n + q]);
  }
  buyers.forEach((c, b) => {
    let most = flow[c.cell];
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbors[c.cell * 6 + d];
      if (j >= 0) most = Math.max(most, flow[j]);
    }
    cities[b].passing = Math.max(0, most - (own.get(c.cell) ?? 0));
  });

  const pos = (u: number): [number, number] => (u < n ? cellCenter(grid, u) : vertexPosition(grid, vertices[u - n]));
  const toll = new Float32Array(n);
  if (gate) {
    for (let i = 0; i < n; i++) {
      if (!ctx.map.land[i] || gate[i]) continue;
      let most = flow[i];
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j >= 0 && !gate[j]) most = Math.max(most, flow[j]);
      }
      toll[i] = rate * most;
    }
    buyers.forEach((c, b) => (toll[c.cell] = cities[b].toll));
  }

  const drawn = new Float32Array(steps.size * 5);
  let o = 0;
  for (const [key, v] of steps) {
    const a = Math.floor(key / nodes);
    drawn.set([...pos(a), ...pos(key - a * nodes), v], o);
    o += 5;
  }
  return { year: s.year, flow, lines: drawn, cities, toll, earned };
}

/** Every TRADE_YEARS: what the roads and mines earn from now on (state.toll, state.earned). */
export function collectTolls(ctx: SimContext, config: SimConfig): void {
  const t = trade(ctx, config, false);
  ctx.state.toll = t.toll;
  ctx.state.earned = t.earned;
}

/**
 * Adds a year's trade earnings to the surplus the field pass reads: mines' and
 * forests' everywhere, and a ruled city's tolls on its own cell, so they feed it
 * and count in its king's power. A town nobody rules keeps its tolls whole (towns.ts).
 */
export function addEarnings(ctx: SimContext): void {
  const { S, toll, earned, cityAt, owner } = ctx.state;
  if (!toll || !earned) return;
  for (let i = 0; i < S.length; i++) {
    const more = earned[i] + (cityAt[i] && owner[i] ? toll[i] : 0);
    if (more > 0) S[i] = Math.max(0, S[i]) + more;
  }
}

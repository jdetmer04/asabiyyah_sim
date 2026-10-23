import type { SimConfig } from "../config";
import type { SimContext } from "../state";
import { DIAGONAL } from "./movement";
import { OWNED_RIVER_FACTOR } from "../constants";

/**
 * Cost-distance search over the movement graph for polity k (Rule 3): the
 * Dijkstra behind power projection (projectFields) and tribute (cities.ts).
 * Costs depend on k only through river crossings, which are cheap where k
 * holds both banks (OWNED_RIVER_FACTOR), so the same search serves both.
 *
 * Starts from every node in `sources` (at distance 0, or at
 * `opts.sourceDist[i]`, a head start or handicap per source) and stops past
 * `dMax`. `visit(cell, d)` is called once for each cell node as it is
 * settled, in order of distance (ties by node index); if it returns true,
 * the search stops there. With `opts.label`, each
 * settled node gets the label of the source it was reached from
 * (`opts.sourceLabels[i]` for sources[i]), i.e. the source minimizing
 * sourceDist + distance; labels are only valid at settled nodes.
 *
 * With `opts.ownedOnly`, the search doesn't continue out of cells k doesn't
 * own (they are still visited), so it stays inside k's territory and rivers.
 *
 * Uses the scratch dist/touched/heap buffers and leaves dist at Infinity.
 */
export interface SearchOptions {
  label?: Int32Array;
  sourceLabels?: ArrayLike<number>;
  sourceDist?: ArrayLike<number>;
  ownedOnly?: boolean;
}

export function costSearch(
  ctx: SimContext,
  config: SimConfig,
  k: number,
  sources: ArrayLike<number>,
  dMax: number,
  visit: (cell: number, d: number) => boolean | void,
  opts: SearchOptions = {},
): void {
  const { label, sourceLabels, sourceDist, ownedOnly = false } = opts;
  const { grid } = ctx;
  const { neighbors, edgeOf } = grid;
  const g = ctx.statics.moveGraph;
  const { landCost, riverCost, diagTarget, diagCost, cellVertStart, cellVerts, vertCellStart, vertCells, down, downCost, upStart, up, upCost, boardCost } = g;
  const ownedRiverFactor = OWNED_RIVER_FACTOR;
  const { owner } = ctx.state;
  const { dist, touched, heap } = ctx.scratch;
  const n = grid.cellCount;
  let nTouched = 0;
  heap.clear();
  for (let i = 0; i < sources.length; i++) {
    const s = sources[i];
    const d0 = sourceDist ? sourceDist[i] : 0;
    if (d0 > dMax || d0 >= dist[s]) continue; // duplicate source: the better start wins
    if (dist[s] === Infinity) touched[nTouched++] = s;
    dist[s] = d0;
    if (label) label[s] = sourceLabels![i];
    heap.push(d0, s);
  }

  // Cost to cross from cell `from` to its neighbor in direction `dir`; river crossings are cheap within k.
  const stepCost = (fromCell: number, dir: number): number => {
    const e = edgeOf[fromCell * 6 + dir];
    if (e < 0) return Infinity;
    const land = landCost[e];
    if (land === Infinity) return Infinity;
    const held = owner[fromCell] === k && owner[neighbors[fromCell * 6 + dir]] === k;
    return land + (held ? riverCost[e] * ownedRiverFactor : riverCost[e]);
  };
  // Step costs from the cell being expanded, one per direction.
  const c1 = new Float64Array(6);

  while (heap.size) {
    const d = heap.topKey();
    const u = heap.pop();
    if (d > dist[u]) continue; // stale entry
    const lu = label ? label[u] : 0;
    // Relaxations, in a fixed order (it decides labels on ties): neighbor and diagonal per direction, then the river network.
    let node = -1;
    let nd = 0;

    if (u < n) {
      if (visit(u, d)) break;
      if (ownedOnly && owner[u] !== k) continue;
      for (let dir = 0; dir < 6; dir++) c1[dir] = stepCost(u, dir);
      // Six neighbors, then six "diagonal" second-ring cells (sqrt 3 away,
      // between neighbors d and d+1). A diagonal costs sqrt(3)/2 times the
      // cheaper of its two 2-step paths, so river and ridge costs still
      // count, but contours come out near-circular instead of hexagonal.
      const base = u * 6;
      for (let dir = 0; dir < 6; dir++) {
        if (c1[dir] !== Infinity) {
          node = neighbors[base + dir];
          nd = d + c1[dir];
          if (nd <= dMax && nd < dist[node]) {
            if (dist[node] === Infinity) touched[nTouched++] = node;
            dist[node] = nd;
            if (label) label[node] = lu;
            heap.push(nd, node);
          }
        }
        const t = diagTarget[base + dir];
        if (t < 0) continue;
        let c2 = diagCost[base + dir];
        if (c2 !== c2) {
          // A river is involved: cost depends on who holds the banks.
          const dir2 = (dir + 1) % 6;
          const a = neighbors[base + dir];
          const b = neighbors[base + dir2];
          c2 = DIAGONAL * Math.min(c1[dir] + stepCost(a, dir2), c1[dir2] + stepCost(b, dir));
        }
        if (c2 !== Infinity) {
          nd = d + c2;
          if (nd <= dMax && nd < dist[t]) {
            if (dist[t] === Infinity) touched[nTouched++] = t;
            dist[t] = nd;
            if (label) label[t] = lu;
            heap.push(nd, t);
          }
        }
      }
      nd = d + boardCost;
      if (nd > dMax) continue;
      for (let q = cellVertStart[u]; q < cellVertStart[u + 1]; q++) {
        node = cellVerts[q];
        if (nd < dist[node]) {
          if (dist[node] === Infinity) touched[nTouched++] = node;
          dist[node] = nd;
          if (label) label[node] = lu;
          heap.push(nd, node);
        }
      }
    } else {
      const v = u - n;
      nd = d + boardCost;
      if (nd <= dMax) {
        for (let q = vertCellStart[v]; q < vertCellStart[v + 1]; q++) {
          node = vertCells[q];
          if (nd < dist[node]) {
            if (dist[node] === Infinity) touched[nTouched++] = node;
            dist[node] = nd;
            if (label) label[node] = lu;
            heap.push(nd, node);
          }
        }
      }
      if (down[v] >= 0) {
        node = n + down[v];
        nd = d + downCost[v];
        if (nd <= dMax && nd < dist[node]) {
          if (dist[node] === Infinity) touched[nTouched++] = node;
          dist[node] = nd;
          if (label) label[node] = lu;
          heap.push(nd, node);
        }
      }
      for (let q = upStart[v]; q < upStart[v + 1]; q++) {
        const w = up[q];
        node = n + w;
        nd = d + upCost[w];
        if (nd <= dMax && nd < dist[node]) {
          if (dist[node] === Infinity) touched[nTouched++] = node;
          dist[node] = nd;
          if (label) label[node] = lu;
          heap.push(nd, node);
        }
      }
    }
  }
  for (let t = 0; t < nTouched; t++) dist[touched[t]] = Infinity;
}

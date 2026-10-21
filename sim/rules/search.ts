import type { SimConfig } from "../config";
import type { SimContext } from "../state";
import { DIAGONAL } from "./movement";

/**
 * Cost-distance search over the movement graph for polity k (Rule 3): the
 * Dijkstra behind power projection (projectFields) and tribute (cities.ts).
 * Costs depend on k only through river crossings, which are cheap where k
 * holds both banks (ownedRiverFactor), so the same search serves both.
 *
 * Starts from every node in `sources` (at distance 0, or at
 * `opts.sourceDist[i]`, a head start or handicap per source) and stops past
 * `dMax`. `visit(cell, d)` is called once for each cell node as it is
 * settled, in order of distance (ties by node index). With `opts.label`, each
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
  visit: (cell: number, d: number) => void,
  opts: SearchOptions = {},
): void {
  const { label, sourceLabels, sourceDist, ownedOnly = false } = opts;
  const { grid } = ctx;
  const g = ctx.statics.moveGraph;
  const { owner } = ctx.state;
  const { dist, touched, heap } = ctx.scratch;
  const n = grid.cellCount;
  let nTouched = 0;
  let from = 0;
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

  while (heap.size) {
    const d = heap.topKey();
    const u = heap.pop();
    if (d > dist[u]) continue; // stale entry
    from = u;

    if (u < n) {
      visit(u, d);
      if (ownedOnly && owner[u] !== k) continue;
      // Six neighbors, then six "diagonal" second-ring cells (sqrt 3 away,
      // between neighbors d and d+1). A diagonal costs sqrt(3)/2 times the
      // cheaper of its two 2-step paths, so river and ridge costs still
      // count, but contours come out near-circular instead of hexagonal.
      for (let dir = 0; dir < 6; dir++) {
        const c1 = stepCost(u, dir);
        if (c1 !== Infinity) relax(grid.neighbors[u * 6 + dir], d + c1);
        const t = g.diagTarget[u * 6 + dir];
        if (t < 0) continue;
        let c2 = g.diagCost[u * 6 + dir];
        if (c2 !== c2) {
          // A river is involved: cost depends on who holds the banks.
          const dir2 = (dir + 1) % 6;
          const a = grid.neighbors[u * 6 + dir];
          const b = grid.neighbors[u * 6 + dir2];
          c2 = DIAGONAL * Math.min(stepCost(u, dir) + stepCost(a, dir2), stepCost(u, dir2) + stepCost(b, dir));
        }
        if (c2 !== Infinity) relax(t, d + c2);
      }
      for (let q = g.cellVertStart[u]; q < g.cellVertStart[u + 1]; q++) relax(g.cellVerts[q], d + g.boardCost);
    } else {
      const v = u - n;
      for (let q = g.vertCellStart[v]; q < g.vertCellStart[v + 1]; q++) relax(g.vertCells[q], d + g.boardCost);
      if (g.down[v] >= 0) relax(n + g.down[v], d + g.downCost[v]);
      for (let q = g.upStart[v]; q < g.upStart[v + 1]; q++) {
        const w = g.up[q];
        relax(n + w, d + g.upCost[w]);
      }
    }
  }
  for (let t = 0; t < nTouched; t++) dist[touched[t]] = Infinity;

  /** Cost to cross from cell `from` to its neighbor in direction `dir`; river crossings are cheap within k. */
  function stepCost(fromCell: number, dir: number): number {
    const e = grid.edgeOf[fromCell * 6 + dir];
    if (e < 0) return Infinity;
    const land = g.landCost[e];
    if (land === Infinity) return Infinity;
    const to = grid.neighbors[fromCell * 6 + dir];
    const held = owner[fromCell] === k && owner[to] === k;
    return land + (held ? g.riverCost[e] * config.ownedRiverFactor : g.riverCost[e]);
  }

  function relax(node: number, nd: number): void {
    if (nd > dMax || nd >= dist[node]) return;
    if (dist[node] === Infinity) touched[nTouched++] = node;
    dist[node] = nd;
    if (label) label[node] = label[from];
    heap.push(nd, node);
  }
}

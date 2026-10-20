import type { SimConfig } from "../config";
import { hexScale } from "../config";
import { COST_UNIT_KM, DIAGONAL } from "./movement";
import type { EventLog } from "../events";
import { ChangeKind, recordChange, type Polity, type SimContext } from "../state";

/**
 * Rule 3: polity formation and power projection.
 *
 * Polity ids start at 1, increase by one and are never reused, so the record
 * for polity k is always polities[k - 1] (dead polities stay in the list).
 */

export function polityById(ctx: SimContext, id: number): Polity {
  return ctx.state.polities[id - 1];
}

/** Power_k = tau * sum over k's cells of S+ * A. */
export function computePower(ctx: SimContext, config: SimConfig): void {
  const { owner, S, A, polities } = ctx.state;
  const sums = new Float64Array(polities.length + 1);
  for (let i = 0; i < owner.length; i++) {
    const k = owner[i];
    if (k > 0 && S[i] > 0) sums[k] += S[i] * A[i];
  }
  for (const p of polities) p.power = p.deathYear === null ? config.extractionRate * sums[p.id] : 0;
}

/**
 * For every living polity k (in id order), a Dijkstra over the movement graph
 * from k's center gives d_k(j), and Pi_k(j) = Power_k exp(-d_k(j) / lambda)
 * (d and lambda in movement cost units, see COST_UNIT_KM),
 * cut off where Pi falls below projectionFloor. Results land in:
 *   state.proj[j]      Pi of j's owner at j (0 if unreachable or unowned)
 *   scratch.bestK[j]   strongest polity *adjacent to j* other than its owner
 *   scratch.bestPi[j]  that polity's Pi at j
 * Ties keep the lower polity id.
 */
export function projectFields(ctx: SimContext, config: SimConfig): void {
  const { grid } = ctx;
  const g = ctx.statics.moveGraph;
  const { owner, proj, polities } = ctx.state;
  const { dist, touched, heap, bestK, bestPi } = ctx.scratch;
  const n = grid.cellCount;
  const lambda = config.adminReachKm / COST_UNIT_KM;
  const floor = config.projectionFloor;
  proj.fill(0);
  bestK.fill(0);
  bestPi.fill(0);
  ctx.scratch.ownerAtField.set(owner);

  for (const p of polities) {
    if (p.deathYear !== null || p.power <= floor) continue;
    const k = p.id;
    const dMax = lambda * Math.log(p.power / floor);
    let nTouched = 0;
    heap.clear();
    dist[p.center] = 0;
    touched[nTouched++] = p.center;
    heap.push(0, p.center);

    while (heap.size) {
      const d = heap.topKey();
      const u = heap.pop();
      if (d > dist[u]) continue; // stale entry

      if (u < n) {
        const pi = p.power * Math.exp(-d / lambda);
        if (owner[u] === k) proj[u] = pi;
        else if (pi > bestPi[u] && touchesPolity(ctx, u, k)) {
          bestPi[u] = pi;
          bestK[u] = k;
        }
        // Six neighbors, then six "diagonal" second-ring cells (sqrt 3 away,
        // between neighbors d and d+1). A diagonal costs sqrt(3)/2 times the
        // cheaper of its two 2-step paths, so river and ridge costs still
        // count, but contours come out near-circular instead of hexagonal.
        for (let dir = 0; dir < 6; dir++) {
          const c1 = stepCost(u, dir);
          if (c1 !== Infinity) nTouched = relax(grid.neighbors[u * 6 + dir], d + c1, nTouched);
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
          if (c2 !== Infinity) nTouched = relax(t, d + c2, nTouched);
        }
        for (let q = g.cellVertStart[u]; q < g.cellVertStart[u + 1]; q++) {
          nTouched = relax(g.cellVerts[q], d + g.boardCost, nTouched);
        }
      } else {
        const v = u - n;
        for (let q = g.vertCellStart[v]; q < g.vertCellStart[v + 1]; q++) {
          nTouched = relax(g.vertCells[q], d + g.boardCost, nTouched);
        }
        if (g.down[v] >= 0) nTouched = relax(n + g.down[v], d + g.downCost[v], nTouched);
        for (let q = g.upStart[v]; q < g.upStart[v + 1]; q++) {
          const w = g.up[q];
          nTouched = relax(n + w, d + g.upCost[w], nTouched);
        }
      }
    }
    for (let t = 0; t < nTouched; t++) dist[touched[t]] = Infinity;

    /** Cost to cross from cell `from` to its neighbor in direction `dir`; river crossings are cheap within k. */
    function stepCost(from: number, dir: number): number {
      const e = grid.edgeOf[from * 6 + dir];
      if (e < 0) return Infinity;
      const land = g.landCost[e];
      if (land === Infinity) return Infinity;
      const to = grid.neighbors[from * 6 + dir];
      const held = owner[from] === k && owner[to] === k;
      return land + (held ? g.riverCost[e] * config.ownedRiverFactor : g.riverCost[e]);
    }

    function relax(node: number, nd: number, count: number): number {
      if (nd > dMax || nd >= dist[node]) return count;
      if (dist[node] === Infinity) touched[count++] = node;
      dist[node] = nd;
      heap.push(nd, node);
      return count;
    }
  }
}

/** Does polity k own a neighbor of cell j? */
export function touchesPolity(ctx: SimContext, j: number, k: number): boolean {
  const { grid } = ctx;
  const { owner } = ctx.state;
  for (let d = 0; d < 6; d++) {
    const nb = grid.neighbors[j * 6 + d];
    if (nb >= 0 && owner[nb] === k) return true;
  }
  return false;
}

/**
 * An unclaimed cell with surplus S > theta founds a polity with yearly
 * probability p (S - theta) / theta (compounded over the field interval).
 * theta is per 10 km hex: a cell of a times that area compares S with
 * a theta, and its probability is a times higher, so founding per km^2 doesn't
 * depend on hex size.
 */
export function founding(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const { map } = ctx;
  const { owner, S, polities } = ctx.state;
  const { area } = hexScale(map.hexKm);
  const theta = config.foundingThreshold * area;
  const year = ctx.state.year;
  for (let i = 0; i < owner.length; i++) {
    if (!map.land[i] || owner[i] !== 0 || S[i] <= theta) continue;
    const yearly = Math.min(1, (area * config.foundingProbability * (S[i] - theta)) / theta);
    const prob = 1 - (1 - yearly) ** config.fieldInterval;
    if (ctx.rng.next() >= prob) continue;
    const id = ctx.state.nextPolityId++;
    polities.push({ id, center: i, birthYear: year, parentId: 0, deathYear: null, power: 0 });
    owner[i] = id;
    recordChange(ctx.state.change, i, year, ChangeKind.Founded, 0, S[i], theta);
    log.emit({ year, type: "founded", polity: id, center: i });
  }
}

import type { SimConfig } from "../config";
import type { EventLog } from "../events";
import type { Polity, SimContext } from "../state";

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
 * from k's center gives d_k(j), and Pi_k(j) = Power_k exp(-d_k(j) / lambda),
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
  const lambda = config.adminReach;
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
        const own = owner[u] === k;
        for (let dir = 0; dir < 6; dir++) {
          const e = grid.edgeOf[u * 6 + dir];
          if (e < 0) continue;
          const land = g.landCost[e];
          if (!Number.isFinite(land)) continue;
          const j = grid.neighbors[u * 6 + dir];
          const river = own && owner[j] === k ? g.riverCost[e] * config.ownedRiverFactor : g.riverCost[e];
          nTouched = relax(j, d + land + river, nTouched);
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
          nTouched = relax(n + w, d + g.downCost[w] * g.upstreamFactor, nTouched);
        }
      }
    }
    for (let t = 0; t < nTouched; t++) dist[touched[t]] = Infinity;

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
 */
export function founding(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const { map } = ctx;
  const { owner, S, polities } = ctx.state;
  const theta = config.foundingThreshold;
  const year = ctx.state.year;
  for (let i = 0; i < owner.length; i++) {
    if (!map.land[i] || owner[i] !== 0 || S[i] <= theta) continue;
    const yearly = Math.min(1, (config.foundingProbability * (S[i] - theta)) / theta);
    const prob = 1 - (1 - yearly) ** config.fieldInterval;
    if (ctx.rng.next() >= prob) continue;
    const id = ctx.state.nextPolityId++;
    polities.push({ id, center: i, birthYear: year, parentId: 0, deathYear: null, power: 0 });
    owner[i] = id;
    log.emit({ year, type: "founded", polity: id, center: i });
  }
}

import type { SimConfig } from "../config";
import type { SimContext } from "../state";
import { cultureDistance } from "./culture";

/**
 * War losses in the heartland (docs/cities-design.md, step 3; `warCost`).
 *
 * Taking an owned cell j costs the conqueror k
 *   c_war Pi_owner(j) (1 + omega W_j) / rho
 * cohesive people: the defender's strength (and walls) converted to people at
 * the exchange rate of resistance, R = rho P A. allegiance() adds that price
 * to k's war debt; this pass collects it from k's heartland, its cells
 * weighted by cultural closeness to its capital,
 *   w_i = max(0, 1 - d(culture_i, culture_capital) / cultureFrontierDist),
 * in proportion to w_i P_i A_i: conquered peoples don't fight the conqueror's
 * wars, its own people do.
 *
 * The dead come from the cohesive part of a cell: removing x cohesive people
 * leaves P' = P - x and A' = (P A - x) / (P - x). Cohesion falls with numbers,
 * and that is what weakens the conqueror: near carrying capacity fewer people
 * means more surplus per person, so losses in people alone would make it
 * stronger.
 *
 * A pass collects at most warLossMax of each heartland cell's cohesive people
 * (times its weight); the rest of the debt waits for later passes, so one
 * great siege can't empty a heartland at once. Dead polities' debts lapse.
 * Polities in id order, cells in index order.
 */
export function warLosses(ctx: SimContext, config: SimConfig): void {
  const s = ctx.state;
  const { owner, P, A, culture, polities, warDebt } = s;
  const n = owner.length;
  const dRef = config.cultureFrontierDist;
  const nPol = polities.length + 1;
  for (const p of polities) if (p.deathYear !== null) warDebt[p.id] = 0;
  let any = false;
  for (let k = 1; k < nPol; k++) if ((warDebt[k] ?? 0) > 0) any = true;
  if (!any) return;

  const weight = new Float32Array(n);
  const heart = new Float64Array(nPol);
  for (let i = 0; i < n; i++) {
    const k = owner[i];
    if (k === 0 || !(warDebt[k] > 0)) continue;
    const w = Math.max(0, 1 - cultureDistance(culture, i, polities[k - 1].center) / dRef);
    weight[i] = w;
    heart[k] += w * P[i] * A[i];
  }
  const frac = new Float64Array(nPol);
  for (let k = 1; k < nPol; k++) {
    if (!(warDebt[k] > 0) || heart[k] <= 0) continue;
    const paid = Math.min(warDebt[k], config.warLossMax * heart[k]);
    frac[k] = paid / heart[k];
    warDebt[k] -= paid;
  }
  for (let i = 0; i < n; i++) {
    const f = frac[owner[i]];
    if (!f || !weight[i]) continue;
    const cohesive = P[i] * A[i];
    const x = f * weight[i] * cohesive;
    const left = P[i] - x;
    if (left <= 0) continue;
    P[i] = left;
    A[i] = Math.max(config.asabiyyaMin, (cohesive - x) / left);
  }
}

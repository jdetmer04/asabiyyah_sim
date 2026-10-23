import type { SimConfig } from "../config";
import type { EventLog } from "../events";
import type { SimContext } from "../state";
import { citySize } from "./cities";
import { cultureDistance } from "./culture";
import { CAPITAL_MOVE_FOREIGN } from "../constants";

/**
 * Cities outlive states (step 4, `cityPersistence`, docs/cities-design.md):
 * capitals move to big cities (below). Revolts centering on cities are in
 * fission.ts, re-founding around unclaimed cities in power.ts (founding).
 */

/**
 * The center for a group of cells breaking away (a revolt in fission.ts, a takeover in herders.ts):
 * its highest-surplus cell, or with cityPersistence its largest city.
 */
export function groupCenter(ctx: SimContext, config: SimConfig, group: readonly number[]): number {
  const { S, cityAt, urban } = ctx.state;
  let center = group[0];
  for (const c of group) if (S[c] > S[center]) center = c;
  if (config.cities && config.cityPersistence) {
    let city = -1;
    for (const c of group) if (cityAt[c] && (city < 0 || urban[c] > urban[city])) city = c;
    if (city >= 0) center = city;
  }
  return center;
}

/** A capital moves to a city at least this many times its size, even within one culture (against flip-flopping). */
const CAPITAL_MOVE_MARGIN = 1.25;

/**
 * Cities outlive states (step 4): a polity moves its capital to a bigger city
 * it holds if that city is more than m(d) times the capital's size, where d
 * is the cultural distance between the two and
 *   m(d) = 1.25 + (CAPITAL_MOVE_FOREIGN - 1.25) min(1, d / cultureFrontierDist).
 * A city of its own culture only has to be bigger; a fully foreign one must
 * be CAPITAL_MOVE_FOREIGN (10) times bigger. A capital that isn't a city yet
 * counts as cityAbandonMin people. No asabiyya penalty: the move is chosen.
 * Assimilation then pulls the realm toward the new capital's culture.
 */
export function moveCapitals(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const s = ctx.state;
  const { owner, urban, cityAt, culture, polities } = s;
  const best: number[] = [];
  for (const city of s.cities) {
    const k = owner[city.cell];
    if (city.abandonedYear !== null || k === 0 || urban[city.cell] < config.cityFoundMin) continue;
    const p = polities[k - 1];
    if (city.cell === p.center) continue;
    const capSize = Math.max(config.cityAbandonMin, cityAt[p.center] ? citySize(s, p.center) : 0);
    const x = Math.min(1, cultureDistance(culture, city.cell, p.center) / config.cultureFrontierDist);
    const m = CAPITAL_MOVE_MARGIN + (CAPITAL_MOVE_FOREIGN - CAPITAL_MOVE_MARGIN) * x;
    if (citySize(s, city.cell) <= m * capSize) continue;
    if (best[k] === undefined || citySize(s, city.cell) > citySize(s, best[k])) best[k] = city.cell;
  }
  for (const p of polities) {
    const to = best[p.id];
    if (p.deathYear !== null || to === undefined) continue;
    log.emit({ year: s.year, type: "centerMoved", polity: p.id, from: p.center, to });
    p.center = to;
  }
}


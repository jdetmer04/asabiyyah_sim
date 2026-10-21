import { hexScale, type SimConfig } from "../config";
import type { EventLog } from "../events";
import { ChangeKind, recordChange, type SimContext } from "../state";
import { resistance } from "./asabiyya";

/**
 * Rule 5, fission: an owned cell revolts when its owner can no longer
 * overawe it, Pi_owner(j) < R_j. Each connected group of revolting cells
 * (same old owner) becomes a new polity centered on its highest-surplus cell
 * (or, with cityPersistence, its largest city),
 * with parentId = the old polity, or goes unclaimed if its total surplus is
 * below theta (per 10 km hex, so scaled by cell area).
 *
 * Only cells whose owner didn't change in this pass's allegiance step are
 * considered, since proj (the owner's Pi) was computed for the old owners.
 * The group containing the owner's center doesn't split off: a polity can't
 * revolt against itself. (Without this, a polity too weak to overawe its own
 * capital re-founds itself under a new id every pass.)
 * Groups are found in cell-index order, so ids are deterministic.
 */
export function fission(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const { grid, map } = ctx;
  const { owner, proj, S, polities, change } = ctx.state;
  const { ownerAtField } = ctx.scratch;
  const year = ctx.state.year;
  const n = owner.length;

  const revolt = new Uint8Array(n);
  for (let j = 0; j < n; j++) {
    const k = owner[j];
    if (k === 0 || !map.land[j] || ownerAtField[j] !== k) continue;
    if (proj[j] < resistance(ctx, config, j)) revolt[j] = 1;
  }

  const seen = new Uint8Array(n);
  const stack: number[] = [];
  const group: number[] = [];
  for (let start = 0; start < n; start++) {
    if (!revolt[start] || seen[start]) continue;
    const parent = owner[start];
    // Flood fill over revolting cells of the same owner.
    group.length = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const c = stack.pop()!;
      group.push(c);
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbors[c * 6 + d];
        if (j >= 0 && revolt[j] && !seen[j] && owner[j] === parent) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    group.sort((a, b) => a - b);
    if (group.includes(polities[parent - 1].center)) continue;

    let total = 0;
    let center = group[0];
    for (const c of group) {
      total += Math.max(0, S[c]);
      if (S[c] > S[center]) center = c;
    }
    // Cities outlive states: a revolt centers on its largest city, if it has one.
    if (config.cities && config.cityPersistence) {
      let city = -1;
      for (const c of group) if (ctx.state.cityAt[c] && (city < 0 || ctx.state.urban[c] > ctx.state.urban[city])) city = c;
      if (city >= 0) center = city;
    }
    if (total < config.foundingThreshold * hexScale(map.hexKm).area) {
      for (const c of group) {
        owner[c] = 0;
        recordChange(change, c, year, ChangeKind.Lapsed, parent, proj[c], resistance(ctx, config, c));
      }
      continue;
    }
    const id = ctx.state.nextPolityId++;
    polities.push({ id, center, birthYear: year, parentId: parent, deathYear: null, power: 0 });
    for (const c of group) {
      owner[c] = id;
      recordChange(change, c, year, ChangeKind.Split, parent, proj[c], resistance(ctx, config, c));
    }
    log.emit({ year, type: "split", polity: id, parent, cells: group.slice() });
  }
}

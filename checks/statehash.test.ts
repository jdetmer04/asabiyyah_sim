/**
 * Regression pin: full-state hashes (scripts/hash.ts) of two default runs
 * and two with mechanisms switched off. Any change in sim behavior fails
 * here. When a change is meant to alter behavior, update the pins with `npx tsx scripts/statehash.ts <map> <seed>
 * <years> '<config JSON>'` and give the reason in the commit message.
 *
 * Oct 22: pins 1, 2 and 4 re-pinned for raids on every 2nd field pass (RAID_EVERY); the parameter
 * demotions to sim/constants.ts and the founding kernel hoist kept all four hashes (checked with RAID_EVERY = 1).
 * Oct 29: pins 1, 2 and 4 re-pinned for the four map layers on by default (growing season, forest, fishing,
 * off-map steppe); pin 3 turns them off and kept its hash.
 * Nov 1: pins 1, 2 and 4 re-pinned for the food haul on by default (tribute over haulKm); pin 3 has no cities and kept its hash.
 * Nov 1: all four re-pinned for land pressure and city memory on by default (floor 20 km, reach 35 km), reach ramp retired.
 * Nov 1: pins 1, 2 and 4 re-pinned for city memory that spreads by delay, not fade (contact 250 km, spill 500 km); pin 3 has no cities and kept its hash.
 * Dec 22: all four re-pinned: the hash now covers the event log, and both maps were rebuilt (lakes at their real size, the Kizilirmak back in the Black Sea).
 * Dec 22, later: the three with raids or walls re-pinned: insecurity counts every loss next door, raiders are paid what farmers lose, and the parameters that read insecurity were rescaled.
 * Dec 22, evening: pins 1, 2 and 4 re-pinned for overlords and vassals on by default, with an army reach that grows with city memory; pin 3 turns them off and kept its hash.
 * Dec 22, afternoon: all four re-pinned: a big river costs 40 km to cross, as crossing by boat already did, and a rival suitor no longer keeps a vassal from breaking free.
 * Dec 22, evening: all four re-pinned: canals water a cell's floodplain (new map layers floor and floodplain) instead of being cut by its mean slope, and irrigation was recalibrated on Butzer's Egypt.
 * Dec 22, evening: pins 1 and 2 re-pinned for sacks that burn half a city's memory; pins 3 and 4 have no sacks (no cities, no walls) and kept their hashes.
 * Dec 22, night: pins 1 and 2 re-pinned for towns before kings on by default, with a fuller, slower-growing start. Pins 3 and 4 keep the old
 * founding (towns: false and the old start) so that path stays covered, and kept their hashes.
 * Dec 23: pins 1 and 2 re-pinned for soft vassals, vassal feuds and the annexing cap on by default; pin 4 keeps them off, and its hash.
 */
import { describe, expect, it } from "vitest";
import { init, type SimConfig } from "../sim/index";
import { hashSim, loadMap } from "../scripts/hash";

const PINS: { map: string; seed: number; years: number; config: Partial<SimConfig>; hash: string }[] = [
  { map: "mesopotamia", seed: 7, years: 600, config: {}, hash: "10f1f61abd0f2aac" },
  { map: "near_east", seed: 3, years: 300, config: {}, hash: "1c2301a6e73cc295" },
  // The code paths ablations run: every switch off but Rule 5, and cities without walls, persistence or nucleation.
  {
    map: "near_east",
    seed: 3,
    years: 300,
    config: { towns: false, initialPopFraction: 0.1, growthRate: 0.02, culture: false, cultureFrontier: false, cities: false, warCost: false, marsh: false, oasis: false, playa: false, windAssistRef: 0, harvests: false, devastation: false, pastoralists: false, thermal: false, forest: false, fishing: false, vassals: false },
    hash: "17d08e8982b25d1c",
  },
  { map: "mesopotamia", seed: 7, years: 400, config: { towns: false, initialPopFraction: 0.1, growthRate: 0.02, peaceDulls: false, vassalFeuds: false, annexCap: false, walls: false, cityPersistence: false, nucleation: false }, hash: "e1c3a8df94c6c75d" },
];

describe("pinned state hashes", () => {
  for (const p of PINS) {
    it(`${p.map} seed ${p.seed}, ${p.years} years, config ${JSON.stringify(p.config)}`, () => {
      const sim = init(loadMap(p.map), p.config, p.seed);
      sim.step(p.years);
      expect(hashSim(sim)).toBe(p.hash);
    });
  }
});

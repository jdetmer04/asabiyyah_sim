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
 */
import { describe, expect, it } from "vitest";
import { init, type SimConfig } from "../sim/index";
import { hashSim, loadMap } from "../scripts/hash";

const PINS: { map: string; seed: number; years: number; config: Partial<SimConfig>; hash: string }[] = [
  { map: "mesopotamia", seed: 7, years: 600, config: {}, hash: "1b1e66ebfa8e8e1c" },
  { map: "near_east", seed: 3, years: 300, config: {}, hash: "8d8d25bd8b8ca9c9" },
  // The code paths ablations run: every switch off but Rule 5, and cities without walls, persistence or nucleation.
  {
    map: "near_east",
    seed: 3,
    years: 300,
    config: { culture: false, cultureFrontier: false, cities: false, warCost: false, marsh: false, oasis: false, playa: false, windAssistRef: 0, harvests: false, devastation: false, pastoralists: false, thermal: false, forest: false, fishing: false },
    hash: "af70b00e7fd8cc08",
  },
  { map: "mesopotamia", seed: 7, years: 400, config: { walls: false, cityPersistence: false, nucleation: false }, hash: "54aa131f97fd2a4f" },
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

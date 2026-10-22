/**
 * Regression pin: full-state hashes (scripts/hash.ts) of two default runs
 * and two with mechanisms switched off. Any change in sim behavior fails
 * here. When a change is meant to alter behavior, update the pins with `npx tsx scripts/statehash.ts <map> <seed>
 * <years> '<config JSON>'` and give the reason in the commit message.
 */
import { describe, expect, it } from "vitest";
import { init, type SimConfig } from "../sim/index";
import { hashSim, loadMap } from "../scripts/hash";

const PINS: { map: string; seed: number; years: number; config: Partial<SimConfig>; hash: string }[] = [
  { map: "mesopotamia", seed: 7, years: 600, config: {}, hash: "69b4ed2888b9b89d" },
  { map: "near_east", seed: 3, years: 300, config: {}, hash: "b04f56e2dc2827c0" },
  // The code paths ablations run: every switch off but Rule 5, and cities without walls, persistence or nucleation.
  {
    map: "near_east",
    seed: 3,
    years: 300,
    config: { culture: false, cultureFrontier: false, cities: false, warCost: false, marsh: false, oasis: false, playa: false, windAssistRef: 0, harvests: false, devastation: false },
    hash: "3fecf52cb22b6399",
  },
  { map: "mesopotamia", seed: 7, years: 400, config: { walls: false, cityPersistence: false, nucleation: false }, hash: "6de10fa9393f7909" },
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

/**
 * Regression pin: full-state hashes (scripts/hash.ts) of two default runs.
 * Any change in sim behavior fails here. When a change is meant to alter
 * behavior, update the pins with `npx tsx scripts/statehash.ts <map> <seed>
 * <years>` and give the reason in the commit message.
 */
import { describe, expect, it } from "vitest";
import { init } from "../sim/index";
import { hashSim, loadMap } from "../scripts/hash";

const PINS = [
  { map: "mesopotamia", seed: 7, years: 600, hash: "a323345c4bbf513f" },
  { map: "near_east", seed: 3, years: 300, hash: "6cb5333e4d30ae0e" },
];

describe("pinned state hashes (default config)", () => {
  for (const p of PINS) {
    it(`${p.map} seed ${p.seed}, ${p.years} years`, () => {
      const sim = init(loadMap(p.map), {}, p.seed);
      sim.step(p.years);
      expect(hashSim(sim)).toBe(p.hash);
    });
  }
});

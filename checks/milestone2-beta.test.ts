/** Milestone 2 exit check, second part: changing beta visibly moves people toward the rivers and the southern alluvium. */
import { describe, expect, it } from "vitest";
import { init, type Sim } from "../sim/index";
import { loadMap } from "../scripts/hash";

/** Milestone 2 tests Rules 1-2 in a static world: no yearly harvests or devastation. */
const STATIC = { harvests: false, devastation: false };

const map = loadMap("mesopotamia");

/** Population-weighted mean latitude: a "center of mass" that moves south as the alluvium gains weight. */
function meanLat(sim: Sim): number {
  let w = 0;
  let s = 0;
  for (let i = 0; i < map.land.length; i++) {
    w += sim.state.P[i];
    s += sim.state.P[i] * map.lat![i];
  }
  return s / w;
}

describe("milestone 2 on the Mesopotamia map", () => {
  it("moves when beta changes", () => {
    const lo = init(map, { ...STATIC, irrigationBonus: 0.5 }, 1);
    const hi = init(map, { ...STATIC, irrigationBonus: 4 }, 1);
    const years = 1500;
    lo.step(years);
    hi.step(years);
    const [sLo, sHi] = [lo.stats().riverShare, hi.stats().riverShare];
    const [latLo, latHi] = [meanLat(lo), meanLat(hi)];
    console.log(`beta 0.5 -> 4: river share ${(100 * sLo).toFixed(1)}% -> ${(100 * sHi).toFixed(1)}%, mean latitude ${latLo.toFixed(2)} -> ${latHi.toFixed(2)}`);
    expect(sHi - sLo).toBeGreaterThan(0.1);
    expect(latHi).toBeLessThan(latLo - 0.2);
  });
});

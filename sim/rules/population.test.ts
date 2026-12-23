import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { init } from "../index";
import { makeTestMap } from "../testMap";
import { capacityPerLabor } from "./production";

/** Rule 2 in a static world: no yearly harvests, devastation or herders. */
const STATIC = { harvests: false, devastation: false, pastoralists: false };

describe("Rule 2 population", () => {
  it("never goes negative and stays off the sea", () => {
    const map = makeTestMap(32, 24);
    const sim = init(map, STATIC, 1);
    sim.step(300);
    for (let i = 0; i < sim.state.P.length; i++) {
      expect(sim.state.P[i]).toBeGreaterThanOrEqual(0);
      if (!map.land[i]) expect(sim.state.P[i]).toBe(0);
    }
  });

  it("settles near total carrying capacity", () => {
    const map = makeTestMap(32, 24);
    const sim = init(map, { ...STATIC, landPressure: false, cityMemory: false, migrationRate: 0, growthRate: 0.02 }, 1); // at the default 0.7% it settles near 94%: losses heal slower
    sim.step(2000);
    const x = capacityPerLabor(defaultConfig);
    let K = 0;
    for (let i = 0; i < map.land.length; i++) K += x * defaultConfig.laborPerFood * sim.query(i).Ymax;
    expect(sim.stats().totalPopulation / K).toBeGreaterThan(0.97);
    expect(sim.stats().totalPopulation / K).toBeLessThan(1.03);
  });

  it("conserves people during migration", () => {
    const map = makeTestMap(32, 24);
    // No growth: only migration changes P.
    const sim = init(map, { ...STATIC, growthRate: 0, migrationRate: 0.2 }, 1);
    const before = sim.stats().totalPopulation;
    sim.step(50);
    expect(sim.stats().totalPopulation).toBeCloseTo(before, 0);
  });
});

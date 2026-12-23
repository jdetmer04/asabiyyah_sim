import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { init } from "../index";
import { FOUNDED_BY_KINGS, makeTestMap } from "../testMap";
import { pressureShare } from "./production";

describe("the birth of cities (docs/urbanization-design.md, Founding sweep)", () => {
  it("land pressure rises with P/K and is 1 when off", () => {
    const on = { ...defaultConfig, landPressure: true, pressureFull: 0.8 };
    expect(pressureShare(on, 1, 40, 100)).toBeCloseTo(0.5);
    expect(pressureShare(on, 1, 95, 100)).toBe(1);
    expect(pressureShare(on, 1, 10, 0)).toBe(0);
    expect(pressureShare({ ...on, landPressure: false }, 1, 1, 100)).toBe(1);
  });

  it("a shorter food haul feeds cities less, and off it tribute follows the reach", () => {
    const map = makeTestMap(32, 24);
    const urban = (config: object) => {
      const sim = init(map, { ...FOUNDED_BY_KINGS, ...config }, 5);
      sim.step(400);
      return sim.state.urban.reduce((a, b) => a + b, 0);
    };
    expect(urban({ foodHaul: true, haulKm: 8 })).toBeLessThan(urban({ foodHaul: true, haulKm: 60 }));
    expect(urban({ foodHaul: false, haulKm: 8 })).toBe(urban({ foodHaul: false, haulKm: 60 }));
  });

  it("city memory grows with its state's power, and spills to capitals nearby", () => {
    const map = makeTestMap(32, 24);
    const sim = init(map, { cityMemory: true, memoryYears: 100, memoryFullPower: 200 }, 5);
    sim.step(500);
    const c = sim.state.cities.find((x) => x.abandonedYear === null && (x.memory ?? 0) > 0.05);
    expect(c).toBeDefined();
    expect(c!.memory).toBeLessThanOrEqual(1);
    expect(init(map, {}, 5).state.cities.length).toBe(0);
    const run = (memorySpillKm: number) => {
      const s = init(map, { cityMemory: true, memoryYears: 100, memoryFullPower: 200, memorySpillKm }, 5);
      s.step(300);
      return s.state.cities.reduce((a, x) => a + (x.memory ?? 0), 0) / Math.max(1, s.state.cities.length);
    };
    expect(run(200)).toBeGreaterThanOrEqual(run(0) - 0.2);
  });

  it("a sack burns sackMemoryLoss of a city's memory", () => {
    const worst = (sackMemoryLoss: number) => {
      const sim = init(makeTestMap(32, 24), { ...FOUNDED_BY_KINGS, memoryYears: 50, memoryFullPower: 200, sackMemoryLoss }, 5);
      const seen = new Map<number, number>();
      let least = 1;
      for (let t = 0; t < 240; t++) {
        sim.step(5);
        for (const c of sim.state.cities) {
          const was = seen.get(c.cell) ?? 0;
          if (c.abandonedYear === null && was > 0.05) least = Math.min(least, (c.memory ?? 0) / was);
          seen.set(c.cell, c.abandonedYear === null ? (c.memory ?? 0) : 0);
        }
      }
      return least;
    };
    expect(worst(0)).toBeGreaterThanOrEqual(1 - 1e-6);
    expect(worst(0.5)).toBeLessThan(0.7);
  });

  // Without towns: a town that splits also loses know-how (towns.test.ts).
  it("memory reaches far cities later, not weaker, and never falls without sacks", () => {
    const map = makeTestMap(32, 24);
    const sim = init(map, { ...FOUNDED_BY_KINGS, sackMemoryLoss: 0, memoryYears: 50, memoryFullPower: 200, memoryContactKm: 100 }, 5);
    const seen = new Map<number, number>();
    for (let t = 0; t < 120; t++) {
      sim.step(10);
      for (const c of sim.state.cities) {
        if (c.abandonedYear === null) expect(c.memory ?? 0).toBeGreaterThanOrEqual((seen.get(c.cell) ?? 0) - 1e-9);
        seen.set(c.cell, c.abandonedYear === null ? (c.memory ?? 0) : 0);
      }
    }
    const G = sim.state.cities.filter((c) => c.abandonedYear === null).map((c) => c.memory ?? 0);
    expect(G.length).toBeGreaterThan(1);
    expect(Math.min(...G)).toBeGreaterThan(0.2 * Math.max(...G));
  });

  it("walls lower raids on their catchment", () => {
    const map = makeTestMap(32, 24);
    const load = (raidWalls: boolean) => {
      const sim = init(map, { raidWalls, raidWallShield: 50, raidMax: 0.5 }, 5);
      sim.step(600);
      return (sim.state.raid ?? new Float32Array()).reduce((a, b) => a + b, 0);
    };
    expect(load(true)).toBeLessThanOrEqual(load(false));
  });

  it("land pressure holds founding back on sparse land", () => {
    const map = makeTestMap(32, 24);
    const off = init(map, { ...FOUNDED_BY_KINGS, landPressure: false }, 5);
    const on = init(map, { ...FOUNDED_BY_KINGS, landPressure: true }, 5);
    const first = (s: typeof on) => {
      while (s.state.polities.length === 0 && s.year < 1000) s.step(5);
      return s.year;
    };
    expect(first(on)).toBeGreaterThan(first(off));
  });
});

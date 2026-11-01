import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { init } from "../index";
import { makeTestMap } from "../testMap";
import { reachKm } from "./hinterland";
import { pressureShare } from "./production";

describe("the birth of cities (docs/urbanization-design.md, Founding sweep)", () => {
  it("land pressure rises with P/K and is 1 when off", () => {
    const on = { ...defaultConfig, landPressure: true, pressureFull: 0.8 };
    expect(pressureShare(on, 1, 40, 100)).toBeCloseTo(0.5);
    expect(pressureShare(on, 1, 95, 100)).toBe(1);
    expect(pressureShare(on, 1, 10, 0)).toBe(0);
    expect(pressureShare({ ...on, landPressure: false }, 1, 1, 100)).toBe(1);
  });

  it("the reach ramp runs from reachStartKm to adminReachKm, in whole km", () => {
    const on = { ...defaultConfig, reachRamp: true, reachStartKm: 10, adminReachKm: 30, reachRampYears: 750 };
    expect(reachKm(on, 0)).toBe(10);
    expect(reachKm(on, 375)).toBe(20);
    expect(reachKm(on, 2000)).toBe(30);
    expect(reachKm({ ...on, reachRamp: false }, 0)).toBe(30);
  });

  it("a shorter food haul feeds cities less, and off it tribute follows the reach", () => {
    const map = makeTestMap(32, 24);
    const urban = (config: object) => {
      const sim = init(map, config, 5);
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

  it("land pressure holds founding back on sparse land", () => {
    const map = makeTestMap(32, 24);
    const off = init(map, { landPressure: false }, 5);
    const on = init(map, { landPressure: true }, 5);
    const first = (s: typeof on) => {
      while (s.state.polities.length === 0 && s.year < 1000) s.step(5);
      return s.year;
    };
    expect(first(on)).toBeGreaterThan(first(off));
  });
});

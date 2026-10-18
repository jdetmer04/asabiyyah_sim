import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { createGrid } from "../grid";
import { makeTestMap } from "../testMap";
import { computeStatics } from "../statics";
import { capacityPerLabor, output } from "./production";

describe("Rule 1 statics", () => {
  const map = makeTestMap(32, 24);
  const grid = createGrid(map.width, map.height);

  it("is zero at sea and non-negative on land", () => {
    const { Ymax } = computeStatics(map, grid, defaultConfig);
    for (let i = 0; i < grid.cellCount; i++) {
      if (!map.land[i]) expect(Ymax[i]).toBe(0);
      expect(Ymax[i]).toBeGreaterThanOrEqual(0);
    }
  });

  it("gives river banks irrigation access that fades with distance", () => {
    const { riverAccess } = computeStatics(map, grid, defaultConfig);
    const bank = grid.edgeOf.findIndex((e, k) => e >= 0 && map.riverFlow[e] > 0 && map.land[Math.floor(k / 6)] === 1);
    const bankCell = Math.floor(bank / 6);
    expect(riverAccess[bankCell]).toBeGreaterThan(0);
    const row = Math.floor(bankCell / grid.width);
    const far = row * grid.width + (bankCell % grid.width < grid.width / 2 ? grid.width - 1 : 0);
    expect(riverAccess[far]).toBe(0);
  });

  it("marsh replaces farming with marshYield, whatever the rain or rivers", () => {
    const wet = makeTestMap(32, 24);
    const dry = computeStatics(wet, grid, defaultConfig).Ymax;
    wet.marsh = new Float32Array(grid.cellCount);
    const rich = dry.indexOf(Math.max(...dry));
    const barren = wet.land.findIndex((l, i) => l === 1 && dry[i] === 0);
    wet.marsh[rich] = 1;
    wet.marsh[barren] = 0.5;
    const cfg = { ...defaultConfig, marshYield: 0.7 };
    const { Ymax } = computeStatics(wet, grid, cfg);
    const full = cfg.yieldPerKm2 * (Math.sqrt(3) / 2) * wet.hexKm ** 2 * cfg.marshYield;
    expect(Ymax[rich]).toBeCloseTo(full, 3);
    expect(Ymax[barren]).toBeCloseTo(full / 2, 3);
  });

  it("raises Ymax when the irrigation bonus rises", () => {
    const lo = computeStatics(map, grid, { ...defaultConfig, irrigationBonus: 0.5 }).Ymax;
    const hi = computeStatics(map, grid, { ...defaultConfig, irrigationBonus: 2 }).Ymax;
    const sum = (a: Float32Array) => a.reduce((x, y) => x + y, 0);
    expect(sum(hi)).toBeGreaterThan(sum(lo));
  });
});

describe("carrying capacity", () => {
  it("is where output equals subsistence", () => {
    const x = capacityPerLabor(defaultConfig);
    const Ymax = 1000;
    const L = defaultConfig.laborPerFood * Ymax;
    const K = x * L;
    const keep = 1 - defaultConfig.setAsideShare;
    expect(keep * output(Ymax, L, K)).toBeCloseTo(defaultConfig.foodPerPerson * K, 3);
    expect(K).toBeGreaterThan(0);
  });
});

import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { createGrid } from "../grid";
import { makeTestMap } from "../testMap";
import { computeStatics } from "../statics";
import { capacityPerLabor, cellParts, coastKm, output, thermalFactor } from "./production";
import { FOOD_PER_PERSON } from "../constants";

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

  it("playa grows nothing and stops canals spreading onto it", () => {
    const salt = makeTestMap(32, 24);
    const before = computeStatics(salt, grid, defaultConfig);
    // A cell that gets spread (not bank) irrigation: access below its best neighbour's.
    const spread = salt.land.findIndex((l, i) => l === 1 && before.riverAccess[i] > 0 && before.Ymax[i] > 0 && !Array.from({ length: 6 }, (_, d) => grid.edgeOf[i * 6 + d]).some((e) => e >= 0 && salt.riverFlow[e] > 0));
    expect(spread).toBeGreaterThanOrEqual(0);
    const rich = before.Ymax.indexOf(Math.max(...before.Ymax));
    salt.playa = new Float32Array(grid.cellCount);
    salt.playa[rich] = 0.5;
    salt.playa[spread] = 1;
    const after = computeStatics(salt, grid, defaultConfig);
    expect(after.Ymax[rich]).toBeCloseTo(before.Ymax[rich] / 2, 1);
    expect(after.Ymax[spread]).toBe(0);
    expect(after.riverAccess[spread]).toBe(0);
    // Switched off, the layer changes nothing.
    expect(Array.from(computeStatics(salt, grid, { ...defaultConfig, playa: false }).Ymax)).toEqual(Array.from(before.Ymax));
  });

  describe("with the floodplain layer", () => {
    const layered = (floodplain: number) => {
      const m = makeTestMap(32, 24);
      m.floor = new Float32Array(grid.cellCount);
      m.floodplain = new Float32Array(grid.cellCount).fill(floodplain);
      return m;
    };
    const isBank = (m: typeof map, i: number) => Array.from({ length: 6 }, (_, d) => grid.edgeOf[i * 6 + d]).some((e) => e >= 0 && m.riverFlow[e] > 0);

    it("waters the floodplain share of a cell, whatever its mean slope", () => {
      const whole = computeStatics(layered(1), grid, defaultConfig).riverAccess;
      const steep = layered(0.25);
      steep.slope = steep.slope.map(() => 0.05);
      const part = computeStatics(steep, grid, defaultConfig).riverAccess;
      expect(whole.some((a) => a > 0)).toBe(true);
      for (let i = 0; i < grid.cellCount; i++) expect(part[i]).toBeCloseTo(whole[i] / 4, 5);
    });

    it("doesn't carry water up to a cell well above its river", () => {
      const m = layered(1);
      const before = computeStatics(m, grid, defaultConfig).riverAccess;
      const spread = m.land.findIndex((l, i) => l === 1 && before[i] > 0 && !isBank(m, i));
      expect(spread).toBeGreaterThanOrEqual(0);
      m.floor![spread] = 14;
      expect(computeStatics(m, grid, defaultConfig).riverAccess[spread]).toBeCloseTo(before[spread], 6);
      m.floor![spread] = 16;
      expect(computeStatics(m, grid, defaultConfig).riverAccess[spread]).toBe(0);
    });

    it("lets a bigger river water ground farther off, but no cell more than fully", () => {
      const small = layered(1);
      const big = layered(1);
      big.riverFlow = big.riverFlow.map((q) => q * 16);
      const a = computeStatics(small, grid, defaultConfig).riverAccess;
      const b = computeStatics(big, grid, defaultConfig).riverAccess;
      expect(Math.max(...b)).toBeLessThanOrEqual(1);
      const spread = small.land.findIndex((l, i) => l === 1 && a[i] > 0 && a[i] < 0.5 && !isBank(small, i));
      expect(spread).toBeGreaterThanOrEqual(0);
      expect(b[spread]).toBeGreaterThan(a[spread]);
    });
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
    expect(keep * output(Ymax, L, K)).toBeCloseTo(FOOD_PER_PERSON * K, 3);
    expect(K).toBeGreaterThan(0);
  });
});

describe("Rule 1 map layers (docs/urbanization-design.md, section 4)", () => {
  const grid = createGrid(32, 24);
  const off = { ...defaultConfig, thermal: false, forest: false, fishing: false };

  it("cold, forest and fishing scale Ymax as cellParts says, and do nothing when off", () => {
    const map = makeTestMap(32, 24);
    const base = computeStatics(map, grid, off).Ymax;
    map.gdd5 = new Float32Array(grid.cellCount).fill(1000);
    map.forest = new Float32Array(grid.cellCount).fill(0.5);
    expect(computeStatics(map, grid, off).Ymax).toEqual(base);
    const cfg = { ...off, thermal: true, coldYieldFloor: 0.5, forest: true, forestUncleared: 0.6 };
    const { Ymax } = computeStatics(map, grid, cfg);
    const inland = map.land.findIndex((l, i) => l === 1 && base[i] > 0 && coastKm(map, grid, i) === 0 && !(map.marsh?.[i]));
    expect(Ymax[inland]).toBeCloseTo(base[inland] * 0.5 * (1 - 0.6 * 0.5), 3);
  });

  it("thermal factor ramps from the floor to 1", () => {
    const cfg = { ...defaultConfig, coldYieldFloor: 0.4, gddLow: 1000, gddFull: 3000 };
    expect(thermalFactor(cfg, 500)).toBe(0.4);
    expect(thermalFactor(cfg, 2000)).toBeCloseTo(0.7);
    expect(thermalFactor(cfg, 9000)).toBe(1);
  });

  it("fishing feeds sea-coast cells per km of coast, even desert ones", () => {
    const map = makeTestMap(32, 24);
    map.rainfall.fill(0);
    map.riverFlow.fill(0);
    const coast = map.land.findIndex((l, i) => l === 1 && coastKm(map, grid, i) > 0);
    expect(coast).toBeGreaterThanOrEqual(0);
    expect(computeStatics(map, grid, off).Ymax[coast]).toBe(0);
    const cfg = { ...off, fishing: true, fishYieldPerKm: 3 };
    expect(computeStatics(map, grid, cfg).Ymax[coast]).toBeCloseTo(3 * coastKm(map, grid, coast), 3);
    const { fixed } = cellParts(map, grid, cfg, coast);
    expect(fixed).toBeGreaterThan(0);
  });
});

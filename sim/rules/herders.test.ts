import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { init } from "../index";
import { makeTestMap } from "../testMap";
import { capacityPerLabor } from "./production";

/** Herders in a static world: no yearly harvests or devastation. */
const STATIC = { harvests: false, devastation: false, pastoralists: true };

describe("herders (Phase 3 step 1)", () => {
  it("live only where pasture grows, never negative", () => {
    const map = makeTestMap(32, 24);
    const sim = init(map, { ...STATIC, pastureRainMin: 250 }, 1);
    sim.step(300);
    const H = sim.state.herders!;
    let some = 0;
    for (let i = 0; i < H.length; i++) {
      expect(H[i]).toBeGreaterThanOrEqual(0);
      if (!map.land[i] || map.rainfall[i] < 250) expect(H[i]).toBe(0);
      some += H[i];
    }
    expect(some).toBeGreaterThan(0);
  });

  it("settle near pasture's carrying capacity where there are no fields", () => {
    const map = makeTestMap(32, 24);
    // Farming off (rainMin above any rain, no rivers' bonus): all pasture, no fields.
    const sim = init(map, { ...STATIC, rainMin: 1000, rainFull: 1100, irrigationBonus: 0, herderMigration: 1, migrationRate: 0 }, 1);
    sim.step(2000);
    const x = capacityPerLabor(defaultConfig);
    const { Lh } = sim.statics.pasture!;
    let K = 0;
    let H = 0;
    for (let i = 0; i < Lh.length; i++) {
      K += x * Lh[i];
      H += sim.state.herders![i];
    }
    expect(H / K).toBeGreaterThan(0.97);
    expect(H / K).toBeLessThan(1.03);
  });

  it("are conserved by migration", () => {
    const map = makeTestMap(32, 24);
    const sim = init(map, { ...STATIC, growthRate: 0 }, 1);
    sim.step(1);
    const total = () => sim.state.herders!.reduce((a, b) => a + b, 0);
    const before = total();
    sim.step(50);
    expect(total()).toBeCloseTo(before, 0);
  });

  it("change nothing else (no rule reads them yet)", () => {
    const map = makeTestMap(32, 24);
    const a = init(map, { pastoralists: false }, 3);
    const b = init(map, { pastoralists: true }, 3);
    a.step(200);
    b.step(200);
    expect(Array.from(b.state.P)).toEqual(Array.from(a.state.P));
    expect(Array.from(b.state.owner)).toEqual(Array.from(a.state.owner));
  });

  it("switching moves people between livelihoods without creating or losing any", () => {
    const map = makeTestMap(32, 24);
    // No growth or migration, so only switching changes P and H.
    const sim = init(map, { ...STATIC, harvests: true, switching: true, growthRate: 0, migrationRate: 0 }, 2);
    const total = () => sim.state.P.reduce((a, b) => a + b, 0) + sim.state.herders!.reduce((a, b) => a + b, 0);
    sim.step(1);
    const before = total();
    sim.step(100);
    expect(total() / before).toBeCloseTo(1, 4);
    expect(sim.state.switchGap!.some((g) => g !== 0)).toBe(true);
  });
});

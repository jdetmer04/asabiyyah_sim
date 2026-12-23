import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { init } from "../index";
import { FOUNDED_BY_KINGS, makeTestMap } from "../testMap";
import { capacityPerLabor } from "./production";

/** Herders in a static world: no yearly harvests or devastation, and no other Phase 3 rule unless a test turns it on. */
const STATIC = { harvests: false, devastation: false, pastoralists: true, switching: false, outerFrontier: false, raids: false, takeovers: false };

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
    const sim = init(map, { ...STATIC, rainMin: 1000, rainFull: 1100, irrigationBonus: 0, migrationRate: 0 }, 1);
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

  it("change nothing else on their own (the other Phase 3 rules read them)", () => {
    const map = makeTestMap(32, 24);
    const a = init(map, { pastoralists: false }, 3);
    const b = init(map, { pastoralists: true, switching: false, outerFrontier: false, raids: false, takeovers: false }, 3);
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

  it("raids: between 0 and raidMax, and farmland beside pastoral land is raided", () => {
    const map = makeTestMap(32, 24);
    const sim = init(map, { ...STATIC, raids: true }, 4);
    sim.step(300);
    const { raid, herders: H, P } = sim.state;
    let any = 0;
    for (let i = 0; i < raid!.length; i++) {
      expect(raid![i]).toBeGreaterThanOrEqual(0);
      expect(raid![i]).toBeLessThanOrEqual(sim.config.raidMax + 1e-9);
      if (raid![i] > 0) any++;
    }
    // The dry rows (rain falls to 100 mm) are pastoral, so the farmland beside them is raided.
    expect(Array.from(H!).some((h, i) => h > P[i])).toBe(true);
    expect(any).toBeGreaterThan(0);
  });

  it("raids: raiders receive all that farmers lose", () => {
    const sim = init(makeTestMap(32, 24), { ...STATIC, raids: true, offmapSteppe: false, raidMax: 0.6 }, 4);
    sim.step(1001); // the year after a field pass: these shares cut this year's surplus
    const { raid, raidIncome, S } = sim.state;
    let lost = 0;
    let paid = 0;
    for (let i = 0; i < S.length; i++) {
      lost += (raid![i] * Math.max(0, S[i])) / (1 - raid![i]); // S is what is left after the raids
      paid += raidIncome![i];
    }
    expect(lost).toBeGreaterThan(0);
    expect(paid / lost).toBeCloseTo(1, 1);
  });

  it("off-map steppe: edge herders raid the farmland beside them, and nothing changes while it's off", () => {
    const map = makeTestMap(32, 24);
    map.offmapSteppe = new Float32Array(map.land.length);
    // Steppe behind the land cells of the top row.
    for (let x = 0; x < map.width; x++) if (map.land[x]) map.offmapSteppe[x] = 120;
    const base = init(makeTestMap(32, 24), { ...STATIC, raids: true, offmapSteppe: false }, 4);
    const off = init(map, { ...STATIC, raids: true, offmapSteppe: false }, 4);
    const on = init(map, { ...STATIC, raids: true, offmapSteppe: true }, 4);
    for (const s of [base, off, on]) s.step(50);
    expect(Array.from(off.state.raid!)).toEqual(Array.from(base.state.raid!));
    const top = (s: typeof on) => Array.from({ length: map.width }, (_, x) => s.state.raid![x]).reduce((a, b) => a + b, 0);
    expect(top(on)).toBeGreaterThan(top(off));
  });

  it("takeovers found polities whose parent is the old owner; a whole takeover keeps the capital", () => {
    const map = makeTestMap(32, 24);
    const sim = init(map, { ...STATIC, ...FOUNDED_BY_KINGS, harvests: true, devastation: true, switching: true, outerFrontier: true, raids: true, takeovers: true }, 5);
    sim.step(600);
    const taken = sim.events.filter((e) => e.type === "takeover");
    expect(taken.length).toBeGreaterThan(0);
    for (const e of taken) {
      if (e.type !== "takeover") continue;
      const p = sim.state.polities[e.polity - 1];
      expect(p.parentId).toBe(e.parent);
      expect(p.birthYear).toBe(e.year);
      if (e.whole) expect(sim.state.polities[e.parent - 1].deathYear).toBe(e.year);
    }
  });
});

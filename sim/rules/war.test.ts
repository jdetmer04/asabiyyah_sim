import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { createContext, init } from "../index";
import { makeTestMap } from "../testMap";
import { warLosses } from "./war";

/** Polity 1 holds the first two rows; its capital's culture is shared by row 0, and row 1 is a fully foreign people. */
function setup() {
  const map = makeTestMap(12, 6, 1);
  map.land.fill(1);
  const cfg = { ...defaultConfig };
  const ctx = createContext(map, cfg, 1);
  const s = ctx.state;
  s.polities.push({ id: 1, center: 0, birthYear: 0, parentId: 0, deathYear: null, power: 100 });
  s.nextPolityId = 2;
  for (let i = 0; i < 24; i++) {
    s.owner[i] = 1;
    s.P[i] = 1000;
    s.A[i] = 0.5;
    for (let c = 0; c < 3; c++) s.culture[c][i] = i < 12 ? 0 : c === 0 ? 1 : 0; // row 1 at distance 1 > d_ref
  }
  return { ctx, cfg, s };
}

describe("war losses in the heartland", () => {
  it("takes cohesive people from the conqueror's own culture only, lowering cohesion", () => {
    const { ctx, cfg, s } = setup();
    s.warDebt[1] = 96; // below the cap (warLossMax 0.02 x 6,000 cohesive people)
    warLosses(ctx, cfg);
    const lostHome = 12 * 1000 - Array.from(s.P.slice(0, 12)).reduce((a, b) => a + b, 0);
    expect(lostHome).toBeCloseTo(96, 2);
    expect(s.warDebt[1]).toBeCloseTo(0, 6);
    for (let i = 12; i < 24; i++) expect(s.P[i]).toBe(1000); // foreign row untouched
    // x = 8 per home cell: A' = (500 - 8) / 992
    expect(s.A[0]).toBeCloseTo(492 / 992, 5);
  });

  it("collects at most warLossMax of the heartland's cohesive people per pass", () => {
    const { ctx, cfg, s } = setup();
    s.warDebt[1] = 1e6;
    warLosses(ctx, cfg);
    const heart = 12 * 1000 * 0.5;
    expect(1e6 - s.warDebt[1]).toBeCloseTo(cfg.warLossMax * heart, 3);
    for (let i = 0; i < 12; i++) expect(s.P[i]).toBeGreaterThan(1000 * (1 - cfg.warLossMax) - 1e-3);
  });
});

describe("walls and war switches", () => {
  it("reproduce the cities-only sim when both are off", () => {
    const map = makeTestMap();
    const a = init(map, { walls: false, warCost: false }, 4);
    const b = init(map, { walls: false, warCost: false, wallStrength: 9, warCostRate: 9 }, 4);
    a.step(250);
    b.step(250);
    expect(a.state.owner).toEqual(b.state.owner);
    expect(a.state.P).toEqual(b.state.P);
  });

  it("keep walls in 0..1 and only on city cells", () => {
    const sim = init(makeTestMap(), { cityFoundMin: 100, cityAbandonMin: 50 }, 4);
    sim.step(400);
    const { walls, cityAt } = sim.state;
    for (let i = 0; i < walls.length; i++) {
      expect(walls[i]).toBeGreaterThanOrEqual(0);
      expect(walls[i]).toBeLessThanOrEqual(1);
      if (!cityAt[i]) expect(walls[i]).toBe(0);
    }
  });
});

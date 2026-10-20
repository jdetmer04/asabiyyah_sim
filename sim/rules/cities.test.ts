import { describe, expect, it } from "vitest";
import { init } from "../index";
import { makeTestMap } from "../testMap";
import { rankSizeSlope } from "../validation";

describe("cities (step 1)", () => {
  const map = makeTestMap();
  const on = init(map, {}, 5);
  const off = init(map, { cities: false }, 5);
  on.step(300);
  off.step(300);
  const s = on.state;

  it("changes no other rule: population, cohesion and owners match a run without cities", () => {
    expect(s.P).toEqual(off.state.P);
    expect(s.A).toEqual(off.state.A);
    expect(s.owner).toEqual(off.state.owner);
    expect(off.state.cities.length).toBe(0);
  });

  it("makes every living polity's capital a city", () => {
    const living = s.polities.filter((p) => p.deathYear === null);
    expect(living.length).toBeGreaterThan(0);
    for (const p of living) expect(s.cityAt[p.center]).toBeGreaterThan(0);
    s.cities.forEach((c, i) => {
      expect(c.id).toBe(i + 1);
      expect(s.cityAt[c.cell]).toBe(c.id);
    });
  });

  it("feeds cities from surplus their holders' land produces, never more", () => {
    let surplus = 0;
    for (let i = 0; i < s.owner.length; i++) if (s.owner[i] && s.S[i] > 0) surplus += s.S[i];
    const tribute = s.cities.reduce((a, c) => a + c.tribute, 0);
    expect(tribute).toBeGreaterThan(0);
    expect(tribute).toBeLessThanOrEqual(surplus * (1 + 1e-6));
    // Catchments point at cities their owner holds.
    for (let i = 0; i < s.owner.length; i++) {
      const c = s.catchment[i];
      if (c) expect(s.cities[c - 1].holder).toBe(s.owner[i]);
    }
  });

  it("moves urban people toward tribute / c by 1 - exp(-r_U N) each pass", () => {
    const sim = init(map, {}, 5);
    sim.step(300);
    const before = sim.state.urban.slice();
    sim.step(5); // one field pass (year 305)
    const st = sim.state;
    const relax = 1 - Math.exp(-sim.config.urbanGrowth * sim.config.fieldInterval);
    const fed = st.cities.filter((c) => c.tribute > 100);
    expect(fed.length).toBeGreaterThan(0);
    for (const c of st.cities) {
      const expected = before[c.cell] + (c.tribute / sim.config.foodPerPerson - before[c.cell]) * relax;
      expect(st.urban[c.cell]).toBeCloseTo(expected, 1);
    }
  });
});

describe("rank-size slope", () => {
  it("is -1 for Zipf sizes and NaN for too few cities", () => {
    expect(rankSizeSlope(Array.from({ length: 20 }, (_, i) => 10000 / (i + 1)))).toBeCloseTo(-1, 6);
    expect(rankSizeSlope([5, 4, 3])).toBeNaN();
  });
});

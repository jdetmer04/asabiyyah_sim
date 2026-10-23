import { describe, expect, it } from "vitest";
import { init } from "../index";
import { makeTestMap } from "../testMap";
import { rankSizeSlope } from "../validation";
import { FOOD_PER_PERSON, URBAN_GROWTH } from "../constants";

describe("cities", () => {
  const map = makeTestMap();
  // The test map is small and poor: lower the city thresholds so cities form.
  const small = { cityFoundMin: 100, cityAbandonMin: 50 };
  const on = init(map, small, 5);
  const off = init(map, { cities: false }, 5);
  // (Cities now affect other rules: abandonment returns people to farming, walls and war change conquest.)
  on.step(300);
  off.step(300);
  const s = on.state;

  it("is off without a trace", () => {
    expect(off.state.cities.length).toBe(0);
    expect(off.state.urban.every((u) => u === 0)).toBe(true);
  });

  it("founds cities at capitals and keeps ids, cells and abandonment consistent", () => {
    const living = s.polities.filter((p) => p.deathYear === null);
    expect(living.length).toBeGreaterThan(0);
    expect(living.some((p) => s.cityAt[p.center] > 0)).toBe(true);
    s.cities.forEach((c, i) => {
      expect(c.id).toBe(i + 1);
      if (c.abandonedYear === null) {
        expect(s.cityAt[c.cell]).toBe(c.id);
      } else {
        expect(s.cityAt[c.cell]).not.toBe(c.id);
        expect(s.urban[c.cell] === 0 || s.cityAt[c.cell] > 0).toBe(true);
      }
    });
  });

  it("abandons cities that shrink below cityAbandonMin and can't grow back", () => {
    for (const c of s.cities) {
      if (c.abandonedYear !== null) continue;
      expect(s.urban[c.cell] >= on.config.cityAbandonMin || c.tribute / FOOD_PER_PERSON >= on.config.cityAbandonMin).toBe(true);
    }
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
    const sim = init(map, { ...small, walls: false }, 5); // no sacks between the two looks
    sim.step(300);
    const before = sim.state.urban.slice();
    sim.step(5); // one field pass (year 305)
    const st = sim.state;
    const relax = 1 - Math.exp(-URBAN_GROWTH * sim.config.fieldInterval);
    const fed = st.cities.filter((c) => c.tribute > 100);
    expect(fed.length).toBeGreaterThan(0);
    for (const c of st.cities) {
      if (c.abandonedYear !== null) continue;
      const expected = before[c.cell] + (c.tribute / FOOD_PER_PERSON - before[c.cell]) * relax;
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

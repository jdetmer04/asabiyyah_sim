import { describe, expect, it } from "vitest";
import { init, Timeline, type SimEvent } from "../sim/index";
import { loadMap } from "../scripts/hash";
import { createGrid } from "../sim/grid";
import { makeTestMap } from "../sim/testMap";
import { CHRONICLE_EVERY, Chronicler, cultureRegions, takeSample, type ChronicleEntry } from "./chronicle";

describe("culture regions", () => {
  it("gives every land cell a region, one per culture seed big enough", () => {
    for (const name of ["near_east", "mesopotamia"]) {
      const map = loadMap(name);
      const sim = init(map, {}, 13);
      const grid = createGrid(map.width, map.height);
      const r = cultureRegions(map, grid, sim.statics.moveGraph, sim.state.culture);
      const count = new Array(r.cultures.length).fill(0);
      for (let i = 0; i < map.land.length; i++) {
        if (!map.land[i]) expect(r.of[i]).toBe(-1);
        else count[r.of[i]]++;
      }
      expect(r.cultures.length).toBeGreaterThan(5);
      expect(r.cultures.length).toBeLessThanOrEqual(map.cultureSeeds!.length);
      for (const c of count) expect(c).toBeGreaterThanOrEqual(100);
      // Each region is one connected piece, but for islands and coasts cut off by sea.
      const seen = new Uint8Array(map.land.length);
      let pieces = 0;
      for (let i = 0; i < map.land.length; i++) {
        if (r.of[i] < 0 || seen[i]) continue;
        pieces++;
        const stack = [i];
        seen[i] = 1;
        while (stack.length) {
          const u = stack.pop()!;
          for (let d = 0; d < 6; d++) {
            const v = grid.neighbors[u * 6 + d];
            if (v >= 0 && !seen[v] && r.of[v] === r.of[u]) {
              seen[v] = 1;
              stack.push(v);
            }
          }
        }
      }
      expect(pieces, name).toBeLessThan(r.cultures.length * 3);
    }
  });

  it("is one region without seeds", () => {
    const map = { ...makeTestMap(), cultureSeeds: [] };
    const sim = init(map, {}, 1);
    const r = cultureRegions(map, createGrid(map.width, map.height), sim.statics.moveGraph, sim.state.culture);
    expect(r.cultures.length).toBe(1);
    for (let i = 0; i < map.land.length; i++) expect(r.of[i]).toBe(map.land[i] ? 0 : -1);
  });
});

describe("chronicle on a Mesopotamia run", () => {
  const map = loadMap("mesopotamia");
  const t = new Timeline(init(map, {}, 7));
  const regions = cultureRegions(map, createGrid(map.width, map.height), t.sim.statics.moveGraph, t.sim.state.culture);
  const born = (id: number) => t.sim.state.polities[id - 1].birthYear;
  const ch = new Chronicler(regions.cultures.length, map.hexKm, born);
  // As the worker does: a sample after every year, taken on chronicle years.
  const run = (c: Chronicler, years: number) => {
    for (let k = 0; k < years; k++) {
      t.step(1);
      if (t.year % CHRONICLE_EVERY === 0 && t.year > c.lastYear) c.add(takeSample(t.sim.state, regions), t.events());
    }
  };
  ch.add(takeSample(t.sim.state, regions), t.events());
  run(ch, 600);
  const all = ch.upTo(600);
  const events: SimEvent[] = t.events();
  const of = <K extends ChronicleEntry["kind"]>(k: K) => all.filter((e): e is Extract<ChronicleEntry, { kind: K }> => e.kind === k);

  it("has every kind of headline, in year order", () => {
    for (const k of ["title", "kingship", "obit"] as const) expect(of(k).length, k).toBeGreaterThan(0);
    for (let k = 1; k < all.length; k++) expect(all[k].year).toBeGreaterThanOrEqual(all[k - 1].year);
  });

  it("passes kingship within a region, from the region's last king", () => {
    const king = new Map<number, number>();
    for (const e of of("kingship")) {
      expect(e.from).toBe(king.get(e.region) ?? 0);
      expect(e.polity).not.toBe(e.from);
      king.set(e.region, e.polity);
    }
  });

  it("writes obituaries only for kingdoms and empires, with the ending the event log gives", () => {
    for (const o of of("obit")) {
      expect(o.peakRank).toBeGreaterThanOrEqual(1);
      const death = events.find((e) => (e.type === "absorbed" || e.type === "died") && e.polity === o.polity)!;
      expect(death.year).toBeLessThanOrEqual(o.year);
      expect(death.year).toBeGreaterThan(o.year - CHRONICLE_EVERY);
      if (death.type === "absorbed" && o.ending.cause !== "outsiders") expect(o.ending).toEqual({ cause: "absorbed", by: death.by });
      expect(o.born).toBe(born(o.polity));
    }
  });

  it("keeps the past on a seek, and rebuilds the same past after a config change", () => {
    t.seek(300);
    expect(ch.upTo(t.year)).toEqual(all.filter((e) => e.year <= 300));
    t.setConfig({ hysteresis: 0.5 });
    ch.truncateAfter(t.year, t.events());
    expect(ch.upTo(600)).toEqual(all.filter((e) => e.year <= 300));
    run(ch, 100);
    expect(ch.upTo(t.year).filter((e) => e.year <= 300)).toEqual(all.filter((e) => e.year <= 300));
  });
});

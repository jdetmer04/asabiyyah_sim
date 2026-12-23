import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { gridFor } from "../map";
import { init } from "../index";
import { KING_NEXT_DOOR } from "../constants";
import { burst } from "../regional";
import { makeTestMap } from "../testMap";
import { hemmedIn } from "./hinterland";

/** The test map is small and dry, so towns here are villages. */
const small = { towns: true, initialPopFraction: 0.5, townShare: 1, townRate: 0.01, townLimit: 100, foundingThreshold: 10 };
const map = makeTestMap(32, 24);
const run = (config: object, years: number, seed = 5) => {
  const sim = init(map, { ...small, ...config }, seed);
  sim.step(years);
  return sim;
};
const standing = (sim: ReturnType<typeof init>) => sim.state.cities.filter((c) => c.abandonedYear === null);

describe("towns before kings (docs/birth-of-cities-design.md)", () => {
  it("the run opens with towns of mixed age that nobody rules, elsewhere with another seed", () => {
    const sim = run({ kingRate: 0 }, 5);
    const towns = standing(sim);
    expect(towns.length).toBeGreaterThan(1);
    expect(sim.state.polities.length).toBe(0);
    expect(towns.every((c) => c.foundedBy === 0 && c.holder === 0 && c.foundedYear < 5 && sim.state.urban[c.cell] > 0)).toBe(true);
    expect(new Set(towns.map((c) => c.foundedYear)).size).toBeGreaterThan(1);
    const cells = (s: typeof sim) => standing(s).map((c) => c.cell).join();
    expect(cells(run({ kingRate: 0 }, 5, 6))).not.toBe(cells(sim));
  });

  it("no town, no king: every founder's seat is a town, and without a king there is no state", () => {
    expect(run({ kingRate: 0 }, 300).state.polities.length).toBe(0);
    const sim = init(map, { ...small, kingRate: 0.01 }, 5);
    let founded = 0;
    for (let t = 0; t < 60; t++) {
      const before = new Set(standing(sim).map((c) => c.cell));
      sim.step(5);
      for (const e of sim.events) if (e.type === "founded" && e.year === sim.year) {
        founded++;
        expect(before.has(e.center)).toBe(true);
      }
    }
    expect(founded).toBeGreaterThan(0);
    // A town that has had a king is no longer waiting for its first.
    for (const c of standing(sim)) if (c.holder) expect(c.kingChance).toBeUndefined();
  });

  it("a town too big for its institutions splits; one under its limit never does", () => {
    const splits = (townLimit: number) => run({ kingRate: 0, townLimit }, 300).events.filter((e) => e.type === "townSplit");
    const some = splits(30);
    expect(some.length).toBeGreaterThan(0);
    expect(some.some((e) => e.type === "townSplit" && e.daughter >= 0 && e.left > 0)).toBe(true);
    expect(splits(1e9).length).toBe(0);
  });

  it("free towns defend their villages, so taking them needs more power", () => {
    const sim = run({ kingRate: 0 }, 100);
    const hold = sim.state.townHold!;
    const town = standing(sim)[0];
    expect(hold[town.cell]).toBeGreaterThan(0);
    // Only land nobody rules (a town abandoned this pass still guards its fields until the next).
    expect(hold.every((h, i) => h === 0 || sim.state.owner[i] === 0)).toBe(true);
    expect(sim.query(town.cell).now!.R).toBeGreaterThan(hold[town.cell]);
  });

  it("kings make kings in proportion to the land lost: no loss, no alarm", () => {
    const kingRate = 0.002;
    const sim = init(map, { ...small, kingRate }, 5);
    const alarms = new Set<number>();
    let calm = 0;
    for (let t = 0; t < 60; t++) {
      sim.step(5);
      for (const c of standing(sim)) {
        if (c.holder || c.kingChance === undefined) continue;
        expect(c.kingChance).toBeLessThanOrEqual(kingRate + KING_NEXT_DOOR);
        if (!sim.state.polities.some((p) => p.deathYear === null)) expect(c.kingChance).toBeLessThanOrEqual(kingRate);
        if (c.kingChance <= kingRate) calm++;
        else alarms.add(c.kingChance);
      }
    }
    expect(calm).toBeGreaterThan(0);
    // Graded, not all or nothing.
    expect([...alarms].some((x) => x > kingRate + 0.01 && x < 0.9 * KING_NEXT_DOOR)).toBe(true);
  });

  it("replays from a snapshot", () => {
    const sim = run({ kingRate: 0.005 }, 150);
    const snap = sim.snapshot();
    sim.step(100);
    const end = sim.snapshot();
    sim.restore(snap);
    sim.step(100);
    expect(sim.snapshot()).toEqual(end);
  });

  it("land is hemmed in where good land is a strip, not where it is a plain", () => {
    const grid = gridFor(map);
    const strip = new Float32Array(grid.cellCount);
    for (let i = 0; i < strip.length; i++) if (Math.abs((i % map.width) - 16) <= 1) strip[i] = 100;
    const mid = 10 * map.width + 16;
    const h = hemmedIn(map, grid, defaultConfig, strip)[mid];
    expect(h).toBeGreaterThan(0.4);
    expect(hemmedIn(map, grid, defaultConfig, new Float32Array(grid.cellCount).fill(100))[mid]).toBeLessThan(h);
  });

  it("burst: most states gained in a century from almost none", () => {
    expect(burst([0, 1, 5, 9, 30, 31], 25)).toBe(30);
    expect(burst([10, 60, 90], 25)).toBe(0);
  });
});

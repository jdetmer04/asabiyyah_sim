import { describe, expect, it } from "vitest";
import { init } from "./index";
import { makeTestMap } from "./testMap";
import { Timeline } from "./timeline";

const map = makeTestMap(40, 30, 3);

describe("Timeline", () => {
  it("seeks back and replays to an identical state and event log", () => {
    const tl = new Timeline(init(map, {}, 7));
    tl.step(400);
    const endState = tl.sim.snapshot();
    const endEvents = JSON.stringify(tl.events());
    expect(tl.events().length).toBeGreaterThan(0);

    tl.seek(137);
    expect(tl.year).toBe(137);
    const fresh = init(map, {}, 7);
    fresh.step(137);
    expect(tl.sim.snapshot()).toEqual(fresh.snapshot());
    expect(JSON.stringify(tl.events())).toBe(JSON.stringify(fresh.events));

    tl.seek(400);
    expect(tl.sim.snapshot()).toEqual(endState);
    expect(JSON.stringify(tl.events())).toBe(endEvents);
    // And replaying the same years again from an earlier snapshot changes nothing.
    tl.seek(10);
    tl.step(390);
    expect(tl.sim.snapshot()).toEqual(endState);
    expect(JSON.stringify(tl.events())).toBe(endEvents);
  });

  it("keeps stats history up to the current year", () => {
    const tl = new Timeline(init(map, {}, 7));
    tl.step(100);
    tl.seek(42);
    const h = tl.statsHistory();
    expect(h[0].year).toBe(0);
    expect(h[h.length - 1].year).toBe(40);
  });

  it("discards the future when config changes", () => {
    const tl = new Timeline(init(map, {}, 7));
    tl.step(200);
    tl.seek(60);
    tl.setConfig({ growthRate: 0.03 });
    expect(tl.maxYear).toBe(60);
    tl.seek(150);
    expect(tl.year).toBe(60);
  });

  it("replays the years before a config change with the config they were computed with", () => {
    const tl = new Timeline(init(map, {}, 7));
    tl.step(130);
    const before = tl.sim.snapshot();
    tl.step(40);
    tl.setConfig({ hysteresis: 0.6, growthRate: 0.03 });
    tl.step(90);
    const end = tl.sim.snapshot();
    tl.seek(130);
    expect(tl.sim.snapshot()).toEqual(before);
    expect(tl.sim.config.hysteresis).not.toBe(0.6);
    // Playing on from there crosses the change again and lands on the same history.
    tl.step(130);
    expect(tl.sim.config.hysteresis).toBe(0.6);
    expect(tl.sim.snapshot()).toEqual(end);
    // A change made while rewound keeps the other sliders where they are.
    tl.seek(100);
    tl.setConfig({ asabiyyaDecay: 0.02 });
    expect(tl.sim.config.hysteresis).toBe(0.6);
    expect(tl.sim.config.growthRate).toBe(0.03);
    expect(tl.maxYear).toBe(100);
  });

  it("names no challenger from the future after a rewind", () => {
    const tl = new Timeline(init(map, {}, 7));
    tl.step(300);
    tl.seek(0);
    for (let i = 0; i < map.land.length; i++) expect(tl.sim.query(i).now?.challenger ?? 0).toBe(0);
  });

  it("keeps the weather finite when the slow shares add up to 1", () => {
    // 1 - 0.9 - 0.1 is a hair below 0 in floating point.
    const sim = init(map, { shockDecadal: 0.9, shockCentennial: 0.1 }, 7);
    sim.step(3);
    expect(sim.stats().totalPopulation).toBeGreaterThan(0);
  });

  it("shows no harvest rather than NaN right after the weather lattice is resized", () => {
    const sim = init(map, {}, 7);
    sim.step(3);
    const cell = sim.statics.Ymax.findIndex((y) => y > 0);
    sim.setConfig({ shockScaleKm: sim.config.shockScaleKm / 2 });
    expect(sim.query(cell).harvest).toBeNull();
    sim.step(1);
    expect(sim.query(cell).harvest!.rain).toBeGreaterThan(0);
  });

  it("keeps insecurity within 0..1 when raidMax is lowered mid-run", () => {
    const sim = init(map, {}, 7);
    sim.step(300);
    expect(Math.max(...sim.state.raid!)).toBeGreaterThan(0);
    sim.setConfig({ raidMax: 0 });
    sim.step(5);
    expect(Math.max(...sim.state.insecurity)).toBeLessThanOrEqual(1);
  });

  it("replays from year 0 exactly with canals on", () => {
    const tl = new Timeline(init(map, { canals: true }, 7));
    tl.step(120);
    const end = tl.sim.snapshot();
    tl.seek(0);
    tl.step(120);
    expect(tl.sim.snapshot()).toEqual(end);
  });

  it("keeps the computed future when a setting is set to the value it has", () => {
    const tl = new Timeline(init(map, {}, 7));
    tl.step(60);
    tl.seek(20);
    tl.setConfig({ hysteresis: tl.sim.config.hysteresis });
    expect(tl.maxYear).toBe(60);
  });
});

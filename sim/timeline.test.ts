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
});

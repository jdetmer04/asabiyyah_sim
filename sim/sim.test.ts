import { describe, expect, it } from "vitest";
import { init } from "./index";
import { makeTestMap } from "./testMap";

describe("sim API", () => {
  it("steps years", () => {
    const sim = init(makeTestMap(16, 12), {}, 1);
    sim.step(10);
    expect(sim.year).toBe(10);
  });

  it("replays identically after restoring a snapshot", () => {
    const sim = init(makeTestMap(16, 12), {}, 99);
    sim.step(20);
    const snap = sim.snapshot();
    sim.step(30);
    const after = sim.snapshot();
    sim.restore(snap);
    expect(sim.year).toBe(20);
    sim.step(30);
    expect(sim.snapshot()).toEqual(after);
  });

  it("rejects a malformed map", () => {
    const map = makeTestMap(8, 8);
    map.rainfall = new Float32Array(3);
    expect(() => init(map)).toThrow(/rainfall/);
  });
});

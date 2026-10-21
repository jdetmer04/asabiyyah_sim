import { describe, expect, it } from "vitest";
import { init, Timeline } from "./index";
import { makeTestMap } from "./testMap";

describe("timeline snapshot thinning", () => {
  it("keeps recent snapshots dense and old ones sparse, and replays identically", () => {
    const map = makeTestMap();
    const tl = new Timeline(init(map, {}, 2));
    tl.step(1200);
    // Dense: years 750..1200 (10); sparse: 0, 200, ..., 600 (4).
    expect(tl.snapshotCount()).toBe(14);
    const end = tl.sim.snapshot();
    tl.seek(333);
    const fresh = init(map, {}, 2);
    fresh.step(333);
    expect(tl.sim.snapshot()).toEqual(fresh.snapshot());
    tl.seek(1200);
    expect(tl.sim.snapshot()).toEqual(end);
    expect(tl.snapshotCount()).toBe(14);
  });
});

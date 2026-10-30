import { describe, expect, it } from "vitest";
import { init } from "../index";
import { makeTestMap } from "../testMap";
import { capacityPerLabor } from "./production";

describe("spin-up (docs/urbanization-design.md, section 5)", () => {
  it("starts near the land's carrying capacity at year 0, with no states, events or Rng draws", () => {
    const map = makeTestMap(32, 24);
    const off = init(map, { spinUp: false }, 3);
    const on = init(map, { spinUp: true }, 3);
    expect(on.year).toBe(0);
    expect(on.events.length).toBe(0);
    expect(on.state.polities.length).toBe(0);
    expect(on.snapshot().rng).toEqual(off.snapshot().rng);
    const x = capacityPerLabor(on.config);
    let P = 0;
    let K = 0;
    for (let i = 0; i < map.land.length; i++) {
      P += on.state.P[i];
      K += x * on.statics.L[i];
    }
    // Switching and migration move some farmers off their cells' K, but the total stays close to it.
    expect(P / K).toBeGreaterThan(0.8);
    expect(P / K).toBeLessThan(1.1);
    expect(on.state.herders!.some((h) => h > 0)).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { init } from "../index";
import { makeTestMap } from "../testMap";
import { createGrid } from "../grid";
import { computeStatics } from "../statics";
import { defaultConfig } from "../config";
import { setCanalAccess } from "./climate";

describe("canals as built capital (docs/urbanization-design.md, section 6)", () => {
  it("start at canalStart of the ceiling, grow between it and the ceiling, and survive a restore", () => {
    const map = makeTestMap(32, 24);
    const off = init(map, { canals: false }, 2);
    const on = init(map, { canals: true, canalStart: 0.4 }, 2);
    expect(off.state.canals).toBeUndefined();
    const A = on.statics.riverAccess;
    const river = Array.from(A.keys()).filter((i) => map.land[i] && A[i] > 0);
    expect(river.length).toBeGreaterThan(0);
    for (const i of river) {
      expect(on.state.canals![i]).toBeCloseTo(0.4 * A[i], 6);
      expect(on.statics.Ymax[i]).toBeLessThanOrEqual(off.statics.Ymax[i] + 1e-3);
    }
    on.step(300);
    const a = on.state.canals!;
    let grew = 0;
    for (const i of river) {
      expect(a[i]).toBeGreaterThanOrEqual(0.4 * A[i] - 1e-6);
      expect(a[i]).toBeLessThanOrEqual(A[i] + 1e-6);
      if (a[i] > 0.41 * A[i]) grew++;
    }
    expect(grew).toBeGreaterThan(0);
    const snap = on.snapshot();
    const Y = on.statics.Ymax.slice();
    on.step(50);
    on.restore(snap);
    expect(Array.from(on.statics.Ymax)).toEqual(Array.from(Y));
  });

  it("keep harvests mean-preserving: at the ceiling the parts match static access", () => {
    const map = makeTestMap(32, 24);
    const grid = createGrid(32, 24);
    // The test map's rivers are small: a low flow reference gives them real access.
    const small = { ...defaultConfig, irrigationFlowRef: 200 };
    const stat = computeStatics(map, grid, { ...small, canals: false });
    const cfg = { ...small, canals: true, canalStart: 0.4 };
    const dyn = computeStatics(map, grid, cfg);
    const st = dyn.climate!;
    const i = Array.from(dyn.riverAccess.keys()).find((c) => map.land[c] && dyn.riverAccess[c] > 0.1 && st.farmOf![c] >= 0)!;
    expect(i).toBeDefined();
    setCanalAccess(map, grid, cfg, st, i, dyn.riverAccess[i], dyn.access0[i], dyn.riverAccess[i]);
    const q = st.farmOf![i];
    const qs = Array.from(stat.climate!.farmed).indexOf(i);
    expect(st.farmA[q]).toBeCloseTo(stat.climate!.farmA[qs], 5);
    expect(st.farmB[q]).toBeCloseTo(stat.climate!.farmB[qs], 5);
    expect(st.farmNorm[q]).toBeCloseTo(stat.climate!.farmNorm[qs], 4);
  });
});

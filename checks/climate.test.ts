/**
 * The climate input (sim/rules/climate.ts, docs/shocks-design.md step 1) on
 * the Near East map: floods are rebuilt from the map's own drainage, the Nile
 * is found as off-map water, and the weather is deterministic, independent of
 * politics, and (in step 1) read by no rule.
 */
import { describe, expect, it } from "vitest";
import { createGrid } from "../sim/grid";
import { createContext, init } from "../sim/index";
import { climate, computeClimateStatics } from "../sim/rules/climate";
import { computeProductionStatics } from "../sim/rules/production";
import { defaultConfig } from "../sim/config";
import { loadMap } from "../scripts/hash";

const map = loadMap("near_east");
const grid = createGrid(map.width, map.height);

describe("climate input (Near East)", () => {
  const cfg = { ...defaultConfig, harvests: true };
  const prod = computeProductionStatics(map, grid, cfg);
  const st = computeClimateStatics(map, grid, cfg, prod.Ymax, prod.riverAccess, prod.irrigationSource);

  it("rebuilds the pipeline's river flow where irrigation draws on it", () => {
    // Each cell's runoff goes to one corner here (the pipeline splits it over six), so small streams
    // near divides drift a little; weight each source by the irrigated access that depends on it.
    const weight = new Map<number, number>();
    prod.irrigationSource.forEach((v, i) => v >= 0 && weight.set(v, (weight.get(v) ?? 0) + prod.riverAccess[i]));
    const rows = [...weight].map(([v, w]) => ({ err: Math.abs(st.normalFlow[st.sourceIndex[v]] - map.vertexFlow[v]) / map.vertexFlow[v], w, big: map.vertexFlow[v] >= 100 }));
    rows.sort((a, b) => a.err - b.err);
    const total = rows.reduce((a, r) => a + r.w, 0);
    let acc = 0;
    const median = rows.find((r) => (acc += r.w) >= total / 2)!.err;
    expect(median).toBeLessThan(0.02);
    expect(Math.max(...rows.filter((r) => r.big).map((r) => r.err))).toBeLessThan(0.1);
  });

  it("finds the Nile as off-map water", () => {
    const biggest = Math.max(...st.inflowFlow);
    expect(biggest).toBeGreaterThan(2700);
    expect(biggest).toBeLessThan(2900);
  });

  it("feeds Rule 1, and its weather doesn't depend on politics", { timeout: 120_000 }, () => {
    const off = init(map, {}, 7);
    const on = init(map, { harvests: true }, 7);
    const other = init(map, { harvests: true, hysteresis: 0.4 }, 7);
    off.step(100);
    on.step(100);
    other.step(100);
    expect(Array.from(on.state.P)).not.toEqual(Array.from(off.state.P));
    expect(Array.from(other.state.climate!.z)).toEqual(Array.from(on.state.climate!.z));
    expect(off.state.climate).toBeUndefined();
  });

  it("is mean-preserving: output-weighted harvest averages a normal year", { timeout: 120_000 }, () => {
    // Yearly weather only, so 2,000 years is a tight sample; rain-fed and irrigated land separately.
    const c = { ...defaultConfig, harvests: true, shockDecadal: 0, shockCentennial: 0 };
    const ctx = createContext(map, c, 11);
    const { Ymax, irrigationSource } = ctx.statics;
    const sum = [0, 0];
    const w = [0, 0];
    for (let y = 0; y < 2000; y++) {
      climate(ctx, c);
      const h = ctx.state.climate!.harvest;
      for (let i = 0; i < h.length; i++) {
        if (!(Ymax[i] > 0)) continue;
        const k = irrigationSource[i] >= 0 ? 1 : 0;
        sum[k] += Ymax[i] * h[i];
        w[k] += Ymax[i];
      }
    }
    expect(sum[0] / w[0]).toBeCloseTo(1, 2);
    expect(sum[1] / w[1]).toBeCloseTo(1, 2);
  });

  it("devastation tracks insecurity without walls, but nobody moves into town", { timeout: 120_000 }, () => {
    const sim = init(map, { walls: false, devastation: true }, 5);
    sim.step(300);
    expect(sim.state.insecurity.some((x) => x > 0)).toBe(true);
    expect(sim.state.residents.every((x) => x === 0)).toBe(true);
  });

  it("replays exactly from a snapshot", { timeout: 120_000 }, () => {
    const sim = init(map, { harvests: true }, 3);
    sim.step(30);
    const snap = sim.snapshot();
    sim.step(20);
    const z = Array.from(sim.state.climate!.z);
    const harvest = Array.from(sim.state.climate!.harvest);
    sim.restore(snap);
    sim.step(20);
    expect(Array.from(sim.state.climate!.z)).toEqual(z);
    expect(Array.from(sim.state.climate!.harvest)).toEqual(harvest);
  });
});

import { describe, expect, it } from "vitest";
import { collapseSynchrony, largestFall, synchrony } from "./validation";

/** Samples x tiles from per-tile functions of time. */
const series = (fs: ((t: number) => number)[], n = 40) => Array.from({ length: n }, (_, k) => Float64Array.from(fs.map((f) => f(k))));

describe("synchrony (Loreau-de Mazancourt phi)", () => {
  it("is 1 when tiles rise and fall in step", () => {
    expect(synchrony(series([(t) => Math.sin(t / 3), (t) => 2 * Math.sin(t / 3), (t) => 0.5 + Math.sin(t / 3)]))).toBeCloseTo(1, 6);
  });
  it("is 0 when tiles compensate exactly", () => {
    expect(synchrony(series([(t) => Math.sin(t / 3), (t) => -Math.sin(t / 3)]))).toBeCloseTo(0, 6);
  });
  it("is about 1/n for n independent tiles, and skips tiles with gaps", () => {
    const fs = Array.from({ length: 10 }, (_, i) => (t: number) => Math.sin(t * (0.37 + 0.71 * i) + i));
    const phi = synchrony(series([...fs, () => NaN], 400));
    expect(phi).toBeGreaterThan(0.03);
    expect(phi).toBeLessThan(0.25);
  });
});

describe("Phase 2 measures", () => {
  it("largest fall is measured from the running peak", () => {
    expect(largestFall([1, 2, 1.5, 3, 1.2, 2])).toBeCloseTo(0.6, 9);
    expect(largestFall([1, 2, 3])).toBe(0);
    expect(largestFall([])).toBe(0);
  });
  it("collapse synchrony: 1 for random timing, high in step, near pairs ignored", () => {
    const far = (year: number, k: number) => ({ year, x: 1000 * k, y: 0 });
    // Ten far-apart collapses all in one sample: every pair is close.
    const inStep = Array.from({ length: 10 }, (_, k) => far(800, k));
    const N = 60;
    expect(collapseSynchrony(inStep, N).collapseSync).toBeCloseTo((N * N) / (3 * N - 2), 6);
    // Spread one per 100 years: no pair within 25 years.
    const spread = Array.from({ length: 10 }, (_, k) => far(500 + 100 * k, k));
    expect(collapseSynchrony(spread, N).collapseSync).toBe(0);
    // Pairs closer than 600 km don't count; with no far pairs the ratio is 1.
    const near = [{ year: 800, x: 0, y: 0 }, { year: 800, x: 100, y: 0 }];
    expect(collapseSynchrony(near, N)).toEqual({ farPairs: 0, collapseSync: 1 });
  });
});

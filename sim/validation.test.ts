import { describe, expect, it } from "vitest";
import { synchrony } from "./validation";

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

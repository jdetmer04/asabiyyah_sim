import { describe, expect, it } from "vitest";
import type { RunScore } from "../sim/validation";
import { pairedMean, quantile, signTestP, zFlag } from "./targets";

describe("target statistics", () => {
  it("sign test", () => {
    expect(signTestP(7, 1)).toBeCloseTo(0.0703, 3);
    expect(signTestP(6, 2)).toBeCloseTo(0.289, 3);
    expect(signTestP(8, 0)).toBeCloseTo(0.0078, 4);
    expect(signTestP(17, 7)).toBeLessThanOrEqual(0.1);
    expect(signTestP(0, 0)).toBe(1);
  });
  it("flags at Student's t, 1% two-sided", () => {
    expect(zFlag(8)).toBeCloseTo(3.499, 1);
    expect(zFlag(24)).toBeCloseTo(2.807, 2);
    expect(zFlag(1000)).toBeCloseTo(2.581, 2);
  });
  it("quantiles", () => {
    expect(quantile([3, 1, 2], 0.5)).toBe(2);
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([1, 2, 3, 4, 5], 0.25)).toBe(2);
  });
});

describe("pairedMean", () => {
  const runs = (xs: number[], seeds = [1, 2, 3, 4]) => xs.map((x, i) => ({ seed: seeds[i], birthsPerCentury: x }) as unknown as RunScore);
  it("pairs by seed, with the standard error of the differences", () => {
    const m = pairedMean(runs([10, 20, 30, 40]), runs([12, 21, 33, 44], [1, 2, 3, 4]), (r) => r.birthsPerCentury);
    expect(m.before).toBe(25);
    expect(m.after).toBe(27.5);
    expect(m.d).toBeCloseTo(2.5, 9);
    expect(m.se).toBeCloseTo(Math.sqrt(1.6667 / 4), 3);
    expect(m.z).toBeGreaterThan(2);
  });
  it("ignores seeds missing from either side and non-finite figures", () => {
    const m = pairedMean(runs([1, 2, 3], [1, 2, 3]), runs([2, NaN, 4, 9], [1, 2, 3, 4]), (r) => r.birthsPerCentury);
    expect(m.d).toBeCloseTo(1, 9);
  });
});

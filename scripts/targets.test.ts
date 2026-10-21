import { describe, expect, it } from "vitest";
import { quantile, signTestP } from "./targets";

describe("target statistics", () => {
  it("sign test", () => {
    expect(signTestP(7, 1)).toBeCloseTo(0.0703, 3);
    expect(signTestP(6, 2)).toBeCloseTo(0.289, 3);
    expect(signTestP(8, 0)).toBeCloseTo(0.0078, 4);
    expect(signTestP(17, 7)).toBeLessThanOrEqual(0.1);
    expect(signTestP(0, 0)).toBe(1);
  });
  it("quantiles", () => {
    expect(quantile([3, 1, 2], 0.5)).toBe(2);
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([1, 2, 3, 4, 5], 0.25)).toBe(2);
  });
});

import { describe, expect, it } from "vitest";
import { interregna } from "./regional";

const years = (f: (i: number) => [number, number]) => Array.from({ length: 80 }, (_, i) => ({ year: 750 + 25 * i, leader: f(i)[0], share: f(i)[1] }));

describe("hegemonies and interregna", () => {
  it("counts eras of unity followed by eras without", () => {
    // 200 years of one power, 200 of nobody, over and over: 5 in 2,000 years.
    expect(interregna(years((i) => (i % 16 < 8 ? [1 + Math.floor(i / 16), 0.8] : [9, 0.3])))).toBeCloseTo(2.5, 6);
  });
  it("a frozen map or pure churn scores nothing", () => {
    expect(interregna(years(() => [1, 0.9]))).toBe(0);
    expect(interregna(years(() => [1, 0.3]))).toBe(0);
    expect(interregna(years((i) => [i, i % 2 ? 0.6 : 0.2]))).toBe(0);
    // Power passes from hand to hand but the land never falls apart.
    expect(interregna(years((i) => [Math.floor(i / 8), 0.8]))).toBe(0);
  });
});

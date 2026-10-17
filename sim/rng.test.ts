import { describe, expect, it } from "vitest";
import { Rng } from "./rng";

describe("Rng", () => {
  it("is deterministic for a seed", () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 1000; i++) expect(a.nextU32()).toBe(b.nextU32());
  });

  it("differs across seeds", () => {
    expect(new Rng(1).nextU32()).not.toBe(new Rng(2).nextU32());
  });

  it("resumes exactly from saved state", () => {
    const a = new Rng(7);
    for (let i = 0; i < 50; i++) a.next();
    const saved = a.getState();
    const expected = Array.from({ length: 20 }, () => a.next());
    const b = new Rng(0);
    b.setState(saved);
    expect(Array.from({ length: 20 }, () => b.next())).toEqual(expected);
  });

  it("produces floats in [0, 1)", () => {
    const r = new Rng(3);
    for (let i = 0; i < 10000; i++) {
      const x = r.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

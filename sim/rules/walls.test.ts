import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { createGrid } from "../grid";
import type { SimContext } from "../state";
import { INSECURITY_YEARS, updateInsecurity } from "./walls";

describe("insecurity", () => {
  /** Insecurity after one pass on a 5 x 5 grid, where `lost` cells changed owner and `raid` is what raiders take. */
  const pass = (lost: number[], raid: Record<number, number>) => {
    const grid = createGrid(5, 5);
    const before = new Int32Array(25).fill(1);
    const owner = Int32Array.from(before, (o, i) => (lost.includes(i) ? 2 : o));
    const state = { owner, insecurity: new Float32Array(25), raid: Float32Array.from(before, (_, i) => raid[i] ?? 0) };
    updateInsecurity({ grid, state, scratch: { ownerAtField: before } } as unknown as SimContext, { ...defaultConfig, pastoralists: true, raids: true });
    const full = 1 - Math.exp(-defaultConfig.fieldInterval / INSECURITY_YEARS);
    return Array.from(state.insecurity, (x) => x / full);
  };

  it("a loss next door counts in full, also where raiders take a little", () => {
    const c = 12; // the middle cell; 13 is its neighbour
    expect(pass([13], {})[c]).toBeCloseTo(1, 5);
    // Until Dec 22, 2026 any raid at all hid the neighbour's loss.
    expect(pass([13], { [c]: 0.01 * defaultConfig.raidMax })[c]).toBeCloseTo(1, 5);
  });

  it("raids alone count as partly lost", () => {
    expect(pass([], { 12: 0.5 * defaultConfig.raidMax })[12]).toBeCloseTo(0.5, 5);
  });
});

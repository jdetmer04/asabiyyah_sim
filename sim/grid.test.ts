import { describe, expect, it } from "vitest";
import { createGrid, opposite } from "./grid";

describe("hex grid", () => {
  const grid = createGrid(9, 7);

  it("has symmetric neighbors", () => {
    for (let i = 0; i < grid.cellCount; i++) {
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j < 0) continue;
        expect(grid.neighbors[j * 6 + opposite(d)]).toBe(i);
      }
    }
  });

  it("shares one edge id between both sides", () => {
    for (let i = 0; i < grid.cellCount; i++) {
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j < 0) continue;
        expect(grid.edgeOf[i * 6 + d]).toBe(grid.edgeOf[j * 6 + opposite(d)]);
      }
    }
  });

  it("gives interior cells six distinct neighbors and edges", () => {
    const i = 3 * grid.width + 4;
    const ns = new Set(Array.from(grid.neighbors.subarray(i * 6, i * 6 + 6)));
    const es = new Set(Array.from(grid.edgeOf.subarray(i * 6, i * 6 + 6)));
    expect(ns.size).toBe(6);
    expect(es.size).toBe(6);
    expect(ns.has(-1)).toBe(false);
  });

  it("marks off-map neighbors as -1", () => {
    // Cell 0 (row 0, col 0) has no W, NW or NE neighbor.
    expect(grid.neighbors[0 * 6 + 3]).toBe(-1);
    expect(grid.neighbors[0 * 6 + 1]).toBe(-1);
    expect(grid.neighbors[0 * 6 + 2]).toBe(-1);
  });
});

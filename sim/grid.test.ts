import { describe, expect, it } from "vitest";
import { cellAt, cellCenter, cornerOffset, createGrid, edgeCorners, opposite, vertexId, vertexPosition } from "./grid";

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

describe("hex geometry", () => {
  const grid = createGrid(9, 7);

  it("picks every cell from its own center and from near its corners", () => {
    for (let i = 0; i < grid.cellCount; i++) {
      const [x, y] = cellCenter(grid, i);
      expect(cellAt(grid, x, y)).toBe(i);
      for (let k = 0; k < 6; k++) {
        const [ox, oy] = cornerOffset(k);
        expect(cellAt(grid, x + ox * 0.9, y + oy * 0.9)).toBe(i);
      }
    }
  });

  it("returns -1 off the map", () => {
    expect(cellAt(grid, -2, -2)).toBe(-1);
    expect(cellAt(grid, 100, 3)).toBe(-1);
  });

  it("places shared edges at the same world position from both sides", () => {
    for (let i = 0; i < grid.cellCount; i++) {
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j < 0) continue;
        const [ci, cj] = [cellCenter(grid, i), cellCenter(grid, j)];
        const mid = (c: [number, number], dir: number) => {
          const [a, b] = edgeCorners(dir).map(cornerOffset);
          return [c[0] + (a[0] + b[0]) / 2, c[1] + (a[1] + b[1]) / 2];
        };
        const [mx, my] = mid(ci, d);
        const [nx, ny] = mid(cj, opposite(d));
        expect(mx).toBeCloseTo(nx, 9);
        expect(my).toBeCloseTo(ny, 9);
      }
    }
  });
});

describe("hex vertices", () => {
  const grid = createGrid(9, 7);

  it("places each corner's vertex at that corner", () => {
    for (let i = 0; i < grid.cellCount; i++) {
      const [x, y] = cellCenter(grid, i);
      for (let k = 0; k < 6; k++) {
        const [ox, oy] = cornerOffset(k);
        const [vx, vy] = vertexPosition(grid, vertexId(grid, i, k));
        expect(vx).toBeCloseTo(x + ox, 9);
        expect(vy).toBeCloseTo(y + oy, 9);
      }
    }
  });

  it("matches tools/pipeline/grid.py ids", () => {
    // Spot values computed with the Python vertex_id for a 9-wide grid.
    expect(vertexId(grid, 0, 5)).toBe(((0 + 1) * 11 + 1) * 2 + 0);
    expect(vertexId(grid, 0, 0)).toBe(((-1 + 1) * 11 + (0 + 1)) * 2 + 1);
    expect(vertexId(grid, 10, 1)).toBe(((2 + 1) * 11 + (2 + 1)) * 2 + 0);
  });
});

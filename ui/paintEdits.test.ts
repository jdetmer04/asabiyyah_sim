import { describe, expect, it } from "vitest";
import { cellCenter, createGrid, vertexId } from "../sim/grid";
import { makeTestMap } from "../sim/testMap";
import { applyEdits, brushCells, editsFromFile, editsToFile, PaintEdits, vertexExportable } from "./paintEdits";

/** The test map with lon/lat laid out linearly (~0.09 degrees per hex), like a real map. */
function mapWithLonLat() {
  const map = makeTestMap(24, 18, 1);
  const grid = createGrid(map.width, map.height);
  map.lon = new Float32Array(grid.cellCount);
  map.lat = new Float32Array(grid.cellCount);
  for (let c = 0; c < grid.cellCount; c++) {
    const [x, y] = cellCenter(grid, c);
    map.lon[c] = 44 + x * 0.105;
    map.lat[c] = 33 - y * 0.09;
  }
  return { map, grid };
}

function sampleEdits(grid: ReturnType<typeof createGrid>) {
  const edits = new PaintEdits();
  const c = 5 * grid.width + 6;
  edits.land.set(c, 0);
  edits.land.set(c + 1, 1);
  edits.marsh.set(c + 2, 0.75);
  edits.rain.set(c + 3, 420);
  const riverEdge = Array.from({ length: grid.edgeCount }, (_, e) => e).find((e) => e > 300 && grid.neighbors[Math.floor(e / 3) * 6 + (e % 3)] >= 0)!;
  edits.river.set(riverEdge, 0);
  edits.river.set(riverEdge + 3, 250);
  edits.cataract.set(vertexId(grid, c + 30, 1), 1);
  edits.cataract.set(vertexId(grid, c + 31, 4), 0);
  return edits;
}

describe("paint edits", () => {
  it("round-trip through the pipeline's paint file", () => {
    const { map, grid } = mapWithLonLat();
    const edits = sampleEdits(grid);
    for (const [v] of edits.cataract) expect(vertexExportable(map, grid, v)).toBe(true);
    const file = JSON.parse(JSON.stringify(editsToFile(map, grid, edits, "test")));
    const { edits: back, skipped } = editsFromFile(file, map, grid);
    expect(skipped).toBe(0);
    for (const l of ["land", "marsh", "rain", "river", "cataract"] as const) {
      expect([...back[l]].sort()).toEqual([...edits[l]].sort());
    }
  });

  it("are absolute, so applying twice changes nothing", () => {
    const { map, grid } = mapWithLonLat();
    const edits = sampleEdits(grid);
    const once = applyEdits(map, grid, edits);
    const twice = applyEdits(once, grid, edits);
    for (const k of ["land", "rainfall", "marsh", "riverFlow", "vertexDown", "cataract"] as const) {
      expect(Array.from(twice[k]!)).toEqual(Array.from(once[k]!));
    }
    const c = 5 * grid.width + 6;
    expect(once.land[c]).toBe(0);
    expect(once.rainfall[c]).toBe(0);
    expect(once.marsh![c + 2]).toBeCloseTo(0.75);
    expect(once.rainfall[c + 3]).toBe(420);
    expect(map.land[c]).toBe(1); // the base map is untouched
  });

  it("brush radius 1 covers a cell and its neighbors", () => {
    const grid = createGrid(10, 10);
    expect(brushCells(grid, 55, 1)).toHaveLength(7);
    expect(brushCells(grid, 55, 2)).toHaveLength(19);
    expect(brushCells(grid, 0, 0)).toEqual([0]);
  });

  it("drop points that are off the map", () => {
    const { map, grid } = mapWithLonLat();
    const { edits, skipped } = editsFromFile({ marsh: { cells: [[10, 10, 1]] } }, map, grid);
    expect(edits.size).toBe(0);
    expect(skipped).toBe(1);
  });
});

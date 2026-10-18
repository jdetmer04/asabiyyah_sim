/**
 * Near East map (milestone 6's second box): the pipeline's Nile layers are
 * in place, and the "Egypt unifies easily" target is scored on it. The target's
 * pass rate is reported by `npm run batch -- --map near_east` (docs/STATUS.md),
 * not asserted here: at the default config Egypt rarely unifies.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cellAt, createGrid, vertexPosition } from "../sim/grid";
import { init } from "../sim/index";
import { RunRecorder, SAMPLE_EVERY, regions, scoreRun } from "../sim/validation";
import { parseChmap } from "../ui/mapFile";

const buf = readFileSync(new URL("../public/maps/near_east.chmap", import.meta.url));
const map = parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const grid = createGrid(map.width, map.height);

/** Lat of a cell touching a vertex (vertices have no lon/lat of their own). */
function vertexLat(v: number): number {
  const [x, y] = vertexPosition(grid, v);
  const c = cellAt(grid, x, y - 0.01);
  return c >= 0 ? map.lat![c] : NaN;
}

describe("near_east map: the Nile", () => {
  it("has a wind-flagged main stem from the southern edge to the sea", () => {
    const wind = map.wind!;
    const flagged = [...wind.keys()].filter((v) => wind[v]);
    expect(flagged.length).toBeGreaterThan(100);
    // Follow the stem from its southernmost on-map vertex to its end.
    let v = flagged.reduce((a, b) => (vertexLat(b) < vertexLat(a) ? b : a));
    let steps = 0;
    while (map.vertexDown[v] >= 0 && steps++ < 10_000) v = map.vertexDown[v];
    expect(vertexLat(v)).toBeGreaterThan(31); // reached the Mediterranean
    expect(map.vertexFlow[v]).toBeGreaterThan(2500);
  });

  it("has the First Cataract on the main stem near Aswan", () => {
    const marks = [...map.cataract!.keys()].filter((v) => map.cataract![v]);
    expect(marks.length).toBe(1);
    expect(map.wind![marks[0]]).toBe(1);
    expect(Math.abs(vertexLat(marks[0]) - 24.09)).toBeLessThan(0.2);
  });

  it("scores the Egypt target on this map", { timeout: 120_000 }, () => {
    expect(regions(map).egyptCells).toBeGreaterThan(100);
    const sim = init(map, {}, 1);
    const rec = new RunRecorder(map, grid);
    while (sim.year < 500) {
      sim.step(SAMPLE_EVERY);
      rec.sample(sim);
    }
    const names = scoreRun(1, sim, rec, map).targets.map((t) => t.name);
    expect(names).toContain("Egypt unifies easily");
  });
});

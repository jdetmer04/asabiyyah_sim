/**
 * Near East map (milestone 6's second box): the pipeline's Nile layers are
 * in place, and the "Egypt unifies easily" target is scored on it. The target's
 * pass rate is reported by `npm run batch -- --map near_east` (docs/STATUS.md),
 * not asserted here: at the default config Egypt rarely unifies.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { defaultConfig } from "../sim/config";
import { cellAt, createGrid, vertexPosition } from "../sim/grid";
import { buildMoveGraph } from "../sim/rules/movement";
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

describe("culture seeds", () => {
  // A seed on a sea or lake cell spreads nowhere (the Urmia-basin seed sat in the lake until Oct 20, 2026).
  it.each(["near_east", "mesopotamia"])("every seed on the %s grid is on land", (name) => {
    const b = readFileSync(new URL(`../public/maps/${name}.chmap`, import.meta.url));
    const m = parseChmap(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    const g = createGrid(m.width, m.height);
    const onSea = (m.cultureSeeds ?? []).filter((s) => {
      const c = cellAt(g, s.x, s.y);
      return c >= 0 && !m.land[c];
    });
    expect(onSea.map((s) => s.name)).toEqual([]);
  });
});

describe("near_east map: the Nile", () => {
  it("carries the Nile from the First Cataract to the sea", () => {
    const marks = [...map.cataract!.keys()].filter((v) => map.cataract![v]);
    expect(marks.length).toBe(1);
    expect(Math.abs(vertexLat(marks[0]) - 24.09)).toBeLessThan(0.2);
    let v = marks[0];
    let steps = 0;
    while (map.vertexDown[v] >= 0 && steps++ < 10_000) v = map.vertexDown[v];
    expect(vertexLat(v)).toBeGreaterThan(31); // reached the Mediterranean
    expect(map.vertexFlow[v]).toBeGreaterThan(2500);
  });

  it("sails up the Nile on the north wind but tows up the Tigris", () => {
    const g = buildMoveGraph(map, grid, defaultConfig);
    const factors = (lonMin: number, lonMax: number, latMin: number, latMax: number) => {
      const out: number[] = [];
      for (let v = 0; v < g.down.length; v++) {
        if (g.down[v] < 0 || map.vertexFlow[v] < 1000) continue;
        const [x, y] = vertexPosition(grid, v);
        const c = cellAt(grid, x, y - 0.01);
        if (c < 0 || map.lon![c] < lonMin || map.lon![c] > lonMax || map.lat![c] < latMin || map.lat![c] > latMax) continue;
        out.push(g.upCost[v] / g.downCost[v]);
      }
      return out.sort((a, b) => a - b)[out.length >> 1];
    };
    expect(factors(30, 33.5, 24.2, 30)).toBeLessThan(1.6); // Nile valley: median link
    expect(factors(43.5, 46.5, 31, 34)).toBeGreaterThan(3); // Tigris/Euphrates below Samarra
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

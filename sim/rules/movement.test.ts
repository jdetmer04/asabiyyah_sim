import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { createGrid, vertexCount, vertexPosition } from "../grid";
import { makeTestMap } from "../testMap";
import { buildMoveGraph, computeCrossCost } from "./movement";

describe("movement costs", () => {
  it("marsh adds marshCrossCost times the mean marsh fraction of the two cells", () => {
    const map = makeTestMap(20, 12, 1);
    const grid = createGrid(map.width, map.height);
    const cfg = { ...defaultConfig, marshCrossCost: 4 };
    const dry = computeCrossCost(map, grid, cfg);
    map.marsh = new Float32Array(grid.cellCount);
    const i = 3 * map.width + 4;
    const j = grid.neighbors[i * 6 + 0];
    map.marsh[i] = 1;
    map.marsh[j] = 0.5;
    const wet = computeCrossCost(map, grid, cfg);
    expect(wet[i * 3 + 0] - dry[i * 3 + 0]).toBeCloseTo(4 * 0.75, 5);
    // An edge from the marsh cell to a dry neighbor costs half the full marsh.
    const k = grid.neighbors[i * 6 + 3];
    const e = grid.edgeOf[i * 6 + 3];
    expect(map.marsh[k]).toBe(0);
    expect(wet[e] - dry[e]).toBeCloseTo(2, 5);
  });

  it("a cataract cuts the river travel network at its vertex", () => {
    const map = makeTestMap(20, 30, 1);
    const grid = createGrid(map.width, map.height);
    const cfg = { ...defaultConfig, riverNavMinFlow: 0.5 };
    const open = buildMoveGraph(map, grid, cfg);
    const v = open.down.findIndex((d) => d >= 0);
    expect(v).toBeGreaterThanOrEqual(0);
    map.cataract = new Uint8Array(vertexCount(map.width, map.height));
    map.cataract[v] = 1;
    const cut = buildMoveGraph(map, grid, cfg);
    expect(cut.down[v]).toBe(-1);
    let same = 0;
    for (let u = 0; u < open.down.length; u++) if (u !== v && open.down[u] === cut.down[u]) same++;
    expect(same).toBe(open.down.length - 1);
  });

  it("a prevailing wind blowing upstream makes upstream travel as cheap as downstream", () => {
    // 80 km hexes: the river course (COURSE_KM) is then a single link.
    const map = { ...makeTestMap(20, 30, 1), hexKm: 80 };
    const grid = createGrid(map.width, map.height);
    const cfg = { ...defaultConfig, riverNavMinFlow: 0.5, riverUpstreamFactor: 4, windAssistRef: 3 };
    const calm = buildMoveGraph(map, grid, cfg);
    const v = calm.down.findIndex((d) => d >= 0);
    expect(calm.upCost[v]).toBeCloseTo(4 * calm.downCost[v], 6);
    // Wind along the link's upstream direction, at 3 m/s, then at 1.5 m/s, then reversed.
    const [ax, ay] = vertexPosition(grid, v);
    const [bx, by] = vertexPosition(grid, calm.down[v]);
    const len = Math.hypot(ax - bx, ay - by);
    const blow = (speed: number) => {
      map.windX = new Float32Array(grid.cellCount).fill((speed * (ax - bx)) / len);
      map.windY = new Float32Array(grid.cellCount).fill((speed * (ay - by)) / len);
      const g = buildMoveGraph(map, grid, cfg);
      return g.upCost[v] / g.downCost[v];
    };
    expect(blow(3)).toBeCloseTo(1, 5);
    expect(blow(1.5)).toBeCloseTo(2.5, 5);
    expect(blow(-3)).toBeCloseTo(4, 5); // wind behind the current: towing
  });

  it("terrain costs scale with hex size, river crossings and boarding don't", () => {
    const map = makeTestMap(20, 12, 1);
    const grid = createGrid(map.width, map.height);
    const g10 = buildMoveGraph(map, grid, defaultConfig);
    const g15 = buildMoveGraph({ ...map, hexKm: 15 }, grid, defaultConfig);
    const e = g10.riverCost.findIndex((c) => c > 0);
    expect(e).toBeGreaterThanOrEqual(0);
    expect(g15.landCost[e]).toBeCloseTo(1.5 * g10.landCost[e], 5);
    expect(g15.riverCost[e]).toBe(g10.riverCost[e]);
    expect(g15.boardCost).toBe(g10.boardCost);
  });
});

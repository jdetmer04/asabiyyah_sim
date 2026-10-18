import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config";
import { createGrid, vertexCount } from "../grid";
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

  it("the wind flag sets the upstream cost factor on flagged river links", () => {
    const map = makeTestMap(20, 30, 1);
    const grid = createGrid(map.width, map.height);
    const cfg = { ...defaultConfig, riverNavMinFlow: 0.5, riverUpstreamFactor: 2, windUpstreamFactor: 1 };
    const plain = buildMoveGraph(map, grid, cfg);
    const v = plain.down.findIndex((d) => d >= 0);
    expect(plain.upCost[v]).toBeCloseTo(2 * plain.downCost[v], 6);
    map.wind = new Uint8Array(vertexCount(map.width, map.height));
    map.wind[v] = map.wind[plain.down[v]] = 1;
    const windy = buildMoveGraph(map, grid, cfg);
    expect(windy.upCost[v]).toBeCloseTo(windy.downCost[v], 6);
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

import { describe, expect, it } from "vitest";
import { defaultConfig, type SimConfig } from "../config";
import { cellCenter, createGrid } from "../grid";
import { createContext } from "../index";
import { makeTestMap } from "../testMap";
import { culture, cultureDistance, frontierStrength } from "./culture";

/** Flat, all-land, farmable world with two culture seeds at the west and east ends of the middle row. */
function setup(config: Partial<SimConfig> = {}) {
  const map = makeTestMap(30, 11, 1);
  map.elevation.fill(0);
  map.slope.fill(0);
  map.land.fill(1);
  map.rainfall.fill(600);
  map.riverFlow.fill(0);
  map.vertexDown.fill(-1);
  const grid = createGrid(map.width, map.height);
  const row = 5;
  const west = row * map.width + 2;
  const east = row * map.width + 27;
  const [wx, wy] = cellCenter(grid, west);
  const [ex, ey] = cellCenter(grid, east);
  map.cultureSeeds = [
    { culture: [0.5, 0, 0], x: wx, y: wy },
    { culture: [-0.5, 0, 0], x: ex, y: ey },
  ];
  const cfg = { ...defaultConfig, ...config };
  const ctx = createContext(map, cfg, 1);
  return { map, grid, ctx, cfg, west, east, row };
}

describe("culture", () => {
  it("spreads seed cultures over the land, blending only near the middle", () => {
    const { ctx, west, east, map, row } = setup();
    const C = ctx.state.culture;
    expect(C[0][west]).toBeCloseTo(0.5, 3);
    expect(C[0][east]).toBeCloseTo(-0.5, 3);
    const mid = row * map.width + 15;
    expect(Math.abs(C[0][mid])).toBeLessThan(0.3); // blended border
    expect(C[0][row * map.width + 6]).toBeGreaterThan(0.45); // well inside the west's region
  });

  it("frontier strength: 0 inside, f_min across a same-culture border, 1 between peoples", () => {
    const { ctx, map, grid, cfg, west, east } = setup({ cultureFrontierMin: 0.3, cultureFrontierDist: 0.6 });
    const { owner } = ctx.state;
    const Y = ctx.statics.Ymax;
    const C = ctx.state.culture;
    owner.fill(1);
    expect(frontierStrength(map, grid, Y, owner, C, cfg, west)).toBe(0);
    // A rival next door, same culture.
    const nb = grid.neighbors[west * 6];
    owner[nb] = 2;
    expect(frontierStrength(map, grid, Y, owner, C, cfg, west)).toBeCloseTo(0.3 + 0.7 * (cultureDistance(C, west, nb) / 0.6), 5);
    // A rival of the other culture next door.
    const nbE = grid.neighbors[east * 6 + 3];
    owner[nbE] = 2;
    for (let c = 0; c < 3; c++) C[c][nbE] = C[c][west];
    expect(frontierStrength(map, grid, Y, owner, C, cfg, east)).toBe(1);
    // Old rule: any rival is a full frontier.
    expect(frontierStrength(map, grid, Y, owner, C, { ...cfg, cultureFrontier: false }, west)).toBe(1);
  });

  it("outer frontier: herders on unfarmed land count, and livelihood adds distance", () => {
    const { ctx, map, grid, cfg, west } = setup({ cultureFrontierMin: 0.3, cultureFrontierDist: 0.6 });
    const { owner } = ctx.state;
    const Y = ctx.statics.Ymax.slice();
    const C = ctx.state.culture;
    const n = owner.length;
    owner.fill(1);
    // An unclaimed, unfarmed neighbour of the west's culture.
    const nb = grid.neighbors[west * 6];
    owner[nb] = 0;
    Y[nb] = 0;
    for (let c = 0; c < 3; c++) C[c][nb] = C[c][west];
    const P = new Float32Array(n).fill(100);
    const H = new Float32Array(n);
    P[nb] = 0;
    const on = { ...cfg, outerFrontier: true, livelihoodDistance: 0.6 };
    // Empty desert: no frontier, with or without the outer frontier.
    expect(frontierStrength(map, grid, Y, owner, C, on, west, { P, H })).toBe(0);
    // Herders there: a full frontier (all-herder vs all-farmer, livelihood distance = d_ref).
    H[nb] = 50;
    expect(frontierStrength(map, grid, Y, owner, C, on, west, { P, H })).toBe(1);
    // Switched off: as before.
    expect(frontierStrength(map, grid, Y, owner, C, { ...on, outerFrontier: false }, west, { P, H })).toBe(0);
  });

  it("contact pulls neighbours together, and a state pulls its lands toward the capital", () => {
    const { ctx, cfg, map, row } = setup({ cultureDrift: 0, cultureAssimilation: 0 });
    const C = ctx.state.culture;
    const mid = row * map.width + 15;
    const spread = () => Math.abs(C[0][mid - 2] - C[0][mid + 2]);
    const before = spread();
    for (let k = 0; k < 40; k++) culture(ctx, cfg);
    expect(spread()).toBeLessThan(before);

    const cap = row * map.width + 2;
    ctx.state.polities.push({ id: 1, center: cap, birthYear: 0, parentId: 0, deathYear: null, power: 0 });
    ctx.state.owner.fill(1);
    const far = row * map.width + 27;
    const gap = cultureDistance(C, cap, far);
    culture(ctx, { ...cfg, cultureContact: 0, cultureAssimilation: 0.01 });
    expect(cultureDistance(C, cap, far)).toBeCloseTo(gap * (1 - 0.01 * cfg.fieldInterval), 4);
  });
});

import { describe, expect, it } from "vitest";
import { defaultConfig, type SimConfig } from "../config";
import { cellCenter, createGrid } from "../grid";
import { createContext } from "../index";
import { makeTestMap } from "../testMap";
import { projectFields } from "./power";

/**
 * Projection on a hand-built world: flat land, one north-south river edge
 * chain down the middle, a polity at the center west of the river.
 */
function setup(config: Partial<SimConfig> = {}) {
  const map = makeTestMap(31, 21, 1);
  map.elevation.fill(0);
  map.slope.fill(0);
  map.land.fill(1);
  const grid = createGrid(map.width, map.height);
  const cfg = { ...defaultConfig, ...config };
  const ctx = createContext(map, cfg, 1);
  ctx.state.polities.push({ id: 1, center: 0, birthYear: 0, parentId: 0, deathYear: null, power: 1000 });
  ctx.state.nextPolityId = 2;
  return { map, grid, ctx, cfg };
}

/** A pair of cells straddling a river edge in the middle row, and the polity center 3 cells west. */
function riverPair(map: ReturnType<typeof makeTestMap>, grid: ReturnType<typeof createGrid>) {
  const row = Math.floor(map.height / 2);
  for (let col = 0; col < map.width - 1; col++) {
    const i = row * map.width + col;
    if (map.riverFlow[i * 3] > 0) return { west: i, east: i + 1, center: i - 3 };
  }
  throw new Error("no river in middle row");
}

describe("Rule 3 projection", () => {
  it("crossing a river costs less when the polity holds both banks", () => {
    const { map, grid, ctx, cfg } = setup({ riverCrossKm: 80, riverCrossFlowRef: 1 });
    const { west, east, center } = riverPair(map, grid);
    ctx.state.polities[0].center = center;
    const owner = ctx.state.owner;
    for (let i = center; i <= west; i++) owner[i] = 1;
    // A cell one step past the far bank, owned by the polity in the second case.
    const beyond = east + 1;

    owner[east] = 0;
    projectFields(ctx, cfg);
    const contested = ctx.scratch.bestPi[east];

    owner[east] = 1;
    owner[beyond] = 1;
    projectFields(ctx, cfg);
    const held = ctx.state.proj[east];

    expect(held).toBeGreaterThan(contested * 2);
  });

  it("projects farther along a navigable river than across land", () => {
    const { map, grid, ctx, cfg } = setup({ riverNavMinFlow: 1, riverNavFlowRef: 1, riverBoardKm: 5 });
    // Center on the river bank in the top rows; compare a far-downstream bank cell with an equally far off-river cell.
    let top = -1;
    for (let i = 2 * map.width; i < 3 * map.width; i++) if (map.riverFlow[i * 3] > 0) top = i;
    expect(top).toBeGreaterThanOrEqual(0);
    ctx.state.polities[0].center = top;
    ctx.state.owner[top] = 1;
    let bank = -1;
    const lastRow = map.height - 6;
    for (let i = lastRow * map.width; i < (lastRow + 1) * map.width; i++) if (map.riverFlow[i * 3] > 0) bank = i;
    const [tx, ty] = cellCenter(grid, top);
    const [bx, by] = cellCenter(grid, bank);
    const dist = Math.hypot(bx - tx, by - ty);
    // Off-river cell at the same straight-line distance, to the west.
    let off = -1;
    let bestErr = Infinity;
    for (let i = 0; i < grid.cellCount; i++) {
      const [x, y] = cellCenter(grid, i);
      if (x > tx - 4) continue;
      const err = Math.abs(Math.hypot(x - tx, y - ty) - dist);
      if (err < bestErr) [off, bestErr] = [i, err];
    }
    // bestPi is only recorded for cells adjacent to the polity, so give the
    // polity the cell's west neighbor as well and read Pi there.
    const piAt = (cell: number) => {
      const nb = grid.neighbors[cell * 6 + 3]; // west neighbor
      ctx.state.owner.fill(0);
      ctx.state.owner[top] = 1;
      ctx.state.owner[nb] = 1;
      projectFields(ctx, cfg);
      return ctx.scratch.bestPi[cell];
    };
    expect(piAt(bank)).toBeGreaterThan(piAt(off) * 2);
  });
});

describe("projection distances", () => {
  it("are close to Euclidean on flat land (12-neighbour moves)", () => {
    const { map, grid, ctx, cfg } = setup({ riverCrossKm: 0, riverNavMinFlow: 1e9 });
    const center = Math.floor(map.height / 2) * map.width + Math.floor(map.width / 2);
    ctx.state.polities[0].center = center;
    ctx.state.polities[0].power = 1e9;
    ctx.state.owner.fill(1);
    projectFields(ctx, cfg);
    const [cx, cy] = cellCenter(grid, center);
    const ratios: number[] = [];
    for (let i = 0; i < grid.cellCount; i++) {
      const [x, y] = cellCenter(grid, i);
      const euclid = Math.hypot(x - cx, y - cy);
      if (euclid < 7.5 || euclid > 8.5) continue;
      const dist = -(cfg.adminReachKm / 10) * Math.log(ctx.state.proj[i] / 1e9);
      ratios.push(dist / euclid);
    }
    expect(ratios.length).toBeGreaterThan(20);
    const spread = Math.max(...ratios) / Math.min(...ratios);
    // A 6-neighbour hex metric gives ~15% spread at this radius; 12 neighbours keep it under ~6%.
    expect(spread).toBeLessThan(1.06);
  });
});

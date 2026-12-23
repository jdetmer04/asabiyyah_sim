import { cellCenter, createGrid, edgeCorners, vertexCount, vertexId, vertexPosition } from "./grid";
import type { WorldMap } from "./map";
import { Rng } from "./rng";

/**
 * A small synthetic map for tests and for the viewer until the real
 * pipeline exists: a valley with a river down the middle, hills on both
 * sides, rain increasing northward, and a sea strip along the south edge.
 */
export function makeTestMap(width = 64, height = 48, seed = 1): WorldMap {
  const grid = createGrid(width, height);
  const rng = new Rng(seed);
  const n = grid.cellCount;
  const elevation = new Float32Array(n);
  const rainfall = new Float32Array(n);
  const slope = new Float32Array(n);
  const land = new Uint8Array(n);
  const riverFlow = new Float32Array(n * 3);

  const riverCol = (row: number) => width / 2 + Math.sin(row / 6) * 4;

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const i = row * width + col;
      const dist = Math.abs(col - riverCol(row));
      elevation[i] = 20 + dist * dist * 2 + rng.next() * 30;
      rainfall[i] = 100 + 400 * (1 - row / height);
      land[i] = row < height - 3 ? 1 : 0;
    }
  }

  // Slope: max elevation difference to any neighbor, per 10 km.
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbors[i * 6 + d];
      if (j >= 0) s = Math.max(s, Math.abs(elevation[i] - elevation[j]) / 10_000);
    }
    slope[i] = s;
  }

  // River: every edge between a cell west of the river line and one east of
  // it, so the river is one connected chain of edges. Flow grows southward.
  const westOfRiver = (cell: number) => {
    const [x, y] = cellCenter(grid, cell);
    return x < riverCol(y / (Math.sqrt(3) / 2));
  };
  for (let i = 0; i < n; i++) {
    for (let d = 0; d < 3; d++) {
      const j = grid.neighbors[i * 6 + d];
      if (j < 0 || !land[i] || !land[j] || westOfRiver(i) === westOfRiver(j)) continue;
      riverFlow[i * 3 + d] = 1 + (Math.floor(i / width) / height) * 9;
    }
  }

  // Vertex network: each river edge links its two corner vertices, flowing south.
  const nv = vertexCount(width, height);
  const vertexFlow = new Float32Array(nv);
  const vertexDown = new Int32Array(nv).fill(-1);
  for (let e = 0; e < riverFlow.length; e++) {
    if (riverFlow[e] <= 0) continue;
    const cell = Math.floor(e / 3);
    const [ka, kb] = edgeCorners(e % 3);
    let up = vertexId(grid, cell, ka);
    let down = vertexId(grid, cell, kb);
    if (vertexPosition(grid, up)[1] > vertexPosition(grid, down)[1]) [up, down] = [down, up];
    vertexDown[up] = down;
    vertexFlow[up] = riverFlow[e];
  }

  return { width, height, hexKm: 10, elevation, rainfall, slope, land, riverFlow, vertexFlow, vertexDown };
}

/**
 * Settings for tests that need states soon on the small test map, whose thin land makes kings of few
 * towns: kings found states directly, as before `towns` (Dec 22), from a small, fast-growing population.
 */
export const FOUNDED_BY_KINGS = { towns: false, initialPopFraction: 0.1, growthRate: 0.02 };

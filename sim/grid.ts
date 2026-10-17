/**
 * Hex grid in "odd-r" offset layout: pointy-top hexes, odd rows shifted right
 * by half a hex. Cell index = row * width + col. The grid does not wrap.
 *
 * Directions, clockwise from east:
 *   0 E, 1 NE, 2 NW, 3 W, 4 SW, 5 SE      opposite(d) = (d + 3) % 6
 *
 * Edges: each cell stores its E, NE and NW edges (directions 0-2), so
 * edge id = cell * 3 + d. Its W, SW and SE edges belong to the neighbor
 * on the other side. Use `edgeOf` to look up the shared edge id.
 */

export const DIRS = 6;

// [dCol, dRow] per direction, for even and odd rows.
const EVEN_ROW: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1],
];
const ODD_ROW: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1],
];

export interface HexGrid {
  readonly width: number;
  readonly height: number;
  readonly cellCount: number;
  /** Number of edge slots (cellCount * 3); slots on the map boundary may be unused. */
  readonly edgeCount: number;
  /** neighbors[cell * 6 + d] = neighbor cell index, or -1 off the map. */
  readonly neighbors: Int32Array;
  /** edgeOf[cell * 6 + d] = shared edge id, or -1 off the map. */
  readonly edgeOf: Int32Array;
}

export function opposite(d: number): number {
  return (d + 3) % 6;
}

export function createGrid(width: number, height: number): HexGrid {
  const cellCount = width * height;
  const neighbors = new Int32Array(cellCount * DIRS).fill(-1);
  const edgeOf = new Int32Array(cellCount * DIRS).fill(-1);

  for (let row = 0; row < height; row++) {
    const offsets = row & 1 ? ODD_ROW : EVEN_ROW;
    for (let col = 0; col < width; col++) {
      const cell = row * width + col;
      for (let d = 0; d < DIRS; d++) {
        const [dc, dr] = offsets[d];
        const c = col + dc;
        const r = row + dr;
        if (c < 0 || c >= width || r < 0 || r >= height) continue;
        const n = r * width + c;
        neighbors[cell * DIRS + d] = n;
        edgeOf[cell * DIRS + d] = d < 3 ? cell * 3 + d : n * 3 + (d - 3);
      }
    }
  }

  return { width, height, cellCount, edgeCount: cellCount * 3, neighbors, edgeOf };
}

/** Center of a cell in hex-width units (useful for rendering and distances). */
export function cellCenter(grid: HexGrid, cell: number): [number, number] {
  const row = Math.floor(cell / grid.width);
  const col = cell - row * grid.width;
  const x = col + (row & 1 ? 0.5 : 0);
  const y = row * (Math.sqrt(3) / 2);
  return [x, y];
}

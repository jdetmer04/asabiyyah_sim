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

// Geometry, in hex-width units with y pointing down (row 0 = north).
// Corner k sits at angle 60k - 30 degrees from the center:
//   0 upper-right, 1 lower-right, 2 bottom, 3 lower-left, 4 upper-left, 5 top.

/** Center-to-corner distance for a hex of width 1. */
export const HEX_RADIUS = 1 / Math.sqrt(3);

/** Offset of corner k from the cell center. */
export function cornerOffset(k: number): [number, number] {
  const a = ((60 * k - 30) * Math.PI) / 180;
  return [HEX_RADIUS * Math.cos(a), HEX_RADIUS * Math.sin(a)];
}

/** The two corners (k, k') bounding the edge in direction d. */
export function edgeCorners(d: number): [number, number] {
  return [(6 - d) % 6, (7 - d) % 6];
}

/** Cell containing world point (x, y), or -1 off the map. */
export function cellAt(grid: HexGrid, x: number, y: number): number {
  // Odd-r offset -> axial (q, r) for pointy-top hexes of width 1.
  const fr = y / (Math.sqrt(3) / 2);
  const fq = x - fr / 2;
  // Cube rounding.
  const fs = -fq - fr;
  let q = Math.round(fq);
  let r = Math.round(fr);
  const s = Math.round(fs);
  const dq = Math.abs(q - fq);
  const dr = Math.abs(r - fr);
  const ds = Math.abs(s - fs);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  const row = r;
  const col = q + (row - (row & 1)) / 2;
  if (col < 0 || col >= grid.width || row < 0 || row >= grid.height) return -1;
  return (row * grid.width + col) | 0; // | 0 normalizes -0 from Math.round
}

// Vertices (hex corners): every corner is the top (type 0) or bottom (type 1)
// corner of exactly one cell, possibly just off the map. Ids index a grid
// padded by one cell on each side. Must match tools/pipeline/grid.py.
//   vertex id = ((row + 1) * (width + 2) + (col + 1)) * 2 + type

/** Corner k -> [direction of the owning cell, or -1 for this cell; vertex type]. */
const CORNER_OWNER: ReadonlyArray<readonly [number, number]> = [
  [1, 1], [5, 0], [-1, 1], [4, 0], [2, 1], [-1, 0],
];

export function vertexCount(width: number, height: number): number {
  return (width + 2) * (height + 2) * 2;
}

/** Vertex id of corner k of a cell. */
export function vertexId(grid: HexGrid, cell: number, k: number): number {
  let row = Math.floor(cell / grid.width);
  let col = cell - row * grid.width;
  const [d, type] = CORNER_OWNER[k];
  if (d >= 0) {
    const [dc, dr] = (row & 1 ? ODD_ROW : EVEN_ROW)[d];
    col += dc;
    row += dr;
  }
  return ((row + 1) * (grid.width + 2) + (col + 1)) * 2 + type;
}

/** World position of a vertex. */
export function vertexPosition(grid: HexGrid, vertex: number): [number, number] {
  const type = vertex & 1;
  const padded = vertex >> 1;
  const row = Math.floor(padded / (grid.width + 2)) - 1;
  const col = (padded % (grid.width + 2)) - 1;
  const x = col + (row & 1 ? 0.5 : 0);
  const y = row * (Math.sqrt(3) / 2) + (type ? HEX_RADIUS : -HEX_RADIUS);
  return [x, y];
}

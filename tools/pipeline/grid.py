"""Hex grid geometry, mirroring sim/grid.ts exactly.

Odd-r offset layout: pointy-top hexes, odd rows shifted right by half a hex.
Directions clockwise from east: 0 E, 1 NE, 2 NW, 3 W, 4 SW, 5 SE.
Each cell owns its E, NE, NW edges: edge id = cell * 3 + d.

Geometry is in hex-width units with y pointing down (row 0 = north).
Corner k sits at angle 60k - 30 degrees: 0 upper-right, 1 lower-right,
2 bottom, 3 lower-left, 4 upper-left, 5 top.

Vertices (hex corners): every corner is the top (type 0) or bottom (type 1)
corner of exactly one cell, possibly just off the map. Vertex ids index a
grid padded by one cell on each side:
    vertex id = ((row + 1) * (width + 2) + (col + 1)) * 2 + type
"""

import math

import numpy as np

EVEN_ROW = [(1, 0), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1)]
ODD_ROW = [(1, 0), (1, -1), (0, -1), (-1, 0), (0, 1), (1, 1)]
ROW_H = math.sqrt(3) / 2
HEX_RADIUS = 1 / math.sqrt(3)

# Corner k -> (direction of the owning cell, or None for this cell; vertex type).
CORNER_OWNER = {5: (None, 0), 2: (None, 1), 0: (1, 1), 1: (5, 0), 3: (4, 0), 4: (2, 1)}


def neighbor_table(width: int, height: int) -> np.ndarray:
    """(cells, 6) int32 array of neighbor indices, -1 off the map."""
    out = np.full((width * height, 6), -1, dtype=np.int32)
    for row in range(height):
        offsets = ODD_ROW if row & 1 else EVEN_ROW
        for col in range(width):
            cell = row * width + col
            for d, (dc, dr) in enumerate(offsets):
                c, r = col + dc, row + dr
                if 0 <= c < width and 0 <= r < height:
                    out[cell, d] = r * width + c
    return out


def cell_centers(width: int, height: int) -> tuple[np.ndarray, np.ndarray]:
    """Cell centers in hex-width units, matching cellCenter() in sim/grid.ts."""
    rows, cols = np.divmod(np.arange(width * height), width)
    x = cols + np.where(rows & 1, 0.5, 0.0)
    y = rows * ROW_H
    return x, y


def corner_offset(k: int) -> tuple[float, float]:
    a = math.radians(60 * k - 30)
    return HEX_RADIUS * math.cos(a), HEX_RADIUS * math.sin(a)


def edge_corners(d: int) -> tuple[int, int]:
    """The two corners bounding the edge in direction d."""
    return (6 - d) % 6, (7 - d) % 6


def cell_at(width: int, height: int, x: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Vectorized cellAt(): cell index containing each point, or -1 off the map."""
    fr = y / ROW_H
    fq = x - fr / 2
    fs = -fq - fr
    q = np.round(fq)
    r = np.round(fr)
    s = np.round(fs)
    dq, dr, ds = np.abs(q - fq), np.abs(r - fr), np.abs(s - fs)
    fix_q = (dq > dr) & (dq > ds)
    fix_r = ~fix_q & (dr > ds)
    q = np.where(fix_q, -r - s, q)
    r = np.where(fix_r, -q - s, r)
    row = r.astype(np.int64)
    col = q.astype(np.int64) + (row - (row & 1)) // 2
    ok = (col >= 0) & (col < width) & (row >= 0) & (row < height)
    return np.where(ok, row * width + col, -1)


def vertex_count(width: int, height: int) -> int:
    return (width + 2) * (height + 2) * 2


def vertex_id(width: int, col: int, row: int, k: int) -> int:
    """Vertex id of corner k of cell (col, row). The cell may be off the map."""
    d, vtype = CORNER_OWNER[k]
    if d is not None:
        dc, dr = (ODD_ROW if row & 1 else EVEN_ROW)[d]
        col, row = col + dc, row + dr
    return ((row + 1) * (width + 2) + (col + 1)) * 2 + vtype


def vertex_position(width: int, vid: int) -> tuple[float, float]:
    """World position of a vertex, in hex-width units."""
    cell, vtype = divmod(vid, 2)
    row, col = divmod(cell, width + 2)
    row, col = row - 1, col - 1
    x = col + (0.5 if row & 1 else 0.0)
    y = row * ROW_H + (HEX_RADIUS if vtype else -HEX_RADIUS)
    return x, y

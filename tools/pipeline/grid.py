"""Hex grid geometry, mirroring sim/grid.ts exactly.

Odd-r offset layout: pointy-top hexes, odd rows shifted right by half a hex.
Directions clockwise from east: 0 E, 1 NE, 2 NW, 3 W, 4 SW, 5 SE.
Each cell owns its E, NE, NW edges: edge id = cell * 3 + d.
"""

import math

import numpy as np

EVEN_ROW = [(1, 0), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1)]
ODD_ROW = [(1, 0), (1, -1), (0, -1), (-1, 0), (0, 1), (1, 1)]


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
    y = rows * (math.sqrt(3) / 2)
    return x, y

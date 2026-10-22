"""River guide lines: hand-specified courses burned into the routing elevation.

Each guide is a polyline of [lon, lat] waypoints. It is turned into a chain of
hexes, and those hexes get a channel cut `depth` meters below the terrain that
falls strictly along the line. A guide may set its own `burnDepth` (m), for
courses through mountains where a neighbouring valley's lowest pixel is far
below the river's (the upper Euphrates beside the Tigris basin). Routing (rivers.py) then follows the guide;
upstream and downstream of it, rivers follow the terrain as usual.
"""

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from .frame import Frame
from .grid import ROW_H, cell_at

DEFAULT_GUIDES = Path(__file__).resolve().parent / "corrections" / "ancient_rivers.json"
# A metre of fall per hex keeps the channel strictly downhill on flat ground.
FALL_PER_HEX = 1.0


@dataclass
class Guide:
    name: str
    lonlat: list[tuple[float, float]]
    depth: float | None = None  # m; None = the build's --burn-depth


def load_guides(path: Path) -> list[Guide]:
    data = json.loads(path.read_text())
    return [Guide(g["name"], [(p[0], p[1]) for p in g["points"]], g.get("burnDepth")) for g in data["guides"]]


def guide_cells(frame: Frame, guide: Guide) -> list[int]:
    """Full-grid cells along the guide, in order, without repeats."""
    lon, lat = zip(*guide.lonlat)
    x, y = frame.lonlat_to_inner_hex(list(lon), list(lat))
    x = x + frame.pad
    y = y + frame.pad * ROW_H
    cells: list[int] = []
    for i in range(len(x) - 1):
        # Sample every 0.1 hex so consecutive cells are always neighbors.
        n = max(2, int(np.ceil(np.hypot(x[i + 1] - x[i], y[i + 1] - y[i]) / 0.1)))
        t = np.linspace(0, 1, n, endpoint=i == len(x) - 2)
        hits = cell_at(frame.full_width, frame.full_height, x[i] + t * (x[i + 1] - x[i]), y[i] + t * (y[i + 1] - y[i]))
        for c in hits:
            if c >= 0 and (not cells or cells[-1] != c):
                cells.append(int(c))
    return cells


def burn(route_elev: np.ndarray, land: np.ndarray, cells: list[int], depth: float) -> None:
    """Cut a strictly descending channel along `cells` (in place). Sea cells are skipped."""
    level = np.inf
    for c in cells:
        if not land[c]:
            continue
        level = min(level - FALL_PER_HEX, route_elev[c] - depth)
        route_elev[c] = min(route_elev[c], level)

"""Cataract marks: river vertices where the travel network is cut (rapids).

Each mark is a [lon, lat] point snapped to an inner-grid vertex: a point
within SNAP_EXACT hex widths of a corner marks that corner (the app's paint
tool writes exact corner positions); otherwise it snaps to the corner with
the most flow within one hex width, i.e. onto the main river nearby. A mark
with "off": true removes a cataract at its vertex (applied after the others).
"""

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from .grid import vertex_position

DEFAULT_CATARACTS = Path(__file__).resolve().parent / "corrections" / "cataracts.json"
SNAP_EXACT = 0.1
SNAP_RADIUS = 1.0


@dataclass
class Cataract:
    name: str
    lon: float
    lat: float
    off: bool = False


def parse_cataracts(data: dict) -> list[Cataract]:
    return [Cataract(c.get("name", ""), float(c["lon"]), float(c["lat"]), bool(c.get("off", False))) for c in data.get("cataracts", [])]


def load_cataracts(path: Path) -> list[Cataract]:
    return parse_cataracts(json.loads(path.read_text()))


def vertex_positions(width: int, n_vert: int) -> tuple[np.ndarray, np.ndarray]:
    xy = np.array([vertex_position(width, v) for v in range(n_vert)])
    return xy[:, 0], xy[:, 1]


def snap_vertex(vx: np.ndarray, vy: np.ndarray, vertex_flow: np.ndarray, x: float, y: float) -> int:
    """Vertex id for a point in inner hex units, or -1 if no vertex is within SNAP_RADIUS."""
    d = np.hypot(vx - x, vy - y)
    nearest = int(np.argmin(d))
    if d[nearest] <= SNAP_EXACT:
        return nearest
    near = np.flatnonzero(d <= SNAP_RADIUS)
    if near.size == 0:
        return -1
    # Most flow; ties (e.g. all zero) go to the nearest.
    return int(near[np.lexsort((d[near], -vertex_flow[near]))[0]])


def cataract_layer(
    marks: list[Cataract], mx: np.ndarray, my: np.ndarray, vx: np.ndarray, vy: np.ndarray, vertex_flow: np.ndarray
) -> np.ndarray:
    """Per-vertex uint8 (1 = cataract). mx, my: the marks in inner hex units; vx, vy: vertex positions."""
    out = np.zeros(vertex_flow.size, dtype=np.uint8)
    for off_pass in (False, True):
        for m, x, y in zip(marks, mx, my):
            if m.off != off_pass:
                continue
            v = snap_vertex(vx, vy, vertex_flow, float(x), float(y))
            if v >= 0:
                out[v] = 0 if m.off else 1
    return out

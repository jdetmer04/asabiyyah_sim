"""Marsh layer: per-cell marsh fraction, 0 (dry) to 1 (open reed marsh).

Polygons give each low cell inside them a value by elevation: `levels` is a
list of [maxElevation, value]; a cell takes the largest value whose
maxElevation it is at or below (so the lowest ground is the wettest). Cells
(painted in the app) then set exact values. Sea cells are always 0.
"""

import json
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from .coast import inside

DEFAULT_MARSH = Path(__file__).resolve().parent / "corrections" / "ancient_marsh.json"


@dataclass
class MarshPolygon:
    name: str
    levels: list[tuple[float, float]]  # (max elevation m, marsh value)
    lonlat: np.ndarray  # (n, 2)


@dataclass
class MarshCorrections:
    polygons: list[MarshPolygon] = field(default_factory=list)
    cells: list[tuple[float, float, float]] = field(default_factory=list)  # (lon, lat, value)


def parse_marsh(data: dict) -> MarshCorrections:
    polys = [
        MarshPolygon(p["name"], [(float(e), float(v)) for e, v in p["levels"]], np.array(p["points"], dtype=float))
        for p in data.get("polygons", [])
    ]
    cells = [(float(c[0]), float(c[1]), float(c[2])) for c in data.get("cells", [])]
    return MarshCorrections(polys, cells)


def load_marsh(path: Path) -> MarshCorrections:
    return parse_marsh(json.loads(path.read_text()))


def marsh_from_polygons(
    polys: list[MarshPolygon], lon: np.ndarray, lat: np.ndarray, elevation: np.ndarray, land: np.ndarray
) -> np.ndarray:
    """Marsh fraction per cell from polygons (float32, 0 outside every polygon and on sea)."""
    marsh = np.zeros(lon.shape, dtype=np.float32)
    for p in polys:
        hit = land & inside(p.lonlat, lon, lat)
        for max_elev, value in p.levels:
            sel = hit & (elevation <= max_elev)
            marsh[sel] = np.maximum(marsh[sel], value)
    return marsh

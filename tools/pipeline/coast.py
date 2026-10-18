"""Coastline corrections: polygons where low ground becomes sea."""

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

DEFAULT_COAST = Path(__file__).resolve().parent / "corrections" / "ancient_coast.json"


@dataclass
class SeaPolygon:
    name: str
    max_elevation: float
    lonlat: np.ndarray  # (n, 2)


def load_coast(path: Path) -> list[SeaPolygon]:
    data = json.loads(path.read_text())
    return [SeaPolygon(p["name"], p["maxElevation"], np.array(p["points"], dtype=float)) for p in data["polygons"]]


def inside(poly: np.ndarray, lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    """Even-odd ray casting, vectorized over points."""
    result = np.zeros(lon.shape, dtype=bool)
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        crosses = (y1 > lat) != (y2 > lat)
        with np.errstate(divide="ignore", invalid="ignore"):
            x_at = x1 + (lat - y1) * (x2 - x1) / (y2 - y1)
        result ^= crosses & (lon < x_at)
    return result


def apply_coast(polys: list[SeaPolygon], lon: np.ndarray, lat: np.ndarray, elevation: np.ndarray, land: np.ndarray) -> int:
    """Turn matching land cells to sea in place; returns how many changed."""
    changed = 0
    for p in polys:
        hit = land & inside(p.lonlat, lon, lat) & (elevation <= p.max_elevation)
        land[hit] = False
        changed += int(hit.sum())
    return changed

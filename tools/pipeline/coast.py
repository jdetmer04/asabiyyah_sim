"""Coastline corrections: polygons where low ground becomes sea."""

import json
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import numpy as np

DEFAULT_COAST = Path(__file__).resolve().parent / "corrections" / "ancient_coast.json"


@dataclass
class SeaPolygon:
    name: str
    max_elevation: float
    lonlat: np.ndarray  # (n, 2)
    water_level: float | None = None  # lakes: see apply_coast


def load_coast(path: Path) -> list[SeaPolygon]:
    data = json.loads(path.read_text())
    return [
        SeaPolygon(p["name"], p.get("maxElevation", -np.inf), np.array(p["points"], dtype=float), p.get("waterLevel"))
        for p in data["polygons"]
    ]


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


def apply_coast(
    polys: list[SeaPolygon],
    lon: np.ndarray,
    lat: np.ndarray,
    elevation: np.ndarray,
    land: np.ndarray,
    share_below: Callable[[float], np.ndarray] | None = None,
) -> int:
    """Turn matching land cells to sea in place; returns how many changed.

    A cell matches if its mean elevation is at or below max_elevation. A polygon
    with a water_level instead takes the cells that are mostly at or below it
    (`share_below`: level -> share of each cell): a lake shore under a mountain
    has a high mean and is still mostly water.
    """
    changed = 0
    for p in polys:
        if p.water_level is None:
            low = elevation <= p.max_elevation
        else:
            assert share_below is not None, f"{p.name} has a water level: pass share_below"
            low = share_below(p.water_level) > 0.5
        hit = land & inside(p.lonlat, lon, lat) & low
        land[hit] = False
        changed += int(hit.sum())
    return changed

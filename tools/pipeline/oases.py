"""Oasis layer: per-cell share of the hex watered by springs or groundwater, 0 to 1.

corrections/oases.json lists oases as points with an area (km^2) of
spring-fed farmland. Each oasis fills the land hexes nearest its point, one
after another, until its area is placed (a hex holds at most its own area),
so the layer means the same thing at any hex size. The sim treats that share
of a hex as fully irrigated whatever the rain or rivers (Rule 1).
"""

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

DEFAULT_OASES = Path(__file__).resolve().parent / "corrections" / "oases.json"
KM_PER_DEG = 111.2


@dataclass
class Oasis:
    name: str
    lon: float
    lat: float
    area_km2: float


def parse_oases(data: dict) -> list[Oasis]:
    return [Oasis(o["name"], float(o["lon"]), float(o["lat"]), float(o["areaKm2"])) for o in data.get("oases", [])]


def load_oases(path: Path) -> list[Oasis]:
    return parse_oases(json.loads(path.read_text()))


def oasis_layer(
    oases: list[Oasis], lon: np.ndarray, lat: np.ndarray, land: np.ndarray, hex_km: float, on_map: np.ndarray | None = None
) -> tuple[np.ndarray, list[str]]:
    """Oasis share per cell (float32) and one report line per oasis. `on_map` marks the cells that will be kept (the report counts only those)."""
    share = np.zeros(lon.shape, dtype=np.float32)
    hex_area = np.sqrt(3) / 2 * hex_km**2
    max_km = 3 * hex_km  # an oasis whose point is further than this from land is off the map
    lines = []
    for o in oases:
        d = np.hypot((lon - o.lon) * np.cos(np.radians(o.lat)), lat - o.lat) * KM_PER_DEG
        d = np.where(land, d, np.inf)
        left = o.area_km2 / hex_area  # in hex-equivalents
        cells = 0
        kept = 0
        for c in np.argsort(d, kind="stable"):
            if left <= 1e-9 or not np.isfinite(d[c]) or (cells == 0 and d[c] > max_km):
                break
            add = min(left, 1.0 - float(share[c]))
            if add <= 0:
                continue
            share[c] += add
            left -= add
            cells += 1
            kept += int(on_map is None or on_map[c])
        lines.append(f"  oasis {o.name}: {o.area_km2:g} km2 over {kept} hexes" if kept else f"  oasis {o.name}: off the map")
    return share, lines

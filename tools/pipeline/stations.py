"""Rainfall corrected toward station normals.

WorldClim is interpolated from stations, and where stations are few it can be
far off: in the southern Zagros it reads 0.2-0.6 of the station normals
(Yasuj 236 mm vs 817, Koohrang ~300 vs ~1,400), and in some dry basins
1.3-2x too high (Semnan, Qom, Yazd, Konya). corrections/rain_stations.json
lists station normals (mm/yr). For each station the ratio station / WorldClim
(mean over fine pixels within STATION_RADIUS_KM) gives a log correction;
ratios within DEADBAND of 1 count as 1, so stations that agree anchor the
field instead of adding noise. The correction at a hex is a weighted mean of
the stations' log corrections, with weight

    w(d) = exp(-(d / SIGMA)^2 / 2) / (1 + (d / EPS)^2)

(the second factor makes the nearest station dominate near it), plus a prior
weight PRIOR_WEIGHT on "no correction", so far from any station (beyond
~50 km) the hex keeps WorldClim's value. The field multiplies hex rainfall,
so WorldClim's pattern within a region (ridges wetter than valleys) stays.
"""

import json
import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from rasterio.warp import transform

from .frame import Frame
from .sample import FineGrid

DEFAULT_STATIONS = Path(__file__).resolve().parent / "corrections" / "rain_stations.json"
SIGMA_KM = 60.0
EPS_KM = 15.0
PRIOR_WEIGHT = 0.05
DEADBAND = 1.15
MAX_RATIO = 4.0
STATION_RADIUS_KM = 3.0


@dataclass
class Station:
    name: str
    lon: float
    lat: float
    mm: float


def parse_stations(data: dict) -> list[Station]:
    return [Station(s["name"], float(s["lon"]), float(s["lat"]), float(s["mm"])) for s in data.get("stations", [])]


def load_stations(path: Path) -> list[Station]:
    return parse_stations(json.loads(path.read_text()))


def station_logs(stations: list[Station], sampled: np.ndarray) -> np.ndarray:
    """Log correction per station from its normal and the sampled WorldClim value; 0 inside the deadband or where either is missing."""
    logs = np.zeros(len(stations))
    for k, (s, v) in enumerate(zip(stations, sampled)):
        if not np.isfinite(v) or v <= 0 or s.mm <= 0:
            continue
        r = math.log(s.mm / v)
        if abs(r) < math.log(DEADBAND):
            continue
        logs[k] = max(-math.log(MAX_RATIO), min(math.log(MAX_RATIO), r))
    return logs


def correction_field(px: np.ndarray, py: np.ndarray, sx: np.ndarray, sy: np.ndarray, logs: np.ndarray) -> np.ndarray:
    """Multiplicative correction at points (px, py) from stations at (sx, sy) (all in km)."""
    num = np.zeros(px.shape)
    den = np.full(px.shape, PRIOR_WEIGHT)
    for x, y, g in zip(sx, sy, logs):
        d = np.hypot(px - x, py - y)
        w = np.exp(-0.5 * (d / SIGMA_KM) ** 2) / (1 + (d / EPS_KM) ** 2)
        num += w * g
        den += w
    return np.exp(num / den)


def sample_stations(stations: list[Station], frame: Frame, fine: FineGrid, rain_f: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Projected station positions (km) and the mean fine-grid rainfall within STATION_RADIUS_KM of each."""
    mx, my = transform("EPSG:4326", frame.crs, [s.lon for s in stations], [s.lat for s in stations])
    mx, my = np.asarray(mx), np.asarray(my)
    r = max(1, round(STATION_RADIUS_KM * 1000 / fine.res))
    out = np.full(len(stations), np.nan)
    for k, (x, y) in enumerate(zip(mx, my)):
        col = int((x - fine.transform.c) / fine.res)
        row = int((fine.transform.f - y) / fine.res)
        if not (0 <= row < fine.height and 0 <= col < fine.width):
            continue
        win = rain_f[max(0, row - r) : row + r + 1, max(0, col - r) : col + r + 1]
        if np.isfinite(win).any():
            out[k] = float(np.nanmean(win))
    return mx / 1000, my / 1000, out


def rain_correction(stations: list[Station], frame: Frame, fine: FineGrid, rain_f: np.ndarray, cx_m: np.ndarray, cy_m: np.ndarray):
    """Per-hex multiplicative correction (cells at projected cx_m, cy_m) and one report line per station on the grid."""
    sx, sy, sampled = sample_stations(stations, frame, fine, rain_f)
    logs = station_logs(stations, sampled)
    field = correction_field(cx_m / 1000, cy_m / 1000, sx, sy, logs)
    lines = []
    for s, v, g in zip(stations, sampled, logs):
        if np.isfinite(v):
            lines.append(f"  station {s.name}: {s.mm:.0f} mm vs WorldClim {v:.0f}, correction x{math.exp(g):.2f}")
    return field, lines

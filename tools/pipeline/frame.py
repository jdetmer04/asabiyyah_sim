"""Placing the hex grid on the Earth.

The grid is laid out flat in a Lambert azimuthal equal-area projection
centered on the box, so hexes have (nearly) the same size and shape across
the box. For river routing the grid is padded on every side, so rivers whose
headwaters lie outside the box still carry their upstream flow into it.
"""

import math
from dataclasses import dataclass

import numpy as np
from rasterio.crs import CRS
from rasterio.warp import transform

from .boxes import Box
from .grid import ROW_H

KM_PER_DEG_LAT = 111.0


@dataclass(frozen=True)
class Frame:
    box: Box
    width: int  # inner grid (what the app gets)
    height: int
    pad: int  # extra cells on each side for hydrology; even, so row parity is kept
    hex_m: float

    @property
    def full_width(self) -> int:
        return self.width + 2 * self.pad

    @property
    def full_height(self) -> int:
        return self.height + 2 * self.pad

    @property
    def lat0(self) -> float:
        return (self.box.lat_min + self.box.lat_max) / 2

    @property
    def lon0(self) -> float:
        return (self.box.lon_min + self.box.lon_max) / 2

    @property
    def crs(self) -> CRS:
        return CRS.from_proj4(f"+proj=laea +lat_0={self.lat0} +lon_0={self.lon0} +datum=WGS84 +units=m +no_defs")

    @property
    def proj4(self) -> str:
        return self.crs.to_proj4()

    # Full-grid hex coordinates of the projection center (middle of the inner grid).
    @property
    def x_mid(self) -> float:
        return self.pad + (self.width - 1) / 2 + 0.25

    @property
    def y_mid(self) -> float:
        return (self.pad + (self.height - 1) / 2) * ROW_H

    def hex_to_m(self, x: np.ndarray, y: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Full-grid hex coordinates -> projected meters (north up)."""
        return (x - self.x_mid) * self.hex_m, (self.y_mid - y) * self.hex_m

    def m_to_hex(self, mx: np.ndarray, my: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        return mx / self.hex_m + self.x_mid, self.y_mid - my / self.hex_m

    def lonlat_to_inner_hex(self, lon: list[float], lat: list[float]) -> tuple[np.ndarray, np.ndarray]:
        mx, my = transform("EPSG:4326", self.crs, lon, lat)
        x, y = self.m_to_hex(np.asarray(mx), np.asarray(my))
        return x - self.pad, y - self.pad * ROW_H

    def hex_to_lonlat(self, x: np.ndarray, y: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        mx, my = self.hex_to_m(x, y)
        lon, lat = transform(self.crs, "EPSG:4326", mx.tolist(), my.tolist())
        return np.asarray(lon), np.asarray(lat)


def make_frame(box: Box, pad_km: float = 350.0) -> Frame:
    mid_lat = math.radians((box.lat_min + box.lat_max) / 2)
    width_km = (box.lon_max - box.lon_min) * KM_PER_DEG_LAT * math.cos(mid_lat)
    height_km = (box.lat_max - box.lat_min) * KM_PER_DEG_LAT
    width = round(width_km / box.hex_km)
    height = round(height_km / (box.hex_km * ROW_H))
    pad = math.ceil(pad_km / box.hex_km / 2) * 2
    return Frame(box, width, height, pad, box.hex_km * 1000)

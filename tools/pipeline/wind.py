"""Prevailing near-surface wind per hex, for the sim's river-sailing rule.

Source: NCEP/NCAR Reanalysis 1, long-term monthly means of u and v (east and
north components, m/s) at sigma 0.995 (~40 m above ground), 2.5 degree grid
(NOAA PSL). The annual mean *vector* of the 12 months is the prevailing wind:
a steady wind keeps its full speed, a wind that turns with the seasons
averages down. That is what matters for sailing: the Etesian north wind over
Egypt is ~3.5 m/s nearly every month; Iraq's north-westerly Shamal averages
~1.2 m/s.

The vector is bilinearly interpolated to each cell center in lon/lat, then
rotated into the hex grid's frame (x right, y down), since grid "up" leans
away from north off the projection's central meridian.
"""

from pathlib import Path

import numpy as np
import rasterio

from .frame import Frame
from .grid import ROW_H

U_FILE = "uwnd.mon.ltm.nc"
V_FILE = "vwnd.mon.ltm.nc"


def annual_mean(path: Path, var: str) -> tuple[np.ndarray, rasterio.Affine]:
    """Mean of the 12 monthly bands; returns (lat x lon grid, transform)."""
    with rasterio.open(f"netcdf:{path}:{var}") as src:
        if src.count != 12:
            raise ValueError(f"expected 12 monthly bands in {path}, found {src.count}")
        return src.read().astype(np.float64).mean(axis=0), src.transform


def bilinear(grid: np.ndarray, tf: rasterio.Affine, lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    """Sample a global lat/lon grid (pixel centers on tf) at points; longitude wraps."""
    nrow, ncol = grid.shape
    col = ((np.asarray(lon) % 360) - (tf.c + tf.a / 2)) / tf.a
    row = (np.asarray(lat) - (tf.f + tf.e / 2)) / tf.e
    c0 = np.floor(col).astype(int)
    r0 = np.clip(np.floor(row).astype(int), 0, nrow - 2)
    fc = col - c0
    fr = np.clip(row - r0, 0, 1)
    c1 = (c0 + 1) % ncol
    c0 = c0 % ncol
    top = grid[r0, c0] * (1 - fc) + grid[r0, c1] * fc
    bot = grid[r0 + 1, c0] * (1 - fc) + grid[r0 + 1, c1] * fc
    return top * (1 - fr) + bot * fr


def to_grid_frame(
    frame: Frame, lon: np.ndarray, lat: np.ndarray, u: np.ndarray, v: np.ndarray, x: np.ndarray, y: np.ndarray
) -> tuple[np.ndarray, np.ndarray]:
    """Rotate (east, north) vectors at inner-grid positions (x, y) into grid (x right, y down)."""
    d = 0.01
    ex, ey = frame.lonlat_to_inner_hex(list(np.asarray(lon) + d), list(lat))
    nx, ny = frame.lonlat_to_inner_hex(list(lon), list(np.asarray(lat) + d))
    east = np.stack([ex - x, ey - y])
    north = np.stack([nx - x, ny - y])
    east /= np.hypot(*east)
    north /= np.hypot(*north)
    gx = u * east[0] + v * north[0]
    gy = u * east[1] + v * north[1]
    return gx.astype(np.float32), gy.astype(np.float32)


def wind_layer(raw: Path, frame: Frame, lon: np.ndarray, lat: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Per inner cell: prevailing wind (m/s, the direction it blows toward) in grid coordinates."""
    u, tf = annual_mean(raw / U_FILE, "uwnd")
    v, _ = annual_mean(raw / V_FILE, "vwnd")
    cu = bilinear(u, tf, lon, lat)
    cv = bilinear(v, tf, lon, lat)
    rows, cols = np.divmod(np.arange(frame.width * frame.height), frame.width)
    x = cols + 0.5 * (rows & 1)
    y = rows * ROW_H
    return to_grid_frame(frame, lon, lat, cu, cv, x, y)

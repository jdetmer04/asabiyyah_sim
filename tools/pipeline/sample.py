"""Sample source rasters onto the hex grid.

Rasters are first warped onto a fine projected grid (about 8 pixels per hex
width), then every fine pixel is assigned to the hex containing its center
and averaged. Averaging over the hex beats point-sampling the hex center,
which would be noisy at 1-2 km source resolution.
"""

import zipfile
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject

from .frame import Frame
from .grid import ROW_H, cell_at, neighbor_table

FINE_PER_HEX = 8
# Slope is measured at one fixed resolution for every box, so slope-based sim
# parameters transfer between hex sizes (at hex/8 the 15 km grid read ~12% flatter
# than the 10 km grid on the same ground). 1.25 km = the 10 km box's fine grid.
SLOPE_RES_M = 1250.0


@dataclass
class FineGrid:
    transform: rasterio.Affine
    width: int
    height: int
    res: float
    cell: np.ndarray  # full-grid cell index of each fine pixel, -1 outside


def make_fine_grid(frame: Frame, res: float | None = None) -> FineGrid:
    res = res or frame.hex_m / FINE_PER_HEX
    # Cover the full grid plus one hex of margin.
    x0, y0 = frame.hex_to_m(np.array(-1.0), np.array(-1.0))
    x1, y1 = frame.hex_to_m(np.array(frame.full_width + 1.0), np.array((frame.full_height + 1) * ROW_H))
    width = int(np.ceil((x1 - x0) / res))
    height = int(np.ceil((y0 - y1) / res))
    tf = from_origin(float(x0), float(y0), res, res)
    cols, rows = np.meshgrid(np.arange(width), np.arange(height))
    mx = tf.c + (cols + 0.5) * res
    my = tf.f - (rows + 0.5) * res
    hx, hy = frame.m_to_hex(mx, my)
    cell = cell_at(frame.full_width, frame.full_height, hx, hy).reshape(height, width)
    return FineGrid(tf, width, height, res, cell)


def warp(src_path: str, frame: Frame, fine: FineGrid) -> np.ndarray:
    """Warp band 1 of a raster onto the fine grid; nodata becomes NaN."""
    out = np.full((fine.height, fine.width), np.nan, dtype=np.float32)
    with rasterio.open(src_path) as src:
        reproject(
            source=rasterio.band(src, 1),
            destination=out,
            dst_transform=fine.transform,
            dst_crs=frame.crs,
            dst_nodata=np.nan,
            resampling=Resampling.bilinear,
        )
    return out


def monthly_rasters(zip_path: Path) -> list[str]:
    with zipfile.ZipFile(zip_path) as z:
        names = sorted(n for n in z.namelist() if n.endswith(".tif"))
    if len(names) != 12:
        raise ValueError(f"expected 12 monthly rasters in {zip_path}, found {len(names)}")
    return names


def land_pixels(zip_path: Path, frame: Frame, fine: FineGrid) -> np.ndarray:
    """Where WorldClim has data (one month is enough: all share the sea mask)."""
    return np.isfinite(warp(f"zip://{zip_path}!{monthly_rasters(zip_path)[0]}", frame, fine))


def annual_rainfall(zip_path: Path, frame: Frame, fine: FineGrid) -> np.ndarray:
    """Sum the 12 WorldClim monthly precipitation rasters (mm/yr). NaN = sea."""
    names = monthly_rasters(zip_path)
    total = np.zeros((fine.height, fine.width), dtype=np.float32)
    for name in names:
        total += warp(f"zip://{zip_path}!{name}", frame, fine)
    return total


def monthly_hex_means(zip_path: Path, frame: Frame, fine: FineGrid, n_cells: int) -> np.ndarray:
    """(12, n_cells) hex means of the 12 monthly rasters in a WorldClim zip (NaN where a hex has no data)."""
    return np.stack([hex_mean(fine, warp(f"zip://{zip_path}!{name}", frame, fine), n_cells) for name in monthly_rasters(zip_path)])


def hex_mean(fine: FineGrid, values: np.ndarray, n_cells: int, mask: np.ndarray | None = None) -> np.ndarray:
    """Mean of fine pixels per hex over pixels where `mask` holds (default: finite values)."""
    ok = (fine.cell >= 0) & np.isfinite(values)
    if mask is not None:
        ok &= mask
    idx = fine.cell[ok]
    sums = np.bincount(idx, weights=values[ok].astype(np.float64), minlength=n_cells)
    counts = np.bincount(idx, minlength=n_cells)
    return np.where(counts > 0, sums / np.maximum(counts, 1), np.nan)


def fill_from_neighbors(values: np.ndarray, where: np.ndarray, width: int, height: int) -> np.ndarray:
    """`values` with NaNs at `where` replaced by the mean of their neighbours', ring by ring (NaN if nothing is connected)."""
    out = values.astype(np.float64, copy=True)
    todo = np.flatnonzero(where & ~np.isfinite(out))
    if todo.size == 0:
        return out
    nb = neighbor_table(width, height)
    while todo.size:
        near = np.where(nb[todo] >= 0, out[nb[todo]], np.nan)
        have = np.isfinite(near)
        n = have.sum(axis=1)
        if not n.any():
            break
        out[todo[n > 0]] = np.where(have, near, 0.0).sum(axis=1)[n > 0] / n[n > 0]
        todo = todo[n == 0]
    return out


def hex_fraction(fine: FineGrid, flag: np.ndarray, n_cells: int) -> np.ndarray:
    inside = fine.cell >= 0
    idx = fine.cell[inside]
    hits = np.bincount(idx, weights=flag[inside].astype(np.float64), minlength=n_cells)
    counts = np.bincount(idx, minlength=n_cells)
    return hits / np.maximum(counts, 1)


def slope_magnitude(elev: np.ndarray, res: float) -> np.ndarray:
    """Rise over run per fine pixel."""
    gy, gx = np.gradient(np.nan_to_num(elev, nan=0.0), res)
    return np.hypot(gx, gy).astype(np.float32)


def hex_percentile_low(fine: FineGrid, values: np.ndarray, n_cells: int, q: float) -> np.ndarray:
    """Per-hex q-th percentile of fine pixels (q in 0..100); NaN where a hex has none."""
    ok = (fine.cell >= 0) & np.isfinite(values)
    idx = fine.cell[ok]
    vals = values[ok]
    order = np.lexsort((vals, idx))
    idx, vals = idx[order], vals[order]
    starts = np.searchsorted(idx, np.arange(n_cells))
    ends = np.searchsorted(idx, np.arange(n_cells), side="right")
    counts = ends - starts
    pick = starts + np.floor((counts - 1) * q / 100).astype(np.int64)
    out = np.full(n_cells, np.nan)
    has = counts > 0
    out[has] = vals[pick[has]]
    return out


# A hex's floodplain: ground flatter than FLOODPLAIN_SLOPE (rise over run at
# SLOPE_RES_M) and less than FLOODPLAIN_RISE_M above the hex's floor, the low
# ground (FLOOR_PERCENTILE of its elevations) a river or canal runs on. On the
# Nile this gives ~7,500 km2 of valley and ~22,600 km2 of delta; between 10 and
# 30 m and slopes of 0.003 and 0.005 the valley only moves by ~15% either way.
FLOODPLAIN_SLOPE = 0.003
FLOODPLAIN_RISE_M = 15.0
FLOOR_PERCENTILE = 10.0


def floodplain_layer(fine: FineGrid, elev: np.ndarray, slope: np.ndarray, n_cells: int, mask: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Per hex: its floor (m) and the share of its land that is floodplain; NaN where a hex has no land pixels."""
    floor = hex_percentile_low(fine, np.where(mask, elev, np.nan), n_cells, FLOOR_PERCENTILE)
    above = elev - np.where(fine.cell >= 0, floor[np.maximum(fine.cell, 0)], np.nan)
    flat = ((slope < FLOODPLAIN_SLOPE) & (above < FLOODPLAIN_RISE_M)).astype(np.float64)
    return floor, hex_mean(fine, flat, n_cells, mask & np.isfinite(above))

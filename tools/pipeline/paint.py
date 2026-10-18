"""Edits painted in the app (ui/paint.ts, "Export"), read back by build_map.

The paint tool exports one JSON file. Each top-level section uses the same
schema as the corresponding corrections file, and is applied after it:

    {
      "coast":      {"cells": [[lon, lat, 1 or 0], ...]},          1 = land, 0 = sea
      "marsh":      {"cells": [[lon, lat, value], ...]},           0..1, see marsh.py
      "rainfall":   {"cells": [[lon, lat, mm], ...]},              annual rain set to mm
      "riverEdges": {"edges": [[lonA, latA, lonB, latB, flow], ...]},   m^3/s; 0 = no river
      "cataracts":  {"cataracts": [{"name": ..., "lon": ..., "lat": ..., "off": false}]}
    }

Every value is absolute (not a change), so applying a file twice, or to a map
already built with it, changes nothing. build_map copies the applied file into
the .chmap header ("paint"), and the app starts its edits from there, so a new
export keeps the old edits. Cells are given by their center's lon/lat and snap
to the hex containing that point, so a file painted on one box applies
(approximately) to another.
Coast, marsh and rainfall act before routing, so they reroute rivers; river
edges and cataracts act on the routed result.
"""

import json
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from .coast import inside
from .frame import Frame
from .grid import ROW_H, cell_at, edge_corners, neighbor_table, vertex_id

DEFAULT_PAINT = Path(__file__).resolve().parent / "corrections" / "paint.json"


def load_paint(path: Path) -> dict:
    return json.loads(path.read_text())


def cells_at(frame: Frame, lonlat: list[tuple[float, float]], full: bool) -> np.ndarray:
    """Cell index containing each [lon, lat] point (-1 off the grid), on the full or inner grid."""
    if not lonlat:
        return np.zeros(0, dtype=np.int64)
    lon, lat = zip(*lonlat)
    x, y = frame.lonlat_to_inner_hex(list(lon), list(lat))
    if full:
        return cell_at(frame.full_width, frame.full_height, x + frame.pad, y + frame.pad * ROW_H)
    return cell_at(frame.width, frame.height, x, y)


def apply_land_cells(frame: Frame, cells: list, land: np.ndarray) -> int:
    """Set land (1) or sea (0) on full-grid cells, in place; returns how many changed."""
    ids = cells_at(frame, [(c[0], c[1]) for c in cells], full=True)
    changed = 0
    for cell, c in zip(ids, cells):
        if cell >= 0 and bool(land[cell]) != bool(c[2]):
            land[cell] = bool(c[2])
            changed += 1
    return changed


@dataclass
class RainPolygon:
    name: str
    add_mm: float
    scale: float
    lonlat: np.ndarray


@dataclass
class RainCorrections:
    polygons: list[RainPolygon] = field(default_factory=list)
    cells: list[tuple[float, float, float]] = field(default_factory=list)  # (lon, lat, mm): absolute


def parse_rainfall(data: dict) -> RainCorrections:
    polys = [
        RainPolygon(p["name"], float(p.get("addMm", 0.0)), float(p.get("scale", 1.0)), np.array(p["points"], dtype=float))
        for p in data.get("polygons", [])
    ]
    return RainCorrections(polys, [(float(c[0]), float(c[1]), float(c[2])) for c in data.get("cells", [])])


def apply_rainfall(
    frame: Frame, corr: RainCorrections, lon: np.ndarray, lat: np.ndarray, rainfall: np.ndarray, land: np.ndarray
) -> int:
    """Correct full-grid rainfall in place: rain * scale + addMm inside polygons, then cells set to mm; >= 0 on land."""
    touched = np.zeros(rainfall.shape, dtype=bool)
    for p in corr.polygons:
        hit = land & inside(p.lonlat, lon, lat)
        rainfall[hit] = rainfall[hit] * p.scale + p.add_mm
        touched |= hit
    ids = cells_at(frame, [(c[0], c[1]) for c in corr.cells], full=True)
    for cell, c in zip(ids, corr.cells):
        if cell >= 0 and land[cell]:
            rainfall[cell] = c[2]
            touched[cell] = True
    np.maximum(rainfall, 0.0, out=rainfall, where=land)
    return int(touched.sum())


def apply_river_edges(
    frame: Frame, edges: list, edge_flow: np.ndarray, vertex_down: np.ndarray
) -> int:
    """Set the flow of inner-grid edges between two cells (given by center lon/lat), in place.

    Flow 0 removes the river: its edge stops being a river and the travel
    network link along it (if any) is cut. A painted-on river is a barrier and
    irrigates, but is not part of the travel network (that comes from routing).
    """
    if not edges:
        return 0
    w, h = frame.width, frame.height
    a_ids = cells_at(frame, [(e[0], e[1]) for e in edges], full=False)
    b_ids = cells_at(frame, [(e[2], e[3]) for e in edges], full=False)
    nb = neighbor_table(w, h)
    done = 0
    for a, b, e in zip(a_ids, b_ids, edges):
        if a < 0 or b < 0:
            continue
        dirs = np.flatnonzero(nb[a] == b)
        if dirs.size == 0:
            continue  # not neighbors on this grid
        d = int(dirs[0])
        owner, od = (int(a), d) if d < 3 else (int(b), d - 3)
        flow = float(e[4])
        edge_flow[owner * 3 + od] = flow
        if flow <= 0:
            row, col = divmod(owner, w)
            v1, v2 = (vertex_id(w, col, row, k) for k in edge_corners(od))
            if vertex_down[v1] == v2:
                vertex_down[v1] = -1
            if vertex_down[v2] == v1:
                vertex_down[v2] = -1
        done += 1
    return done

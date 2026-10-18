"""Build a Chronicle map file from elevation and rainfall rasters.

  1. Lay a hex grid over the box in an equal-area projection (plus padding).
  2. Average elevation, rainfall and slope over each hex; land = where
     WorldClim has data, minus coastline corrections (the ancient Gulf head).
  3. Burn guide lines (ancient river courses) into the routing elevation,
     route runoff along hex vertices and threshold flow onto edges.
  4. Crop to the box, export one .chmap file, and check river placement
     against modern river towns.
"""

import argparse
import math
import time
from pathlib import Path

import numpy as np

from .boxes import BOXES
from .export import write_chmap
from .fetch import RAW
from .frame import Frame, make_frame
from .grid import ROW_H, cell_centers, corner_offset, edge_corners, neighbor_table, vertex_count
from .coast import DEFAULT_COAST, apply_coast, load_coast
from .guides import DEFAULT_GUIDES, burn, guide_cells, load_guides
from .landmarks import RIVER_CHECKS, SITES
from .rivers import RiverNetwork, route
from .sample import annual_rainfall, hex_fraction, hex_mean, hex_percentile_low, make_fine_grid, slope_magnitude, warp

REPO = Path(__file__).resolve().parents[2]
DEFAULT_ELEVATION = RAW / "ETOPO_2022_v1_60s_N90W180_surface.tif"
DEFAULT_RAINFALL = RAW / "wc2.1_2.5m_prec.zip"


def crop_cells(frame: Frame, full: np.ndarray) -> np.ndarray:
    grid = full.reshape(frame.full_height, frame.full_width)
    p = frame.pad
    return np.ascontiguousarray(grid[p : p + frame.height, p : p + frame.width]).ravel()


def crop_rivers(frame: Frame, net: RiverNetwork, min_flow: float):
    """Edge flow and vertex network on the inner grid."""
    w, h, p, fw = frame.width, frame.height, frame.pad, frame.full_width
    nb = neighbor_table(w, h)
    edge_flow = np.zeros(w * h * 3, dtype=np.float32)
    for row in range(h):
        for col in range(w):
            cell = row * w + col
            full_cell = (row + p) * fw + (col + p)
            for d in range(3):
                if nb[cell, d] >= 0:
                    f = net.edge_flow[full_cell * 3 + d]
                    edge_flow[cell * 3 + d] = f if f >= min_flow else 0.0

    n_vert = vertex_count(w, h)
    vertex_flow = np.zeros(n_vert, dtype=np.float32)
    vertex_down = np.full(n_vert, -1, dtype=np.int32)

    def to_full(vid: int) -> int:
        cell, t = divmod(vid, 2)
        r, c = divmod(cell, w + 2)
        return ((r + p) * (fw + 2) + (c + p)) * 2 + t

    def to_inner(fvid: int) -> int:
        cell, t = divmod(fvid, 2)
        r, c = divmod(cell, fw + 2)
        r, c = r - p, c - p
        if not (0 <= r <= h + 1 and 0 <= c <= w + 1):
            return -1
        return (r * (w + 2) + c) * 2 + t

    for v in range(n_vert):
        fv = to_full(v)
        vertex_flow[v] = net.vertex_flow[fv]
        d = net.vertex_down[fv]
        vertex_down[v] = to_inner(int(d)) if d >= 0 else -1
    return edge_flow, vertex_flow, vertex_down


def check_rivers(frame: Frame, edge_flow: np.ndarray) -> list[str]:
    """Distance from each check point to the nearest big river edge."""
    w, h = frame.width, frame.height
    cx, cy = cell_centers(w, h)
    mids, flows = [], []
    for e in np.flatnonzero(edge_flow > 0):
        cell, d = divmod(int(e), 3)
        (ax, ay), (bx, by) = (corner_offset(k) for k in edge_corners(d))
        mids.append((cx[cell] + (ax + bx) / 2, cy[cell] + (ay + by) / 2))
        flows.append(edge_flow[e])
    mids_a = np.array(mids)
    flows_a = np.array(flows)
    tx, ty = frame.lonlat_to_inner_hex([t[1] for t in RIVER_CHECKS], [t[2] for t in RIVER_CHECKS])
    lines = []
    for (name, _, _, river), x, y in zip(RIVER_CHECKS, tx, ty):
        if not (0 <= x < w and 0 <= y < h * ROW_H):
            continue
        # Consider only big rivers: nearest edge carrying >= 25% of the biggest flow within 3 hexes.
        dist = np.hypot(mids_a[:, 0] - x, mids_a[:, 1] - y)
        near = dist < 3
        best_flow = flows_a[near].max() if near.any() else 0
        big = near & (flows_a >= 0.25 * best_flow)
        km = dist[big].min() * frame.box.hex_km if big.any() else math.inf
        status = "ok " if km <= 1.5 * frame.box.hex_km else "FAR"
        lines.append(f"  {status} {name:<12} ({river:<9}) river {km:5.1f} km away, flow {best_flow:7.0f} m3/s")
    return lines


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--box", choices=sorted(BOXES), default="mesopotamia")
    parser.add_argument("--elevation", type=Path, default=DEFAULT_ELEVATION, help="ETOPO 2022 GeoTIFF")
    parser.add_argument("--rainfall", type=Path, default=DEFAULT_RAINFALL, help="WorldClim 2.1 monthly prec zip")
    parser.add_argument("--out", type=Path, default=None, help="default: public/maps/<box>.chmap")
    parser.add_argument("--runoff-threshold", type=float, default=200.0, help="mm/yr of rain lost before any runoff")
    parser.add_argument("--runoff-coef", type=float, default=0.5, help="fraction of rain above threshold that runs off")
    parser.add_argument(
        "--route-percentile", type=float, default=0.0, help="per-hex elevation percentile used for routing (valley floors)"
    )
    parser.add_argument("--coast", type=Path, default=DEFAULT_COAST, help="coastline corrections JSON")
    parser.add_argument("--no-coast", action="store_true", help="keep the modern coastline")
    parser.add_argument("--guides", type=Path, default=DEFAULT_GUIDES, help="river guide lines JSON")
    parser.add_argument("--no-guides", action="store_true", help="route on terrain alone")
    parser.add_argument("--burn-depth", type=float, default=60.0, help="m to cut guide channels below terrain")
    parser.add_argument("--min-flow", type=float, default=15.0, help="m3/s for an edge to count as a river")
    args = parser.parse_args()

    t0 = time.time()
    box = BOXES[args.box]
    frame = make_frame(box)
    n_full = frame.full_width * frame.full_height
    print(f"{box.name}: {frame.width} x {frame.height} hexes at {box.hex_km} km (+{frame.pad} padding)")

    fine = make_fine_grid(frame)
    print(f"  fine grid {fine.width} x {fine.height} at {fine.res / 1000:.2f} km")
    elev_f = warp(str(args.elevation), frame, fine)
    rain_f = annual_rainfall(args.rainfall, frame, fine)
    land_f = np.isfinite(rain_f)

    land = hex_fraction(fine, land_f, n_full) >= 0.5
    elevation = np.nan_to_num(hex_mean(fine, elev_f, n_full))
    fx, fy = cell_centers(frame.full_width, frame.full_height)
    full_lon, full_lat = frame.hex_to_lonlat(fx, fy)
    if not args.no_coast:
        n_sea = apply_coast(load_coast(args.coast), full_lon, full_lat, elevation, land)
        print(f"  coastline correction: {n_sea} hexes to sea")
    rainfall = np.where(land, np.nan_to_num(hex_mean(fine, rain_f, n_full)), 0.0)
    slope = np.where(land, np.nan_to_num(hex_mean(fine, slope_magnitude(elev_f, fine.res), n_full, land_f)), 0.0)
    print(f"  sampled rasters ({time.time() - t0:.1f}s)")

    runoff_m = args.runoff_coef * np.maximum(0.0, rainfall - args.runoff_threshold) / 1000
    cell_area = math.sqrt(3) / 2 * frame.hex_m**2
    # Route on low ground within each hex: rivers follow valley floors, which the hex mean blurs out.
    route_elev = np.nan_to_num(hex_percentile_low(fine, elev_f, n_full, args.route_percentile))
    guides = [] if args.no_guides else load_guides(args.guides)
    for g in guides:
        cells = guide_cells(frame, g)
        burn(route_elev, land, cells, args.burn_depth)
        print(f"  burned guide {g.name}: {len(cells)} hexes")
    net = route(frame.full_width, frame.full_height, route_elev, land, runoff_m, cell_area)
    print(f"  routed rivers ({time.time() - t0:.1f}s)")

    edge_flow, vertex_flow, vertex_down = crop_rivers(frame, net, args.min_flow)
    w, h = frame.width, frame.height
    lon, lat = crop_cells(frame, full_lon), crop_cells(frame, full_lat)
    sx, sy = frame.lonlat_to_inner_hex([s[1] for s in SITES], [s[2] for s in SITES])
    landmarks = [
        {"name": name, "lon": lo, "lat": la, "x": round(float(x), 3), "y": round(float(y), 3)}
        for (name, lo, la), x, y in zip(SITES, sx, sy)
    ]

    header = {
        "name": box.name,
        "width": w,
        "height": h,
        "hexKm": box.hex_km,
        "projection": frame.proj4,
        "box": {"latMin": box.lat_min, "latMax": box.lat_max, "lonMin": box.lon_min, "lonMax": box.lon_max},
        "sources": [args.elevation.name, args.rainfall.name],
        "params": {
            "runoffThreshold": args.runoff_threshold,
            "runoffCoef": args.runoff_coef,
            "minFlow": args.min_flow,
            "routePercentile": args.route_percentile,
            "guides": None if args.no_guides else args.guides.name,
            "burnDepth": args.burn_depth,
            "coast": None if args.no_coast else args.coast.name,
        },
        "landmarks": landmarks,
    }
    arrays = {
        "elevation": crop_cells(frame, elevation).astype(np.float32),
        "rainfall": crop_cells(frame, rainfall).astype(np.float32),
        "slope": crop_cells(frame, slope).astype(np.float32),
        "land": crop_cells(frame, land).astype(np.uint8),
        "riverFlow": edge_flow,
        "vertexFlow": vertex_flow,
        "vertexDown": vertex_down,
        "lon": lon.astype(np.float32),
        "lat": lat.astype(np.float32),
    }
    out = args.out or REPO / "public" / "maps" / f"{box.name}.chmap"
    write_chmap(out, header, arrays)
    n_river = int((edge_flow > 0).sum())
    print(f"  wrote {out} ({out.stat().st_size / 1e3:.0f} KB): {int(arrays['land'].sum())} land cells, {n_river} river edges")
    print(f"  max edge flow {edge_flow.max():.0f} m3/s ({time.time() - t0:.1f}s)")
    print("River check (modern towns upstream, ancient sites in the south):")
    print("\n".join(check_rivers(frame, edge_flow)))
    land_inner = arrays["land"].astype(bool)
    for name in ("Ur", "Eridu", "Lagash"):
        _, slon, slat = next(s for s in SITES if s[0] == name)
        d = np.hypot((lon - slon) * math.cos(math.radians(slat)), lat - slat) * 111
        print(f"  {name}: nearest sea {d[~land_inner].min():.0f} km")


if __name__ == "__main__":
    main()

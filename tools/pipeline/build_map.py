"""Build a Chronicle map file from elevation and rainfall rasters.

  1. Lay a hex grid over the box in an equal-area projection (plus padding).
  2. Average elevation, rainfall and slope over each hex, and the share of it
     that is floodplain (flat, near the hex's floor); land = where
     WorldClim has data, minus coastline corrections (the ancient Gulf head,
     the Nile delta lagoons) and lakes (WorldClim has data over them).
     Rainfall is corrected toward station normals where WorldClim is far off.
     Painted edits (land/sea, rainfall) apply here; marsh and playas come from polygons,
     oases from points with an area.
  3. Burn guide lines (ancient river courses) into the routing elevation,
     route runoff plus inflows from beyond the grid (the Nile) along hex
     vertices and threshold flow onto edges. Sample the prevailing wind.
  4. Crop to the box, apply painted river edges and cataract marks, export
     one .chmap file, and check river placement against modern river towns.
"""

import argparse
import json
import math
import time
from pathlib import Path

import numpy as np

from .boxes import BOXES
from .export import write_chmap
from .fetch import RAW
from .frame import Frame, make_frame
from .grid import ROW_H, cell_centers, corner_offset, edge_corners, neighbor_table, vertex_count, vertex_position
from .climate_layers import DEFAULT_STEPPE, forest_potential, gdd5, load_steppe_edges, offmap_steppe_layer
from .cataracts import DEFAULT_CATARACTS, cataract_layer, load_cataracts, parse_cataracts, vertex_positions
from .coast import DEFAULT_COAST, apply_coast, load_coast
from .cultures import DEFAULT_CULTURES, culture_seeds
from .guides import DEFAULT_GUIDES, burn, guide_cells, load_guides
from .inflows import DEFAULT_INFLOWS, load_inflows
from .landmarks import RIVER_CHECKS, SITES
from .marsh import DEFAULT_MARSH, load_marsh, marsh_from_polygons, parse_marsh
from .oases import DEFAULT_OASES, load_oases, oasis_layer
from .ores import DEFAULT_ORES, ore_layer
from .playa import DEFAULT_PLAYAS, playa_layer
from .paint import DEFAULT_PAINT, apply_land_cells, apply_rainfall, apply_river_edges, cells_at, load_paint, parse_rainfall
from .stations import DEFAULT_STATIONS, load_stations, rain_correction
from .runoff import runoff_mm
from .rivers import RiverNetwork, main_stem, route, spilled_basins
from .wind import U_FILE, V_FILE, wind_layer
from .sample import (
    SLOPE_RES_M,
    annual_rainfall,
    fill_from_neighbors,
    floodplain_layer,
    hex_fraction,
    hex_mean,
    hex_percentile_low,
    land_pixels,
    make_fine_grid,
    monthly_hex_means,
    slope_magnitude,
    warp,
)

REPO = Path(__file__).resolve().parents[2]
DEFAULT_ELEVATION = RAW / "ETOPO_2022_v1_60s_N90W180_surface.tif"
DEFAULT_RAINFALL = RAW / "wc2.1_2.5m_prec.zip"
DEFAULT_TEMPERATURE = RAW / "wc2.1_2.5m_tavg.zip"
# Report filled pits at least this deep (m) that spill a river: likely closed basins.
SPILL_REPORT_DEPTH = 30.0
SHORE_SITES = ("Ur", "Eridu", "Lagash", "Buto")
DEFAULT_LAKES = Path(__file__).resolve().parent / "corrections" / "lakes.json"


def crop_cells(frame: Frame, full: np.ndarray) -> np.ndarray:
    grid = full.reshape(frame.full_height, frame.full_width)
    p = frame.pad
    return np.ascontiguousarray(grid[p : p + frame.height, p : p + frame.width]).ravel()


def crop_mask(frame: Frame) -> np.ndarray:
    """Full-grid cells that crop_cells keeps."""
    mask = np.zeros((frame.full_height, frame.full_width), dtype=bool)
    p = frame.pad
    mask[p : p + frame.height, p : p + frame.width] = True
    return mask.ravel()


def inner_to_full_vertex(frame: Frame) -> np.ndarray:
    """Full-grid vertex id of every inner-grid vertex."""
    w, h, p, fw = frame.width, frame.height, frame.pad, frame.full_width
    v = np.arange(vertex_count(w, h))
    cell, t = np.divmod(v, 2)
    r, c = np.divmod(cell, w + 2)
    return ((r + p) * (fw + 2) + (c + p)) * 2 + t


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

    def to_inner(fvid: int) -> int:
        cell, t = divmod(fvid, 2)
        r, c = divmod(cell, fw + 2)
        r, c = r - p, c - p
        if not (0 <= r <= h + 1 and 0 <= c <= w + 1):
            return -1
        return (r * (w + 2) + c) * 2 + t

    full_ids = inner_to_full_vertex(frame)
    for v in range(n_vert):
        fv = int(full_ids[v])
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


def update_map_index(folder: Path, name: str, label: str) -> None:
    """Add or update this map in folder/index.json, the list the app's map switcher shows."""
    path = folder / "index.json"
    maps = json.loads(path.read_text())["maps"] if path.exists() else []
    maps = [m for m in maps if m["name"] != name] + [{"name": name, "label": label}]
    maps.sort(key=lambda m: m["name"])
    path.write_text(json.dumps({"maps": maps}, indent=2) + "\n")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--box", choices=sorted(BOXES), default="mesopotamia")
    parser.add_argument("--elevation", type=Path, default=DEFAULT_ELEVATION, help="ETOPO 2022 GeoTIFF")
    parser.add_argument("--rainfall", type=Path, default=DEFAULT_RAINFALL, help="WorldClim 2.1 monthly prec zip")
    parser.add_argument("--wind-dir", type=Path, default=RAW, help="folder with NCEP uwnd/vwnd.mon.ltm.nc")
    parser.add_argument("--out", type=Path, default=None, help="default: public/maps/<box>.chmap")
    parser.add_argument("--temperature", type=Path, default=DEFAULT_TEMPERATURE, help="WorldClim 2.1 monthly mean temperature zip")
    parser.add_argument(
        "--runoff-model", choices=["waterbalance", "linear"], default="waterbalance",
        help="waterbalance: monthly Thornthwaite-Mather balance from rain and temperature (runoff.py); linear: coef x (rain - threshold)",
    )
    parser.add_argument("--runoff-threshold", type=float, default=200.0, help="linear model: mm/yr of rain lost before any runoff")
    parser.add_argument("--runoff-coef", type=float, default=0.5, help="linear model: fraction of rain above threshold that runs off")
    parser.add_argument(
        "--route-percentile", type=float, default=0.0, help="per-hex elevation percentile used for routing (valley floors)"
    )
    parser.add_argument("--coast", type=Path, default=DEFAULT_COAST, help="coastline corrections JSON")
    parser.add_argument("--no-coast", action="store_true", help="keep the modern coastline")
    parser.add_argument("--lakes", type=Path, default=DEFAULT_LAKES, help="lake polygons JSON (turned to sea)")
    parser.add_argument("--no-lakes", action="store_true", help="keep lakes as land")
    parser.add_argument("--inflows", type=Path, default=DEFAULT_INFLOWS, help="rivers entering from beyond the grid JSON")
    parser.add_argument("--no-inflows", action="store_true", help="no inflows")
    parser.add_argument("--cultures", type=Path, default=DEFAULT_CULTURES, help="culture seeds JSON")
    parser.add_argument("--no-cultures", action="store_true", help="no culture seeds (the sim then seeds at random)")
    parser.add_argument(
        "--basin-report", action="store_true", help="list filled pits that spill a river (closed basins, but also gorges and guide ends)"
    )
    parser.add_argument("--rain-stations", type=Path, default=DEFAULT_STATIONS, help="station rainfall normals JSON")
    parser.add_argument("--no-rain-stations", action="store_true", help="keep WorldClim rainfall uncorrected")
    parser.add_argument("--guides", type=Path, default=DEFAULT_GUIDES, help="river guide lines JSON")
    parser.add_argument("--no-guides", action="store_true", help="route on terrain alone")
    parser.add_argument("--burn-depth", type=float, default=60.0, help="m to cut guide channels below terrain")
    parser.add_argument("--min-flow", type=float, default=15.0, help="m3/s for an edge to count as a river")
    parser.add_argument("--marsh", type=Path, default=DEFAULT_MARSH, help="marsh polygons JSON")
    parser.add_argument("--no-marsh", action="store_true", help="no marsh layer (all zeros)")
    parser.add_argument("--oases", type=Path, default=DEFAULT_OASES, help="spring and oasis points JSON")
    parser.add_argument("--no-oases", action="store_true", help="no oasis layer (all zeros)")
    parser.add_argument("--no-ores", action="store_true", help="no ore layer")
    parser.add_argument("--playas", type=Path, default=DEFAULT_PLAYAS, help="salt flat polygons JSON")
    parser.add_argument("--no-playas", action="store_true", help="no playa layer (all zeros)")
    parser.add_argument("--cataracts", type=Path, default=DEFAULT_CATARACTS, help="cataract marks JSON")
    parser.add_argument("--no-cataracts", action="store_true", help="no cataract marks")
    parser.add_argument("--steppe", type=Path, default=DEFAULT_STEPPE, help="steppe beyond the map edges JSON")
    parser.add_argument("--no-steppe", action="store_true", help="no off-map steppe")
    parser.add_argument("--no-climate-layers", action="store_true", help="no gdd5 or forest layers")
    parser.add_argument(
        "--paint", type=Path, default=DEFAULT_PAINT, help="edits exported by the app's paint tool (used if the file exists)"
    )
    parser.add_argument("--no-paint", action="store_true", help="ignore painted edits")
    args = parser.parse_args()
    paint = load_paint(args.paint) if not args.no_paint and args.paint.exists() else {}
    if paint:
        print(f"  painted edits from {args.paint}")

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
        n_cells = apply_land_cells(frame, json.loads(args.coast.read_text()).get("cells", []), land)
        print(f"  coastline correction: {n_sea} hexes to sea, {n_cells} set by cell")
    if not args.no_lakes:
        lakes = load_coast(args.lakes)
        with np.errstate(invalid="ignore"):
            for lake in lakes:
                n_lake = apply_coast([lake], full_lon, full_lat, elevation, land, lambda level: hex_fraction(fine, elev_f <= level, n_full))
                print(f"  lake {lake.name}: {n_lake} hexes to sea")
    if "coast" in paint:
        print(f"  painted land/sea: {apply_land_cells(frame, paint['coast'].get('cells', []), land)} hexes changed")
    # Land painted onto open sea has no rain, temperature or slope data: it takes its neighbours'.
    from_near = lambda v: fill_from_neighbors(v, land, frame.full_width, frame.full_height)
    rainfall = np.where(land, np.nan_to_num(from_near(hex_mean(fine, rain_f, n_full))), 0.0)
    if not args.no_rain_stations:
        cx_m, cy_m = frame.hex_to_m(fx, fy)
        factor, station_lines = rain_correction(load_stations(args.rain_stations), frame, fine, rain_f, cx_m, cy_m)
        rainfall *= factor
        print("\n".join(station_lines))
        print(f"  station rain correction: {int((land & (np.abs(factor - 1) > 0.05)).sum())} land hexes changed by > 5%")
    if fine.res == SLOPE_RES_M:
        elev_s, slope_grid, slope_land = elev_f, fine, land_f
    else:
        slope_grid = make_fine_grid(frame, SLOPE_RES_M)
        elev_s = warp(str(args.elevation), frame, slope_grid)
        slope_land = land_pixels(args.rainfall, frame, slope_grid)
        print(f"  slope grid {slope_grid.width} x {slope_grid.height} at {SLOPE_RES_M / 1000:.2f} km")
    slope_f = slope_magnitude(elev_s, SLOPE_RES_M)
    slope = np.where(land, np.nan_to_num(from_near(hex_mean(slope_grid, slope_f, n_full, slope_land))), 0.0)
    floor, floodplain = (np.where(land, np.nan_to_num(from_near(v)), 0.0) for v in floodplain_layer(slope_grid, elev_s, slope_f, n_full, slope_land))
    if "rainfall" in paint:
        n_rain = apply_rainfall(frame, parse_rainfall(paint["rainfall"]), full_lon, full_lat, rainfall, land)
        print(f"  painted rainfall: {n_rain} hexes set")
    marsh = np.zeros(n_full, dtype=np.float32)
    marsh_sets = ([] if args.no_marsh else [load_marsh(args.marsh)]) + ([parse_marsh(paint["marsh"])] if "marsh" in paint else [])
    for m in marsh_sets:
        marsh = np.maximum(marsh, marsh_from_polygons(m.polygons, full_lon, full_lat, elevation, land))
        for cell, c in zip(cells_at(frame, [(c[0], c[1]) for c in m.cells], full=True), m.cells):
            if cell >= 0:
                marsh[cell] = c[2]
    marsh[~land] = 0
    print(f"  marsh: {int((marsh > 0).sum())} hexes, {float(marsh.sum()):.0f} hex-equivalents")
    oasis = np.zeros(n_full, dtype=np.float32)
    if not args.no_oases:
        on_map = crop_mask(frame)
        oasis, oasis_lines = oasis_layer(load_oases(args.oases), full_lon, full_lat, land, box.hex_km, on_map)
        print("\n".join(oasis_lines))
    ore = None if args.no_ores else ore_layer(json.loads(DEFAULT_ORES.read_text())["sites"], full_lon, full_lat, land, box.hex_km)
    playa = np.zeros(n_full, dtype=np.float32) if args.no_playas else playa_layer(args.playas, full_lon, full_lat, elevation, land)
    print(f"  playa: {int((playa > 0).sum())} hexes")
    print(f"  sampled rasters ({time.time() - t0:.1f}s)")

    runoff_slope = None
    climate_layers = {}
    if args.runoff_model == "waterbalance" or not args.no_climate_layers:
        prec_m = np.nan_to_num(np.stack([from_near(m) for m in monthly_hex_means(args.rainfall, frame, fine, n_full)]))
        tavg_m = np.stack([from_near(m) for m in monthly_hex_means(args.temperature, frame, fine, n_full)])
        tavg_m = np.where(np.isfinite(tavg_m), tavg_m, np.nanmean(tavg_m, axis=1, keepdims=True))
        # Monthly rain scaled to the corrected (and painted) yearly total.
        raw = prec_m.sum(axis=0)
        prec_m *= np.where(raw > 0, rainfall / np.maximum(raw, 1e-9), 0.0)
    if not args.no_climate_layers:
        g = np.where(land, gdd5(tavg_m), 0.0)
        f = np.where(land, forest_potential(prec_m, tavg_m, full_lat, elevation), 0.0)
        climate_layers = {"gdd5": crop_cells(frame, g).astype(np.float32), "forest": crop_cells(frame, f).astype(np.float32)}
        inner = crop_mask(frame) & land
        print(f"  growing season: land GDD5 median {np.median(g[inner]):.0f}; forest: {float(f[inner].sum()):.0f} hex-equivalents on the map")
    if args.runoff_model == "waterbalance":
        r_mm, runoff_slope = runoff_mm(prec_m, tavg_m, full_lat)
        r_mm[~land] = 0
        runoff_slope[~land] = 0
        runoff_m = r_mm / 1000
        print(f"  runoff (water balance): land mean {r_mm[land].mean():.0f} mm/yr ({time.time() - t0:.1f}s)")
    else:
        runoff_m = args.runoff_coef * np.maximum(0.0, rainfall - args.runoff_threshold) / 1000
    cell_area = math.sqrt(3) / 2 * frame.hex_m**2
    # Route on low ground within each hex: rivers follow valley floors, which the hex mean blurs out.
    route_elev = np.nan_to_num(hex_percentile_low(fine, elev_f, n_full, args.route_percentile))
    guides = [] if args.no_guides else load_guides(args.guides)
    for g in guides:
        cells = guide_cells(frame, g)
        burn(route_elev, land, cells, g.depth if g.depth is not None else args.burn_depth)
        print(f"  burned guide {g.name}: {len(cells)} hexes")
    inflows, inflow_cells = [], []
    listed = [] if args.no_inflows else load_inflows(args.inflows)
    for inflow, cell in zip(listed, cells_at(frame, [(i.lon, i.lat) for i in listed], full=True)):
        if cell < 0:
            continue
        if not land[cell]:
            print(f"  inflow {inflow.name}: lands on sea, skipped")
            continue
        inflows.append(inflow)
        inflow_cells.append((int(cell), inflow.flow))
    sink_cells = []
    if not args.no_lakes:
        sinks = json.loads(args.lakes.read_text()).get("sinks", [])
        sink_cells = [int(c) for c in cells_at(frame, [(k["lon"], k["lat"]) for k in sinks], full=True) if c >= 0 and land[c]]
        print(f"  sinks: {len(sink_cells)} on the grid ({len(sinks)} listed)")
    end_cells = []
    if not args.no_lakes:
        ends = json.loads(args.lakes.read_text()).get("riverEnds", [])
        end_cells = [int(c) for c in cells_at(frame, [(k["lon"], k["lat"]) for k in ends], full=True) if c >= 0 and land[c]]
        print(f"  river ends: {len(end_cells)} on the grid ({len(ends)} listed)")
    net = route(frame.full_width, frame.full_height, route_elev, land, runoff_m, cell_area, inflow_cells, sink_cells, end_cells)
    print(f"  routed rivers ({time.time() - t0:.1f}s)")
    for v, depth, flow in spilled_basins(net, SPILL_REPORT_DEPTH, args.min_flow) if args.basin_report else []:
        vx, vy = vertex_position(frame.full_width, v)
        vlon, vlat = frame.hex_to_lonlat(np.array([vx]), np.array([vy]))
        print(f"  closed basin spills: pit near {vlon[0]:.2f}E {vlat[0]:.2f}N, {depth:.0f} m deep, {flow:.0f} m3/s")
    for inflow, v in zip(inflows, net.inflow_vertices):
        stem = main_stem(net.vertex_down, v)
        ex, ey = vertex_position(frame.full_width, stem[-1])
        elon, elat = frame.hex_to_lonlat(np.array([ex]), np.array([ey]))
        print(
            f"  inflow {inflow.name}: {inflow.flow:.0f} m3/s, main stem {len(stem)} vertices, "
            f"ends near {elon[0]:.2f}E {elat[0]:.2f}N with {net.vertex_flow[stem[-1]]:.0f} m3/s"
        )

    edge_flow, vertex_flow, vertex_down = crop_rivers(frame, net, args.min_flow)
    w, h = frame.width, frame.height
    if "riverEdges" in paint:
        listed_edges = len(paint["riverEdges"].get("edges", []))
        n_edges = apply_river_edges(frame, paint["riverEdges"].get("edges", []), edge_flow, vertex_down)
        print(f"  painted river edges: {n_edges} of {listed_edges} (the rest are off this grid, or not between neighbours at this hex size)")
    marks = ([] if args.no_cataracts else load_cataracts(args.cataracts)) + parse_cataracts(paint.get("cataracts", {}))
    vx, vy = vertex_positions(w, vertex_flow.size)
    mx, my = frame.lonlat_to_inner_hex([m.lon for m in marks], [m.lat for m in marks]) if marks else ([], [])
    cataract = cataract_layer(marks, mx, my, vx, vy, vertex_flow)
    print(f"  cataracts: {int(cataract.sum())} on the map ({len(marks)} marks)")
    lon, lat = crop_cells(frame, full_lon), crop_cells(frame, full_lat)
    wind_x, wind_y = wind_layer(args.wind_dir, frame, lon, lat)
    speed = np.hypot(wind_x, wind_y)
    print(f"  prevailing wind: mean {float(speed.mean()):.1f} m/s, max {float(speed.max()):.1f}")
    sx, sy = frame.lonlat_to_inner_hex([s[1] for s in SITES], [s[2] for s in SITES])
    landmarks = [
        {"name": name, "lon": lo, "lat": la, "x": round(float(x), 3), "y": round(float(y), 3)}
        for (name, lo, la), x, y in zip(SITES, sx, sy)
    ]

    land_inner = crop_cells(frame, land)
    steppe = None if args.no_steppe else offmap_steppe_layer(load_steppe_edges(args.steppe), w, h, lon, lat, land_inner)
    if steppe is not None:
        print(f"  off-map steppe: {int((steppe > 0).sum())} edge cells")
    seeds = [] if args.no_cultures else culture_seeds(args.cultures, frame)
    print(f"  culture seeds: {len(seeds)} on the map")
    header = {
        "name": box.name,
        "width": w,
        "height": h,
        "hexKm": box.hex_km,
        "projection": frame.proj4,
        "box": {"latMin": box.lat_min, "latMax": box.lat_max, "lonMin": box.lon_min, "lonMax": box.lon_max},
        "sources": [args.elevation.name, args.rainfall.name] + ([args.temperature.name] if runoff_slope is not None else []) + [U_FILE, V_FILE],
        "params": {
            "runoffModel": args.runoff_model,
            "runoffThreshold": args.runoff_threshold,
            "runoffCoef": args.runoff_coef,
            "minFlow": args.min_flow,
            "routePercentile": args.route_percentile,
            "guides": None if args.no_guides else args.guides.name,
            "burnDepth": args.burn_depth,
            "coast": None if args.no_coast else args.coast.name,
            "rainStations": None if args.no_rain_stations else args.rain_stations.name,
            "lakes": None if args.no_lakes else args.lakes.name,
            "inflows": None if args.no_inflows else args.inflows.name,
            "cultures": None if args.no_cultures else args.cultures.name,
            "marsh": None if args.no_marsh else args.marsh.name,
            "oases": None if args.no_oases else args.oases.name,
            "playas": None if args.no_playas else args.playas.name,
            "cataracts": None if args.no_cataracts else args.cataracts.name,
            "steppe": None if args.no_steppe else args.steppe.name,
            "ores": None if args.no_ores else DEFAULT_ORES.name,
            "paint": args.paint.name if paint else None,
        },
        # The applied edits themselves, so the app's paint tool starts from them.
        "paintEdits": paint or None,
        "landmarks": landmarks,
        "cultureSeeds": [] if args.no_cultures else seeds,
    }
    arrays = {
        "elevation": crop_cells(frame, elevation).astype(np.float32),
        "rainfall": crop_cells(frame, rainfall).astype(np.float32),
        "slope": crop_cells(frame, slope).astype(np.float32),
        "floor": crop_cells(frame, floor).astype(np.float32),
        "floodplain": crop_cells(frame, floodplain).astype(np.float32),
        "land": crop_cells(frame, land).astype(np.uint8),
        "riverFlow": edge_flow,
        "vertexFlow": vertex_flow,
        "vertexDown": vertex_down,
        "lon": lon.astype(np.float32),
        "lat": lat.astype(np.float32),
        "marsh": crop_cells(frame, marsh).astype(np.float32),
        "oasis": crop_cells(frame, oasis).astype(np.float32),
        "playa": crop_cells(frame, playa).astype(np.float32),
        "cataract": cataract,
        **(
            {
                "runoffMm": crop_cells(frame, runoff_m * 1000).astype(np.float32),
                "runoffSlope": crop_cells(frame, runoff_slope).astype(np.float32),
            }
            if runoff_slope is not None
            else {}
        ),
        "windX": wind_x,
        "windY": wind_y,
        **climate_layers,
        **({"ore": crop_cells(frame, ore).astype(np.float32)} if ore is not None else {}),
        **({"offmapSteppe": steppe} if steppe is not None else {}),
    }
    out = args.out or REPO / "public" / "maps" / f"{box.name}.chmap"
    write_chmap(out, header, arrays)
    if args.out is None:
        update_map_index(out.parent, box.name, f"{box.name.replace('_', ' ').title()} ({box.hex_km:g} km)")
    n_river = int((edge_flow > 0).sum())
    print(f"  wrote {out} ({out.stat().st_size / 1e3:.0f} KB): {int(arrays['land'].sum())} land cells, {n_river} river edges")
    print(f"  max edge flow {edge_flow.max():.0f} m3/s ({time.time() - t0:.1f}s)")
    print("River check (modern towns upstream, ancient sites in the south):")
    print("\n".join(check_rivers(frame, edge_flow)))
    # Ancient shores: how far the coast corrections put these sites from the sea.
    land_inner = arrays["land"].astype(bool)
    for m in landmarks:
        if m["name"] in SHORE_SITES and 0 <= m["x"] < w and 0 <= m["y"] < h * ROW_H:
            d = np.hypot((lon - m["lon"]) * math.cos(math.radians(m["lat"])), lat - m["lat"]) * 111
            print(f"  {m['name']}: nearest sea {d[~land_inner].min():.0f} km")


if __name__ == "__main__":
    main()

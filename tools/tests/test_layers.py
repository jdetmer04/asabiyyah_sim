import numpy as np

from pipeline.boxes import Box
from pipeline.cataracts import Cataract, cataract_layer, snap_vertex, vertex_positions
from pipeline.frame import make_frame
from pipeline.grid import ROW_H, cell_centers, edge_corners, neighbor_table, vertex_count, vertex_id
from pipeline.marsh import MarshPolygon, marsh_from_polygons, parse_marsh
from pipeline.paint import apply_land_cells, apply_rainfall, apply_river_edges, cells_at, parse_rainfall
from pipeline.sample import fill_from_neighbors, floodplain_layer, make_fine_grid, slope_magnitude, SLOPE_RES_M


def small_frame():
    return make_frame(Box("t", 30.0, 32.0, 44.0, 46.0, 10.0), pad_km=20)


def inner_lonlat(f, cells):
    """Center lon/lat of inner cells, as the app would export them."""
    x, y = cell_centers(f.width, f.height)
    lon, lat = f.hex_to_lonlat(x[cells] + f.pad, y[cells] + f.pad * ROW_H)
    return list(zip(lon.tolist(), lat.tolist()))


def test_marsh_levels_take_the_wettest_matching_value():
    sq = np.array([[0, 0], [2, 0], [2, 2], [0, 2]], dtype=float)
    poly = MarshPolygon("m", [(5.0, 1.0), (7.0, 0.5)], sq)
    lon = np.array([1.0, 1.0, 1.0, 3.0, 1.0])
    lat = np.array([1.0, 1.0, 1.0, 1.0, 1.0])
    elevation = np.array([3.0, 6.0, 9.0, 3.0, 3.0])
    land = np.array([True, True, True, True, False])
    assert marsh_from_polygons([poly], lon, lat, elevation, land).tolist() == [1.0, 0.5, 0.0, 0.0, 0.0]


def test_parse_marsh_reads_cells():
    m = parse_marsh({"cells": [[44.5, 31.0, 0.7]]})
    assert m.polygons == [] and m.cells == [(44.5, 31.0, 0.7)]


def test_painted_cells_snap_back_to_the_same_hex():
    f = small_frame()
    cells = [0, 5, f.width * 7 + 3, f.width * f.height - 1]
    got = cells_at(f, inner_lonlat(f, cells), full=False)
    assert got.tolist() == cells


def test_land_cells_and_rainfall_nudge():
    f = small_frame()
    n_full = f.full_width * f.full_height
    land = np.ones(n_full, dtype=bool)
    (lon, lat), = inner_lonlat(f, [f.width * 3 + 4])
    assert apply_land_cells(f, [[lon, lat, 0]], land) == 1
    assert apply_land_cells(f, [[lon, lat, 0]], land) == 0  # already sea
    full = int(cells_at(f, [(lon, lat)], full=True)[0])
    assert not land[full]

    rain = np.full(n_full, 300.0)
    land[:] = True
    corr = parse_rainfall({"cells": [[lon, lat, 450.0]]})
    zeros = np.zeros(n_full)
    assert apply_rainfall(f, corr, zeros, zeros, rain, land) == 1
    assert apply_rainfall(f, corr, zeros, zeros, rain, land) == 1  # absolute: idempotent
    assert rain[full] == 450.0
    assert (np.delete(rain, full) == 300.0).all()


def test_river_edge_off_cuts_the_network_link():
    f = small_frame()
    w, h = f.width, f.height
    a = w * 4 + 4
    nb = neighbor_table(w, h)
    b = int(nb[a, 0])  # east neighbor: edge owned by a, direction 0
    v1, v2 = (vertex_id(w, a % w, a // w, k) for k in edge_corners(0))
    edge_flow = np.zeros(w * h * 3, dtype=np.float32)
    edge_flow[a * 3] = 300.0
    down = np.full(vertex_count(w, h), -1, dtype=np.int32)
    down[v1] = v2
    (la, pa), (lb, pb) = inner_lonlat(f, [a, b])
    # Given from b's side: the edge is still found.
    assert apply_river_edges(f, [[lb, pb, la, pa, 0]], edge_flow, down) == 1
    assert edge_flow[a * 3] == 0 and down[v1] == -1
    assert apply_river_edges(f, [[la, pa, lb, pb, 120]], edge_flow, down) == 1
    assert edge_flow[a * 3] == 120


def test_cataract_snaps_to_the_biggest_river_corner_nearby():
    f = small_frame()
    w, h = f.width, f.height
    nv = vertex_count(w, h)
    vx, vy = vertex_positions(w, nv)
    flow = np.zeros(nv, dtype=np.float32)
    c = w * 5 + 5
    target = vertex_id(w, c % w, c // w, 1)
    flow[target] = 900.0
    cx, cy = cell_centers(w, h)
    # The cell center is ~0.58 hex from the corner: snaps to the big river.
    assert snap_vertex(vx, vy, flow, float(cx[c]), float(cy[c])) == target
    # An exact corner position marks that corner even with no flow.
    other = vertex_id(w, c % w, c // w, 4)
    assert snap_vertex(vx, vy, flow, float(vx[other]), float(vy[other])) == other
    marks = [Cataract("a", 0, 0), Cataract("b", 0, 0), Cataract("b off", 0, 0, off=True)]
    mx = np.array([cx[c], vx[other], vx[other]])
    my = np.array([cy[c], vy[other], vy[other]])
    out = cataract_layer(marks, mx, my, vx, vy, flow)
    assert out[target] == 1 and out[other] == 0 and out.sum() == 1


def test_wind_is_rotated_into_the_grid_frame():
    from pipeline.wind import bilinear, to_grid_frame
    import rasterio

    # A 2.5-degree global grid: u = 1 everywhere, v = 0 (a west wind blowing east).
    tf = rasterio.Affine(2.5, 0, -1.25, 0, -2.5, 91.25)
    grid = np.ones((73, 144))
    assert np.allclose(bilinear(grid, tf, np.array([45.3, 359.0]), np.array([31.0, -10.0])), 1.0)
    f = small_frame()
    x, y = cell_centers(f.width, f.height)
    lon, lat = f.hex_to_lonlat(x + f.pad, y + f.pad * ROW_H)
    gx, gy = to_grid_frame(f, lon, lat, np.ones_like(lon), np.zeros_like(lon), x, y)
    # East is +x; a north wind (v = -1) blows toward +y (grid y points down).
    assert np.allclose(np.hypot(gx, gy), 1.0, atol=1e-4) and (gx > 0.99).all()
    gx, gy = to_grid_frame(f, lon, lat, np.zeros_like(lon), -np.ones_like(lon), x, y)
    assert (gy > 0.99).all()


def test_station_correction_fades_to_one_away_from_stations():
    from pipeline.stations import DEADBAND, MAX_RATIO, Station, correction_field, station_logs

    st = [Station("wet", 0, 0, 800.0), Station("agrees", 0, 0, 105.0), Station("dry", 0, 0, 50.0), Station("off", 0, 0, 100.0)]
    logs = station_logs(st, np.array([200.0, 100.0, 400.0, np.nan]))
    assert np.isclose(np.exp(logs[0]), 4.0)  # 800 / 200, at the cap
    assert logs[1] == 0 and logs[3] == 0  # inside the deadband; no WorldClim value
    assert np.isclose(np.exp(logs[2]), 1 / MAX_RATIO)  # 50 / 400 is clamped to 1/4
    assert DEADBAND > 1.05
    # One station at the origin with a x2 correction.
    px = np.array([0.0, 30.0, 300.0])
    f = correction_field(px, np.zeros(3), np.array([0.0]), np.array([0.0]), np.array([np.log(2.0)]))
    assert 1.9 < f[0] <= 2.0 and 1.0 < f[1] < f[0] and abs(f[2] - 1) < 1e-3


def test_playa_layer_marks_only_the_floor():
    import json

    from pipeline.playa import DEFAULT_PLAYAS, playa_layer

    lon = np.array([54.0, 54.0, 52.34])  # Kavir floor, the same point higher up, Garmsar
    lat = np.array([34.6, 34.6, 35.22])
    elevation = np.array([720.0, 900.0, 850.0])
    land = np.ones(3, dtype=bool)
    assert playa_layer(DEFAULT_PLAYAS, lon, lat, elevation, land).tolist() == [1.0, 0.0, 0.0]
    names = [p["name"] for p in json.loads(DEFAULT_PLAYAS.read_text())["polygons"]]
    assert "Dasht-e Kavir" in names


def test_water_balance_runs_off_more_where_it_is_cold():
    from pipeline.runoff import runoff_mm

    # Same 500 mm of winter-heavy rain: a cold highland, a mild one, a hot lowland; and a desert.
    winter = np.array([80, 70, 70, 50, 30, 5, 0, 0, 5, 30, 70, 90], dtype=float)
    prec = np.stack([winter, winter, winter, winter * 0.2], axis=1)
    t = np.array([-8, -6, 0, 6, 12, 17, 21, 20, 15, 8, 1, -5], dtype=float)
    tavg = np.stack([t, t + 8, t + 16, t + 16], axis=1)
    lat = np.array([39.0, 37.0, 33.0, 33.0])
    r, slope = runoff_mm(prec, tavg, lat)
    assert r[0] > r[1] > r[2] >= 0
    assert r[0] > 150  # snowmelt over a cold spring
    assert r[3] < 1  # 100 mm of rain in a hot climate all evaporates
    assert np.all((0 <= slope) & (slope <= 1))


def test_gdd5_counts_degree_days_above_five():
    from pipeline.climate_layers import gdd5

    t = np.full((12, 2), 5.0)
    t[:, 1] = 15.0
    assert gdd5(t).tolist() == [0.0, 3650.0]


def test_forest_needs_a_wet_year_a_wet_summer_and_low_ground():
    from pipeline.climate_layers import forest_potential

    tavg = np.tile(np.array([2, 3, 7, 12, 17, 21, 24, 24, 20, 14, 8, 4], float)[:, None], (1, 4))
    wet = np.full(12, 120.0)
    dry_summer = wet.copy()
    dry_summer[5:8] = 0.0
    prec = np.stack([wet, dry_summer, wet / 4, wet], axis=1)
    f = forest_potential(prec, tavg, np.full(4, 40.0), np.array([0.0, 0.0, 0.0, 3000.0]))
    assert f[0] == 1.0 and f[1] == 0.0 and f[2] == 0.0 and f[3] == 0.0


def test_offmap_steppe_marks_edge_land_in_the_segment():
    from pipeline.climate_layers import offmap_steppe_layer

    w, h = 4, 3
    lon = np.tile(np.arange(w, dtype=float), h)
    lat = np.repeat(np.array([42.0, 41.0, 40.0]), w)
    land = np.ones(w * h, dtype=np.uint8)
    land[1] = 0
    seg = [{"side": "north", "lonMin": 0.0, "lonMax": 2.5, "latMin": 41.5, "depthKm": 100, "rainMm": 150}]
    out = offmap_steppe_layer(seg, w, h, lon, lat, land)
    assert out.tolist() == [50.0, 0.0, 50.0, 0.0] + [0.0] * 8


def test_painted_land_takes_its_neighbors_data():
    # A 5 x 1 strip: data at one end, two painted cells without any, then sea.
    v = np.array([400.0, np.nan, np.nan, np.nan, np.nan])
    where = np.array([True, True, True, False, False])
    out = fill_from_neighbors(v, where, 5, 1)
    assert out[:3].tolist() == [400.0, 400.0, 400.0]
    assert np.isnan(out[3:]).all()


def test_floodplain_counts_the_valley_floor_and_not_the_cliffs():
    f = small_frame()
    g = make_fine_grid(f, SLOPE_RES_M)
    n = f.full_width * f.full_height
    x = np.arange(g.width) * SLOPE_RES_M
    land = np.ones((g.height, g.width), dtype=bool)

    def share(profile):
        elev = np.broadcast_to(profile, (g.height, g.width)).astype(np.float32)
        floor, plain = floodplain_layer(g, elev, slope_magnitude(elev, SLOPE_RES_M), n, land)
        return floor, plain

    # A plain is all floodplain; so is a high plateau, since the floor is each hex's own.
    for level in (5.0, 900.0):
        floor, plain = share(np.full(g.width, level))
        assert np.allclose(floor, level) and np.allclose(plain, 1.0)
    # An even hillside has none.
    assert np.nanmax(share(0.02 * x)[1]) == 0.0
    # A flat floor 5 km wide between cliffs, every 10 km: about 4 of 8 pixels, less the cliff-foot ones.
    valley = np.where((np.arange(g.width) % 8) < 4, 0.0, 200.0)
    mid = share(valley)[1].mean()
    assert 0.2 < mid < 0.5
    # Flat ground 200 m up beside it (the terrace top) doesn't count, though its slope is nil.
    step = np.where(np.arange(g.width) < g.width // 2, 0.0, 200.0)
    edge = share(step)[1]
    assert edge.min() < 0.9 and edge.max() == 1.0


def test_floodplain_is_nan_without_land():
    f = small_frame()
    g = make_fine_grid(f, SLOPE_RES_M)
    elev = np.zeros((g.height, g.width), dtype=np.float32)
    floor, plain = floodplain_layer(g, elev, elev, f.full_width * f.full_height, np.zeros_like(elev, dtype=bool))
    assert np.isnan(floor).all() and np.isnan(plain).all()

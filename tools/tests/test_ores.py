import numpy as np

from pipeline.ores import ore_layer, ore_sites


def row(**kw):
    base = {"Latitude": "38.0", "Longitude": "39.0", "Metals": "Cu; Fe", "Mining site": "Maden [x]", "Mining area": "", "Location precision": "Exact", "Reason_archaeologically_relevant": ""}
    return {**base, **kw}


def test_only_copper_and_tin_at_real_places():
    rows = [
        row(),
        row(Latitude="38.001"),  # the same site sampled twice
        row(Latitude="37.0", Metals="Pb; Zn"),
        row(Latitude="36.0", **{"Reason_archaeologically_relevant": "Deeply buried, no ancient exploitation"}),
        row(Latitude="35.0", **{"Location precision": "Central coordinates for Iran"}),
        row(Latitude="10.0"),
        row(Latitude=""),
        row(Latitude="34.0", Metals="Sn", **{"Mining site": "Unknown", "Mining area": "Deh"}),
    ]
    sites = ore_sites(rows)
    assert [(s["name"], s["lat"], s["metals"]) for s in sites] == [("Deh", 34.0, ["Sn"]), ("Maden", 38.0, ["Cu"])]


def test_layer_marks_the_nearest_land_cell_once():
    lon, lat = np.array([39.0, 39.17, 39.34]), np.array([38.0, 38.0, 38.0])
    land = np.array([False, True, True])
    sites = [{"lon": 39.0, "lat": 38.0}, {"lon": 39.15, "lat": 38.0}, {"lon": 45.0, "lat": 38.0}]
    assert ore_layer(sites, lon, lat, land, 15.0).tolist() == [0.0, 1.0, 0.0]

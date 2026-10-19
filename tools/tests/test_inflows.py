import json

from pipeline.coast import load_coast
from pipeline.inflows import DEFAULT_INFLOWS, load_inflows, parse_inflows
from pipeline.build_map import DEFAULT_LAKES


def test_parse_inflows_defaults():
    (i,) = parse_inflows({"inflows": [{"lon": 31.35, "lat": 21.8, "flow": 2800}]})
    assert i.flow == 2800 and i.name == ""


def test_committed_corrections_load():
    (nile,) = load_inflows(DEFAULT_INFLOWS)
    assert 2000 <= nile.flow <= 3500
    lakes = load_coast(DEFAULT_LAKES)
    assert {"Caspian Sea", "Dead Sea", "Lake Van", "Lake Urmia"} <= {p.name for p in lakes}
    sinks = json.loads(DEFAULT_LAKES.read_text())["sinks"]
    assert all({"name", "lon", "lat"} <= set(k) for k in sinks)


def test_map_index_adds_and_replaces(tmp_path):
    from pipeline.build_map import update_map_index

    update_map_index(tmp_path, "near_east", "Near East (15 km)")
    update_map_index(tmp_path, "mesopotamia", "Mesopotamia (10 km)")
    update_map_index(tmp_path, "near_east", "Near East (15 km, rebuilt)")
    maps = json.loads((tmp_path / "index.json").read_text())["maps"]
    assert [m["name"] for m in maps] == ["mesopotamia", "near_east"]
    assert maps[1]["label"] == "Near East (15 km, rebuilt)"

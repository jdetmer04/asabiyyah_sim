import json

from pipeline.coast import load_coast
from pipeline.inflows import DEFAULT_INFLOWS, load_inflows, parse_inflows
from pipeline.build_map import DEFAULT_LAKES


def test_parse_inflows_defaults():
    (i,) = parse_inflows({"inflows": [{"lon": 31.35, "lat": 21.8, "flow": 2800}]})
    assert i.flow == 2800 and not i.wind and i.name == ""


def test_committed_corrections_load():
    (nile,) = load_inflows(DEFAULT_INFLOWS)
    assert nile.wind and 2000 <= nile.flow <= 3500
    lakes = load_coast(DEFAULT_LAKES)
    assert {"Caspian Sea", "Dead Sea", "Lake Van", "Lake Urmia"} <= {p.name for p in lakes}
    sinks = json.loads(DEFAULT_LAKES.read_text())["sinks"]
    assert all({"name", "lon", "lat"} <= set(k) for k in sinks)

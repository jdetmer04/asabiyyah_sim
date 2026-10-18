"""Inflows: rivers whose sources lie beyond the grid (e.g. the Nile).

Each inflow adds a fixed discharge (m^3/s) at the lowest corner of the hex
containing its [lon, lat] point, before flow is accumulated. Place it on the
valley floor well inside the padded grid: boundary vertices are outlets, so
water injected there leaves the map at once.
"""

import json
from dataclasses import dataclass
from pathlib import Path

DEFAULT_INFLOWS = Path(__file__).resolve().parent / "corrections" / "inflows.json"


@dataclass
class Inflow:
    name: str
    lon: float
    lat: float
    flow: float  # m^3/s


def parse_inflows(data: dict) -> list[Inflow]:
    return [
        Inflow(i.get("name", ""), float(i["lon"]), float(i["lat"]), float(i["flow"]))
        for i in data.get("inflows", [])
    ]


def load_inflows(path: Path) -> list[Inflow]:
    return parse_inflows(json.loads(path.read_text()))

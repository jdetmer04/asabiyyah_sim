"""Culture seeds for the sim's culture vector (docs/culture-design.md).

corrections/cultures.json lists families (a vector each) and seeds (a point,
a family and an offset). A seed's culture is family + offset. Seeds within
the padded grid go into the .chmap header (`cultureSeeds`, positions in inner
hex units, possibly off the map); the sim spreads them over farmed land at
year 0, entering off-map seeds across the map edge.
"""

import json
from pathlib import Path

import numpy as np

from .frame import Frame
from .grid import ROW_H

DEFAULT_CULTURES = Path(__file__).resolve().parent / "corrections" / "cultures.json"


def culture_seeds(path: Path, frame: Frame) -> list[dict]:
    data = json.loads(path.read_text())
    families = {k: np.array(v, dtype=float) for k, v in data["families"].items()}
    seeds = data["seeds"]
    if not seeds:
        return []
    x, y = frame.lonlat_to_inner_hex([s["lon"] for s in seeds], [s["lat"] for s in seeds])
    out = []
    for s, sx, sy in zip(seeds, x, y):
        # Keep seeds within the padded grid: off-map ones still reach in across the edge.
        if not (-frame.pad <= sx < frame.width + frame.pad and -frame.pad * ROW_H <= sy < (frame.height + frame.pad) * ROW_H):
            continue
        culture = families[s["family"]] + np.array(s.get("offset", [0, 0, 0]), dtype=float)
        out.append(
            {
                "name": s["name"],
                "family": s["family"],
                "culture": [round(float(c), 4) for c in culture],
                "x": round(float(sx), 3),
                "y": round(float(sy), 3),
            }
        )
    return out

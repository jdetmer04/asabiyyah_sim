"""Ore layer: per-cell mark (1 or 0) of a copper or tin deposit.

corrections/ores.json lists every copper or tin deposit of the GlobaLID ore
database (Klein et al. 2022, "From OXALID to GlobaLID", Archaeometry,
doi:10.1111/arcm.12762; https://github.com/archmetalDBM/GlobaLID-database, CC BY 4.0)
in the maps' region. `python -m pipeline.ores <GlobaLID.csv>` rebuilds it. None is
added or taken out by hand; the rules are:

- copper or tin among its metals;
- not marked "no ancient exploitation" in the reason column. The database's own
  yes/no column is not used: it is blank for 60% of the region's samples and "no"
  for whole countries' copper (Armenia);
- not a placeholder in the middle of a country, desert or island;
- samples within 0.01 degrees are one site.

A cell is marked once however many sites it holds, so a region doesn't gain by
being well studied. Which regions were sampled at all still depends on who worked where.
"""

import csv
import json
import re
import sys
from pathlib import Path

import numpy as np

DEFAULT_ORES = Path(__file__).resolve().parent / "corrections" / "ores.json"
KM_PER_DEG = 111.2
METALS = {"Cu", "Sn"}
PLACEHOLDER = re.compile(r"coordinates for |central position|central coordinates")
UNUSED = re.compile(r"no ancient exploitation", re.I)
# The two maps with a margin (lat, lon)
REGION = (22.0, 43.0, 23.0, 63.0)


def ore_sites(rows: list[dict]) -> list[dict]:
    """The deposits that count, from GlobaLID's rows, in order of latitude and longitude."""
    sites: dict[tuple[float, float], dict] = {}
    for r in rows:
        try:
            lat, lon = float(r["Latitude"]), float(r["Longitude"])
        except ValueError:
            continue
        if not (REGION[0] <= lat <= REGION[1] and REGION[2] <= lon <= REGION[3]):
            continue
        metals = METALS & set(re.findall(r"[A-Z][a-z]?", r["Metals"]))
        if not metals or UNUSED.search(r["Reason_archaeologically_relevant"]) or PLACEHOLDER.search(r["Location precision"].lower()):
            continue
        s = sites.setdefault((round(lat, 2), round(lon, 2)), {"name": "", "metals": set()})
        s["metals"] |= metals
        s["name"] = s["name"] or next((r[c].split(" [")[0] for c in ("Mining site", "Mining area") if r[c] not in ("", "Unknown")), "")
    return [{"name": s["name"], "lat": lat, "lon": lon, "metals": sorted(s["metals"])} for (lat, lon), s in sorted(sites.items())]


def ore_layer(sites: list[dict], lon: np.ndarray, lat: np.ndarray, land: np.ndarray, hex_km: float) -> np.ndarray:
    """1 on the land cell nearest each site (within 1.5 hexes), else 0."""
    ore = np.zeros(lon.shape, dtype=np.float32)
    for s in sites:
        d = np.hypot((lon - s["lon"]) * np.cos(np.radians(s["lat"])), lat - s["lat"]) * KM_PER_DEG
        d = np.where(land, d, np.inf)
        c = int(np.argmin(d))
        if d[c] <= 1.5 * hex_km:
            ore[c] = 1.0
    return ore


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8-sig", newline="") as f:
        found = ore_sites(list(csv.DictReader(f)))
    source = "GlobaLID (Klein et al. 2022, doi:10.1111/arcm.12762), CC BY 4.0; rules in ../ores.py"
    lines = ",\n".join("    " + json.dumps(s, ensure_ascii=False) for s in found)
    DEFAULT_ORES.write_text(f'{{\n  "source": "{source}",\n  "sites": [\n{lines}\n  ]\n}}\n')
    print(f"{len(found)} sites -> {DEFAULT_ORES}")

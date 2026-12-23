"""Growing season, forest and off-map steppe layers (docs/urbanization-design.md, section 4).

The pipeline exports physical quantities; the sim turns them into food with
parameters (sim/paramTable.ts), so they stay sliders.

- gdd5: growing degree days above 5 C per year (C-days), from the 12 monthly
  mean temperatures: sum of max(0, T - 5) x days in the month. The sim's
  thermal factor reads it (Rule 1): cold plateaus feed fewer people per
  hectare than warm lowlands at the same rain.
- forest: potential closed-forest share, 0..1, under today's climate (taken
  as 3000 BCE's). Closed forest needs a wet year and no long summer drought:
      forest = ramp(MI; 0.6, 1.1) x ramp(summer MI; 0.10, 0.25) x treeline
  with MI = rain / Thornthwaite PET over the year and summer MI the same over
  the three months of highest PET; treeline fades it from 2,000 m to 0 at
  2,500 m. Calibrated by place (docs/urbanization-design.md, section 4.2): closed at
  Rasht, Lankaran, Colchis, Trabzon, Zonguldak, Samsun and Kakheti; open on
  the Konya and Ankara plateaus, the Jezira, Yerevan, the Kura lowland, the
  Troad and the Zagros oak belt (open park woodland, which hindered
  ploughing little). Known misses: the Mazandaran lowland east of Babol reads
  dry (Sari ~0.1), the Erzurum plain reads wooded (~0.7).
- offmapSteppe: per edge cell, km of full-quality pasture behind it beyond
  the map, from corrections/steppe_edges.json: depthKm x min(1, rainMm / 300)
  for land cells on the named side of the grid within the segment's lon and
  lat range. Like inflows.json, data about the world off the map.
"""

import json
from pathlib import Path

import numpy as np

from .runoff import MONTH_DAYS, thornthwaite_pet

DEFAULT_STEPPE = Path(__file__).resolve().parent / "corrections" / "steppe_edges.json"

GDD_BASE_C = 5.0
MI_RAMP = (0.6, 1.1)
SUMMER_MI_RAMP = (0.10, 0.25)
TREELINE_M = (2000.0, 2500.0)
PASTURE_FULL_MM = 300.0  # sim's pastureRainFull default: forage stops growing with rain above this


def ramp(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    return np.clip((x - lo) / (hi - lo), 0.0, 1.0)


def gdd5(tavg: np.ndarray) -> np.ndarray:
    """(n,) degree days above 5 C from (12, n) monthly mean temperatures."""
    return (np.maximum(tavg - GDD_BASE_C, 0.0) * MONTH_DAYS[:, None]).sum(axis=0)


def forest_potential(prec: np.ndarray, tavg: np.ndarray, lat_deg: np.ndarray, elevation: np.ndarray) -> np.ndarray:
    """(n,) closed-forest share from (12, n) monthly rain (mm) and temperature (C)."""
    pet = thornthwaite_pet(tavg, lat_deg)
    mi = prec.sum(axis=0) / np.maximum(pet.sum(axis=0), 1.0)
    summer = np.argsort(-pet, axis=0, kind="stable")[:3]
    s_rain = np.take_along_axis(prec, summer, axis=0).sum(axis=0)
    s_pet = np.take_along_axis(pet, summer, axis=0).sum(axis=0)
    smi = s_rain / np.maximum(s_pet, 1.0)
    tree = 1.0 - ramp(elevation, *TREELINE_M)
    return ramp(mi, *MI_RAMP) * ramp(smi, *SUMMER_MI_RAMP) * tree


def load_steppe_edges(path: Path) -> list[dict]:
    return json.loads(path.read_text())["segments"]


def offmap_steppe_layer(segments: list[dict], width: int, height: int, lon: np.ndarray, lat: np.ndarray, land: np.ndarray) -> np.ndarray:
    """(width * height,) km of full pasture beyond the map behind each edge cell of the cropped grid."""
    out = np.zeros(width * height, dtype=np.float32)
    rows = {
        "north": np.arange(width),
        "south": (height - 1) * width + np.arange(width),
        "west": np.arange(height) * width,
        "east": np.arange(height) * width + width - 1,
    }
    for s in segments:
        cells = rows[s["side"]]
        inside = (
            land[cells].astype(bool)
            & (lon[cells] >= s["lonMin"])
            & (lon[cells] < s["lonMax"])
            & (lat[cells] >= s.get("latMin", -90.0))
            & (lat[cells] < s.get("latMax", 90.0))
        )
        km = s["depthKm"] * min(1.0, s["rainMm"] / PASTURE_FULL_MM)
        out[cells[inside]] = np.maximum(out[cells[inside]], km)
    return out

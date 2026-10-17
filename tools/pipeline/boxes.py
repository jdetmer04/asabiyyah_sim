"""Map boxes from docs/core-rules.md (World representation > Grid)."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Box:
    name: str
    lat_min: float
    lat_max: float
    lon_min: float
    lon_max: float
    hex_km: float


BOXES = {
    "mesopotamia": Box("mesopotamia", 29.0, 38.0, 38.0, 49.0, 10.0),
    "near_east": Box("near_east", 24.0, 42.0, 26.0, 60.0, 15.0),
}

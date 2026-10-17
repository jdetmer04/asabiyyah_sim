"""Build a Chronicle map file from elevation and rainfall rasters.

Steps (docs/core-rules.md, Map pipeline):
  1. Crop the box from ETOPO/GEBCO elevation and WorldClim precipitation.
  2. Sample elevation and rainfall at each hex center; compute slope.
  3. Route rivers along hex vertices and threshold flow onto edges.
  4. Export one compact file the app loads.

Only the grid sizing is implemented so far; the rest lands in milestone 1.
"""

import argparse
import math
from pathlib import Path

from .boxes import BOXES, Box

KM_PER_DEG_LAT = 111.0


def grid_size(box: Box) -> tuple[int, int]:
    """Width and height in hexes for a box at its hex size."""
    mid_lat = math.radians((box.lat_min + box.lat_max) / 2)
    width_km = (box.lon_max - box.lon_min) * KM_PER_DEG_LAT * math.cos(mid_lat)
    height_km = (box.lat_max - box.lat_min) * KM_PER_DEG_LAT
    width = round(width_km / box.hex_km)
    height = round(height_km / (box.hex_km * math.sqrt(3) / 2))
    return width, height


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--box", choices=sorted(BOXES), default="mesopotamia")
    parser.add_argument("--elevation", type=Path, help="ETOPO 2022 or GEBCO GeoTIFF")
    parser.add_argument("--rainfall", type=Path, help="WorldClim annual precipitation GeoTIFF")
    parser.add_argument("--out", type=Path, default=Path("data/out"))
    args = parser.parse_args()

    box = BOXES[args.box]
    width, height = grid_size(box)
    print(f"{box.name}: {width} x {height} hexes = {width * height} cells at {box.hex_km} km")

    if not (args.elevation and args.rainfall):
        print("No rasters given; stopping after grid sizing. See tools/README.md.")
        return
    raise NotImplementedError("Raster sampling and river routing land in milestone 1.")


if __name__ == "__main__":
    main()

"""Download the source rasters into data/raw/ (skips files already present).

- ETOPO 2022 v1, 60 arc-second global surface elevation (NOAA NCEI), ~466 MB.
- WorldClim 2.1 monthly precipitation at 2.5 arc-minutes, ~72 MB zip.
  Annual rainfall is the sum of the 12 monthly rasters.
- WorldClim 2.1 monthly mean temperature at 2.5 arc-minutes: evaporative
  demand for the runoff rule (runoff.py).
- NCEP/NCAR Reanalysis 1 long-term monthly mean u and v wind at sigma 0.995,
  2.5 degrees (NOAA PSL), ~0.7 MB each: the prevailing wind (wind.py).
"""

import shutil
import sys
import urllib.request
from pathlib import Path

RAW = Path(__file__).resolve().parent.parent / "data" / "raw"

SOURCES = {
    "ETOPO_2022_v1_60s_N90W180_surface.tif": "https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif",
    "wc2.1_2.5m_prec.zip": "https://geodata.ucdavis.edu/climate/worldclim/2_1/base/wc2.1_2.5m_prec.zip",
    "wc2.1_2.5m_tavg.zip": "https://geodata.ucdavis.edu/climate/worldclim/2_1/base/wc2.1_2.5m_tavg.zip",
    "uwnd.mon.ltm.nc": "https://downloads.psl.noaa.gov/Datasets/ncep.reanalysis.derived/surface/uwnd.mon.ltm.nc",
    "vwnd.mon.ltm.nc": "https://downloads.psl.noaa.gov/Datasets/ncep.reanalysis.derived/surface/vwnd.mon.ltm.nc",
}


def main() -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    for name, url in SOURCES.items():
        dest = RAW / name
        if dest.exists():
            print(f"have {name}")
            continue
        print(f"fetching {name} ...", flush=True)
        tmp = dest.with_suffix(dest.suffix + ".part")
        with urllib.request.urlopen(url) as resp, open(tmp, "wb") as out:
            shutil.copyfileobj(resp, out, length=1 << 20)
        tmp.rename(dest)
        print(f"  {dest.stat().st_size / 1e6:.0f} MB", flush=True)


if __name__ == "__main__":
    sys.exit(main())

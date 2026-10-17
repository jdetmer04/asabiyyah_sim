# Map pipeline

Offline Python pipeline that turns real elevation and rainfall rasters into the
hex map the app loads. Run once per map box; outputs go to `data/out/`.

## Setup

```bash
cd tools
python3 -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
```

## Source data (not committed; put in `tools/data/raw/`)

- Elevation: ETOPO 2022 (NOAA) or GEBCO, GeoTIFF.
- Rainfall: WorldClim 2.1 annual precipitation (`bio12`), GeoTIFF.
- Optional check: HydroSHEDS river lines.

## Run

```bash
python -m pipeline.build_map --box mesopotamia
```

The grid geometry in `pipeline/grid.py` must stay identical to `sim/grid.ts`.

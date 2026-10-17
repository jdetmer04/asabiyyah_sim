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

## Source data (not committed)

```bash
python -m pipeline.fetch   # ~540 MB into data/raw/
```

- Elevation: ETOPO 2022 v1, 60 arc-second global surface GeoTIFF (NOAA NCEI).
- Rainfall: WorldClim 2.1 monthly precipitation, 2.5 arc-minutes; annual = sum of months. Cells where WorldClim has no data are sea.

## Run

```bash
python -m pipeline.build_map --box mesopotamia   # writes public/maps/mesopotamia.chmap
```

It prints a river check: the distance from modern river towns to the nearest
routed big river. Generated maps are committed so the app works without the
pipeline.

## How it works

1. `frame.py`: the hex grid is laid flat in a Lambert azimuthal equal-area
   projection centered on the box, padded by ~350 km so upstream catchments
   outside the box still feed its rivers.
2. `sample.py`: rasters are warped to a fine grid (8 px per hex width) and
   averaged per hex. Slope is the mean fine-pixel slope.
3. `rivers.py`: routing runs on hex vertices, so rivers follow hex edges.
   Vertex elevation is the mean of the touching hexes' *minimum* elevation
   (valley floors). A priority flood from sea/boundary outlets fills pits and
   gives each vertex a receiver; runoff = coef x max(0, rain - threshold).
4. `export.py`: the `.chmap` file (JSON header + typed arrays); read by
   `ui/mapFile.ts`.

Known limitation: on the flat southern alluvium, elevation-only routing merges
the Euphrates into the Tigris near Baghdad. Corrections are still to come.

The grid geometry in `pipeline/grid.py` must stay identical to `sim/grid.ts`.

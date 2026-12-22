# Map pipeline

Offline Python pipeline that turns real elevation and rainfall rasters into the
hex map the app loads. Run once per map box; output goes to `public/maps/<box>.chmap`.
Full walkthrough, formats and the Near East checklist: [docs/worldgen.md](../docs/worldgen.md).

## Setup

```bash
cd tools
python3 -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
```

## Source data (not committed)

```bash
python -m pipeline.fetch   # ~980 MB into data/raw/
```

- Elevation: ETOPO 2022 v1, 60 arc-second global surface GeoTIFF (NOAA NCEI).
- Rainfall: WorldClim 2.1 monthly precipitation, 2.5 arc-minutes; annual = sum of months. Cells where WorldClim has no data are sea.
- Temperature: WorldClim 2.1 monthly means, 2.5 arc-minutes (runoff, growing season and forest).
- Wind: NCEP/NCAR reanalysis monthly means (river travel).

## Run

```bash
python -m pipeline.build_map --box mesopotamia   # writes public/maps/mesopotamia.chmap
```

It prints a river check: the distance from check points (modern towns
upstream, ancient sites on the c. 3000 BCE courses in the south) to the nearest
routed big river. Generated maps are committed so the app works without the
pipeline.

## How it works

1. `frame.py`: the hex grid is laid flat in a Lambert azimuthal equal-area
   projection centered on the box, padded by ~350 km (rounded to an even number of hexes, so ~312–360 km) so upstream catchments
   outside the box still feed its rivers.
2. `sample.py`: rasters are warped to a fine grid (8 px per hex width) and
   averaged per hex. Slope is the mean fine-pixel slope, always measured at
   1.25 km (`SLOPE_RES_M`) so it means the same on 10 km and 15 km maps.
3. `rivers.py`: routing runs on hex vertices, so rivers follow hex edges.
   Vertex elevation is the mean of the touching hexes' *minimum* elevation
   (valley floors). A priority flood from sea/boundary outlets fills pits and
   gives each vertex a receiver; runoff from a monthly water balance of rain and temperature (runoff.py).
   Inflows (`corrections/inflows.json`, `inflows.py`: the Nile, ~2,800 m^3/s
   near Wadi Halfa) add discharge from beyond the grid; sinks
   (`corrections/lakes.json`) end closed basins.
4. `export.py`: the `.chmap` file (JSON header + typed arrays); read by
   `ui/mapFile.ts`.

## Coastline correction

`pipeline/corrections/ancient_coast.json` restores the head of the Gulf
c. 3000 BCE: hexes inside its polygon whose mean elevation today is at most
4 m become sea, so the coast reaches Ur and Lagash. `--no-coast` keeps the
modern coastline.

## Lakes, sinks, inflows and wind

- `pipeline/corrections/lakes.json`: WorldClim has data over lakes, so they come
  out as land and their closed basins spill fake rivers. Lake polygons (Caspian,
  Dead Sea, Van, Urmia, Tuz Gölü, Sevan) become sea; `sinks` (Iranian playas,
  Konya, Aleppo, Damascus, Azraq, the Karakum edge) make a hex's lowest corner an
  outlet. `--no-lakes` skips both; `--basin-report` lists filled pits that spill
  a river (closed basins, but also gorges and guide ends).
- `pipeline/corrections/inflows.json`: rivers entering from beyond the grid.
- `wind.py`: the prevailing wind per cell (`windX`/`windY`, m/s, grid frame), the
  annual mean vector of NCEP/NCAR long-term monthly means. The sim makes upstream
  river travel cheap where it blows up a river's course.

## Marsh, cataracts and painted edits

- `pipeline/corrections/ancient_marsh.json` (`marsh.py`): marsh polygons for the
  lower alluvium c. 3000 BCE, around the Gulf fringe, the central marshes and the
  Hawizeh, and for the northern Nile delta. They set a per-hex marsh fraction from elevation; marsh adds crossing
  cost in the sim.
- `pipeline/corrections/cataracts.json` (`cataracts.py`): rapids that cut river
  travel. It lists Aswan for the Near East map; there are none in Mesopotamia.
- `pipeline/corrections/cultures.json` (`cultures.py`): culture seeds for the sim's
  year-0 culture map, copied into the header (`cultureSeeds`).
- `pipeline/corrections/paint.json` (`paint.py`), if present: edits exported by the
  app's paint tool, applied after everything else.

Format and workflow: [docs/worldgen.md](../docs/worldgen.md), section 7a.

## River guide lines

On the flat southern alluvium the rivers ran on their own levees, so
elevation-only routing merges the Euphrates into the Tigris near Baghdad.
`pipeline/corrections/ancient_rivers.json` holds hand-specified [lon, lat]
waypoints for the c. 3000 BCE courses (Euphrates past Sippar, Kish, Nippur,
Shuruppak, Uruk, Ur; Tigris via Kut and the Shatt al-Gharraf to Girsu and
Lagash; the Nile's Sebennytic branch across the delta). `guides.py` burns each into the routing elevation as a channel 60 m
deep that falls strictly along the line. `--no-guides` routes on terrain alone;
`--guides FILE` swaps in other courses (e.g. a different era).

The grid geometry in `pipeline/grid.py` must stay identical to `sim/grid.ts`.

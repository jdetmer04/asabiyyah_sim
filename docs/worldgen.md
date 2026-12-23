# World generation

> **Status:** the pipeline is built and both maps (`mesopotamia`, `near_east`) are committed. Read this only when rebuilding or extending a map; section 10 is the short version of the conventions. Section 9 is the Near East checklist (built Oct 18); section 11 is what to check before a rebuild.

How the hex map is built from real data, and what it takes to extend it, most
importantly to the wider Near East box with the Nile (section 9). Design intent:
[core-rules.md](core-rules.md) ("World representation"). Conventions: section 10 below and
[CLAUDE.md](../CLAUDE.md). Short pipeline README: [tools/README.md](../tools/README.md).

## 1. Purpose and workflow

The map pipeline is an offline Python package (`tools/pipeline`, numpy + rasterio). It
turns a global elevation raster and a global rainfall raster into one binary `.chmap`
file: per-cell elevation, rainfall, slope and land/sea, rivers routed along hex edges,
and the river vertex network. The app and the milestone checks only read the `.chmap`.

```bash
cd tools
python3 -m venv .venv && source .venv/bin/activate
pip install -e '.[dev]'
python -m pipeline.fetch                          # rasters into tools/data/raw/ (~980 MB)
python -m pipeline.build_map --box mesopotamia    # -> public/maps/mesopotamia.chmap
python -m pipeline.build_map --box near_east      # -> public/maps/near_east.chmap
pytest                                            # pipeline unit tests
```

`build_map` writes `public/maps/<box>.chmap` unless `--out` is given;
`pyproject.toml` also installs it as `build-map`. A default build also adds the map to `public/maps/index.json`, which feeds the
app's map switcher. The app loads `public/maps/<name>.chmap` from `?map=<name>` (default
`near_east`; `?map=test` is the synthetic map in `sim/testMap.ts`), see
[ui/main.ts](../ui/main.ts).

Generated maps are committed; the rasters are not (`tools/data/raw/` is in
`.gitignore`). The app, `npm test` and `npm run batch` then work without Python, GDAL
or half a gigabyte of downloads. The committed map is also a test fixture: every
`checks/milestone*.test.ts` reads `public/maps/mesopotamia.chmap` (and
`checks/neareast.test.ts` reads `near_east.chmap`), so a rebuild can change milestone
results; rerun `npm test` after one. Each header records the build flags (`params`);
both maps were built with all defaults.

## 2. Source data

Downloaded by [fetch.py](../tools/pipeline/fetch.py) into `tools/data/raw/` (files
already present are skipped):

| File | Source | Resolution |
| --- | --- | --- |
| `ETOPO_2022_v1_60s_N90W180_surface.tif` | ETOPO 2022 v1 surface elevation, NOAA NCEI (~466 MB) | 60 arc-sec (~1.85 km) |
| `wc2.1_2.5m_prec.zip` | WorldClim 2.1 monthly precipitation, geodata.ucdavis.edu (~72 MB) | 2.5 arc-min (~4.6 km) |
| `wc2.1_2.5m_tavg.zip` | WorldClim 2.1 monthly mean temperature, same source (~443 MB) | 2.5 arc-min |
| `uwnd.mon.ltm.nc`, `vwnd.mon.ltm.nc` | NCEP/NCAR Reanalysis 1 long-term monthly mean wind at sigma 0.995, NOAA PSL (~0.7 MB each) | 2.5° |

fetch.py and the README record sources and URLs only, not licence terms (the spec
says both are free); check the providers' terms before redistributing the rasters.

ETOPO "surface" includes ocean bathymetry, so sea has negative elevation. Annual
rainfall is the sum of the 12 monthly WorldClim rasters (`annual_rainfall` in
[sample.py](../tools/pipeline/sample.py) rejects a zip without exactly 12 `.tif`s).

**Land vs sea:** a fine pixel is land where WorldClim has data
(`land_f = np.isfinite(rain_f)`); a hex is land when at least half its pixels are
(`hex_fraction(...) >= 0.5`). Elevation plays no part, so moving a shore needs the
coastline correction (3.3), and any water body WorldClim leaves as no-data is sea.

## 3. Pipeline stages

[build_map.py](../tools/pipeline/build_map.py) `main()` runs these in order.

### 3.1 Projected hex frame ([frame.py](../tools/pipeline/frame.py))

Boxes live in [boxes.py](../tools/pipeline/boxes.py) as
`Box(name, lat_min, lat_max, lon_min, lon_max, hex_km)`. `make_frame(box, pad_km=350.0)`:

- Lambert azimuthal equal-area (`+proj=laea`) centered on the box midpoint
  (`Frame.lat0`, `Frame.lon0`), so every hex covers the same ground area.
- `width = round(width_km / hex_km)` with `width_km` measured at mid-latitude;
  `height = round(height_km / (hex_km * ROW_H))`.
- `pad = ceil(pad_km / hex_km / 2) * 2` cells on every side. Routing runs on this
  padded "full" grid so catchments outside the box still feed its rivers; the
  padding is cropped before export. That is 360 km horizontally for both boxes and
  `pad * ROW_H` rows' worth (~312 km) vertically.
- `pad` is even, so inner row 0 is an even full-grid row and odd-r parity agrees.
  Inner coordinates = full coordinates minus `pad` (x) and `pad * ROW_H` (y).
- `x_mid` has `+ 0.25` because odd rows shift half a hex; it centers the grid on
  the projection center on average.

| Box | Inner grid | pad | Full grid | Cells |
| --- | --- | --- | --- | --- |
| `mesopotamia` (29–38°N, 38–49°E, 10 km) | 102 x 115 | 36 | 174 x 187 | 11,730 |
| `near_east` (24–42°N, 26–60°E, 15 km) | 211 x 154 | 24 | 259 x 202 | 32,494 |

The inner grid is a rectangle in the projection: the middles of its edges match the
lat/lon box, the corners do not (section 8).

### 3.2 Fine-grid sampling ([sample.py](../tools/pipeline/sample.py))

`make_fine_grid` lays a projected raster of `FINE_PER_HEX = 8` pixels per hex width
(1.25 km at 10 km hexes, 1.875 km at 15 km) over the full grid plus one hex, and
records the cell under each pixel center (`cell_at`). `warp` reprojects band 1 of
each source onto it, bilinear, nodata -> NaN. Per hex:

- `elevation`: `hex_mean` of all pixels (bathymetry included in coastal hexes).
- `rainfall`: `hex_mean` of land pixels, mm/yr; 0 on sea hexes.
- `slope`: `slope_magnitude` (rise/run via `np.gradient`), averaged over land
  pixels; 0 on sea hexes. Always measured at `SLOPE_RES_M` = 1.25 km, whatever the
  hex size: on the 10 km box that is the fine grid itself; other boxes warp
  elevation (and a one-month WorldClim land mask) onto a second 1.25 km grid. At
  hex/8 the 15 km grid read ~12% flatter on the same ground; now within 1%.
- `floor`, `floodplain`: `floodplain_layer`, on the same 1.25 km grid. The floor is the
  hex's 10th percentile of elevation; the floodplain is the share of its land flatter
  than 0.003 and less than 15 m above the floor. The sim's canals read both.
- Routing elevation: `hex_percentile_low(..., q=--route-percentile)`, default 0 =
  the lowest pixel in the hex. The mean blurs valley floors away; the minimum keeps
  them. Used for routing only, not exported.

### 3.3 Coastline correction ([coast.py](../tools/pipeline/coast.py))

Runs right after `land` is computed. `apply_coast` turns a land hex to sea when its
center (lon/lat from `hex_to_lonlat`) is inside a polygon (even-odd ray casting in
degrees) and its mean elevation is `<= maxElevation`. Land -> sea only; elevation is
unchanged. `--no-coast` skips it; `--coast FILE` replaces
[ancient_coast.json](../tools/pipeline/corrections/ancient_coast.json). A coast file
may also list `cells: [[lon, lat, 1 or 0], ...]` that set land (1) or sea (0) on the
hex containing each point, either way.

Lakes ([lakes.json](../tools/pipeline/corrections/lakes.json), `--lakes`,
`--no-lakes`) use the same polygon format and code right after the coast. WorldClim
has data over every lake, so without them the Caspian, Van, Urmia, Tuz Gölü, Sevan and
the Dead Sea are land, and their closed basins spill fake rivers (section 8).

### 3.3a Painted edits, rainfall, marsh and playas

Right after the coast, painted land/sea edits from `paint.json` apply (section 7a).
Rainfall and slope are then sampled for the final land mask. Rainfall is then corrected
toward station normals ([stations.py](../tools/pipeline/stations.py), `--rain-stations`,
default [rain_stations.json](../tools/pipeline/corrections/rain_stations.json);
`--no-rain-stations` for raw WorldClim): each station's normal over WorldClim (mean of
fine pixels within 3 km) is a ratio; ratios within 15% count as 1 (they anchor the
field), the rest are capped at ×4 either way. A hex's factor is the weighted mean of the
stations' log ratios, weight `exp(-(d/60 km)^2 / 2) / (1 + (d/15 km)^2)`, plus a prior
weight 0.05 on 1, so it fades to no correction ~50 km from any station. The build prints
each station's ratio. Painted rainfall cells are set after it. The marsh layer ([marsh.py](../tools/pipeline/marsh.py)) is computed on
the full grid from `--marsh` (default
[ancient_marsh.json](../tools/pipeline/corrections/ancient_marsh.json); `--no-marsh`
for none). Each land hex inside a polygon takes the largest `value` among the
polygon's `levels: [[maxElevation, value], ...]` that its mean elevation is at or below.
Painted marsh cells then set exact values. Sea is always 0. Marsh does not affect
routing. The playa layer ([playa.py](../tools/pipeline/playa.py), `--playas`, default
[playas.json](../tools/pipeline/corrections/playas.json); `--no-playas`) uses the same
polygons and levels: salt flats of closed basins, which the sim leaves unfarmed (Rule 1).

The oasis layer ([oases.py](../tools/pipeline/oases.py)) comes from `--oases` (default
[oases.json](../tools/pipeline/corrections/oases.json); `--no-oases` for none): points
with `areaKm2` of spring-fed farmland. Each oasis fills the land hexes nearest its point,
one after another, up to one hex's area each, until its area is placed, so the share per
hex means the same at any hex size (a 10 km² oasis is 0.05 of a 15 km hex). The build
prints where each one landed, or "off the map" (counting only hexes inside the crop).
The paint tool can't edit oases yet.

### 3.4 River guide lines ([guides.py](../tools/pipeline/guides.py))

For each guide in `--guides` (default
[ancient_rivers.json](../tools/pipeline/corrections/ancient_rivers.json)):

A guide may set its own `burnDepth` (m): the upper Euphrates guides use 300 m,
because through the Taurus the neighbouring hexes' lowest pixels (the Tigris basin)
lie far below the river's, and a 60 m trench leaks.

1. `guide_cells` projects the waypoints, samples each segment every 0.1 hex and
   keeps the full-grid cells hit, in order, without repeats, so consecutive cells
   are neighbors. Points outside the full grid are dropped.
2. `burn` sets each cell's routing elevation to
   `min(previous level - FALL_PER_HEX, terrain - depth)` (`FALL_PER_HEX = 1.0` m,
   `--burn-depth` default 60 m), skipping sea cells: a trench at least 60 m deep
   that falls strictly in list order. The flood then sends flow down it.

Only the routing elevation is burned. `--no-guides` routes on terrain alone.

### 3.5 River routing on hex vertices ([rivers.py](../tools/pipeline/rivers.py))

`route(width, height, elevation, land, runoff_m, cell_area_m2)`, on the full grid:

- Nodes are hex corners (vertex ids, section 4); links are edges between two
  on-map cells, so rivers run along edges (`edge_vertices[e]`).
- Vertex elevation = mean routing elevation of the 1–3 touching cells.
- Runoff (computed in build_map, `--runoff-model`, default `waterbalance`,
  [runoff.py](../tools/pipeline/runoff.py)): a monthly Thornthwaite–Mather water
  balance per hex from WorldClim's 12 monthly rain and mean temperature values (rain
  scaled to the station-corrected yearly total) and latitude. Thornthwaite PET; snow
  below 0 °C, melting at 100 mm per °C-month; a 100 mm soil bucket whose overflow runs
  off; three years from a full bucket. The 100 mm bucket was chosen against the gauges
  (`scripts/rivergauges.ts`: median |log error| 0.30 at 100 mm, 0.58 at 150, 0.36 at
  60; the linear rule 0.46). `--runoff-model linear` gives the old rule,
  `runoff_coef * max(0, rain - runoff_threshold)` (0.5, 200 mm). Each land cell's volume (`runoff_m * cell_area`,
  `cell_area = sqrt(3)/2 * hex_m^2`) is split equally over its 6 corners.
- Outlets: vertices with fewer than 3 cells (full-grid boundary) or touching sea.
- Priority flood from all outlets: pop the lowest filled level; a newly reached
  vertex gets `filled = max(own, parent's)` and receiver `down = parent`. Pits are
  filled, never trapped. Ties pop in insertion order (a counter): deterministic,
  and flats drain along the shortest path back to where the flood reached them.
- Accumulating in reverse pop order gives `vertex_flow` (m^3/s leaving the vertex);
  an edge's flow is that of the vertex draining across it.

Flow only accumulates (no evaporation, infiltration or channel loss), and each
vertex has one receiver, so the network is a forest and a delta gets one channel.

Two additions ([inflows.py](../tools/pipeline/inflows.py), `route(..., inflows, sinks)`):
- **Inflows** ([inflows.json](../tools/pipeline/corrections/inflows.json),
  `--inflows`, `--no-inflows`): a fixed discharge added at the lowest corner
  (`lowest_corner`) of the full-grid hex containing a point, for rivers whose
  sources lie beyond the padding. The Nile: 2,800 m^3/s at Wadi Halfa (31.35°E,
  21.8°N), ~10 rows above the full-grid edge. The cell must be land.
- **Sinks** (`sinks` in lakes.json): the lowest corner of a hex becomes an outlet,
  so a closed basin's water ends there and the land stays land (playas, terminal
  marshes). A sink only works at a local low point: a river on sloping ground flows past it.
- **River ends** (`riverEnds` in lakes.json): after a first accumulation, the corner of
  the hex with the most flow loses its receiver and flow is accumulated again, so the
  river stops there wherever the ground slopes (inland deltas: the Tejen, the Murghab,
  the Kopet Dag piedmont streams).

After routing, each inflow's main stem (`main_stem`: its entry vertex down the
receiver chain to the outlet) is printed. `--basin-report` prints
filled pits at least 30 m deep that spill at least `--min-flow`
(`spilled_basins`): a hint for missing sinks, though gorges and guide ends show up
too.

### 3.6 Crop and export

After cropping, painted river edges apply to the inner grid (`apply_river_edges` in
[paint.py](../tools/pipeline/paint.py)): the edge gets the painted flow, and flow 0
also cuts the network link along it (`vertexDown`). Cataract marks from `--cataracts`
(default [cataracts.json](../tools/pipeline/corrections/cataracts.json)) and
paint.json snap to inner-grid vertices ([cataracts.py](../tools/pipeline/cataracts.py)).
A point within 0.1 hex of a corner marks that corner (painted marks are exact corners).
Otherwise the point snaps to the corner with the most `vertexFlow` within 1 hex, and
points farther than that from any vertex are ignored.

`crop_rivers(frame, net, min_flow)` maps results to the inner grid. `riverFlow`:
full-grid edge flow where `>= --min-flow` (default 15 m^3/s), else 0, for edges
between two inner cells. `vertexFlow`, `vertexDown`: copied unthresholded for every
inner vertex id; a receiver outside the inner vertex range becomes -1 ("leaves the
map"). The sim's travel network applies its own threshold to `vertexFlow`
(`riverNavMinFlow`, default 100 m^3/s, `sim/paramTable.ts`). `crop_cells` crops per-cell
arrays. `SITES` from [landmarks.py](../tools/pipeline/landmarks.py) go into the header
in inner hex units, unfiltered (the UI drops off-map ones). Then `write_chmap`, the
river check (section 6) and the Ur/Eridu/Lagash nearest-sea distances.

## 4. Grid conventions (Python and TypeScript must match)

[tools/pipeline/grid.py](../tools/pipeline/grid.py) mirrors [sim/grid.ts](../sim/grid.ts).
Change both or neither.

- **Layout:** odd-r offset, pointy-top, odd rows shifted right half a hex.
  Cell = `row * width + col`, row 0 north. World units are hex widths, y down:
  center `x = col + 0.5 * (row & 1)`, `y = row * ROW_H`, `ROW_H = sqrt(3)/2`,
  `HEX_RADIUS = 1/sqrt(3)`.
- **Directions:** 0 E, 1 NE, 2 NW, 3 W, 4 SW, 5 SE; opposite = `(d + 3) % 6`;
  offsets in identical `EVEN_ROW` / `ODD_ROW` tables.
- **Corners:** corner k at `60k - 30` degrees: 0 upper-right, 1 lower-right,
  2 bottom, 3 lower-left, 4 upper-left, 5 top. Edge d spans corners
  `((6 - d) % 6, (7 - d) % 6)` (`edge_corners` / `edgeCorners`).
- **Edges:** a cell owns its E, NE, NW edges: `edge id = cell * 3 + d`, d in 0..2;
  the others belong to the neighbor (`edgeOf` in TS). Per-edge arrays have length
  `cells * 3`, boundary slots unused.
- **Vertices:** each corner is the top (type 0) or bottom (type 1) corner of exactly
  one cell, possibly off the map (`CORNER_OWNER`). Ids index a grid padded by one
  cell: `vertex id = ((row + 1) * (width + 2) + (col + 1)) * 2 + type`, count
  `(width + 2) * (height + 2) * 2`.

Pinned by [tools/tests/test_grid.py](../tools/tests/test_grid.py) (neighbor symmetry,
the corner case shared with `sim/grid.test.ts`, `cell_at` at centers and near
corners, vertex ids at corner positions, shared edges sharing vertices) and
[sim/grid.test.ts](../sim/grid.test.ts) ("matches tools/pipeline/grid.py ids": three
spot values). The direct cross-language check is thin: one corner case and three ids.

## 5. The .chmap format

Writer `write_chmap` ([export.py](../tools/pipeline/export.py)); reader `parseChmap`
([ui/mapFile.ts](../ui/mapFile.ts)). Little-endian:

```
bytes 0-3   "CHMP"
bytes 4-7   uint32 header length N
bytes 8..   N bytes of ASCII JSON header
then each array at an 8-byte-aligned offset from the start of the file
```

Header: `name`, `width`, `height`, `hexKm`, `projection` (proj4), `box`
(`latMin/latMax/lonMin/lonMax`), `sources`, `params` (`runoffModel`, `runoffThreshold`,
`runoffCoef`, `minFlow`, `routePercentile`, `guides`, `burnDepth`, `coast`, `rainStations`, `lakes`,
`inflows`, `marsh`, `oases`, `playas`, `cataracts`, `steppe`, `paint`: file names, null when disabled), `paintEdits` (the full
paint.json that was applied, or null), `landmarks` (`{name, lon, lat, x, y}`),
`cultureSeeds` (see section 7), `version: 1`, and
`arrays: {name: {dtype, offset, length}}` (length in elements). The writer iterates
until the header length is stable, since offsets depend on it.

| Array | dtype | Length | Units |
| --- | --- | --- | --- |
| `elevation`, `rainfall`, `slope` | f32 | cells | m, mm/yr, rise/run |
| `floor`, `floodplain` | f32 | cells | m; share of the hex, 0–1 (optional) |
| `land` | u8 | cells | 1 land, 0 sea |
| `riverFlow` | f32 | cells x 3 | m^3/s, 0 = no river |
| `vertexFlow` | f32 | vertices | m^3/s leaving the vertex |
| `vertexDown` | i32 | vertices | receiver vertex id, or -1 |
| `lon`, `lat` | f32 | cells | degrees at cell centers |
| `marsh` | f32 | cells | marsh fraction 0..1 (optional) |
| `oasis` | f32 | cells | spring-fed share 0..1 (optional) |
| `playa` | f32 | cells | salt-flat share 0..1 (optional) |
| `runoffMm`, `runoffSlope` | f32 | cells | water-balance runoff, mm/yr, and extra runoff per extra mm of rain (optional; the sim's yearly floods use them, else the linear rule) |
| `cataract` | u8 | vertices | 1 = cuts the river travel network (optional) |
| `windX`, `windY` | f32 | cells | prevailing wind, m/s, grid frame (x right, y down; optional) |
| `gdd5` | f32 | cells | growing degree days above 5 °C per year (optional; `climate_layers.py`) |
| `forest` | f32 | cells | potential closed-forest share 0..1 (optional) |
| `ore` | f32 | cells | 1 = copper or tin found here (optional; `ores.py`, `corrections/ores.json`, from the GlobaLID database, CC BY 4.0) |
| `offmapSteppe` | f32 | cells | km of full pasture beyond the map behind an edge cell (optional; `steppe_edges.json`) |

Only `float32`, `int32`, `uint8` are supported (`DTYPES`; anything else is a
`KeyError`). The reader checks magic and `version === 1`, copies each array into its
own buffer, and returns a `WorldMap` ([sim/map.ts](../sim/map.ts); `validateMap`
checks lengths). It uses only `name`, `width`, `height`, `hexKm`, `landmarks` and
`arrays`, plus `paintEdits` for the paint tool. It ignores unknown arrays and throws
on any missing required one, including `lon` and `lat`, which `WorldMap` declares
optional. `marsh`, `oasis`, `playa`, `runoffMm`, `runoffSlope`, `cataract`, `windX`, `windY`, `gdd5`, `forest`, `ore`, `offmapSteppe`, `floor` and `floodplain` are read with an optional getter, so maps
built before them still load; new layers should do the same.

## 6. River check report

After writing, `check_rivers` prints a line per `RIVER_CHECKS` entry in
[landmarks.py](../tools/pipeline/landmarks.py) (`(name, lon, lat, river)`) that lies
inside the inner grid: modern towns upstream, ancient sites on the c. 3000 BCE
courses in the south.

```
  {ok |FAR} {name} ({river}) river {km} km away, flow {best_flow} m3/s
```

It takes river edges (after `--min-flow`) with midpoints within 3 hexes, takes the
largest flow among them (the printed `flow`), and measures the distance to the nearest
edge carrying at least 25% of it. `ok` = within 1.5 hexes (15 km at 10 km hexes,
22.5 km at 15 km); `inf` = nothing within 3 hexes. `FAR` with a big flow usually
means the river is nearby but displaced (merged into its neighbor on flats); a small
flow means only a tributary is near and the main river is missing. The `river` label
is not checked. Mesopotamia passes 23/23 on-map entries (Diyarbakir, 37.91°N, is
off its grid); near_east passes 37/37, including Carchemish and 13 Nile sites from
Aswan to Sebennytos. The trailing nearest-sea lines (`SHORE_SITES`: Ur, Eridu,
Lagash, Buto, when on the grid) check the coast corrections.

Flow against real discharge: `npx tsx scripts/rivergauges.ts [map]` prints the biggest
river edge near ~20 gauges next to an approximate natural mean flow (orders of
magnitude). After the water balance and the catchment guides (Oct 22) every
checked basin's routed area is within ~15% of the real one except the Khabur (1.7×) and
the Jordan (1.4×). Flows: the Euphrates, Tigris, Ceyhan, Orontes, Sefid Rud, Kura,
Zayandeh and Kur within ~30%; the Greater and Lesser Zab, Karun and Seyhan ~0.5–0.65
(Zagros and Taurus crest rain), the Khabur (3.8×, karst), Great Menderes, Jordan and
Qom Rud (~2×) high. A mismatch can be the catchment, not the runoff: compare routed
basin areas with real ones first.

## 7. Corrections workflow

Files are in [tools/pipeline/corrections/](../tools/pipeline/corrections/). They are
global lon/lat data: whatever falls outside a box's full grid is ignored, so Nile
entries can go in the same files without changing the Mesopotamia build. Shapes
(points abridged from the real files):

```json
{ "description": "...",
  "guides": [ { "name": "Euphrates", "notes": "...",
                "points": [[43.30, 33.42, "Ramadi"], [44.25, 33.06, "Sippar"], [46.10, 30.96, "Ur"]] } ] }
```

```json
{ "description": "...",
  "polygons": [ { "name": "Gulf head", "maxElevation": 4,
                  "points": [[46.15, 31.35], [47.60, 31.60], [49.30, 30.50], [46.00, 30.60]] } ] }
```

`load_guides` reads only `name` and the first two numbers of each point (labels and
`notes` are documentation). List guide points **upstream to downstream**: `burn`
descends in list order, so a reversed guide cuts a trench that climbs. Start where
terrain alone still routes correctly and end at or near the sea; a guide ending
inland leaves a 60 m pit that the flood fills, and the course beyond is then set by
flat-fill tie order. Courses are straight between waypoints (expect +/- 1 hex).
Polygons close implicitly; `points` are `[lon, lat]`.

After editing: rebuild, read the report and the log lines
(`coastline correction: N hexes to sea`, `burned guide X: N hexes`), look at the map
in the app, run `npm test`, and commit the `.chmap` with the JSON. `--guides` and
`--coast` take one file each, so another era is a separate file.

Encoded now (c. 3000 BCE):

- **Euphrates:** Ramadi, Fallujah, then the western channel past Sippar, Kish,
  Nippur, Shuruppak and Uruk to Ur. Without it terrain routing merges the Euphrates
  into the Tigris near Baghdad (the rivers ran on their own levees).
- **Tigris:** Samarra, Baghdad, Kut, then the Shatt al-Gharraf (al-Hayy) past Girsu
  to Lagash.
- **Gulf head:** hexes at most 4 m high in a polygon from east of Uruk/Ur to the
  Karun fan become sea, putting the shore near Ur and Eridu after the mid-Holocene
  highstand. The real shore was a broad marsh and lagoon zone, which the marsh layer
  represents.
- **Marshes** (`ancient_marsh.json`), three polygons:
  - the Ur–Eridu–Lagash fringe: 1.0 at or below 5 m, 0.5 at or below 7 m; Uruk stays outside;
  - the central marshes from Qurna up to Amarah (same levels);
  - the Hawizeh: 1.0 at or below 6 m, 0.5 at or below 8 m.

  Together that is 125 hexes, 51 of them full marsh, about 10% of the alluvium's cells.
- **Cataracts** (`cataracts.json`): only the First Cataract at Aswan; on the
  near_east map it snaps onto the Nile's main stem.
- **Nile** (near_east only):
  - Inflow at Wadi Halfa (above). The valley from Aswan to Memphis routes on terrain.
  - A guide for the Sebennytic branch: Memphis, the ancient apex near Heliopolis, Athribis, Busiris, Sebennytos, then the Burullus mouth. Without it the flood drains the Nile along the western desert edge to Abu Qir.
  - The "Nile delta lagoons" coast polygon turns land at or below 0 m north of 31.08°N to sea (the modern lagoons are land in WorldClim).
  - The "Northern Nile delta" marsh polygon gives 1.0 at or below 2 m and 0.5 at or below 4 m (46 hexes).
- **Culture seeds** (`cultures.json`, [cultures.py](../tools/pipeline/cultures.py), `--cultures`, `--no-cultures`): about 20 coarse seeds c. 3000 BCE in 10 families. Seeds within the padded grid go into the header as `cultureSeeds` (`{name, family, culture, x, y}`, inner hex units, possibly off the map); the sim spreads them at year 0 (docs/culture-design.md).
- **Lakes and sinks** (`lakes.json`):
  - Lakes become sea: Caspian, Dead Sea, Van, Urmia, Tuz Gölü, Sevan.
  - Sinks: Namak, Hoz-e Soltan, Kavir, Gavkhouni, Bakhtegan, Maharloo, Jaz Murian, Lut, the Kopet Dag foreland, Konya, Akşehir-Eber, Burdur, Acıgöl, Jabbul, Ateibeh, Azraq.
  - River ends: the Tejen delta (north of Geoksyur), the Kopet Dag piedmont streams before the Uzboy, the Murghab at the map's east edge.
- **Catchment guides** (Oct 22; why each: decisions.md, "Map data"): the Zamantı and Göksu (Seyhan), Gamasiab–Seymareh and the Kermanshah Qarasu (upper Karkheh), the Karkheh past Susa, the Dez to Band-e Qir, the upper Great Zab through Hakkari, the Ceyhan through the Taurus. 300 m burns in mountains only: a deep trench ending in a plain is a pit that pulls in neighbouring rivers.
- **Upper Euphrates** guides (`ancient_rivers.json`, burn depth 300 m): the Karasu (Erzurum, Erzincan, Kemah, Keban), the Murat (Malazgirt, the Muş plain, Genç, Palu, Keban) and Keban–Samsat–Birecik–Carchemish. Without them both source rivers routed into the Tigris.
- **Kur (Fars)** guide (`ancient_rivers.json`): Doroodzan, Marvdasht, Pul-e Khan below Persepolis, Band-e Amir, Kherameh, Bakhtegan. Terrain alone sends it south into Maharloo.
- **Playas** (`playas.json`): the floors of the Kavir (≤ 760 m), Namak, Hoz-e Soltan, Gavkhouni, Bakhtegan and Tashk, Maharloo, Sabkhat al-Jabbul and Jaz Murian.
- **Rain stations** (`rain_stations.json`): 83 normals, mostly anchors; the large corrections are in the southern Zagros (up to ×4) and the dry basins of the plateau (down to ×0.5).

### 7a. Paint tool and paint.json

The app's paint tool (`Paint` in the header; [ui/paint.ts](../ui/paint.ts)) paints
land/sea, marsh, river edges (on with a flow, or off), cataracts and rainfall over the
loaded map. Edits show live, and "Apply to run" restarts the run on the painted map.
"Export paint.json" downloads every edit in this format
([paint.py](../tools/pipeline/paint.py), [ui/paintEdits.ts](../ui/paintEdits.ts)):

```json
{ "coast":      {"cells": [[lon, lat, 1]]},
  "marsh":      {"cells": [[lon, lat, 0.6]]},
  "rainfall":   {"cells": [[lon, lat, 420]]},
  "riverEdges": {"edges": [[lonA, latA, lonB, latB, 0]]},
  "cataracts":  {"cataracts": [{"name": "painted", "lon": 45.58, "lat": 31.66}]} }
```

Each section uses the same schema as the matching corrections file. Cells are
cell-center lon/lat and snap back to the same hex. A river edge is the pair of
cells it separates.

Every value is absolute (rainfall in mm, not a change), so applying a file twice
changes nothing.

Workflow: save the download as `tools/pipeline/corrections/paint.json` (`--paint`
defaults to it when the file exists; `--no-paint` ignores it), rebuild, check the log
lines (`painted ...`), and commit both files. The map header keeps the applied edits
(`paintEdits`), and the tool loads them at startup, so exporting again includes them;
"Erase edits" removes one, and its effect then goes away at the next rebuild.

The live preview approximates the pipeline in two ways:
- Rivers are not rerouted. A painted-on edge is a crossing barrier and irrigates,
  but is not in the travel network; move navigable rivers with guide lines.
- A hex painted from sea to land has 0 rain and slope until the rebuild samples them,
  and gets polygon marsh only then.

## 8. Known limitations and gotchas

- **Flat alluvium needs guides.** On flats the flood drains along the shortest path
  back to where it arrived, unrelated to levee-built courses (Mesopotamia, the Nile
  delta).
- **Closed basins only where listed.** Every depression fills and spills over its
  lowest divide, so a closed basin with runoff makes a fake outflow river unless
  `lakes.json` turns its lake to sea or lists a sink. WorldClim has data over all
  lakes (even the Caspian), so every lake is "land" until listed. Before the fix,
  Lake Urmia's basin sent ~250 m^3/s into the Tigris on the Mesopotamia map, and
  Iran's playas drew straight rivers to the near_east map's eastern edge.
  - Lake Moeris (Faiyum) is deliberately not listed: as an outlet it captures the whole Nile.
  - Lake Nasser (a reservoir) stays land; the Nile crosses its flat surface to Aswan within about a hex of the old valley.
- **No channel losses, no distributaries** (3.5): the water balance (3.5) takes evaporation from the land, not from rivers. Desert rivers that should die out in inland deltas need a river end (3.5); the Kavir's Kal-e Shur still carries ~48 m³/s onto the playa, which the playa layer leaves unfarmed.
- **Projected rectangle vs lat/lon box.** Sized at mid-latitude and rectangular in
  LAEA, the grid misses the box corners: Mesopotamia loses Diyarbakir (37.91°N). The
  near_east inner grid's corners are about (24.2°E, 40.6°N), (61.7°E, 40.6°N),
  (27.6°E, 23.1°N), (58.4°E, 23.1°N): the box's 42°N corners are cut off and land
  west of 26°E / east of 60°E is added in the north. Grid "up" is true north only on
  the central meridian; meridians lean about 9° at the near_east east and west
  edges. Area is exact and shape distortion is only ~1–2% at the corners, so the
  issues are coverage and orientation. Use the `lat`/`lon` arrays, not rows, for
  anything latitude-dependent.
- **Slope is a hex mean.** It is sampled at a fixed 1.25 km on every box (3.2), so
  slope parameters carry over. But a 15 km hex on the Nile mixes the flat
  floodplain with desert cliffs: valley hexes read ~0.0065, above the canal limit,
  so the sim's canals read `floodplain` instead (Dec 22). Movement and rain-fed
  farming still use the mean.
- **Coastal hexes:** mean elevation includes bathymetry, so partly-sea land hexes
  read low and fall to the coast correction more easily. The land mask is only as
  precise as WorldClim (~4.6 km).
- **Sim parameters are per km** (done Oct 18; core-rules.md, "Scale"). Distances
  are in km (`adminReachKm`, `riverCrossKm`, `riverBoardKm`); θ, R₀ and
  `irrigationDecay` are per 10 km hex and scaled by area or distance. Flow
  thresholds (m^3/s) transfer. What doesn't: the one-hex asabiyya frontier band
  and per-edge migration.
- **Shared lists.** One global `RIVER_CHECKS`/`SITES` list serves both boxes
  (off-grid entries are skipped by the report and the UI). `sim/validation.ts`
  bounds the alluvium to the Mesopotamia box (28.5–34°N, 43.5–49.5°E) and defines
  Egypt as 24.05–31.8°N, 29–33.6°E.
- **Spec vs pipeline.** The spec says hex-center sampling and a HydroSHEDS check; the pipeline uses per-hex averages, routes on each hex's lowest pixel, and checks against landmark points instead.
- **Small.** `check_rivers` would crash with no river edges. (Moved from STATUS.md, Oct 21.)
- **Runtime.** `route` and `crop_rivers` loop in plain Python; the near_east full
  grid has ~106k vertices (1.6x Mesopotamia's ~67k).

## 9. The Near East box

Built Oct 18, 2026: `python -m pipeline.build_map --box near_east` writes
`public/maps/near_east.chmap` (211 x 154 hexes at 15 km, ~13 s). The checklist, with
what was done:

### Pipeline (`tools/pipeline`)

1. **Nile inflow.** *Done:* `inflows.json` + `inflows.py`, the "cleaner" option:
   2,800 m^3/s at Wadi Halfa, added at the hex's lowest corner. It flows north and
   reaches the sea with all 2,800 m^3/s.
   - Lake Nasser is land in WorldClim (not an outlet), with its reservoir surface in ETOPO. Routing crosses that flat to Aswan within about a hex of the old valley, and only ~4 rows of it are on the grid.
   - The valley from Aswan to Memphis routes on terrain alone; all 11 valley checks are within 1.5 hexes.
2. **Euphrates/Tigris carried over.** *Done:* all river checks pass at 15 km; the
   southern guides stay separate.
3. **Delta guide and coast.** *Done:* one guided branch (Sebennytic), a lagoon coast
   polygon and a northern-delta marsh polygon (section 7). Terminal lakes:
   `lakes.json` (lakes to sea, sinks), section 8.
4. **Nile check landmarks.** *Done:* 13 Nile `RIVER_CHECKS` (Aswan to Sebennytos)
   plus Carchemish; Egyptian, Levantine, Anatolian and Iranian `SITES`. The shore
   printout covers `SHORE_SITES` on the grid (Buto added).
5. **Cataract layer.** *Done:* the Aswan mark lands on the main stem
   (`checks/neareast.test.ts`).
6. **Wind data.** *Done, as a field rather than a flag:* `wind.py` samples the NCEP
   prevailing wind for every cell (`windX`/`windY`); the sim decides per river link.

### Sim and UI (`sim/`, `ui/`)

7. **Read new layers.** *Done:* `windX`/`windY` optional in `parseChmap`/`WorldMap`.
   Overlays: "Prevailing wind" (speed, with arrows) and "River network (upstream
   cost)" (each cell's cheapest upstream factor; cataracts as red marks).
8. **Cataracts cut the network.** Built earlier; borders do sit near Aswan in sampled
   runs, not yet measured.
9. **Wind rule.** *Done, general:* `upCost` per vertex from `upstreamFactor()` in
   `sim/rules/movement.ts` (tailwind along the course vs `windAssistRef`).
10. **Per-km parameters.** *Done* (core-rules.md, "Scale"); the 10 km map is
    bit-identical.
11. **Validation.** *Done:* "Egypt unifies easily" in `sim/validation.ts`, and
    `checks/neareast.test.ts` (map structure and that the target is scored).
    Speed was ~75 simulated years/s per process on Oct 18; it was ~110 on Oct 21 (current numbers in [STATUS.md](STATUS.md)).

**Result (Oct 18):** with the wind rule Egypt passed 4/24 held-out seeds. It unified first
but didn't hold it. A hand-set Nile discount (rejected) passed 23/24, and cheaper
rivers everywhere unify Mesopotamia as well. Culture then took it to 16/24, and it passes 22/24 now
([STATUS.md](STATUS.md)). Details: core-rules.md (Validation
targets, "Egypt") and
[history/2026-10-18-milestones-1-6-near-east.md](history/2026-10-18-milestones-1-6-near-east.md) (question 6).

## 10. Conventions at a glance

Moved here from CLAUDE.md on 2026-10-21. What an agent needs to know when touching maps or the paint tool.

### Maps

`public/maps/*.chmap` are generated by `tools/pipeline` and committed. Format: documented in `tools/pipeline/export.py`; reader in `ui/mapFile.ts`. River flow is in m^3/s.

Historical corrections live in `tools/pipeline/corrections/`:
- river guide lines (burned into routing)
- the Gulf coast
- marsh polygons (`ancient_marsh.json`) and playa polygons (`playas.json`)
- rain station normals (`rain_stations.json`)
- cataract marks
- oasis points with an area in km² (`oases.json`)
- `paint.json`, exported by the app's paint tool and applied last if present.

Rerun the pipeline after changing any of them and check its river report.

Layers added after the first maps (`marsh`, `oasis`, `playa`, `cataract`, `windX`/`windY`, `gdd5`, `forest`, `ore`, `offmapSteppe`, `floor`, `floodplain`) are optional in `parseChmap` and `WorldMap`, so older maps still load.

Two maps: `mesopotamia` (10 km) and `near_east` (15 km, the app's default). The "Map" dropdown lists `public/maps/index.json`, which `build_map` updates. Both are built with all defaults; every correction file applies to both (entries off a box's grid are ignored). The others:
- `lakes.json`: lakes become sea, `sinks` end closed basins, and `riverEnds` end rivers on sloping ground (inland deltas). WorldClim has data over lakes, and the priority flood spills every closed basin as a fake river.
- `inflows.json`: the Nile enters at Wadi Halfa.

Growing season, forest and off-map steppe (`climate_layers.py`, Oct 29; docs/urbanization-design.md, section 4): `gdd5` from the WorldClim monthly temperatures the runoff stage already reads; `forest` = ramp(rain / PET; 0.6, 1.1) × ramp(summer rain / PET; 0.10, 0.25), faded out from 2,000 to 2,500 m, calibrated on places (closed: Rasht, Lankaran, Colchis, Trabzon, Samsun; open: Konya, Ankara, the Jezira, Yerevan, the Kura lowland, the Troad, the Zagros oak belt; misses: the Mazandaran lowland east of Babol reads dry, the Erzurum plain wooded); `offmapSteppe` from `corrections/steppe_edges.json` (Thrace, the Caucasus passes, the Derbent corridor; segments by side, lon and lat). `--no-climate-layers` and `--no-steppe` leave them out. The sim reads them only with its `thermal`, `forest` and `offmapSteppe` switches.

The prevailing wind (`wind.py`) is the per-cell annual mean wind vector from NCEP/NCAR reanalysis (`uwnd`/`vwnd.mon.ltm.nc` in tools/data/raw), rotated into grid coordinates (`windX`/`windY`, m/s, y down).

Slope is always sampled at 1.25 km (`SLOPE_RES_M`).

### Paint tool

- Painted values are absolute, never deltas, so re-applying is idempotent.
- The pipeline copies the applied paint.json into the .chmap header (`paintEdits`), and the tool starts from it, so an export never drops older edits.
- The live preview doesn't reroute rivers: a painted-on river edge isn't navigable. Navigable courses change through guide lines.
- Code: `ui/paint.ts` (controller), `ui/paintEdits.ts` (edit model, `applyEdits`, the paint.json format, mirrored by `tools/pipeline/paint.py`).

## 11. Before a rebuild: what moves, and what not to redo

From the Phase 2 session's notes and the Oct 22 cleanup ([history/2026-10-21-map-cleanup-notes.md](history/2026-10-21-map-cleanup-notes.md), [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md)). Still open on the map: a thin Marvdasht (Anshan), mis-routed Seyhan, Karkheh and Khabur catchments, patchy Zagros crest rain.

`npx tsx scripts/regionstats.ts near_east 13 1500` prints, per named lat/lon box: rain (P10 / median / P90), farmed cells, mean river access, oasis share, Ymax, people, owned cells and urban share. Add boxes for the places you fix.

Rule 1 amplifies yield (core-rules.md, "Sensitivities": carrying capacity moves ~2.4 times as much as Ymax), so a wrong Ymax on a flat or a margin shows up as a wrong population and as cities. Arid closed basins have the weakest data.

### Things that will move when you rebuild

- **Pinned hashes** (`checks/statehash.test.ts`) change with any map change: expected. Update them with `scripts/statehash.ts` and say why in the commit.
- **Off-map inflows are found from the map** (`offMapWater` in `climate.ts`): flow at a vertex not explained by its runoff and upstream flow, using the header's `params.runoffThreshold` and `runoffCoef`. If you change the runoff rule, keep those params in the header and the sim follows. `checks/climate.test.ts` expects the Nile at 2,700–2,900 m³/s and the normal flow rebuilt within 2% (access-weighted median); if you add inflows or change routing, look at it.
- **Mean-preserving harvests** are recomputed from statics, so Ymax changes need nothing else.
- **Alluvial concentration** has had a thin margin (current score: [STATUS.md](STATUS.md)). Changes that add farmland elsewhere (Anshan, the Kur) take people out of the "densest 100 cells", so watch it (removing the Kavir's playa population was expected to help).
- **Rivers as frontiers** counts big-river edges (≥ 100 m³/s); new or removed rivers shift its chance rate.
- Run `npm run batch -- --seeds 13-36` before and after (or `--compare` against the earlier report) and check STATUS's targets. New layers must be optional in `parseChmap` and `WorldMap` (CLAUDE.md).

### Don't redo

- A Nile-only travel discount and cheaper rivers everywhere were tried and rejected (decisions.md, "Movement, rivers and wind"): no rule may single out a place or a river. The same goes for the map: fix data, not outcomes.
- Measuring slope on the valley floor only nearly tripled the Nile valley's Ymax and made Egypt fragment *more* (core-rules.md, Egypt notes). More food in a corridor isn't more unity. (Revisited Dec 22 for Egypt's population, with overlords on: decisions.md, "Production".)

# Known issues as of Oct 18–19

> History file, moved from [docs/STATUS.md](../STATUS.md) on 2026-10-21; the text is unchanged in substance. This is the whole "Known issues" section of STATUS.md as it stood on Oct 21, kept for reference. Several items are superseded (snapshot size, Near East speed, no persistent entities, Egypt's results, "no automated UI tests"); the ones still true were copied back into STATUS.md. The map-pipeline items at the end largely duplicate worldgen.md section 8. Current numbers and state: [STATUS.md](../STATUS.md). Where to start: [docs/README.md](../README.md).

- **Snapshots grew** with the explain panel's change record: 49 bytes per cell (was 32). 3,000 years of 50-year snapshots is ~35 MB on Mesopotamia and ~95 MB on the Near East. `checks/milestone5.test.ts`'s ~30 MB budget only counts the original five arrays. If memory bites, pack the record (16-bit year, or float16 Π) or snapshot less often.
- **Lifetime and synchrony are metrics, not targets yet:** pass thresholds need a decision (see ROADMAP validation table).

- **Churn and no persistent entities:** ~52 polity births per century (47 before the marsh layer), many of
  them small breakaways of a few cells. The current tuning trades this for
  rise-and-fall cycles. Jack's view: fine for this stage; the real gap is the
  lack of persistent entities (e.g. a city-state that survives for centuries by
  reorienting diplomatically). Cities, diplomacy, tech and culture should cut
  churn later; don't tune it away now.
- **Roundish territories** on uniformly farmable land (rain-fed north). Hexagonal
  shapes are gone, but borders there are still geometric rather than geographic.
- **Empires stay modest:** peaks of ~15–25% of total population and ~55% of the
  alluvium. Larger reach (λ) makes empires that never fall.
- **Milestone 3 river metric** dropped from ~2.4x to ~1.6x after the farmed-land
  rule (its baseline is now mostly river corridor); thresholds were lowered. The
  long-lived-border metric in `sim/validation.ts` is the better measure (2.7–7.6x).
- **Egypt's unity is short:** with culture it passes 16/24, but its unified spells are 125–160 years, not an Old Kingdom's centuries. The likely next mechanism is pastoralists on the desert edges (backlog 5): an outer frontier a unified Egypt could stay cohesive against.
- **More churn with culture:** ~90 polity births per century (from ~60).
- **Earlier Egypt issue** (before culture): Also on the Near East map: consolidation of the alluvium is rarer (14/24), and the delta has a single channel (no Pelusiac/Canopic branches, since routing has no distributaries).
- **Scale effects left alone:** the asabiyya frontier band is one hex wide (so 15 km wide on the Near East map), and migration and expansion speed are per edge. Rivers as frontiers transfers worst to 15 km (15/24 on the 15 km Mesopotamia box).
- **Near East performance:** ~75 simulated years/s per process (32k cells), so a 24-seed batch takes ~2 minutes.
- Asabiyya mostly matters through power; its effect on resistance (ρPA) is real
  now, but the frontier still means "any different owner", not a different people.
- Owned cells that become unfarmed after a config change (e.g. β → 0) stay owned.
- **Marsh sits mostly outside unified states:** whenever one polity holds more than half the alluvium, 84% of marsh people stay outside it (dry land: 43%). That comes mostly from geography (the marsh is at the southern edge) and is likely higher than history, where Akkad, Ur III and Babylon held the south. Some long-lived borders moved from rivers onto marsh edges (rivers as frontiers 24/24 → 21/24).
- **The milestone 6 check is fragile under parameter changes:** it runs only 4 seeds
  and needs 3/4 per target. In the first marsh version, costs 1.5 and 2.5 passed it and 1, 2 and 3 failed one target; the current setting (4 with marsh food) passes.
  Judge changes on the batch (`npm run batch -- --seeds 13-36`), not on that check.
- **Paint tool limits:**
  - The live preview doesn't reroute rivers: a painted-on river edge isn't navigable, and navigable courses still change through guide lines.
  - "Erase" of an edit already built into the map takes effect only after the rebuild.
  - Cataracts can't be painted on the map edge.
  - Edits aren't saved in the browser: export before closing (the page warns).
- Snapshots don't store config; that's fine because config changes drop the
  timeline's future, but a saved run can't be reloaded yet.
- Determinism holds per JavaScript engine only (Math.exp; spec's open point).
- No automated UI tests; the UI was checked by hand in the browser.

Map pipeline (details in [worldgen.md](../worldgen.md), section 8):
- The grid is a projected rectangle sized at mid-latitude, so it doesn't cover
  its lat/lon box exactly (Diyarbakir falls off Mesopotamia; the Near East box
  would lose its 42°N corners and gain land outside 26–60°E).
- Closed basins need listing by hand (`lakes.json` polygons and sinks): the
  priority flood spills any unlisted one as an invented river. `--basin-report`
  lists spilling pits but can't tell basins from gorges and guide ends.
- Lake Moeris (Faiyum) can't be a lake: as an outlet it captures the whole Nile.
  Lake Nasser stays land (the Nile crosses its flat surface to Aswan).
- `parseChmap` requires every original array, including lon/lat, which `WorldMap`
  marks optional; `marsh` and `cataract` are optional, and new layers should be too.
- Small: off-map landmarks are exported unfiltered; `check_rivers` would crash
  with no river edges; a guide ending inland leaves a 60 m pit. One global
  `RIVER_CHECKS`/`SITES` list serves both boxes.
- The spec says hex-center sampling and a HydroSHEDS check; the pipeline uses
  per-hex averages, routes on each hex's lowest pixel, and checks against
  landmark points instead.

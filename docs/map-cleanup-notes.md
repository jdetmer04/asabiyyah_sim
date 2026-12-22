# Notes for the map cleanup (from Phase 2, Oct 21, 2026)

> **Done Oct 22** ([history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md)): station rain correction, playa layer, river ends for the Karakum rivers, a Kur guide, three oases; then runoff from a monthly water balance and upper Euphrates guides (the runoff rule described below is the old one). The "What looks wrong" table below is the state before that. Still open: a thin Marvdasht, mis-routed Seyhan/Karkheh/Khabur catchments, patchy Zagros crest rain (that file).
>
> Advice, not instructions: what the Phase 2 session learned about the Near East map's weak spots, and what to keep in mind while fixing them. Read [worldgen.md](worldgen.md) section 10 for how the pipeline and correction files work; this file only adds what Phase 2 found. Jack's plan (Oct 21): a map cleanup session next, then Phase 3.

## Why the map matters more now

Phase 2 made harvests vary by year (rain on a lattice, floods from runoff upstream; `sim/rules/climate.ts`). Two consequences for the map:

- **Rule 1 amplifies yield** (core-rules.md, "Sensitivities"): carrying capacity moves ~2.4 times as much as Ymax. A wrong Ymax on a flat or a margin now shows up as a whole wrong population, and with boom and bust it shows up as cities.
- **Arid closed basins are where the data is weakest,** and they are exactly where the runoff rule, canal spread and rain margins meet.

`npx tsx scripts/regionstats.ts near_east 13 1500` prints, per named box: rain (P10 / median / P90), farmed cells, mean river access, oasis share, Ymax, people, owned cells and urban share. Add boxes for the places you fix. Numbers below are from that script (seed 13, year 1,500, Phase 2 defaults).

## What looks wrong

| Region | What the map gives | History | Likely cause |
| --- | --- | --- | --- |
| **Dasht-e Kavir** (34–35.5°N, 52.5–56°E) | Median rain 164 mm, yet 139 of 275 cells farmed, ~100,000 people, 32% urban (the highest share of any box) | Settlements on the alluvial fans at its edge (Tepe Sialk, Tepe Hissar); the playa is salt. Its lakes were Pleistocene, not c. 3000 BCE | A 62 m³/s river runs off the Alborz into the Kavir sink, and canal irrigation spreads across *flat* land (`irrigationMaxSlope` 0.003, 60 km reach): the flattest land on the map is the salt playa |
| **Anshan / Kur basin** (29.5–30.5°N, 51.8–53.5°E) | Median rain 193 mm, no river edge at all, 33 of 93 cells farmed, ~6 people per cell, nobody owns it | Anshan (Tal-e Malyan) on the Marvdasht plain, fed by the Kur river and ~300+ mm of rain; a major Elamite centre | The Kur is under the pipeline's 15 m³/s river threshold, so it doesn't exist; check the rain too (Shiraz gets ~320 mm; the hex means here seem low) |
| **Fars–Hormozgan coast** (26–28°N, 52–58°E) | Median rain 267 mm, 362 of 418 cells farmed, ~67 per cell | Elamite coastal sites (Liyan near Bushehr) are real; the far southeast coast was sparse | Rain looks high for the coast (Bandar Abbas gets ~180 mm); hex means may pick up the coastal mountains |
| **Dasht-e Lut** | Unfarmed, empty | Empty | Fine: a control |

Not map problems (so don't fix them here): highland towns in the Zagros and around Lake Urmia come from frequent border wars feeding nucleation (Phase 3's pastoralists are the real fix), and Azerbaijan's urbanization predates Phase 2.

## Ideas (pick what fits; none tested)

- **Terminal salt flats:** an optional per-cell layer (like `marsh`) marking playas (Kavir, Lut, Namak, Gavkhouni, Jaz Murian...), where canal irrigation doesn't spread and Ymax is 0 or near it. `lakes.json` already lists the closed basins as sinks; a playa polygon file in `corrections/` would follow the marsh pattern. Keep the fans at the edges farmable.
- **Transmission losses:** the runoff rule (half the rain above 200 mm, `--runoff-threshold`, `--runoff-coef`) gives arid-basin rivers their full mountain runoff all the way down. Real rivers in closed basins lose much of it to evaporation and infiltration. A loss per km in dry cells would shrink the Kavir river without a hand edit, but it touches every river: check the river report and the Euphrates and Tigris.
- **The Kur:** a guide or `ancient_rivers.json` entry (whichever worldgen.md recommends for a river below threshold) rather than lowering the global threshold, which would add many small rivers everywhere.
- **Rain:** before correcting rain by hand, compare a few hexes with station normals (Shiraz, Bushehr, Bandar Abbas, Kashan, Semnan). A systematic bias from hex means in mountainous terrain is worth knowing before Phase 3, since pastoralists will live on those margins.

## Things that will move when you rebuild

- **Pinned hashes** (`checks/statehash.test.ts`) change with any map change: expected. Update them with `scripts/statehash.ts` and say why in the commit.
- **Off-map inflows are found from the map** (`offMapWater` in `climate.ts`): flow at a vertex not explained by its runoff and upstream flow, using the header's `params.runoffThreshold` and `runoffCoef`. If you change the runoff rule, keep those params in the header and the sim follows. `checks/climate.test.ts` expects the Nile at 2,700–2,900 m³/s and the normal flow rebuilt within 2% (access-weighted median); if you add inflows or change routing, look at it.
- **Mean-preserving harvests** are recomputed from statics, so Ymax changes need nothing else.
- **Alluvial concentration** has the thinnest margin of the targets (median score ~1.1 after Phase 2). Changes that add farmland elsewhere (Anshan, the Kur) take people out of the "densest 100 cells", so watch it. Removing the Kavir's playa population should help it.
- **Rivers as frontiers** counts big-river edges (≥ 100 m³/s); new or removed rivers shift its chance rate.
- Run `npm run batch -- --seeds 13-36` before and after (or `--compare` against the earlier report) and check STATUS's targets. New layers must be optional in `parseChmap` and `WorldMap` (CLAUDE.md).

## Don't redo

- A Nile-only travel discount and cheaper rivers everywhere were tried and rejected (decisions.md, "Movement, rivers and wind"): no rule may single out a place or a river. The same goes for the map: fix data, not outcomes.
- Measuring slope on the valley floor only nearly tripled the Nile valley's Ymax and made Egypt fragment *more* (core-rules.md, Egypt notes). More food in a corridor isn't more unity. (Revisited Dec 22 for Egypt's population, with overlords on: decisions.md, "Production".)

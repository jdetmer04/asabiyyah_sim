# Map cleanup, Oct 21–22, 2026

> Session log, not current: numbers are from this session (Near East, held-out seeds 13–36, 2,000 years, Phase 2 defaults). Current state: [../STATUS.md](../STATUS.md). Decisions: [../decisions.md](../decisions.md), "Map data" and "Production".

Jack's brief: clean up the Near East map, starting from [../map-cleanup-notes.md](../map-cleanup-notes.md) (the Kavir's farmed playa, the missing Kur and empty Anshan, rain on the southern Iranian coast).

## What the notes got right and wrong

- **Right:** the Kavir's farmed salt floor, from a ~60 m³/s river irrigating the flattest land on the map.
- **Partly wrong:** the Kur wasn't missing because of the 15 m³/s threshold alone. **WorldClim itself under-reads the southern Zagros by a factor of 2–4.** Sampled at station points (annual sum of the monthly rasters), against station normals:

| Station | WorldClim mm | Normal mm | Ratio | Source of the normal |
| --- | --- | --- | --- | --- |
| Koohrang | 304 | ~1,400 | 0.22 | literature (approx.) |
| Yasuj | 236 | 817 | 0.29 | NCEI 1991–2020 |
| Eqlid | 161 | 316 | 0.51 | IRIMO 1995–2010 |
| Lordegan | 287 | 555 | 0.52 | IRIMO 1995–2010 |
| Izeh | 371 | 694 | 0.53 | IRIMO 1993–2005 |
| Shiraz | 190 | 324 | 0.59 | NCEI 1991–2020 |
| Semnan | 235 | 137 | 1.72 | NCEI 1991–2020 |
| Damghan | 232 | 116 | 2.0 | IRIMO 2002–2010 |
| Yazd | 113 | 52 | 2.17 | NCEI 1991–2020 |
| Qom | 224 | ~150 | 1.49 | approx. |
| Konya | 483 | 325 | 1.49 | TSMS 1991–2020 |
| Damascus | 275 | ~200 | 1.38 | approx. |

  Most other stations (Mesopotamia, Egypt, the Levant coast, Anatolia, the northern Zagros, the Caucasus) agree within ~20%. The southern coast (Bushehr 0.97, Bandar Abbas 1.17, Jask 0.94) is fine; Lar (1.35) is the one high reading there. So "rain on the southern Iranian coast looks high" was mostly the box mixing in the coastal mountains, not a data error.
- **What the bias did:** no Kur, no Zayandeh Rud, the Karun at ~19% of its real flow and the Karkheh at ~24%, Anshan's plain at Ymax ~0.

## What changed

1. **Station rain correction** (`stations.py`, `rain_stations.json`, 83 stations): a smooth multiplicative field from station ratios (worldgen.md 3.3a). 3,142 Near East land hexes change by more than 5%.
2. **Playa layer** (Jack approved; `playa.py`, `playas.json`, Rule 1): eight basin floors left unfarmed, and canals don't spread onto them.
3. **River ends** (`riverEnds` in lakes.json, `rivers.py`): the Tejen, the Murghab and the Kopet Dag piedmont streams end at their inland deltas instead of running down the Uzboy to the Caspian. Found by scanning for irrigated farmland under 200 mm of rain: the Karakum held ~800,000 of Ymax (400 cells), about as much as the southern alluvium, and was the bright band in Jack's Ymax screenshot.
4. **Kur guide** (`ancient_rivers.json`): east past Marvdasht and Persepolis to Bakhtegan (terrain sent it into Maharloo).
5. **Oases** for Kashan (Tepe Sialk), Damghan (Tepe Hissar) and Jiroft (Konar Sandal), all rough areas. A site check showed Ymax 0 at all three (Hissar only after the rain correction).

Tried and dropped: a higher runoff threshold (250–300 mm, coefficient 0.5–0.7) everywhere. It ends the Kavir river (48 → 3–16 m³/s), but also the Kur (17 → 0) and the Mand.

## Region numbers (seed 13, year 1,500)

| Region | Farmed cells before → after | Ymax per cell | People per cell | Note |
| --- | --- | --- | --- | --- |
| Kavir playa (below 900 m) | 140 → 9 | 763 → 73 | 426 → 47 | urban share is now of very few people |
| Anshan / Kur basin | 33 → 86 | 18 → 255 | 6 → 52 | rain median 193 → 263 mm |
| Marvdasht plain | 2 → 29 | 0 → 296 | 5 → 63 | still thin (see below) |
| Isfahan (Zayandeh) | 0 → 19 | 0 → 331 | 2 → 107 | |
| Susiana | 105 → 105 | 1,274 → 1,462 | 384 → 420 | the Karun doubled |
| Assyria (Mosul–Erbil) | 82 → 82 | 1,753 → 1,541 | 760 → 694 | stations 0.75–0.8 |
| Konya plain | 90 → 90 | 1,581 → 1,271 | 593 → 382 | |
| Fars–Hormozgan coast | 362 → 350 | 228 → 183 | 67 → 54 | |

Bronze Age sites (Ymax at the site's hex, or the best within 20 km): Geoksyur ~4,400, Altyn-Depe ~1,800, Jeitun ~1,800 (the Namazga-culture piedmont, on the map). Gonur and Merv (Margiana, the BMAC proper) are just beyond the east edge. Tepe Sialk and Tepe Hissar 1,080 (oases), Jiroft ~2,200, Tal-e Malyan ~380 (best within 20 km ~1,900), Susa 2,556.

## Batch (24 seeds, paired against `phase2-baseline-ne`)

| Target | Before | After | Seeds worse / better | Seeds passing before → after |
| --- | --- | --- | --- | --- |
| Alluvial concentration | 1.09 | 1.17 | **↓3 ↑21** | 16 → 24 |
| City-states first | 1.53 | 1.67 | ↓10 ↑13 | 24 → 22 |
| Consolidation, then fragmentation | 1.00 | 1.00 | ↓10 ↑8 | 19 → 19 |
| Highland resistance | cap | cap | — | 24 → 24 |
| Rivers as frontiers | 1.47 | 1.25 | ↓16 ↑8 | 23 → 18 |
| Egypt unifies easily | 20/24 | 23/24 | ↓1 ↑4 | |
| Population swing | 1.34 | 1.38 | ↓12 ↑12 | 24 → 24 |
| Collapse synchrony | 1.50 | 1.51 | ↓12 ↑12 | 24 → 24 |
| State lifetimes | 1.18 | 1.24 | **↓3 ↑17** | 24 → 24 |
| Alluvial density | 1.26 | 1.24 | ↓13 ↑11 | 24 → 24 |
| Stasis | 1.14 | 1.14 | ↓14 ↑10 | 24 → 24 |

This is the final map. An earlier build, before three small playa thresholds were fixed (Hoz-e Soltan, Maharloo and Jabbul had marked no hex; now one each), gave alluvial concentration 1.19, rivers 1.44 (17 seeds) and stasis 1.15 (↓7 ↑17): one-hex changes move rivers as frontiers by ~0.2, so it is the noisiest target.

Mesopotamia (`mapclean-meso` vs `phase2-baseline-meso`): no change is significant; every median within ±0.03 but rivers (5.33 → 5.09).

Quick ablation with givens (8 seeds, `reports/ablation-mapclean-quick.md`): "no playas" costs alluvial concentration −0.05 (↓5 ↑1) and Egypt 8 → 5 of 8, neither significant on 8 seeds.

Reports: `reports/mapclean-ne.md`, `reports/mapclean-meso.md`, `reports/ablation-mapclean-quick.md`.

## Left open

- **Mountain runoff is low** (`scripts/rivergauges.ts`): Euphrates 0.42–0.58 of real flow, Greater Zab 0.2, Karun 0.36, Karkheh 0.38, Seyhan 0.17; the Khabur (2.7×) and Great Menderes (1.7×) read high. The linear runoff rule (half the rain above 200 mm) is too stingy in wet mountains and too generous in semi-arid land. A nonlinear rule is a change to every river: for Jack.
- **Marvdasht is still thin** (~63 people per cell): its hexes' mean slope (0.015–0.09) mixes the plain with mountains, so canal access stays near 0 (the Nile valley has the same issue, worldgen.md section 8), and its rain (245 mm) sits between the corrected Shiraz and the uncorrected land around it. A station for the plain itself (Marvdasht, Zarghan) or the Kur's headwaters (Sepidan) would help; none was found with a source.
- **The Kavir river** (~48 m³/s) still exists; only the playa stops it being farmed.
- **Rivers as frontiers** passes on 18 seeds (23 before), median 1.25 (1.47), paired ↓16 ↑8 (not significant). The big-river edges changed (the Uzboy's ~150 m³/s gone, the Karun above 100 m³/s on more edges), and the target is chaotic (see the note under the batch table).

## Sanity check from Jack's screenshots (Oct 22)

Means over years 500–1,800 of seed 13 (people per km² of farmland; relative to the alluvium, against rough historical ratios):

| Region | Per farmed km² | × alluvium | Rough history c. 2500 BCE | Likely cause |
| --- | --- | --- | --- | --- |
| Sumer and Akkad alluvium | 5.3 | 1 | 1 | |
| Nile delta | 6.4 | 1.2 | ≥ 1 | |
| Egypt, valley and delta | 4.9 | 0.9 | 1–2 (the densest land of antiquity) | hex-mean slope thins canal access in the valley (worldgen.md section 8) |
| Kura–Aras lowland (< 300 m) | 4.2 | 0.8 | ~0.1 (Kura–Araxes villages; canals only from the Iron Age) | irrigation from two big rivers on flat land: Rule 1 can't tell it from Sumer |
| Gilan–Mazandaran coast (< 300 m) | 4.7 | 0.9 | ≪ 0.1 (Hyrcanian forest) | 1,000+ mm of rain gives full rain-fed yield; no forest in Rule 1 |
| Gorgan plain | 2.7 | 0.5 | real (Tureng Tepe, Shah Tepe) | fine |
| Anatolian plateau | 2.4 | 0.45 | ~0.15–0.3 (many EB towns, small) | no temperature or season length in Rule 1 |
| Upper Mesopotamia | 2.5 | 0.5 | ~0.5 | fine |
| Levant | 2.3 | 0.4 | ~0.3–0.5 | fine |

Not map errors: the start puts farming everywhere at year 0, so every fertile region builds states in parallel, while the real Kura lowland and the Caspian coast came late. Candidates, none built: forest clearing as a given (closed forest where rain is high), a growing-season factor from temperature, and Jack's earlier start with settlement spreading from a few cores (ROADMAP open questions), or Phase 6 technology diffusion.

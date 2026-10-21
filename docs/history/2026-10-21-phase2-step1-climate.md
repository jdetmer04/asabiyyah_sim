# Phase 2, step 1: the climate input, read by nothing (Oct 21, 2026)

> Session log. The design is [../shocks-design.md](../shocks-design.md) (section 6.1); code is `sim/rules/climate.ts`. Open this to see how the harvest field behaves, how off-map inflows are found, and where its time goes. Nothing here changes the sim with `harvests` off (pinned hashes unchanged).

## What was built

- **`harvests` switch** (default off) and six parameters in a new "Shocks and pressure" group: `shockScaleKm` 400, `rainCv` 0.25, `shockDecadal` 0.3, `shockCentennial` 0.1, `inflowCv` 0.2, `floodResponse` 1.
- **Climate stream:** its own `Rng`, seeded from the run seed with a fixed salt. `SimContext.seed` is new. The weather is identical whatever the politics do (tested: a different hysteresis gives the same anomalies).
- **State:** `DynamicState.climate` (optional, present only once harvests have run, so a run without them snapshots and hashes as before). It holds the climate Rng state, this year's anomaly and its decadal and centennial parts per lattice node and per inflow (~70 series on the Near East), and the per-cell `harvest`. `restore()` replaces or drops it explicitly.
- **Rule 1's yearly Ymax, computed but unread:** harvest = Ymax(this year's rain h and flood F) ÷ normal Ymax, for farmed cells. Rain-fed factor f(R h); irrigated access min(1, ra F^γ); marsh and oasis shares unchanged.
- **Irrigation source:** `computeProductionStatics` now also returns `irrigationSource`, the river vertex each cell's access spreads from (values of Ymax and riverAccess unchanged).
- **Overlay** "Harvest (this year ÷ normal)", diverging around 1; **explain panel** line "This year's harvest ×H (rain ×h, its river's flood ×F)".
- **Map:** the runoff constants (`runoffThreshold`, `runoffCoef`, `minFlow`) were already in the `.chmap` header's `params`; `parseChmap` now reads them into an optional `WorldMap.runoff` (defaults when missing). No pipeline change, no map rebuild.

## Off-map inflows, found from the map

The flow at each vertex minus its own runoff (the pipeline's rule: half the rain above 200 mm, split over a cell's six corners) minus the flow from upstream is water that came from off the map. There are no negative residuals on either map, so the rule matches the pipeline exactly. Counting only water that stays on the map (vertexDown ≥ 0), entries of ≥ 15 m³/s:

| Map | Entries |
| --- | --- |
| Near East | the Nile 2,800 m³/s (32.9°E 23.6°N), a Thracian river 295 (26.5°E 40.9°N), two edge entries of 100 and 84, Kura tributaries of 36, 26 and 15 |
| Mesopotamia | the Euphrates 367 (39.0°E 37.9°N), tributaries of 92, 54, 40 and 21 |

Each gets its own anomaly series (`inflowCv`); smaller residuals stay steady.

## Speed

| Version | climate() per year (Near East) |
| --- | --- |
| First: every land cell, all 66,456 vertices, runoff split over six corners | 1.82 ms (~19% of a tick) |
| Only vertices draining to irrigated land (25,311); each cell's runoff to its outlet corner | 0.57 ms |
| Flow summed between irrigation sources only (2,396); Rule 1 folded into per-cell constants; unfarmed runoff cells use their nearest node's rain | 0.38 ms (~4%) |

Whole sim, alternating runs (1,000 years, seed 13; this machine was slow that day): off 98, 105, 97; on 96, 96, 98 years/s.

Fidelity of the one-corner runoff: weighted by the irrigated access that depends on each source, the normal flow matches the pipeline's within 0.7% at the median and 2.8% at P90 on the Near East (0.3% and 2.0% on Mesopotamia). The worst source carrying ≥ 100 m³/s is off by 6.5%. Since F is the ratio to this same normal flow, it is consistent.

## How the harvest behaves (Near East, seed 13, 600 years)

Output-weighted regional harvest by zone. Cell-level numbers are for cells with ≥ 30% of their zone's median Ymax, so near-empty margin cells don't dominate.

| Zone | Farmed cells | Cell: mean, sd, P5, years < 0.8 | Region: mean, sd, lag-1, lag-10 autocorrelation |
| --- | --- | --- | --- |
| Rain-fed margin 200–300 mm | 3,098 | 1.34, 1.53, 0.00, 43% | 1.27, 0.38, 0.33, 0.12 |
| Rain-fed 300–500 mm | 3,214 | 0.97, 0.43, 0.29, 34% | 0.97, 0.14, 0.28, 0.14 |
| Rain-fed > 500 mm | 3,875 | 0.96, 0.12, 0.67, 9% | 0.95, 0.04, 0.28, 0.12 |
| Alluvium | 505 | 0.99, 0.29, 0.53, 21% | 0.96, 0.15, 0.38, 0.24 |
| Egypt | 236 | 1.00, 0.15, 0.75, 9% | 0.99, 0.13, 0.27, 0.08 |

- The margin is the volatile zone and the wet north and west the stable one, as the design predicted: Wilkinson's zone of uncertainty comes from the existing f ramp.
- Egypt's harvest is almost as variable region-wide as per cell: river-wide shocks ("wider, not larger").
- Correlations of regional harvest: Egypt with the alluvium −0.03; Egypt with the margin −0.06; the margin with the alluvium 0.47. The alluvium's flood with northern highland rain (lat > 36.5°, > 800 m): 0.49. The alluvium's flood index has sd 0.26 (the Euphrates' yearly flow varied by roughly a quarter to a third).

**Variability shifts mean yields (Jensen's inequality).** f is a ramp clamped at 0 and 1, so averaged over years the margin yields 27% more than in an average year, while wet land loses ~5% (no gain above full rain) and the alluvium ~4% (bank cells already at full access lose in low floods and gain nothing in high ones). Once Rule 1 reads the harvest (step 2), that moves mean carrying capacity: up on the margins, slightly down on wet land and the alluvium. Question for Jack in STATUS (recommendation: mean-preserving, so the map's calibration stays and the shocks only add variance).

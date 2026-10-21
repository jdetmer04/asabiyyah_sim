# Phase 2, step 0: the measures and their baseline (Oct 21, 2026)

> Session log. Current numbers are in [../STATUS.md](../STATUS.md); the design is [../shocks-design.md](../shocks-design.md). Open this to see how the Phase 2 measures behave on the pre-Phase 2 sim, or why collapse synchrony passes from the start.

## What was added

`sim/validation.ts` (no sim change, so the pinned hashes are unchanged; the recorder costs ~0.1 s per 2,000-year run):

- `RunRecorder` keeps per-tile people (`tileP`, from year 500), the tiles holding ≥ 2% of the map's carrying capacity (`heavyTiles`, 20 on the Near East), and each significant polity's first collapse (`collapses`: sample year and capital position in km).
- Four new targets, after the existing six:
  - **Population swing:** the median heavy tile's largest fall from a running peak, bar 0.25 (`largestFall`).
  - **Collapse synchrony:** for pairs of collapses > 600 km apart, the share within one sample (25 y), divided by chance on the sample grid, (3N − 2)/N²; bar ≤ 1.5 (`collapseSynchrony`). A collapse is a significant polity (ever ≥ 1% of people) dying or falling below half its peak people, counted once per polity.
  - **State lifetimes** (guard): median of significant polities in 150–450 y.
  - **Stasis** (guard): ≥ 60% of 25-year polity windows without border change.
- `RunScore.population` holds swing, tiles, φ_P (φ over heavy tiles' people), collapse count, far pairs and the synchrony ratio. Batch, ablation and `--compare` reports show φ_P beside φ_A.

## Baseline: Near East, seeds 13–36, 2,000 years

`reports/phase2-step0-baseline.md`. Existing targets are unchanged.

| Target | Median score (P25) | Seeds passing | Raw (mean over seeds) |
| --- | --- | --- | --- |
| Population swing | 0.08 (0.07) | 0/24 | median tile's largest fall 2.0% |
| Collapse synchrony | 1.52 (1.46) | 24/24 | 0.99× chance; ~100 collapses per run |
| State lifetimes | 1.29 (1.23) | 24/24 | median 352 y (139 significant polities per run) |
| Stasis | 1.22 (1.21) | 24/24 | 73.3% |

Also: φ_A 0.387, φ_P 0.757. φ_P is high only because every tile follows the same slow drift toward K; with a 2% swing there is almost no variance to synchronize, so it means nothing yet (as the design predicted).

## Collapse timing by distance (seeds 13–16 Near East, 13–14 Mesopotamia)

Same definition as the target, but split into distance bands between capitals. 1 = chance; pairs in brackets.

| Seed | 0–150 km | 150–300 | 300–600 | 600–1,200 | > 1,200 |
| --- | --- | --- | --- | --- | --- |
| NE 13 | 0.22 (554) | 1.24 (629) | 1.07 (1099) | 0.94 (2105) | 1.12 (1718) |
| NE 14 | 0.46 (631) | 1.07 (672) | 1.06 (1130) | 0.97 (2778) | 1.02 (2292) |
| NE 15 | 0.36 (457) | 1.28 (532) | 1.06 (1048) | 0.95 (2305) | 1.16 (1014) |
| NE 16 | 0.28 (443) | 1.20 (581) | 1.06 (1028) | 0.94 (2394) | 0.96 (1119) |
| Meso 13 | 0.62 (1323) | 1.15 (2529) | 1.11 (4723) | 1.01 (2593) | 2.94 (7) |
| Meso 14 | 0.72 (1028) | 1.10 (1958) | 0.89 (3518) | 1.07 (2268) | 3.43 (6) |

- Under 150 km, neighbours collapse together *less* than chance: when one falls, the other usually takes its land.
- At 150–300 km there is a slight excess (1.1–1.3): contagion through conquest, which is real history.
- Beyond 300 km, timing is independent. (Mesopotamia's > 1,200 km cells have 6–7 pairs: noise.)
- Collapses per century from year 500 show no map-wide waves (e.g. NE 13: 9 13 8 5 5 8 5 11 4 4 9 8 10 4 8).
- Lifetimes are widely spread, not a clock: P10 140–195 y, P50 ~350, P90 650–900 (Near East).

So by this measure, gap 2 ("states fall in step", noted Oct 18–20, before Phase 1) is not present in the current sim. Either Phase 1 (cities, walls, war costs) removed it, or what Jack saw is something the measure doesn't catch: phase-locking of neighbours' cohesion (φ_A is still 0.39), or similar *shapes* of rise and fall rather than similar dates. Question for Jack in STATUS.

## Speed

Unchanged: 109 years/s (Near East, seed 13, 2,000 years), recorder 0.1 s.

# Phase 2, step 5: adoption (Oct 21, 2026)

> Session log. Current numbers are in [../STATUS.md](../STATUS.md); the design and "As built" in [../shocks-design.md](../shocks-design.md). Open this for the full 24-seed ablation after Phase 2, the test changes the new defaults required, and the Mesopotamia stasis check.

## What changed (Jack approved, Oct 21)

- Defaults: `harvests` and `devastation` on; `asabiyyaDecay` 0.0075 (was 0.01). `townLeaveYears` stays 0 (revisit with Phase 4 trade).
- `pressure` removed (code in commit 4acf556); `famine` was removed earlier (d6253f5).
- New guard target **alluvial density**: the alluvium's mean people over its carrying capacity from year 500, bar 0.6 (Jack, Oct 21). Phase 2 lowers mean density (Mesopotamia map, seed 1, year 1,500: 0.86 of K with neither mechanism, 0.71 with harvests only, 0.59 with both), and no other target watched absolute density.
- core-rules.md: "Revised" notes on Rules 1 and 3, the qualified principle, and a "Sensitivities" section. CLAUDE.md points to it.
- `scripts/regionstats.ts` (region boxes: rain, farming, people, urban share) and [2026-10-21-map-cleanup-notes.md](2026-10-21-map-cleanup-notes.md) for the map session.

## Tests the new defaults touched

- Pins: all four updated (behavior changed on purpose). The "everything off" pin also switches off `harvests` and `devastation`, so it still covers the old code paths.
- Milestone 2 checks and the Rule 2 unit test ("settles near carrying capacity", "stable over the last century") and milestone 3 ("does not flicker") test the spec's early rule sets in a static world: they now run with `harvests: false, devastation: false`.
- Snapshot budget 80 → 88 bytes per cell (the harvest and the surplus average; ~120 MB for 6,000 years, under the 150 MB cap). Jack approved.
- **A real bug the timeline test caught:** restoring a snapshot taken before optional state existed (`surplusMean`, year 0) left the newer state in place, so the replay diverged. `restore()` now drops state keys the snapshot lacks and copies in those the state lacks.

## Full ablation (Near East, seeds 13–36, Phase 2 defaults)

Report: `reports/ablation-phase2.md` (alluvial density was added after it ran, so it has no column here). Median score (change) and seeds worse ↓ / better ↑; bold = one-sided (sign test, p ≤ 0.1).

| Switched off | Alluvial concentration | City-states before territorial states | Consolidation, then fragmentation | Highland resistance | Rivers as frontiers | Egypt unifies easily | Population swing | Collapse synchrony | State lifetimes | Stasis | Births per century | Median lifetime (y) | Largest city 
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- 
| baseline | 1.09 | 1.53 | 1.00 | 10.00 | 1.47 | 20/24 | 1.34 | 1.50 | 1.18 | 1.14 | 151 | 383 | 20265 
| no culture dynamics | 1.11 (+0.01) ↓10 ↑14 | 1.62 (+0.09) ↓12 ↑12 | 1.00 (+0.00) ↓8 ↑9 | 10.00 (+0.00) ↓0 ↑0 | **1.17 (−0.30) ↓20 ↑4** | 24/24 (+4) ↓0 ↑4 | 1.34 (+0.01) ↓13 ↑11 | 1.49 (−0.01) ↓11 ↑13 | **1.30 (+0.12) ↓0 ↑23** | **1.19 (+0.05) ↓0 ↑24** | 173 | 345 | 20578 
| no cultural frontier | 1.01 (−0.08) ↓15 ↑8 | 1.62 (+0.08) ↓11 ↑13 | 1.00 (+0.00) ↓10 ↑5 | 10.00 (+0.00) ↓0 ↑0 | 1.46 (−0.01) ↓13 ↑11 | **13/24 (−7) ↓9 ↑2** | **1.36 (+0.02) ↓6 ↑18** | 1.47 (−0.03) ↓12 ↑12 | **0.93 (−0.26) ↓24 ↑0** | **1.07 (−0.08) ↓23 ↑1** | 110 | 482 | 20134 
| no cities | 1.13 (+0.03) ↓9 ↑11 | 1.62 (+0.08) ↓12 ↑10 | 1.00 (+0.00) ↓8 ↑6 | 10.00 (+0.00) ↓0 ↑0 | 1.31 (−0.16) ↓14 ↑10 | 21/24 (+1) ↓1 ↑2 | 1.32 (−0.01) ↓13 ↑11 | 1.51 (+0.01) ↓12 ↑12 | 1.16 (−0.02) ↓14 ↑10 | 1.14 (−0.01) ↓14 ↑10 | 146 | 387 | 0 
| no walls | 1.10 (+0.01) ↓11 ↑10 | 1.61 (+0.08) ↓8 ↑14 | 1.00 (+0.00) ↓6 ↑7 | 10.00 (+0.00) ↓0 ↑0 | **1.19 (−0.28) ↓19 ↑5** | 23/24 (+3) ↓0 ↑3 | 1.35 (+0.01) ↓16 ↑8 | 1.51 (+0.01) ↓8 ↑16 | 1.20 (+0.02) ↓8 ↑15 | 1.15 (+0.01) ↓10 ↑14 | 153 | 379 | 10900 
| no war losses | 1.14 (+0.04) ↓12 ↑10 | 1.48 (−0.05) ↓14 ↑9 | 1.00 (+0.00) ↓6 ↑9 | 10.00 (+0.00) ↓0 ↑0 | **1.16 (−0.31) ↓18 ↑6** | 17/24 (−3) ↓5 ↑2 | 1.36 (+0.03) ↓9 ↑15 | 1.50 (+0.00) ↓12 ↑12 | **1.11 (−0.07) ↓21 ↑3** | **1.17 (+0.03) ↓2 ↑22** | 162 | 407 | 21348 
| no persistence | 1.09 (−0.01) ↓10 ↑12 | 1.61 (+0.07) ↓9 ↑10 | 1.00 (+0.00) ↓6 ↑8 | 10.00 (+0.00) ↓0 ↑0 | 1.38 (−0.09) ↓13 ↑11 | 21/24 (+1) ↓0 ↑1 | 1.33 (−0.01) ↓14 ↑10 | 1.53 (+0.03) ↓9 ↑15 | 1.16 (−0.02) ↓12 ↑6 | 1.13 (−0.01) ↓16 ↑8 | 144 | 391 | 19581 
| no nucleation | 1.09 (+0.00) ↓9 ↑12 | 1.68 (+0.14) ↓7 ↑14 | 1.00 (+0.00) ↓8 ↑8 | 10.00 (+0.00) ↓0 ↑0 | 1.34 (−0.13) ↓15 ↑9 | 20/24 (+0) ↓0 ↑0 | 1.29 (−0.05) ↓15 ↑9 | 1.53 (+0.03) ↓10 ↑14 | 1.17 (−0.02) ↓10 ↑11 | **1.15 (+0.01) ↓7 ↑17** | 149 | 386 | 11168 
| no harvest variability | **1.21 (+0.12) ↓2 ↑20** | 1.89 (+0.35) ↓9 ↑15 | **0.50 (−0.50) ↓14 ↑5** | 10.00 (+0.00) ↓0 ↑0 | **0.83 (−0.63) ↓21 ↑3** | 21/24 (+1) ↓2 ↑3 | **0.24 (−1.09) ↓24 ↑0** | 1.49 (−0.01) ↓14 ↑10 | **1.10 (−0.09) ↓17 ↑6** | **1.28 (+0.14) ↓0 ↑24** | 109 | 415 | 17962 
| no devastation | **1.22 (+0.13) ↓1 ↑22** | **1.50 (−0.03) ↓19 ↑5** | **1.50 (+0.50) ↓4 ↑12** | 10.00 (+0.00) ↓0 ↑0 | **1.36 (−0.11) ↓18 ↑6** | 20/24 (+0) ↓3 ↑3 | **1.19 (−0.15) ↓23 ↑1** | 1.50 (−0.00) ↓10 ↑14 | **1.36 (+0.18) ↓0 ↑24** | **1.10 (−0.04) ↓20 ↑4** | 168 | 329 | 24115

Readings:
- **Harvest variability** is the swing (1.34 → 0.24 without it). Without it, rivers as frontiers falls to 0.83 and consolidation to 0.5: the moving populations keep borders and unifications in motion.
- **Devastation** adds swing and holds churn down (births 168 without it) at a cost to alluvial concentration (1.22 without it).
- **Cultural frontiers** remain the biggest single mechanism for Egypt (13/24 without them) and lifetimes.
- **Walls, war losses and culture dynamics** carry rivers as frontiers (1.16–1.19 without each).

## Mesopotamia stasis

The Mesopotamia map fails stasis on every seed (24%). Seeds 13–20: 25.3% with Phase 2 off and δ 0.01, 24.6% with Phase 2 off and δ 0.0075, 23.8% with harvests only. So it predates Phase 2. Stasis counts any border change in a 25-year window, so it depends on hex size; and Jack expects Sumer to turn over faster than the rest of the Near East (Early Dynastic city-state wars, the King List's moving kingship), with re-foundings mostly at existing cities (dynasties shuffling rather than new states). Its bar is set on the Near East.

## Speed

`scripts/speed.ts`, seed 13, 2,000 years, a quieter machine: Near East 99 years/s, Mesopotamia 201.

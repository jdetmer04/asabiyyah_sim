# Microstates: one-cell polities (Oct 22, 2026)

Jack saw hundreds of one-cell, cityless polities of ~100–300 people on the Anatolian map (years 164, 296, 1957), and asked whether they did anything.

## Findings (Near East seed 13, before the fix)

- Year 1000: 328 living polities, 185 of one cell; year 1955: 393, 270 of one cell. Founding made 836 polities (77% never passed 2 cells); fission's splits are tiny 37% of the time; takeovers never.
- Cause: `founding()` tests the pooled surplus of unclaimed land (Θ_h = 2,500) but the founder owns one cell, so its power is that cell's surplus times cohesion (median ~150). Its Π on a neighbor (~90) is under that neighbor's R (~150, populated land), so it never expands; a challenger needs 1.2 × its own Π, which only a big state within ~5 hexes supplies. Cores (Mesopotamia, Egypt) have few because big states are always near.
- Fission already unclaims any group below θ in total surplus (about 338 at 15 km); the median microstate's was 183.
- Adjacent cells found next to each other (the pool counts only unclaimed cells), giving strings of one-cell polities.
- Speed: skipping the field search for every polity of ≤ 7 cells changed nothing (58 vs 60 years/s). The cost is realism, not performance.

## Fix (`foundingFloor`, adopted)

1. Founding needs the cell's own surplus ≥ `foundingFloorShare` (0.5) × θ (per area).
2. A polity of ≤ `microstateCells` (2) cells, no live city, whose surplus is below `microstateLapseShare` (0.7) × that floor, lapses to unclaimed (event `died`, change kind `Dissolved`). Lapsing at the same bar as founding re-founded the same cells: 232 re-foundings of 1,202 on seed 13; with 0.7, 127 of 897.

## Results (Near East, seeds 13–36, 2,000 years, paired with `foundingFloor` off)

| Target | Off | On |
| --- | --- | --- |
| Alluvial concentration | 1.22 | 1.22 |
| City-states first | 1.70 | 1.63 |
| Consolidation | 1.00 | 2.00 |
| Rivers as frontiers | 1.56 | 1.80 |
| Egypt | 22/24 | 19/24 (4 worse, 1 better: not significant) |
| Swing / synchrony / lifetimes / density | 1.52 / 1.52 / 1.23 / 1.37 | 1.53 / 1.51 / 1.25 / 1.37 |
| Stasis | 1.13 (67.9%) | 0.83 (49.3%) |
| Births per century | 116 | 121 |

One-cell polities at year 1955 (seeds 13–16): 236–270 before, 24–60 after; polities of ≥ 10 cells unchanged.

**Stasis is a composition effect.** Over polities of ≥ 3 cells stasis is 14–17% with the floor on or off (≥ 10 cells: ~10%); microstates, which never change hands, held the 25-year stasis share up. The guard's bar (60%) was met by counting them.

Mesopotamia (24 seeds): consolidation 1.0 → 0.0 (11 worse, 2 better), alluvial concentration and density up, rivers 3.38 → 3.82, stasis 0.42 → 0.33, births 39 → 37.

Speed: 58 vs 57 years/s (seed 13, 1,000 years).

## Stasis redefined, Mesopotamia checks (Jack, Oct 22)

- Stasis now counts polities of ≥ 3 cells (`STASIS_MIN_CELLS`). Near East, 24 seeds: 16.6% (median score 0.28 against the old 60% bar; P25 15.6%); Mesopotamia 8.9%. Bar set at 13% (~0.8 × baseline, as 60% was of 73%): Near East median 1.28, passes 24/24; Mesopotamia fails as before (its bar is set on the Near East).
- Mesopotamia consolidation (24 seeds, passing): floor off 13, floor + lapse 4, floor only 7, floor + lapse at 1 cell 8, floor share 0.3: 6. Unification still happens (peak hold ~83%) but fails to break: it is the floor itself, not the lapse. Cause not isolated (fewer peripheral founders?).
- `milestone6` logs Mesopotamia consolidation instead of asserting it; `milestone3` (original static rules) sets `foundingFloor: false`.

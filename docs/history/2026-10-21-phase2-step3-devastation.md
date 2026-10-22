# Phase 2, step 3: devastation, and the townsfolk variant (Oct 21, 2026)

> Session log. Design: [../shocks-design.md](../shocks-design.md), section 6.4 (D1). Open this for the step 3 batches, the quick ablation, why cities emptied and refilled, and the `townLeaveYears` variant. Defaults unchanged (`harvests`, `devastation` off; `townLeaveYears` 0), so the pinned hashes hold.

## What was built

- **`devastation`** (switch) and **`devastationLoss`** ε 0.5: Ymax × (1 − ε I), I the cell's insecurity (~50-year average of the cell or a neighbour changing hands). Applied in Rule 1 and in migration's pressure, through one function, `yieldFactor` (production.ts), shared with the harvest.
- Insecurity is tracked whenever walls or devastation are on. Nucleation now checks `walls` itself, so "no walls" still means no farmers in town (Jack, Oct 21; tested).
- Explain panel: "Devastated by recent wars: output ×…".
- Ablation row "no devastation".
- **`townLeaveYears`** (cities group, default 0 = as before): farmers who moved into town when war came leave over about that many years once it passes; they still move in at once. Built as a variant for Jack; see below.

## Batch: harvests + devastation against harvests alone (Near East, seeds 13–36)

| Target | Harvests | + devastation |
| --- | --- | --- |
| Alluvial concentration | 1.21 | 1.09 (↓21 ↑0) |
| City-states first | 1.46 | 1.62 |
| Consolidation, then fragmentation | 2.00 | 1.00 |
| Rivers as frontiers | 1.55 | 1.45 |
| Egypt | 23/24 | 21/24 |
| Population swing | 1.17 (30.5%) | 1.32 (33.6%) (↓1 ↑23) |
| State lifetimes | 1.55 (294 y) | 1.31 (338 y) |
| Stasis | 1.12 (67.0%) | 1.14 (68.6%) |
| Births per century | 202 | 175 |
| Largest city | 24,700 | 20,200 |
| Urban % alluvium / Egypt | 26.4 / 21.7 | 22.6 / 16.4 |

(The lifetime score falls because the median moves toward the 450-year upper bound.)

## Urbanization by region (seeds 13–16, mean from year 300)

| Region | No Phase 2 | Harvests | + devastation | + devastation, townLeaveYears 50 |
| --- | --- | --- | --- | --- |
| Alluvium | 23.7% | 26.4% | 21.7% | 28.4% |
| Egypt | 19.3% | 22.1% | 16.7% | 20.7% |
| Kura / Azerbaijan | 13.0% | 14.8% | 11.3% | 13.5% |
| Zagros / Urmia above 1,000 m | 4.4% | 7.8% | 6.4% | 8.0% |
| Anatolia | 8.5% | 10.2% | 7.8% | 9.2% |
| Levant | 9.8% | 14.2% | 10.9% | 12.2% |
| Cities ≥ 3,000 halving within 25 y | 4.4% | 7.3% | 7.8% | 4.6% |

## Why cities empty and refill

Of the cities ≥ 3,000 that halve within 25 years, 95–97% lose most of it in **resident farmers** (nucleation), not tribute-fed people; 30–40% change holder at the time, ~27% are abandoned. Residents are set each pass from current catchment insecurity and the farmers within a commute, so they leave as fast as they came when a war zone calms down or harvests thin the farmers around a city.

**`townLeaveYears`** (in at once, out over N years, never more than the farmers nearby; an unclaimed town keeps leaving slowly) on harvests + devastation, seeds 13–20, paired with the 24-seed batch above:

| | 25 years | 50 years |
| --- | --- | --- |
| Cities halving within 25 y | 5.8% | 4.6% |
| Alluvial concentration | 1.02 (↓7 ↑1) | 1.06 |
| Rivers as frontiers | 1.31 | 1.21 (↓6 ↑2, not one-sided) |
| Consolidation | 1.50 | 2.00 |
| Other targets, births, stasis | unchanged | unchanged |
| Urban % alluvium / Egypt | 25.5 / 18.6 | 28.3 / 21.6 |

(The 25-year column is from a first version that emptied unclaimed towns at once.) It removes the flicker but makes every region more urban, the highlands included, so it doesn't answer the highland excess. Left at 0 for Jack.

## Quick ablation (seeds 13–20), base: harvests + devastation

Report: `reports/ablation-step3-quick.md`.

| Switched off | Alluvial conc. | City-states | Rivers | Egypt | Swing | Lifetimes | Stasis | Births/century | Largest city |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baseline | 1.13 | 1.62 | 1.36 | 8/8 | 1.34 | 1.29 | 1.13 | 172 | 20,100 |
| no devastation | 1.22 (↑5) | 1.45 | 1.57 | 8/8 | 1.16 (↓8) | 1.53 (↑7) | 1.12 | 200 | 24,600 |
| no harvest variability | 1.23 (↑7) | 1.66 | 0.78 (↓7) | 7/8 | 0.26 (↓8) | 1.23 | 1.26 (↑8) | 123 | 17,900 |
| no cultural frontier | 1.00 (↓8) | 1.84 (↑7) | 1.65 | 7/8 | 1.33 | 1.07 (↓8) | 1.04 (↓8) | 115 | 20,100 |
| no culture dynamics | 1.07 (↓7) | 1.55 | 0.91 (↓7) | 8/8 | 1.34 | 1.48 (↑7) | 1.23 (↑8) | 203 | 20,800 |
| no war losses | 1.07 | 1.50 | 1.00 | 7/8 | 1.28 | 1.26 | 1.18 (↑7) | 183 | 21,000 |

Devastation without harvests barely moves population (swing 6.5%): harvests make the swing, devastation adds to it where wars are and cuts churn. Without harvests, devastation hurts rivers as frontiers (0.78).

## Speed (Near East, seed 13, 1,000 years, two alternating runs)

Off: 103, 107; harvests: 87, 82; harvests + devastation: 90, 89 years/s. Still under the 100 guard; the cost follows the extra polities (births 172 vs 114 per century), not the mechanisms.

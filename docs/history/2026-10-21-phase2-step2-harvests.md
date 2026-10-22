# Phase 2, step 2: harvests feed Rule 1, the surplus memory, famine (Oct 21, 2026)

> Session log. Design: [../shocks-design.md](../shocks-design.md), sections 6.2–6.3. Open this for the step 2 batches and ablation, why power reads a 30-year surplus average instead of the 5-year mean, and why famine is left off. Defaults are unchanged (`harvests` off), so the pinned hashes hold. **Famine was removed after this log** (Jack: overkill for now); its code is in commit d6253f5.

## What was built

- **Mean-preserving harvest** (Jack, Oct 21). Each farmed cell's harvest is divided by its long-run mean, so variability changes no cell's average yield. Without it, the clamped rain ramp raised the 200–300 mm margin's average yield by 27% and lowered wet land's and the alluvium's by 4–5% (Jensen's inequality).
  - Rain-fed cells (no river access): the harvest is linear in f(R h) and a cell's z is a standard normal, so the mean is integrated exactly (trapezoid over z in [−6, 6], step 0.1).
  - Irrigated cells: sampled over 200 years of yearly-only weather from a fixed seed, in antithetic pairs (each year and its mirror image).
  - Check, 3,000 years of yearly weather, output-weighted: every zone 1.000 ± 0.001. Statics cost ~210 ms with harvests on (~100 ms without), at init and on config changes.
  - The decadal and centennial parts now start from their long-run spread, so the first century is as variable as later ones.
- **Rule 1 reads it:** Y = harvest × Ymax (1 − e^(−P/L)); migration's pressure u uses the same Y.
- **The field pass reads a surplus average** (`surplusMemory` τ_S, 30 years; see below).
- **Famine (F1)**, its own switch: ΔP = −μ max(0, cP − Y)/c (`famineLethality` μ, 0.2). `DynamicState.famine` (optional) keeps a ~25-year moving sum of the share lost (overlay "Famine") and the people lost since the last pass. A **`famine` event** fires when a living polity loses ≥ 2% of its people in one interval.
- **Ablation rows** "no harvest variability" and "no famine". The ablation now **skips rows that change nothing** on the run's base config: with both switches off by default they don't run, and with `--config` turning them on they do.

## Why power reads a 30-year average, not the 5-year mean

Surplus is the thin margin above subsistence (about a fifth of output at equilibrium), so a harvest 15% short cuts it by three quarters. With the designed 5-year mean (Near East, seeds 13–36, harvests only):

| | Baseline | 5-year mean | 30-year average |
| --- | --- | --- | --- |
| Births per century | 114 | 359 | 202 |
| Stasis | 73% | 38% | 67% |
| Median lifetime | 352 y | 211 y | 294 y |
| Egypt | 22/24 | 15/24 | 23/24 |
| City-states first (median score) | 1.60 | 1.08 | 1.46 |
| Population swing | 2% | 31% | 30.5% |

Screens on seeds 13–20 with a moving average of 15 years: births 244, stasis 60%; 30 years: births 200, stasis 67%. Making migration ignore the harvest changed nothing (births 377, stasis 37%), so the churn was power, not people moving. The swing is the same at every memory, so it doesn't come from the churn.

**Where the swing comes from:** Rule 1's carrying capacity responds about 2.4× as strongly as the harvest. L (the labor scale) is fixed, so a 10% better harvest raises K by ~23% and a 10% worse one lowers it by ~24% (x* from 1.03 to 1.26 or 0.78). The decadal and centennial weather parts then move regional populations by tens of percent.

## Batches (Near East, seeds 13–36, 2,000 years, paired against the step 0 baseline)

| Target | Baseline | Harvests | Harvests + famine (μ 0.2) |
| --- | --- | --- | --- |
| Alluvial concentration | 1.25 | 1.21 (↓16 ↑2) | 1.02 (↓24 ↑0) |
| City-states first | 1.60 | 1.46 | 1.34 (↓18 ↑6) |
| Consolidation, then fragmentation | 1.00 | 2.00 | 1.00 (↓11 ↑2) |
| Highland resistance | 10 | 10 | 10 |
| Rivers as frontiers | 1.13 | 1.55 (↓6 ↑18) | 1.29 |
| Egypt unifies easily | 22/24 | 23/24 | 20/24 |
| Population swing | 0.08 | 1.17 (↓0 ↑24) | 2.14 (↓0 ↑24) |
| Collapse synchrony (guard) | 1.52 | 1.49 | 1.46 |
| State lifetimes (guard) | 1.29 | 1.55 | 1.21 |
| Stasis (guard) | 1.22 | 1.12 | 0.95 (fails) |
| Births per century | 114 | 202 | 100 |
| φ_A / φ_P | 0.39 / 0.76 | 0.18 / 0.28 | 0.16 / 0.26 |
| Swing (raw) | 2% | 30.5% | 54% |
| Largest city | 22,200 | 24,700 | 19,800 |
| Urban % alluvium / Egypt | 21.7 / 18.1 | 26.4 / 21.7 | 24.2 / 20.5 |

Gentler famine, seeds 13–20: μ 0.1 gives swing 47%, stasis 58.6%, alluvial concentration 1.02; μ 0.05 gives swing 41%, stasis 60.3% (on its bar), alluvial concentration 1.11. Famine hits the alluvium hardest because its harvest varies more than wet rain-fed land's (17–21% of years more than 20% short, against 7–9%), so its density falls below its neighbours'.

## Quick ablation (seeds 13–20), base: harvests on, famine μ 0.05

Report: `reports/ablation-step2-quick.md`. Main rows (median score; ↓↑ paired seeds; bold in the report = one-sided):

| Switched off | Alluvial conc. | City-states | Rivers | Egypt | Swing | Lifetimes | Stasis | Births/century | Stasis % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baseline | 1.11 | 1.46 | 1.22 | 7/8 | 1.64 | 1.35 | 1.00 | 141 | 60.3 |
| no harvest variability | 1.25 (↑7) | 1.72 | 1.17 | 6/8 | 0.09 (↓8) | 1.30 | 1.22 (↑8) | 111 | 73.2 |
| no famine | 1.22 | 1.45 | 1.57 | 8/8 | 1.16 (↓8) | 1.53 (↑7) | 1.12 (↑8) | 200 | 67.2 |
| no cultural frontier | 1.09 (↓7) | 1.52 | 1.45 | 5/8 | 1.67 | 1.04 (↓8) | 0.88 (↓8) | 80 | 52.3 |
| no culture dynamics | 1.14 | 0.92 | 1.44 | 6/8 | 1.65 | 1.59 (↑8) | 1.04 (↑8) | 177 | 63.1 |

The other rows (cities, walls, war losses, persistence, nucleation) move nothing new beyond what the Oct 21 ablation showed. Harvest variability is what makes the swing (1.64 → 0.09 without it) and halves φ_A and φ_P. Famine adds swing but costs stasis, lifetimes and alluvial concentration.

## Speed (Near East, seed 13, 1,000 years, three alternating runs each)

| Config | Years/s |
| --- | --- |
| everything off (defaults) | 102, 102, 103 |
| harvests | 90, 90, 90 |
| harvests + famine | 98, 98, 99 |

The climate step itself is ~4% (step 1). The rest is behavior: harvests alone has ~75% more polity births than the baseline (202 vs 114 per century), and every living polity costs cost searches. With famine, births fall back to ~140 per century and the speed with them.

## Urbanization by region (Jack's look at a run, Oct 21)

Jack saw boom-and-bust in Anatolia and Fars, cities emptying and refilling with the weather, bigger cities, Egypt more urban and insecure, and heavily urbanized highlands (Azerbaijan, which was already so before Phase 2, and Godin Tepe to Lake Urmia). Measured on seeds 13–16, mean over samples from year 300 (urban people over all people; city sizes include nucleated farmers):

| Region | Harvests off | Harvests on |
| --- | --- | --- |
| Alluvium | 23.7% | 26.4% |
| Egypt | 19.3% | 22.1% |
| Kura / Azerbaijan (lat ≥ 38.5°, 44–50.5°E) | 13.0% | 14.8% |
| Zagros / Urmia above 1,000 m (33.5–38.5°N, 44.5–49°E) | 4.4% | 7.8% |
| Anatolia (west of 40°E, north of 36.8°N) | 8.5% | 10.2% |
| Levant (34–37°E, 31–36.5°N) | 9.8% | 14.2% |

Cities of 3,000+ that halve within 25 years: 4.4% of city-samples without harvests, 7.3% with. Likely cause: nucleation follows current catchment insecurity, and harvests nearly double polity births, so towns fill when wars come and empty when they pass. Not changed yet; step 3 (devastation) acts on the same insecurity.

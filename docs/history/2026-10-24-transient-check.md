# Transient check (Oct 24)

Do the validation targets pass because of the mechanisms, or only because the run starts on an empty map that fills up? Near East, seeds 13–20, 8,000 years each, every target scored on four 2,000-year windows (0–2000, 2000–4000, 4000–6000, 6000–8000), each re-based so that it is scored as if it started at year 0. Script: `scripts/transient.ts`. No change to sim behavior (statehash pins unchanged).

## Predictions (written before the runs)

Committed before the first 8,000-year run, so they can't be adjusted afterwards.

**Expected to hold in later windows:**
- *Alluvial concentration*: the densest cells sit where the land is richest; that is geography, not transient. Same score in every window.
- *Highland resistance*: at its cap from the start; a structural effect of mountain travel costs.
- *Rivers as frontiers*: geography plus border hysteresis; noisy, but no reason to depend on the fill-up.
- *Consolidation, then fragmentation*: rise and fall is the attractor the sim cycles on, so a 2,000-year window should hold about as many episodes as today's (about one). If anything more, since today's window spends its first centuries filling up.
- *Population swing*: measured from re-based year 500, already past the boom in today's window; crises and climate keep happening in steady state. Holds.
- *Collapse synchrony* (guard), *Alluvial density* (guard): hold; neither depends on the start.
- *State lifetimes* (guard): holds, but the median shorter than today's 361 y, because early states expand into empty land and live long.
- *Stasis* (guard): holds, roughly the same share.

**Expected to fail or degrade:**
- *City-states before territorial states*: the target is a claim about the start of history. In a later window it asks for no polity with half the alluvium in the window's first 300 years and at least 3 sizeable polities on average before the first one. In steady state that is a lottery on where the window falls in the unification cycle. Expected: median score below 1, about half the seeds or fewer passing.
- *Egypt unifies easily*: one of its three parts ("unifies sooner than the alluvium") also depends on where the window falls; the "longer spell" part should hold if the Nile's geography drives it. Expected: fewer seeds passing than today, about half.

**End of the transient:** population (~5× in 300 years) settles first, by year ~300–500; mean asabiyya and the polity count later, as the first generation of states ages out, by year ~800–1,000. Overall estimate: about 1,000 years.

## Method

`npx tsx scripts/transient.ts --seeds 13-20 --years 8000` (~4 min; `--years 12000` ~8 min). One worker per seed. At each window's start the worker attaches a fresh `RunRecorder(map, grid, from)`; its `from` re-bases sample years, and `scoreRun` counts only events from `from` and polities born from `from` on, so a window is scored like a run starting at year 0. With `from = 0` the code path is unchanged: window 0 matches `npm run batch -- --seeds 13-20` byte for byte on all 8 seeds, and the statehash pins didn't move. The worker also records whole-map series every 25 years. Raw data: `reports/transient-oct24.{md,json}` (8,000 years) and `reports/transient-oct24-12k.{md,json}` (12,000 years, run afterwards to see whether the weak 6000–8000 window was noise). Both git-ignored.

What a fresh recorder does differently in a later window: border ages, peak shares and peak people start from zero at the window's start (as they do at year 0). A polity that collapsed before the window can have its first in-window collapse recorded. Polities alive at the start but born earlier are left out of lifetimes, since their spans would be cut off at the start.

## Results: targets × windows

Median score over 8 seeds (1 = on the bar), then seeds passing. The first four windows are the 8,000-year runs; the last two come from the 12,000-year runs (same seeds, so the first four columns are identical in both).

| Target | 0–2000 | 2000–4000 | 4000–6000 | 6000–8000 | 8000–10000 | 10000–12000 |
| --- | --- | --- | --- | --- | --- | --- |
| Alluvial concentration | 1.22, 7/8 | 1.22, 8/8 | 1.14, 7/8 | 1.21, 8/8 | 1.19, 8/8 | 1.20, 8/8 |
| City-states before territorial states | 1.73, 5/8 | 1.64, 6/8 | 1.66, 7/8 | **0.54, 2/8** | 1.17, 5/8 | **0.75, 4/8** |
| Consolidation, then fragmentation | 1.00, 7/8 | 1.50, 7/8 | 1.50, 6/8 | 2.00, 8/8 | 2.00, 8/8 | 1.00, 7/8 |
| Highland resistance | 10 (cap), 8/8 | 10, 8/8 | 10, 8/8 | 10, 8/8 | 10, 8/8 | 10, 8/8 |
| Rivers as frontiers | 1.73, 8/8 | 1.48, 8/8 | 1.57, 8/8 | 1.74, 7/8 | 1.85, 7/8 | 1.75, 8/8 |
| Egypt unifies easily | 6/8 | 6/8 | 6/8 | **2/8** | **3/8** | **3/8** |
| Population swing | 1.40, 8/8 | 1.57, 8/8 | 1.64, 8/8 | 1.61, 8/8 | 1.48, 8/8 | 1.58, 8/8 |
| Collapse synchrony (guard) | 1.55, 8/8 | 1.45, 8/8 | 1.52, 8/8 | 1.57, 8/8 | 1.58, 8/8 | 1.52, 8/8 |
| State lifetimes (guard) | 1.24, 8/8 | 1.31, 8/8 | 1.30, 8/8 | 1.29, 8/8 | 1.27, 8/8 | 1.28, 8/8 |
| Alluvial density (guard) | 1.36, 8/8 | 1.29, 8/8 | 1.29, 8/8 | 1.35, 8/8 | 1.28, 8/8 | 1.32, 8/8 |
| Stasis (guard) | 1.26, 8/8 | 1.45, 8/8 | 1.49, 8/8 | 1.50, 8/8 | 1.54, 8/8 | 1.52, 8/8 |

Other measures (medians over seeds):

| Measure | 0–2000 | 2000–4000 | 4000–6000 | 6000–8000 | 8000–10000 | 10000–12000 |
| --- | --- | --- | --- | --- | --- | --- |
| Alluvium unified (≥ 50% held by one polity; share of samples) | 0.15 | 0.14 | 0.14 | 0.14 | 0.11 | 0.13 |
| Egypt unified, share of samples | 0.39 | 0.17 | 0.40 | 0.11 | 0.17 | 0.20 |
| Seeds with the alluvium unified at the window's start | 0/8 | 0/8 | 0/8 | 2/8 | 0/8 | 3/8 |
| Polities with ≥ 5% of the alluvium while it is split | 5.3 | 5.0 | 5.0 | 4.9 | 4.9 | 5.0 |
| Median lifetime (y) | 363 | 343 | 345 | 350 | 355 | 353 |
| Births per century | 116 | 113 | 113 | 112 | 111 | 113 |
| Stasis % | 16.4 | 18.8 | 19.4 | 19.4 | 20.0 | 19.8 |
| Largest city | 20,300 | 20,300 | 20,400 | 20,400 | 18,900 | 19,700 |
| Urban % alluvium | 18.6 | 21.1 | 20.3 | 19.2 | 19.3 | 20.0 |
| **Cohesion synchrony φ_A** | **0.188** | 0.042 | 0.034 | 0.044 | 0.065 | 0.037 |
| Takeovers | 47 | 39 | 40 | 44 | 42 | 46 |

### Targets that are ill-defined in a later window, and why

- **City-states before territorial states** reduces, after year 0, to one question: does no polity hold half the alluvium within the window's first 300 years? (`firstLarge >= 300`.) Its second part (≥ 3 sizeable polities on average before then) is never the binding one: while the alluvium is split it holds ~5 such polities in every window. When the window opens unified (2/8 and 3/8 seeds in two windows) the target fails at once with "0.0 polities before". So in steady state the target is a lottery on where the window falls in the unification cycle. Its stationary pass rate, counted over every 25-year start from year 2000 to 11,700 on the 12,000-year runs (3,112 starts), is **0.55**. From year 0 the rate is **0.81** (39 of 48 seeds, 13–60, checked on 300-year runs; 5/8 on seeds 13–20, which were unlucky). So the empty start does lift this target, from a coin flip to ~80%: nobody can hold half the alluvium before states exist and grow. That lift is all of its margin. With a median-over-seeds rule, a 0.55 rate passes or fails a batch by chance (the 2000–12000 windows passed 3 of 5).
- **Egypt unifies easily**: its "Egypt unifies sooner than the alluvium" part is a race from the window's start, so it is also partly a lottery, and from year 0 Egypt wins it easily (median first unification year 75, against ~640 for the alluvium). After year 2000, 20/40 seed-windows pass. A stationary reading (Egypt unified a larger share of the time, a longer longest spell, and that spell ≥ 100 y) passes 22/40. Egypt is unified 11–40% of the time against the alluvium's 11–15%, so it is still unified somewhat more often, but by much less than in today's window (39% against 15%). Today's 20/24 rests mostly on the transient.
- **Thresholds in absolute years.** `SYNCHRONY_FROM = 500` (synchrony, population swing, collapses, alluvial density, the Phase 3 means), `after(300)` (highland resistance, city measures), `year >= 100` and `firstLarge >= 300` (city-states first) all exist to skip the fill-up. Re-based, they cost a later window its first 300–500 years of evidence for no reason. With a spin-up they should all be 0, except city-states first, where the 300 is the claim itself.
- **Consolidation** counts episodes in the window. A window that opens unified gets its first break counted only if the alluvium re-unifies first (`unified` starts false), which undercounts slightly. Still well defined.
- **Cohesion synchrony φ_A** (a reported measure, not a target) is the one big transient artefact. In today's window it is 0.19; in every later window 0.03–0.07. The drift of mean asabiyya from 0.29 to 0.35 over the first ~2,000 years is a common trend in every tile, and φ measures common variance. The STATUS line "φ_A rose 0.15 → 0.27 with Phase 3" is a change in how the transient trend looks, not in how cycles synchronize.

## Where the transient ends

Per 250-year bin, the median over seeds of each seed's bin mean, in standard deviations of the steady-state bin medians (4,000–8,000) away from the steady-state mean. A variable has settled once it stays within 2 SD.

| Series | Steady state (4,000–8,000) | 0–250 | 250–500 | 500–750 | 750–1000 | 1000–1500 | 1500–2000 | 2000–2500 | Settled by |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| People | 4.73 M | 1.92 M | 3.85 M | 4.54 M | 4.89 M | 4.84 M | 5.03 M (+2 SD) | 4.88 M | ~750, then a ~6% overshoot until ~2,000 |
| Largest polity's share | 6.0% | 4.3% | 5.9% | 5.7% | 7.1% | 6.5% | 5.8% | 5.5% | ~500 |
| Largest share of the alluvium | 36% | 24% | 38% | 35% | 39% | 37% | 35% | 34% | ~250 |
| Urban share | 12.8% | 7.5% | 11.5% | 12.7% | 12.2% | 12.4% | 12.5% | 12.5% | ~500 (stays slightly low until ~2,500) |
| Living polities | 222 | 69 | 161 | 178 | 199 | 192 | 207 | 215 | ~2,000–2,500 |
| Mean asabiyya | 0.354 | 0.309 | 0.288 | 0.307 | 0.328 | 0.332 | 0.343 | 0.349 | ~2,500–3,000 |

There are two time scales. The fast variables (people, shares, urbanization) settle in 500–750 years. The slow ones, the polity count and above all mean asabiyya, creep for 2,000–3,000 years. Asabiyya is still 3% below its steady state at year 2,000. Seed ranges over the steady state are narrow (people 4.63–4.88 M, polities 208–232, asabiyya 0.349–0.360), so the creep is real, not noise. It shows in the targets as stasis (16.4% → 19–20%) and in consolidation (more episodes later). **Estimate: the transient ends at about year 2,000. The drift after that is under 3% in any series (polity count 3%, asabiyya 1.4%).** Today's whole scoring window is inside the transient for the slow variables.

## Predictions against results

| Prediction | Result |
| --- | --- |
| Alluvial concentration, highland resistance, rivers as frontiers hold | Right: all hold in every window |
| Consolidation holds, if anything more episodes later | Right: 1.0 → 1.5–2.0 (back to 1.0 in the last window) |
| Population swing, collapse synchrony, alluvial density hold | Right; swing a bit higher later (1.40 → ~1.6) |
| State lifetimes hold, median shorter than 361 y | Right, but small: 363 → 343–355 y |
| Stasis holds at about the same share | Holds, but **wrong on size**: it rises 16.4% → 19–20%. The transient depresses it (young, growing states change borders every window) |
| City-states first: median below 1, about half the seeds or fewer passing | **Half right.** The stationary pass rate is 0.55, so medians land on either side of 1 (3 of 5 later windows passed). Not a clear fail, but a coin flip; the transient lifts it to ~0.8 |
| Egypt: about half the seeds | Right: 20/40 after year 2000, against 6/8 (and 20/24 in STATUS) today |
| Transient ends ~1,000 years | **Wrong**: fast variables by ~750, but polity count and asabiyya keep drifting to ~2,000–3,000 |

## What it implies for a spin-up

- **Length: 2,000 years** (1,000 would leave asabiyya ~6% and the polity count ~13% short of steady state). At ~70 years/s that is ~30 s per run, doubling a batch. Cheaper: spin up once per seed and save a snapshot (snapshots exist; they don't store config yet, see STATUS), then rerun from it while the spin-up code and config are unchanged. A config change, though, needs its own spin-up, or the batch measures a step response.
- **Targets that need rethinking with a spin-up:**
  - *City-states before territorial states* is a claim about the origin of states, which a spun-up world has already passed. In steady state it is a 55% lottery. Either score it on the spin-up itself (from the true start), or replace it with a stationary statement: the alluvium is split most of the time (unified 11–15% of samples now) and holds ≥ 3 sizeable polities while split (~5 now). Both hold comfortably.
  - *Egypt unifies easily*: drop "sooner" and use the stationary parts (unified more of the time, longer spells). On steady-state windows that passes ~22/40, which is the honest current state: Egypt is only slightly easier to unify than the alluvium once the head start is gone.
  - *Absolute-year thresholds* (`SYNCHRONY_FROM`, `after(300)`, `year >= 100`) become 0.
  - *Stasis* bar (13%, set at 0.8× of 16.6%) and *φ_A* would be re-baselined: stasis ~19.5%, φ_A ~0.04.
- **Targets a spin-up won't disturb:** alluvial concentration, highland resistance, rivers as frontiers, consolidation (better), population swing, collapse synchrony, lifetimes, alluvial density. These come from the mechanisms and the map, not from the fill-up.
- Caveat: 8 seeds; the six windows per seed are consecutive stretches of one run, not independent draws. The Egypt and city-states numbers for single windows swing by ±3 seeds from window to window.

# Urbanization: build log and sweeps (Oct 29 to Nov 1, 2026)

> Session log, not current: moved out of [../urbanization-design.md](../urbanization-design.md) on 2026-12-22. What is built now is its "As built"; current numbers are in [../STATUS.md](../STATUS.md). Run lengths, seeds and switch names are those of the day (`reachStartKm` is now `reachFloorKm`; `spinUp` and `reachRamp` are removed). "Section N" means that section of the design file. Entries are in the order they were written there, not by date.

## Jack's answers (Oct 29)

1. Rule 1's equation change: approved.
2. `canalStart`: probably one natural share everywhere.
3. Clearing as capital: open to it, but it may be minor. Measured: static forest alone cuts the Pontic coast's density 0.52 → 0.18 and the Caspian coast's 0.54 → 0.31 of the alluvium's, and Anatolia and the Kura by 0.04–0.07 ("As built" below). Clearing over time would change only how fast the coasts fill, so forest stays static.
4. The Kura lowland: expects off-map herders and the map layers together to hit it harder than either alone; accept it as a finding only if it still keeps pace after that.
5. Fishing: build it in step A. (There is no Levant coast food adjustment in the sim or the map today, only the station rain correction.)
6. The three measures of section 7 become targets.
7. Keep the absolute-year skips for now and watch the data, synchrony above all (likely spin-up dependent).

## As built: step A, map layers (Oct 29)

Built as section 4 proposes, each behind a switch, first off by default; Jack adopted all four on Oct 29 and they are now on (statehash pins 1, 2 and 4 re-pinned): `thermal`, `forest`, `fishing`, `offmapSteppe`; `given` rows in `ABLATIONS`; overlays "Growing season", "Forest", "Steppe beyond the map edge"; an inspector line ("Land: farm yield ×0.62 for a cold season ..."). Pipeline: `tools/pipeline/climate_layers.py` and `corrections/steppe_edges.json` (Thrace at half depth, the Caucasus passes thin, the Derbent corridor full; the Karakum edge rejected, its herders arrive c. 2000 BCE). Both maps rebuilt; every older array is byte-identical. Cost ~2% (69 against 71 years/s).

Measures (`scripts/urbanization.ts`), medians over seeds 13–36, then paired change; all four layers on:

| Measure | Before | After |
| --- | --- | --- |
| Growth 0–300 / 0–1000 | 6.7× / 8.8× | 6.3× / 8.7× |
| Density × alluvium: Anatolian plateau | 0.32 | 0.18 |
| Armenian highland | 0.22 | 0.09 |
| Kura–Aras lowland | 0.49 | 0.34 |
| Caspian coast | 0.52 | 0.30 |
| Pontic coast | 0.51 | 0.14 |
| Upper Mesopotamia | 0.38 | 0.39 |
| Urban % years 0–1000: alluvium | 18.4 | 18.1 |
| Anatolia | 7.1 | 2.2 |
| Troad | 5.3 | 2.1 |
| Kura–Araxes | 7.1 | 6.9 |
| First 10k city: alluvium / Anatolia / Kura–Araxes | 150 / 818 / 283 | 155 / never / 248 |

Each layer alone (8 seeds, density change): thermal −0.10 to −0.13 on the plateaus, Kura and Pontic coast (Anatolia's urban share 7.8 → 3.2%); forest −0.34 Pontic, −0.23 Caspian, −0.04 to −0.07 elsewhere; off-map steppe −0.06 Kura, −0.03 Pontic; fishing nothing measurable (+1–3 points of urban share in Susiana and Egypt, within noise).

Validation (`npm run batch`, seeds 13–36, all four on): every target still holds. Significant: population swing 1.55 → 1.66, stasis 16.6% → 14.5% (bar 13%; 21/24 seeds), births per century 119 → 74, herders 10.7% → 14.3% of people, raid load 1.7 → 2.6%, highland urban share 7.2 → 4.4%, takeovers 49 → 36 (significant ones 4.8 → 7.1), sacks 24 → 18 per century. Consolidation 1.29 → 1.79 (z 2.1).

What it means:
- **Anatolia, Armenia and the Pontic and Caspian coasts drop into or near the bands of section 7** (≤ 0.3, ≤ 0.2); Anatolia stops making cities of 10,000 in the first 1,500 years.
- **The Kura lowland falls 0.49 → 0.34, more from the layers together than from any one (Jack's question 4), but the Kura–Araxes regions still urbanize as before** (7% urban, first 10k city ~250). Not the steppe edge's frontier cohesion: without it nothing changes. Section 6 (canals) is next to try.
- **Births per century fall by a third**, the best single health number in core-rules "Sensitivities": the cold and forested lands found fewer, smaller polities. Stasis falls with it but holds.
- **No change to the boom** (step B's job) or to the alluvium.
- Upper Mesopotamia sits at 0.38–0.39 with or without the layers, under section 7's ≥ 0.4, a bar taken from the Oct 22 sanity check's people per farmed km² on one seed (0.5), a different measure. The bar needs Jack's call, not the layers.

## Adopted: land pressure and city memory (Nov 1, Jack)

On by default: `landPressure`, `cityMemory`, reach from `reachFloorKm` 20 to `adminReachKm` 35 km, spill 250 km. Reach ramp retired. Sections below keep the switch names they were built under; `reachStartKm` is now `reachFloorKm`. Current numbers: [STATUS.md](../STATUS.md).

## The Kura plain, read from the Bronze Age (Nov 1)

Asked: what does the record support, and what can this sim represent? Searches of the literature, not a full review.

| Reason | Bronze Age support | In the sim? | Verdict |
| --- | --- | --- | --- |
| Too dry | Lowland ~315 mm, ~1,000 mm evaporation, today | Map 338 mm below 100 m, Baku 211, Mil 345: right | Not a bug. Rain-fed yield is 63% of the plain's, like Aleppo or Mosul land |
| Irrigation came late | Big canals attested for late antiquity; small ones far earlier (Gadachrili) | Free from year 0 (37% of yield). `canals` models the cost | Best in-scope lead |
| Few people on the lowland | One review: no Mughan settlement until long after Kura–Araxes; other plains less known | Output, not input | The target to compare with |
| Salinity | None found for the period | No | Unsupported; stays dropped |
| Raids, winter herders | Debated | Partly | Shelved |
| Chose not to centralize | Smith: small, egalitarian villages; Sevan and Shengavit complicate it | No: surplus founds a state automatically | Out of scope |
| Trade | Uruk-style growth leaned on exchange | Phase 4 | Later |

Scope limit: founding is material. Where surplus passes the bar, a state forms, so the sim asks what land *could* carry, not what people chose. The plain did carry cities and big canal systems later, so its potential isn't absurd; its timing is. No rule on culture should fix that: it would be aimed at one region, and the reading is contested.

Canals on current defaults (24 seeds; first 10,000 on 6 seeds): Kura plain 612 → 1,088, a lag of 762 years behind the alluvium; Jezira 500 → 1,088, Egypt's Nile 562 → 700; Egypt 12/24, but City-states 16/24, and Egypt first unifies at year 500. The plain keeps 4.5 cities and 87% under a state. So canals delay it but don't remove it, and they aren't adoptable yet.

## Raid walls (Nov 1)

Jack's idea: raids should deter early settlement until walled cities make a region safe. `raidWalls` (off): a city's walls multiply its catchment's raid defence by 1 + `raidWallShield` W. Tried with `raidMax` 0.3–0.6.

6 seeds, raid share of the surplus / farmers under a state:

| | Kura plain, year 250 | Kura plain, year 1000 | Levant, year 1750 | Alluvium, year 1000 |
| --- | --- | --- | --- | --- |
| Today | 7.4% / 10% | 3.7% / 86% | 7.4% / 52% | 0.6% / 98% |
| raidMax 0.6, no walls | 18.3% / 0% | 6.9% / 89% | 14.1% / 51% | 1.5% / 97% |
| raidMax 0.6, shield 10 | 18.3% / 0% | 2.8% / 91% | 11.5% / 57% | 0.8% / 98% |

Works as intended where cities stand, but the plain still fills by year 500 and the Levant, with few walls, stays raided. 24 seeds at shield 10, raidMax 0.6: City-states 19, Egypt 6, every other target holds.

## Held-land raids and the Kura plain (Nov 1)

Tried and rejected (see decisions.md): raids feed insecurity only on held land. 6 seeds, years 1000–2750; first 10,000 is a median run year:

| | Levant worst fall | Levant cities 1,000+ | Kura highland cities | First 10,000: alluvium, N Meso, Kura plain |
| --- | --- | --- | --- | --- |
| Today | 50% | 3.1 | 0.2 | 212, 500, 612 |
| Held-land raids | 38% | 4.3 | 0.9 | 287, 1,025, 738 |

The Kura–Araxes lead sits entirely on the plain (below 300 m): 89% of its farmers under a state, 3.6% raided, 5% herders, 5.1 cities; the highlands around it: 11%, 5.5%, 27%, 0.2. The plain has 203 flat cells with Jezira-level yield and no soil term.

Why it didn't urbanize (from memory, unchecked): saline soils with a high water table, winter pasture for mountain herders, and few trade routes. What-if on the map only (scratch, 6 seeds), plain's cells as playa: at 0.5 (which also stops irrigation there) first 10,000 never, 2.2 cities; at 0.75, 0.1 cities and 23% under a state. Jack dropped the soil layer. Left: transhumance (high pasture usable only in summer) and trade (Phase 4).

## Adopted: memory delay (Nov 1, Jack)

Jack's maps showed Anatolia and the Levant never coming online. Every standing city closes its gap to the strongest (G′ − G) exp(−km / `memoryContactKm`) over ~memoryYears, and its memory never falls. Distance sets when know-how arrives, not how much. Defaults: contact 250 km, `memorySpillKm` 500. The spill matters most, since most small capitals are not cities and read it directly. Reach is sensitive: ~4 km more (25 → 29 km) nearly doubles Anatolia's share under a state.

| 4 seeds, year 2500 | Under a state | Cities of 1,000+ | Mean reach |
| --- | --- | --- | --- |
| Anatolia, today | 14% | 2.2 | 25 km |
| Anatolia, delay only (contact 250) | 19% | 5.0 | 26 km |
| Anatolia, delay and spill 500 | 25% | 6.0 | 29 km |
| Anatolia, flat 35 km | 40% | 7.8 | 35 km |
| Levant, today | 30% | 1.2 | 27 km |
| Levant, delay and spill 500 | 47% | 3.0 | 29 km |

24 seeds, against today: all targets hold, Egypt 9/24 (from 6), Rivers 24, births 74 (from 84), highlands urban 3.3% (from 2.7), 66 years/s. Kura–Araxes first 10,000 at year 618, Egypt 480, alluvium 215. Anatolia and the Levant still never reach 10,000.

## Built: memory spillover (Nov 1)

`memorySpillKm` 250: a capital draws on the strongest G exp(−km / 250) among standing cities, whether or not it is a city yet, and a capital city's G moves toward that as well as its state's power. So new states near old cities start with know-how, and it spreads outward with a lag (a small early Phase 6). No new state; cost none measurable (68 years/s).

Land pressure on, reach to 35 km. Seeds 13–36, against the ramp and spillover off:

| Measure | Ramp | No spill, 25 km floor | Floor 15, spill 250 | **Floor 20, spill 250** |
| --- | --- | --- | --- | --- |
| City-states first | 24 | 17 | 24 | 22 |
| Consolidation | 23 | 22 | 23 | 24 |
| Rivers as frontiers | 23 | 24 | 22 | 24 |
| State lifetimes | 24 (1.36) | 24 (1.19) | 24 (1.36) | 24 (1.36) |
| Stasis | 23 (15.9%) | 24 (18.7%) | 24 (20.3%) | 24 (18.8%) |
| Egypt unifies easily | 8 | 11 | 5 | 6 |
| Births per century | 73 | 83 | 104 | 84 |
| Egypt first / spell (median) | 1,438 / 175 | 250 / 300 | 1,213 / 250 | 788 / 275 |
| Alluvium first / spell (median) | 1,163 / 150 | 450 / 250 | 1,075 / 213 | 788 / 225 |

Floor 20, spill 250 (polity counts on 8 seeds, the rest 24): 6 polities at year 100, 31 at 200, 85 at 300, 131 at 500; alluvium cities of 1,000+ at first unification 17, mean 19; first 10,000 city alluvium 200, N Meso 495, Kura–Araxes 540, Egypt 603, none in Anatolia; urban from 3000 BCE: alluvium 19, Egypt 13, N Meso 12, Kura–Araxes 7.4, Anatolia 2.3.

- Beats the ramp on everything but Egypt, with no clock: reach comes from states and spreads.
- Egypt unifies on every seed (spell under 100 years on 2) but ties the alluvium in time: it loses the head-to-head on first unification on 11 seeds and on spell on 12. Its first unification (c. 2960 BCE) is near history; the alluvium's is ~650 years before Sargon.
- The Kura–Araxes lags the alluvium's first big city by 340 years (target ≥ 500), and its lowland density stays 0.37.

## Built: city memory (Nov 1)

`cityMemory` (off), `memoryYears` 400, `memoryFullPower` 3,000: a city gets G (0..1). A capital's G moves toward min(1, Power / full) over ~400 years; other cities keep theirs, so a new state in an old city starts ahead. A polity's λ = reachStartKm + (adminReachKm − reachStartKm) G. Inspector line; cost none measurable (68 years/s). Land pressure on in every row below.

| Step | Reach | Result (8 seeds unless noted) |
| --- | --- | --- |
| G from city people | 10→30 km | **Trap:** 741 polities at year 750. Small polities can't hold land to feed a city, so they never gain reach |
| G from city people | 20→40 km | Trap gone; **Egypt 0/24**, unified on only 13 seeds: small cities in a long state never build reach ("civilization without cities") |
| G from state power | 20→40 km, full 3,000 | Egypt first year 225, spell 375, but alluvium spell 500 |
| G from state power | 20→30 km, full 3,000 | Egypt never unifies (median): reach too short for the valley |
| G from state power | **25→35 km, full 3,000** | Best; below |

Seeds 13–36, against the ramp with the fixed pool (`pool30-24`, `mem2-24`):

| Measure | Ramp | City memory |
| --- | --- | --- |
| Polities at year 300 (8 seeds) | 171 | 65 |
| City-states first | 24/24 | **17/24** |
| Consolidation | 23/24 | 22/24 |
| Egypt unifies easily | 8/24 | 11/24 |
| Stasis | 23/24 | 24/24 (18.7%) |
| State lifetimes, seeds | 24/24 | 24/24 (1.19, against 1.36) |
| Egypt first unified / spell | 1,438 / 175 y | 250 / 300 y |
| Alluvium first over half / spell | 1,163 / 150 y | 450 / 250 y |
| Alluvium cities ≥ 1,000 at first unification | n/a | 10.5 (mean from 3000 BCE: 20) |

- **Removes the clock and the polity spike,** and the people-to-state change fixes Egypt's cause. Size-driven memory was wrong for the reason the history says.
- **Not ready to replace the ramp:** the floor of 25 km is what avoids the trap, and it leaves almost no short-reach phase. So states unify too early (Egypt ~3500 BCE, not ~3100; the alluvium ~3300 BCE) and the alluvium unifies before many cities exist, which is what costs *City-states first*.
- **What's needed:** a low floor without the trap. Candidates, in order: memory that spills to neighbouring new capitals (the Phase 6 contact idea, early); floor rising with the capital's local hinterland, not its state; a slower `memoryYears`.

## Built: the founding pool's own scale (Nov 1)

`hinterlandKm` (default 30, today's value, so the default run is unchanged): founding pools surplus over it, whatever the reach. With land pressure and the ramp on, seeds 13–36 (haul on; "ramped" is the earlier pool, which shrank with reach):

| Measure | Ramped | 20 km | 25 km | 30 km |
| --- | --- | --- | --- | --- |
| Polities at year 300, all / N Meso (8 seeds) | n/a | 64 / 9 | n/a | 171 / 58 |
| City-states first | 24/24 | 23/24 | 24/24 | 24/24 |
| Consolidation | 20/24 | 24/24 | 22/24 | 23/24 |
| Egypt unifies easily | 14/24 | 9/24 | 14/24 | 8/24 |
| Stasis, seeds passing | 23/24 | **11/24** | 17/24 | 23/24 |
| Births per century | 77 | 58 | 66 | 73 |
| Alluvium first over half | 1,400 | 1,275 | 1,175 | 1,163 |

- The trap was real: at 30 km the pool no longer delays founding, so polities spike at ~year 300, though cities don't (38 at year 300, 12 in the alluvium at 200).
- At 15 km Anatolia has no polities by year 1000 (8 seeds), as predicted; 20 km brings them in around then, close to its Early Bronze towns, but fails stasis.
- Kept at 30 km: no target falls but Egypt, and the default stays put. The ramp's only remaining job is command reach, which step 3 replaces. Judge the pool scale again then.

## Built: food haul (Nov 1)

`foodHaul`, `haulKm` 20, on by default since Nov 1 (Jack): tribute, gravity between a polity's cities and the capital's cut decay over haulKm, not the reach (`sim/rules/tribute.ts`). No new state; the catchment overlay shows it. Cost nil. `scripts/urbanization.ts` now counts alluvium cities.

Alluvium cities, seeds 13–20, Jack's settings (reach 40 km, ramp 1,250 years, land pressure, no canals), median at first unification / mean from 3000 BCE, of ≥ 1,000 people:

| Haul | At unification | Mean | Largest city (mean) |
| --- | --- | --- | --- |
| Off | 13 | 9.8 | 23,931 |
| 15 km | 26.5 | 25 | 16,041 |
| 20 km | 20.5 | 20.4 | 16,814 |
| 30 km | 11 | 11.2 | 19,745 |

Seeds 13–36:

| Measure | 30 km, 750 y | + haul 20 | 40 km, 1,250 y | + haul 20 |
| --- | --- | --- | --- | --- |
| City-states first | 23/24 | 24/24 | 24/24 | 24/24 |
| Consolidation | 19/24 | 20/24 | **9/24** | 15/24 |
| Egypt unifies easily | 11/24 | 14/24 | 10/24 | 16/24 |
| Stasis | 15.7% (23/24) | 15.9% (23/24) | 12.9% (13/24) | **12.0% (5/24)** |
| Rivers as frontiers | 23/24 | 24/24 | 18/24 | 19/24 |
| Alluvium first over half (median year) | 1,250 | 1,400 (c. 2350 BCE) | 1,088 | 1,100 |
| Longest alluvium spell (median) | 150 y | 113 y | 500 y | 263 y |
| Urban %, alluvium / Egypt | 19 / 17 | 23 / 18 | 14 / 12 | 22 / 11 |
| Largest city | 19,652 | 16,824 | 23,992 | 16,742 |

- The haul does what it was for: cities survive unification, and no target falls on either setting.
- The cost is the top: the largest city drops about 15–30%, further from an Uruk of ~40,000.
- 30 km and 750 years is the sounder base: at 40 km, states are too stable to fragment and borders move too much. With haul on, 30 km gives 23 alluvium cities at unification (8 seeds) and the median first unification falls close to Sargon's (c. 2334 BCE).

## Built: the birth of cities (Oct 31)

Year 0 is now 3750 BCE (`START_BCE`; only the display reads it). Batches run 2,750 years and score from year 750 (`SCORE_FROM`, 3000 BCE), with *City-states first* and Egypt scored from the run's start. Rule 3 gains two switches, off until Jack adopts them: `landPressure` (founding and tribute read S × min(1, (P/K) / 0.8)) and `reachRamp` (λ from 10 to 30 km over 750 years, everywhere; a stand-in for Phase 6). My choices: `pressureFull` 0.8, so settled land pays in full (tribute at plain P/K would shrink late cities); power still reads full S. Inspector lines for both; cost none measurable (68 years/s).

Seeds 13–36 (`reports/b3750-24`, `birth-24`, `birthcan-24`; run years):

| Measure | Shift only | Pressure + ramp | + canals |
| --- | --- | --- | --- |
| City-states first | 19/24 | 23/24 | 20/24 |
| Consolidation | 22/24 | 19/24 | 24/24 |
| Egypt unifies easily | 21/24 | 11/24 | 16/24 |
| Stasis | 16.3% (24/24) | 15.7% (23/24) | 15.5% (23/24) |
| Population swing | 1.66 | 1.67 | 1.70 |
| Egypt first unified (median) | 88 | 1,138 | 613 (c. 3140 BCE) |
| Alluvium first over half (median) | 463 | 1,250 | 975 (c. 2775 BCE) |
| First 10,000 city: alluvium, N Meso, Egypt, Kura–Araxes, NE Iran | 155, 273, 368, 248, 203 | 260, 585, 488, 560, 523 | 350, 585, 685, 735, 713 |
| Urban % from 3000 BCE: alluvium, Egypt, N Meso, Kura–Araxes, Anatolia | 19, 16, 14, 8.4, 4.6 | 18, 15, 14, 7.4, 3.9 | 18, 13, 13, 6.9, 3.9 |
| Density ×alluvium, Kura lowland | 0.37 | 0.37 | 0.37 |

With all three, seeds 13–20: nothing founds by year 200; at year 300, 16 polities (7 in the alluvium) and the largest city ~8,600; at year 500, 49 polities and ~13,900; Anatolia's first polities after year 500. The shift alone gives φ_A 0.05 and people flat from 3000 BCE (1.0× over 300 years).

- **City-states without the spike:** the alluvium has 16 polities at year 500 and no year-10 cities.
- **Canals work on this start.** The thin alluvium that broke them now has 750 years to build. They give the best Egypt of the mechanised runs and order the regions by canals: alluvium first, the Kura–Araxes ~385 years later (target ≥ 500).
- **Egypt's remaining failures** are mostly of "first" and "longer" against the alluvium, not of unifying at all: with canals it never falls under the 100-year spell. Without canals it unifies much later (median year 1,138), probably because reach is short when the valley fills; not tested.
- Still open: Anatolia and western Syria never reach 10,000 in any config; the alluvium's first big state comes earlier than Sargon (~year 1450).

## Founding sweep (Oct 31)

Why ~20 cities by year 25: at 10% of K the alluvium's surplus is already 44% of output (1.8× what people eat, against 1.3× near K), so sparse settlers look rich. Seven cities of ~280 people exist at year 10, 18 by year 25, the largest ~2,400 (seed 13). Rule 1 says what land could give; it doesn't say anyone can be made to give it while free land lies next door (Carneiro 1970).

Seeds 13–20, medians, default start; living polities all / alluvium, and the largest city. "Pressure" is an unkept prototype: the founding pool counts S × (P/K)^e. "Ramp" moves λ from 10 km to 30 km over 750 years.

| Config | Year 10 | Year 100 | Year 200 | Year 500 | Year 1000 |
| --- | --- | --- | --- | --- | --- |
| Default | 26 / 18, 338 | 33 / 9, 7,586 | 35 / 7, 13,894 | 88 / 9, 20,235 | 102 / 11, 18,694 |
| Θ_h 5,000 | 2 / 2, 244 | 5 / 4, 10,075 | 13 / 4, 15,621 | 41 / 13, 19,063 | 66 / 9, 19,381 |
| Θ_h 20,000 | 0 | 0 | 0 | 1 / 1, 199 | 10 / 10, 18,303 |
| λ 15 km, fixed | 0 | 5 / 5, 1,493 | 30 / 28, 9,139 | 127 / 87, 12,170 | 205 / 117, 11,858 |
| Pressure e = 1 | 0 | 1 / 1, 0 | 16 / 5, 17,604 | 56 / 9, 19,439 | 102 / 12, 20,238 |
| Pressure e = 2 | 0 | 0 | 10 / 4, 10,956 | 52 / 9, 18,913 | 108 / 12, 20,813 |
| Ramp | 0 | 0 | 18 / 16, 7,815 | 80 / 18, 17,328 | 104 / 10, 21,045 |
| Pressure 1 + ramp | 0 | 0 | 0 | 51 / 16, 17,086 | 111 / 10, 21,004 |
| Start at 3% of L | 0 | 4 / 4, 1,240 | 14 / 5, 8,657 | 77 / 9, 18,332 | 112 / 12, 20,189 |

- A higher Θ_h delays founding but also thins the long run, and the first city still takes everything nearby.
- Pressure leaves the long run alone (102 polities at year 1000), because P/K nears 1 by then, and orders founding by richness. Alone, it doesn't stop one city reaching ~17,000 by year 200: tribute still reads the sparse settlers' full surplus.
- Short reach is what makes many small peers: more polities in the alluvium and smaller top cities. The ramp returns to the default's long run.
- Not scored against the targets; counts only. Applying pressure to tribute is untested.

## Founding-rate test (Oct 30)

Spin-up with foundingProbability 0.01 (default), 0.003 and 0.001; seeds 13–20, medians (a scratch script, not kept). Living polities, all / alluvium, and people:

| Year | Default (no spin-up) | Spin-up, p 0.01 | p 0.003 | p 0.001 |
| --- | --- | --- | --- | --- |
| 10 | 26 / 18, 0.60 M | 566 / 125, 5.37 M | 247 / 70 | 110 / 29 |
| 50 | 18 / 11, 0.91 M | 250 / 24, 5.28 M | 160 / 18 | 105 / 13 |
| 200 | 35 / 7, 2.13 M | 150 / 10, 4.42 M | 103 / 8 | 72 / 10 |
| 500 | 88 / 9, 3.50 M | 125 / 8, 3.88 M | 95 / 9 | 89 / 9 |

Egypt unifies easily (8 seeds): 7/8 default, 2/8, 4/8, 3/8. City-states first holds at every rate.

- **A lower rate shrinks the spike but doesn't stagger it:** the peak is still at year 10–25 everywhere. A region of many cells gets its first founder fast whatever the rate (the soonest of many waits is short).
- **The bust isn't founding:** people fall from ~5.3 M to ~3.9 M at every rate. The spin-up settles to K without states, raids, war losses or devastation; with them the world holds ~25% fewer people. A spin-up would have to include politics, which is what the earlier start does.
- **Egypt fails with a full Nile at every rate.** Its pass depends on founders meeting an empty valley.
- Even the default has an early spike in the alluvium (18 polities at year 10, falling to 7 by year 200).

Jack (Oct 30): prefers an earlier start (~750 more years run before 3000 BCE) to any pre-run mechanism.

## As built: step C, canals (Oct 29)

Built as section 6 says (`sim/rules/canals.ts`, switch `canals`, off; `doubt` row "with canals"; sliders canalStart 0.4, canalBuild 0.004, canalStateBoost 2.5, canalSilt 0.01, canalWreck 0.02; overlay "Canals built", inspector line). My choices: the natural share a₀ never silts away (decay acts on a − a₀), so no river cell drops out of farmland; the update runs each field pass after insecurity; the harvest stays mean-preserving by sampling each canal cell's mean at a₀ and at the ceiling and interpolating. The alluvial density guard now divides by the alluvium's current K when canals are on (it read year 0's, which canals raise: 165%). Cost: none measurable (68 years/s).

Seeds 13–36, paired against the layers-on default (`reports/canals-24`, `canspin-24`, `urbanization-canals-24`, `urbanization-canspin-24`; the density guard numbers there predate the guard fix):

| Measure | Default | Canals | Canals + spin-up |
| --- | --- | --- | --- |
| People, year 300 over year 0 | 6.3× | 6.7× | 0.94× |
| Urban % 0–1000: alluvium, N Mesopotamia, Egypt, Kura–Araxes, Anatolia | 18, 13, 13, 6.9, 2.2 | 15, 12, 7.9, 5.3, 2.2 | 18, 12.5, 12, 6.5, 3.7 |
| First 10,000 city: alluvium, N Meso, Egypt, Kura–Araxes, NE Iran | 155, 273, 368, 248, 203 | 205, 310, 563, 493, 565 | 30, 65, 278, 165, 163 |
| City-states first | 1.40 (21/24) | **0.97 (12/24)** | 1.47 (16/24) |
| Egypt unifies easily | 21/24 | **11/24** | 15/24 |
| Births per century | 74 | 70 | 98 |
| φ_A | 0.16 | 0.22 | 0.07 |

- **Canals alone stagger cities and order the regions nearly as section 7 wants** (alluvium > N Mesopotamia > Egypt > Kura–Araxes; Anatolia still below the Kura), and the Kura–Araxes' first big city comes ~290 years after the alluvium's (target ≥ 500).
- **But they break the cores' politics.** On 6 of 24 seeds one polity holds half the alluvium by year 75–100 with no city-states before it. At 0.4 of its canals the alluvium is near-desert at year 0: its few people cluster on the rivers and the first polity takes half of them at once. Not the state boost's rich-get-richer loop (8 seeds, γ = 0: still 3/8) and not the start share alone (canalStart 0.7: 3/8).
- **With spin-up** the boom is gone and city-states recover, but Egypt is 15/24 and the founding spike of step B is back (352 polities at year 25, seed 13): the rain-fed plains start full whatever the canals do.

## As built: step B, spin-up (Oct 29)

Built as section 5 says (`sim/rules/spinup.ts`, switch `spinUp`, off; `doubt` row "with spin-up"; `SPIN_UP_YEARS` 200 in constants.ts; ~0.9 s per run). The no-state years also run without outsider identity, so herders who settle before year 0 are natives. Seeds 13–36, paired against the layers-on default (`reports/spin-24`, `urbanization-spin-24`):

| Measure | Default | Spin-up |
| --- | --- | --- |
| People, year 300 over year 0 | 6.3× | 0.83× |
| First 10,000 city: alluvium, Susiana, Egypt, Kura–Araxes, NE Iran | 155, 253, 368, 248, 203 | 15–38 everywhere |
| Living polities at year 25 (seed 13) | 21 | 394 |
| Egypt unifies easily | 21/24 | **11/24** (z −4.1) |
| Consolidation, then fragmentation | 2.0 (24/24) | 1.0 (19/24) |
| Stasis | 14.5% | 16.8% |
| Births per century | 74 | 110 |
| Cohesion synchrony φ_A | 0.163 | **0.045** |
| Densities against the alluvium | | unchanged (±0.02) |

- **The boom is gone** and people sit at ~5 M from year 0, as predicted.
- **Simultaneity got worse, as section 10 feared.** Every peopled plain founds in the first decades. Section 6 is meant to stagger that.
- **Egypt fails.** Without spin-up a few founders in a near-empty valley grow along the Nile unopposed: unified ~40% of the time from year ~100. At full density dozens of polities found at once along the valley and it stays split: ~18% of the time, first unification often not before year 400–1,000. Part of Egypt's pass came from the fill-up (the Oct 24 transient check found the same: ~50% in steady state).
- **φ_A is the transient**, as Jack expected for synchrony: with spin-up it falls to the transient check's steady-state value (~0.04). Collapse synchrony (the guard) doesn't move.
- **It busts instead of booming** (Jack, Oct 29: not as a default): polities and cities spike in the first ~50 years, then the small ones fade beside the big ones, and people fall from ~5.7 M at year 25 to ~4.1 M at year 300 (seed 13). One start-up artefact traded for another.
- **The Kura–Araxes** keeps its density (0.34) and urban share (~8%); spin-up doesn't separate it from the cores, it brings everyone's first city forward together.

## Open questions of the proposal (section 12), answered Oct 29

The questions; the answers are under "Jack's answers" above.


1. **Rule 1's equation** gains a thermal factor, a forest share, a fishing term and (step C) a dynamic canal stock in place of static access. OK to change the spec this way?
2. **`canalStart`:** one natural share everywhere (proposed), or a spin-up of canals too? A canal spin-up would build the alluvium out before year 0 (history: Sumer was canal-built by 3000 BCE) but also the Kura and NE Iran, removing the lag step C exists to make.
3. **Clearing as capital:** keep forest static (proposed), or grow the cleared share by labour with section 6's law once canals work?
4. **The Kura lowland:** if the layers and canals leave it near Sumer, is flood timing (the Nile floods before sowing, the Tigris, Euphrates and Kura in spring at harvest; computable from the pipeline's monthly runoff) worth a general rule, or do we accept the Kura as a finding?
5. **Fishing:** build it in step A or leave it out until coasts matter (trade, Phase 4)?
6. **Targets:** adopt the three measures of section 7 as targets with those bars after step 0, or keep them as reported measures?
7. **Absolute-year skips** (`SYNCHRONY_FROM` 500, `after(300)`): drop to ~100 once spin-up is in?

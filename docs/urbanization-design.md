# Design: uneven urbanization (draft for review)

> **Status: Jack answered on Oct 29 (below); step A (map layers) is built, measured in "As built" and on by default since Oct 29 (Jack adopted all four). Step B (spin-up) is built behind `spinUp`, off: it ends the boom but halves Egypt's unification ("As built: step B"). Step C (canals) is built behind `canals`, off: it staggers cities but lets one early state take a thinly peopled alluvium ("As built: step C").** It changes Rule 1's equation (sections 4 and 6) and the start condition (section 5). Current numbers: [STATUS.md](STATUS.md); rules: [core-rules.md](core-rules.md) Rules 1 and 2 and "Sensitivities"; why values are what they are: [decisions.md](decisions.md), "Production", "Population", "Cities, walls and war".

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

## The plan from here (Jack approved, Nov 1)

One λ was doing three jobs. Separate them, then let reach grow from cities, not a clock:
1. Food haul: tribute on its own short distance. Done, below.
2. The founding pool on a fixed hinterland scale, apart from reach. Done, below.
3. City memory G (0..1, per city) replaces the reach ramp (adopted Nov 1): λ_k = λ₀ + (λ_max − λ₀) G of the capital. Not on the polity: cities outlive states. Not current size: range is already λ ln(Power / floor), so that would square the feedback. As built, G follows the state's power with a lag, not the city's people; see below. Done.
4. Revisit canals (a high natural share; Pournelle 2003), then land pressure on power.
5. Compare with Reba et al.'s city counts.

Phase 6 can later spread G by contact.

## Adopted: land pressure and city memory (Nov 1, Jack)

On by default: `landPressure`, `cityMemory`, reach from `reachFloorKm` 20 to `adminReachKm` 35 km, spill 250 km. Reach ramp retired. Sections below keep the switch names they were built under; `reachStartKm` is now `reachFloorKm`. Current numbers: [STATUS.md](STATUS.md).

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

## 1. Why

Jack, Oct 23: runs look more like the 2000s BCE than the 3000s. Cities appear on all good land at once, population grows ~5× in 300 years, western Anatolia rivals Mesopotamia, and the Kura–Araxes world urbanizes. Urbanization should come out unevenly from land quality and from investment in land.

This is not about the birth of farming (the Near East had farmed for millennia by 3000 BCE) and not a blank-map start. Farmers stay everywhere at year 0. What changes is what land is worth (temperature, forest), how many people are on it at year 0 (no boom), and how irrigated land comes to be worth more (canals built over centuries). Tributary diplomacy is next on the roadmap and out of scope here.

## 2. What the sim does today (measured)

Near East, seeds 13–20, 2,000 years, default config, medians over seeds. Regions are `cultureRegions` (`ui/chronicle.ts`: each land cell joins the nearest culture seed by terrain), used here as a display partition; the sim never names a place. Region notes: Transcaucasia holds the Kura lowland and Colchis, "Central Anatolia" the Pontic coast east of Sinop, "NE Iran" the Mazandaran–Gorgan coast, the Kopet Dag piedmont and the Murghab delta. Script: `scripts/urbanization.ts` (committed Oct 29; `--compare` gives paired medians).

**Population boom.** All people (farmers, herders, fed urban), millions:

| Year | 0 | 50 | 100 | 200 | 300 | 500 | 1000 | 2000 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| People | 0.58 | 1.10 | 1.60 | 2.71 | 3.60 | 4.40 | 5.15 | 5.31 |

6.2× in 300 years (0.6% a year). Everyone starts at `initialPopFraction` 0.1 of L, about a tenth of carrying capacity, and grows at ~1.2% a year until full; this is the fast part of the transient the Oct 24 check found ([history/2026-10-24-transient-check.md](history/2026-10-24-transient-check.md)). Estimates of Bronze Age growth (McEvedy and Jones 1978; HYDE 3.2) are ~0.05–0.1% a year, 1.2–1.35× per 300 years.

**Where and when.** K is carrying capacity (`capacityPerLabor` × L); urban share = (urban + residents) / (farmers + fed urban), as `computeStats`; "first city" is the first year a standing city in the region reaches the size (5-year samples).

| Region | Share of map's K | K per farmed cell (× alluvium) | Urban % y100 | y300 | y1000 | First city ≥ 1k | ≥ 3k | ≥ 10k | First polity ≥ 5 cells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Alluvium (Sumer, N Babylonia) | 14.0% | 1.00 | 23.5 | 19.1 | 15.9 | 18 | 30 | 155 | 10 |
| Susiana | 5.1% | 0.54 | 11.3 | 16.4 | 17.0 | 25 | 68 | 248 | 13 |
| Egypt | 3.7% | 0.94 | 7.3 | 8.7 | 16.2 | 35 | 78 | 338 | 23 |
| North Mesopotamia (Jezira) | 8.9% | 0.62 | 3.6 | 15.8 | 16.4 | 63 | 88 | 260 | 48 |
| Western Syria | 5.2% | 0.52 | 0 | 8.4 | 11.1 | 140 | 178 | never | 130 |
| Anatolia (Hatti, Konya) | 18.4% | 0.50 | 0 | 9.1 | 9.5 | 125 | 165 | 870 | 115 |
| Troad and Aegean coast | 6.7% | 0.59 | 0 | 6.9 | 5.8 | 185 | 225 | never | 168 |
| Kura–Araxes (Transcaucasia, E Anatolia, Urmia) | 16.5% | 0.39 | 1.9 | 7.0 | 8.7 | 35 | 70 | 300 | 23 |
| NE Iran | 9.3% | 0.26 | 5.8 | 13.5 | 23.1 | 33 | 48 | 178 | 28 |

- The first ten cities on every seed are founded at year ~10, 54 of 80 in North Babylonia. The alluvium does lead, but by decades, not centuries: the Kura–Araxes world has towns of 1,000 by year 35 and of 10,000 by year 300, against 155 in the alluvium.
- Anatolia and the Kura–Araxes regions hold 35% of the map's carrying capacity, the alluvium 14%. Their urban shares are about half the alluvium's, so the urban ordering is roughly right; the trouble is their weight and their timing.
- NE Iran (the Murghab and Kopet Dag deltas, 65% of its K from canals) is the most urban region after year 1000 (23%).
- Irrigation's share of each region's K (an upper bound, slope ignored): alluvium 92%, Egypt 84%, NE Iran 65%, Susiana 47%, Jezira 25%, Transcaucasia 14%, Anatolia 0%. So anything that makes canals cost time hits the alluvium and Egypt first, and leaves Anatolia alone (section 10).

**Climate per region** (WorldClim monthly means at cell centres; K-weighted): growing degree days above 5 °C (GDD5), coldest month, moisture index MI = rain / Thornthwaite PET.

| Region | GDD5 | Coldest month | MI | Share of K where MI > 1 |
| --- | --- | --- | --- | --- |
| Alluvium | 6,790 | 10.5 °C | 0.12 | 0% |
| Jezira | 5,030 | 5.5 °C | 0.42 | 2% |
| Troad | 3,540 | 5.9 °C | 0.88 | 18% |
| Konya | 2,770 | 1.4 °C | 0.77 | 14% |
| Central Anatolia (Hatti) | 2,170 | −1.6 °C | 0.84 | 21% |
| Transcaucasia | 2,580 | −1.8 °C | 0.81 | 24% |
| E Anatolia and Urmia | 2,580 | −3.0 °C | 0.86 | 30% |

Points: the Kura lowland (Barda) is warm (GDD5 3,420, MI 0.42), Rasht 3,520 and 1.44, Colchis 3,200 and 2.8, Trabzon 3,200 and 1.3, Erzurum 1,720 and 0.72, Konya 2,460 and 0.50.

## 3. Hypotheses

Each gets its own switch and `ABLATIONS` row (section 8).

1. **Thermal limits on yield** (agronomy; FAO/IIASA GAEZ v4, Fischer et al. 2021, thermal regimes). Cereal yield falls with a shorter, colder growing season: one crop, winter kill, late sowing. Cold plateaus (Anatolia, Armenia) fed fewer people per hectare than the warm lowlands at the same rain.
2. **Forest as a limit on farmland** (pollen: Roberts et al. 2011, "The mid-Holocene climatic transition in the Mediterranean"; Zohary 1973; KK10 land cover, Kaplan et al. 2011). The Hyrcanian, Colchic and Pontic forests were closed; Bronze Age farmers with stone and copper tools cleared only part of them. The Caspian coast and Colchis came late to dense settlement.
3. **Steppe beyond the edge** (Anthony 2007, *The Horse, the Wheel, and Language*; Kohl 2007, *The Making of Bronze Age Eurasia*). The Pontic–Caspian and Turan steppes lie off the map behind the Caucasus, the Derbent corridor, Thrace and the Karakum. Their herders pressed on Transcaucasia and northern Anatolia as the Syrian steppe's do on Mesopotamia.
4. **Fish** (Beech 2004, *In the Land of the Ichthyophagi*). Coastal fishing fed people on the Gulf, Red Sea and Makran shores, where land feeds almost nobody.
5. **Intensification by investment** (Boserup 1965, *The Conditions of Agricultural Growth*): people turn pressure into capital (canals) that raises what land yields, slowly. **Canals grew with settlement and shrank with it** (Adams 1965, *Land Behind Baghdad*; Adams and Nissen 1972; Adams 1981, *Heartland of Cities*; Wilkinson 2003, *Archaeological Landscapes of the Near East*): most early irrigation was local, and states extended and kept it up. Explicitly not Wittfogel (1957): canals don't make despots here; states only build faster and keep canals in repair (Hunt 1988 on authority and canal size; Butzer 1976 on Egypt's local basin irrigation).
6. **Spin-up** (standard practice in ecology and climate models; [modelling-primer.md](modelling-primer.md)). Start the model at its own equilibrium for the slow-to-settle parts it can't know from data, so the run measures the mechanisms, not the fill-up.

## 4. Step A: map layers (givens)

Pipeline work in `tools/pipeline` ([worldgen.md](worldgen.md)); new arrays optional in `parseChmap` and `WorldMap`, as for marsh, oases and playas. The pipeline exports physical quantities; the sim turns them into food with parameters in `sim/paramTable.ts`, so they stay sliders.

### 4.1 Growing season

- **Data:** `gdd5` per cell (f32, °C-days above 5 °C), from the WorldClim monthly temperatures the runoff stage already samples (`monthly_hex_means` on `wc2.1_2.5m_tavg.zip`; no new download).
- **Rule 1:** farmland's yield, rain-fed and irrigated, times a thermal factor

  ```latex
  t_i = t_0 + (1 - t_0)\,\mathrm{ramp}(\text{gdd5}_i;\ \text{gddLow},\ \text{gddFull})
  ```

  with `coldYieldFloor` t₀ ≈ 0.5, `gddLow` ≈ 1,500 and `gddFull` ≈ 4,000–4,500 °C-days, to calibrate (section 4.5). Marsh food and pasture are not scaled (summer pasture is what high ground is for).
- **Why GDD and not a growing period of warm and moist months:** moisture already enters through f(rain); a second moisture term would count drought twice.
- **Sensitivity:** a static change to Ymax moves K one to one, because L = `laborPerFood` × Ymax (core-rules "Sensitivities" 1 is about yearly shocks with L fixed). Still gentle, hence the floor.

### 4.2 Forest

- **Data:** `forest` per cell (f32, potential closed-forest share 0–1 under the 3000 BCE climate), from MI and summer moisture (closed forest needs no long summer drought: Hyrcanian and Colchic yes, Mediterranean oak woodland mostly no), zero above a treeline. Calibrated by place, not tuned on targets. *As built:* ramp(MI; 0.6, 1.1) × ramp(summer MI; 0.10, 0.25), faded from 2,000 to 2,500 m; closed at Colchis, Rasht, Lankaran, Trabzon, Zonguldak and Samsun; open at Konya, Ankara, the Jezira, Yerevan, the Kura lowland, the Troad and the Zagros oak belt (open park woodland). Misses: the Mazandaran lowland east of Babol reads dry, the Erzurum plain wooded. KK10's 3000 BCE map is the cross-check still to do.
- **Rule 1:** the farmable share of a cell becomes (1 − m)(1 − p)(1 − φ F), with φ = `forestUncleared` ≈ 0.7 (the share of closed forest Bronze Age farmers did not clear). Forest still grazes (pasture unchanged) and doesn't change travel cost in this step.
- **Clearing as capital:** clearing is to forest what canals are to rivers. Section 6's law could later grow the cleared share by labour; static first (question 3).

### 4.3 Off-map steppe

- **Data:** a correction file `corrections/steppe_edges.json` (edge segments, each with the depth of steppe behind it in km, sourced), exported as `offmapPasture` per edge cell: pasture potential beyond the map, attached to the cell it borders. Candidate segments: Thrace and the Bosporus (toward the Pontic steppe), the Derbent corridor north of the Kura (North Caucasus steppe), and the Karakum edge north of the Kopet Dag (Turan). Like `inflows.json` (rivers from beyond the map): data about the world off the map, not a rule about a place.
- **Rules:** edge cells hold a virtual herder population at its pasture's carrying capacity, never stepped (no growth or migration cost). It counts in the tribal strength that raids and takeovers pool over λ_h, and as peopled, pastoral neighbours for the outer frontier. It never founds or is ruled.
- **Expected:** raids and insecurity on the Kura and the Thracian and Kopet Dag edges, so less surplus and more devastation there. Small elsewhere.

### 4.4 Coastal fishing

- **Rule 1:** a food term per km of sea coast, Y_fish = `fishYieldPerKm` × coastKm (coastKm from the grid: sea-facing edges × edge length, so it means the same at any hex size). Sea only; Van and Urmia are salt or soda lakes.
- **Expected:** a few thousand people along the Gulf, Red Sea and Makran coasts; a slight lift on the Caspian and Black Sea coasts, against this design's aim. The least important layer; it can wait (question 5).

### 4.5 What the layers should do (estimate)

From WorldClim at cell centres with t₀ 0.5, ramp 1,500–4,500, forest = ramp(MI, 0.8–1.6) below 2,400 m, φ 0.7 (MI only, so the Mazandaran forest is underestimated). K per farmed cell, × the alluvium core's:

| Area | K factor | Now | After |
| --- | --- | --- | --- |
| Alluvium core | 1.00 | 1 | 1 |
| Egypt | 1.00 | 0.62 | 0.62 |
| Upper Mesopotamia | 0.99 | 0.46 | 0.46 |
| Kura–Aras lowland < 300 m | 0.84 | 0.56 | 0.47 |
| Gilan–Mazandaran coast < 300 m | 0.69 | 0.59 | 0.41 |
| Pontic coast < 300 m | 0.49 | 0.44 | 0.22 |
| Anatolian plateau > 700 m | 0.62 | 0.34 | 0.21 |
| Armenian highland > 1,200 m | 0.45 | 0.23 | 0.10 |

The map's K falls ~18%. Anatolia, Armenia and the Pontic coast fall into the band of the Oct 22 sanity check ([history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md), "Sanity check": Anatolian plateau ~0.15–0.3 of the alluvium). **The Kura lowland barely moves:** it is warm, open and flat, with two big rivers. Only section 6 (or question 4) can reach it.

### 4.6 Bookkeeping

- Switches: `thermal`, `forest`, `offmapSteppe`, `fishing` (booleans, default on once adopted), each a `given` row in `ABLATIONS` ("no thermal limit", ...), judged with `--givens`.
- Overlays: "Growing season" (t), "Forest" (F), "Off-map steppe" (edge herders); the inspector's Ymax line gains "× 0.62 cold, × 0.79 forest, + 40 fish".
- Cost: `thermal`, `forest` and `fishing` are static (computed once with Ymax): zero per year. `offmapSteppe` adds a few hundred edge cells to the raid and takeover pools: ≲ 1%. The pipeline: one more pass over the monthly rasters, seconds.

## 5. Step B: demographic spin-up

Start at the demographic equilibrium of the year-0 land instead of at a tenth of it.

- **Farmers:** P = K = x\* L per cell. At K every cell has u = cP/Y = 1 − σ, so migration is zero and this is Rule 2's exact equilibrium without harvests: no simulation needed.
- **Herders:** the per-cell equilibrium of Rule 2 for herders on the pasture that fields leave at P = K (closed form, as for farmers).
- **Then a short run with no states:** ~200 years of Rules 1–2, herders and switching with founding off, harvests at 1 and no climate Rng draws, so Phase 5's dated climate inputs still line up with year 0. It settles migration around rivers and the herder–farmer margin. Year 0 is the first year states may form.
- **What it doesn't do:** spin up politics. The Oct 24 transient check's 2,000-year spin-up was about the slow variables (polity count, asabiyya); here those still start from nothing, because state formation is the history being modelled and *city-states first* is a claim about it. Absolute-year thresholds that skip the fill-up (`SYNCHRONY_FROM` 500, `after(300)`) can then drop to ~100 (question 7).
- **Switch:** `spinUp` (boolean); off keeps `initialPopFraction`. A `doubt` row in `ABLATIONS`. Inspector: none needed; the population plot shows it.
- **Cost:** the closed form is free; the 200 no-state years cost ~a third of a normal year each (production, growth, migration, herders; no field pass): ~70 run-years, ~1 s, ~3% of a 2,000-year run.
- **Expected:** people flat from year 0 (~0.82 × 5.9 M ≈ 4.9 M after step A), no 6× boom. **Risk:** with full surplus at year 0, founding starts at once on every qualifying plain. Today the first states come at year 10–25 in the alluvium, Susiana, Egypt and the Kura and at ~120 in Anatolia; spin-up would pull Anatolia's forward. Spin-up alone fixes the boom, not the simultaneity; section 6 is what spreads cities out in time.

## 6. Step C: irrigation as built capital

Today `riverAccess` is static: every canal that flat land beside a river could ever carry exists at year 0. Make it the ceiling of a stock.

- **State:** `canals` per cell (f32 in `DynamicState`, snapshotted), 0 ≤ a ≤ A, where A is today's `riverAccess` (after the flatness scaling). Rule 1 reads a where it reads `riverAccess` now (farm = f g + β a (1 − f)), and so do the harvest's flood term (`climate.ts`, `farmAccess`) and L.
- **Start:** a₀ = `canalStart` × A, with `canalStart` ≈ 0.3–0.5: natural flood and levee irrigation, the same share everywhere, so no place starts ahead (question 2).
- **Build and decay**, yearly or per field pass:

  ```latex
  \Delta a_i = \kappa\,(1 + \gamma\,\mathbb{1}[\text{owned}_i])\,\min\!\left(1, \frac{P_i}{K_i}\right)(A_i - a_i) \;-\; \left[\delta_0 \left(1 - \min\!\left(1, \frac{P_i}{K_i}\right)\right) + \delta_I\, I_i\right] a_i
  ```

  - κ (`canalBuild`): without a state a cell closes ~1/κ of its gap in that many years; aim ~500 years to build most of a river plain without states, ~150 with (γ = `canalStateBoost` ≈ 2–3).
  - P/K is labour on hand. At the year-0 equilibrium it is ~1, so every peopled river cell starts building, faster where held. K rises as canals do, so people and canals ratchet up together: the Boserup loop, and a second source of growth after the spin-up.
  - Decay: canals silt up when the people who dredge them leave (δ₀, `canalSilt`; Adams' surveys show canal systems shrinking with settlement) and are wrecked where land keeps changing hands (δ_I × insecurity I, the hub that walls, nucleation and devastation read; "Sensitivities" 3).
- **Variant to test, not the default:** build in proportion to the canals' marginal gain over current yield (Boserup's returns), which favours places where rain gives nothing. It adds a term; only if the plain version leaves the Kura level with Sumer.
- **Not modelled:** salinization (Jacobsen and Adams 1958; disputed by Powell 1985); big state canal works as projects (they come out of γ and λ, not a separate rule).
- **Switch:** `canals` (boolean; off keeps today's static access). A `doubt` row in `ABLATIONS`.
- **Overlay:** "Canals" (a / A, so unbuilt potential shows); inspector line "canals 0.42 of 0.95 possible; +0.003 a year".
- **Cost:** only cells with A > 0 (~4,000 of 26,000 land cells) change; updating a, Ymax and L for them per field pass is a cheap array pass, ≲ 1–2%. Ymax and L move from statics into derived state (rebuilt from `canals` on restore). Snapshots grow 4 bytes per cell (~130 KB on the Near East map).
- **Expected:** the alluvium and Egypt start at ~half their K and grow over centuries where states hold them; the first big cities come where states and canals reinforce each other, so a lag opens between the canal plains and the rest. The 2.4× amplification doesn't apply (L follows Ymax), but surplus does track the slow rise.

## 7. Validation targets

Three new measures, reported first, made targets only after Jack agrees the bars (question 6). Sources: **Reba, Reitsma and Seto 2016**, "Spatializing 6,000 years of global urbanization from 3700 BC to AD 2000" (*Scientific Data* 3, 160034), which georeferences Chandler (1987) and Modelski (2003) city sizes; Adams (1981) for the south's urban share. The dataset is presence and size of known cities, not urban shares, so the targets are orderings and lags, not absolute values. Step 0 (section 8) extracts the region counts from the dataset before any bar is set; what follows is the expected shape, to be confirmed there.

1. **No boom** (step B): all people grow ≤ 1.5× over years 0–300 and ≤ 2× over 0–1000. Today 6.2× and 8.9×.
2. **Density ordering** (step A): people per farmed km² over years 500–1500, × the alluvium's, inside the Oct 22 sanity bands: Anatolian plateau ≤ 0.3, Caspian and Pontic coasts ≤ 0.2, Kura lowland ≤ 0.3, while Upper Mesopotamia stays ≥ 0.4 and Egypt ≥ 0.6.
3. **Uneven urbanization** (step C), by region over years 0–1000:
   - urban share ordered alluvium > North Mesopotamia ≥ Egypt > Anatolia > Kura–Araxes (Egypt's low urbanism: Wilson 1960, "civilization without cities"; Kura–Araxes sites stay villages of a few hectares: Sagona 2018, *The Archaeology of the Caucasus*);
   - the first city of 10,000 (sim scale: the largest city here is about half the historical estimate) in Anatolia and the Kura–Araxes regions comes ≥ 500 years after the alluvium's, and North Mesopotamia's and Egypt's ≥ 100 years after (today: 870 and 300 against 155; 260 and 338);
   - the alluvium's urban share in the first 300 years stays the highest of any region (today 19–24%, held).

Existing targets to watch: alluvial concentration and density (they should rise), *city-states first* (spin-up may pull the first large polity earlier), Egypt (canals start it at half its K), stasis and births per century.

## 8. Order of work and how each step is judged

Each step is judged alone, paired, before the next: `npm run batch -- --compare <saved batch> --config '<change>'` on seeds 13–20, confirmed on 13–36; statehash pins move with each adopted step and the commit says why.

0. **Measure:** commit the region script as `scripts/urbanization.ts` (the measures of section 2, per region from `cultureRegions`; display partition only), add the three measures to the batch report, and extract region counts from Reba et al. Save a baseline batch.
1. **Map layers** (section 4): pipeline, rebuild both maps, then `--compare` with each layer as a `given` and all four together. Judged on measure 2 and the existing targets. Calibrate t₀, the GDD ramp and φ on place checks (section 4.2) and K ratios, not on targets.
2. **Spin-up** (section 5): judged on measure 1, and that no target falls (*city-states first* is the one at risk).
3. **Canals** (section 6): judged on measure 3, alluvial concentration and Egypt; then the gain variant only if the Kura still keeps pace.

Retire each switch once decided (decisions.md keeps the record).

## 9. Performance

Today 70 years/s on the Near East map (seed 13). Map layers: ~0 (static), off-map steppe ≲ 1%. Spin-up: ~1 s per run, ~3% of a 2,000-year run (batches ~3% longer). Canals: ≲ 1–2%. Together under 5%, inside the roadmap's ~10% rule. Possible gain: forest and cold land hold fewer people, and STATUS's "skip near-empty cells in the yearly loops" becomes more worthwhile.

## 10. Risks and what this won't fix

- **Canals alone favour the rain-fed lands early.** Irrigation is 92% of the alluvium's K and 0% of Anatolia's, so starting canals below their ceiling makes Anatolia relatively stronger until they are built. That is why the map layers come first and `canalStart` stays well above zero.
- **The Kura lowland** keeps most of its K after step A, and under step C it builds canals at the same rate as Sumer. If it still keeps pace, candidates are the gain variant (it has 335 mm of rain, so canals add less there) and flood timing (question 4).
- **Spin-up makes founding simultaneous** (section 5). Step C should undo that, but if it doesn't, the founding probability's dependence on pooled surplus is the next place to look, not a delay rule.
- **Calibration by place, not by target:** the forest and thermal layers are map data, checked against pollen, KK10 and agronomy before any batch, so they can't be tuned toward the urban targets.
- **NE Iran's 23% urban share** comes from the Murghab and Kopet Dag deltas; canals will slow it at the start but not cap it. Namazga V towns (Altyn Depe, tens of hectares by 2500 BCE) make some of it real.

## 11. Rejected or not proposed

- **An earlier start or a farming-spread start** (ROADMAP's 4000–5000 BCE ideas): out of scope; it would add ≥ 50% run time and a new Rule 1. Spin-up plus canals gets the uneven start without them.
- **A fixed delay or bonus by region:** forbidden (ROADMAP, "Rules for adding a mechanism").
- **Wittfogel's hydraulic despotism:** canals don't make states stronger here, only easier to build and keep under one (section 3).
- **Salinization:** contested; it would add a slow decay of the alluvium's yield, a target-shaped effect without a clear source.
- **Forest as a travel cost:** plausible, but a second effect from one layer; later if the layers are adopted.

## 12. Open questions for Jack

1. **Rule 1's equation** gains a thermal factor, a forest share, a fishing term and (step C) a dynamic canal stock in place of static access. OK to change the spec this way?
2. **`canalStart`:** one natural share everywhere (proposed), or a spin-up of canals too? A canal spin-up would build the alluvium out before year 0 (history: Sumer was canal-built by 3000 BCE) but also the Kura and NE Iran, removing the lag step C exists to make.
3. **Clearing as capital:** keep forest static (proposed), or grow the cleared share by labour with section 6's law once canals work?
4. **The Kura lowland:** if the layers and canals leave it near Sumer, is flood timing (the Nile floods before sowing, the Tigris, Euphrates and Kura in spring at harvest; computable from the pipeline's monthly runoff) worth a general rule, or do we accept the Kura as a finding?
5. **Fishing:** build it in step A or leave it out until coasts matter (trade, Phase 4)?
6. **Targets:** adopt the three measures of section 7 as targets with those bars after step 0, or keep them as reported measures?
7. **Absolute-year skips** (`SYNCHRONY_FROM` 500, `after(300)`): drop to ~100 once spin-up is in?

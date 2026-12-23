# Status

Current state only; last updated 2026-12-23: soft vassals, feuding vassals and a cap on annexing on by default ([decisions.md](decisions.md), "Asabiyya and fission"); the settings review is [history/2026-12-22-settings-review.md](history/2026-12-22-settings-review.md). Next: [ROADMAP.md](ROADMAP.md). Rules: [core-rules.md](core-rules.md). Why values are what they are: [decisions.md](decisions.md). Older tables and logs: [history/](history/) (the pre-diet STATUS is [history/2026-10-22-status-before-diet.md](history/2026-10-22-status-before-diet.md)).

## Where we are

Two maps: the Near East (15 km, the default) and Mesopotamia (10 km). Built and on:
- **Core:** the five rules, wind-based river travel, marsh, oases, culture and cultural frontiers, a map cleanup.
- **Cities and shocks:** walls, war losses, persistence, nucleation, yearly harvests and devastation, the founding floor. A sack burns half a city's memory; canals water each cell's floodplain. **Herders (Phase 3):** switching, the outer frontier, raids, outsider takeovers.
- **Urbanization:** map layers (growing season, forest, fishing, steppe beyond the map edge), food haul, land pressure, city memory ([urbanization-design.md](urbanization-design.md)).
- **Politics:** free towns gather first and kings arise from them (`towns`; [birth-of-cities-design.md](birth-of-cities-design.md)). Overlords and vassals: outmatched states submit, pay a levy and break free; army reach grows with city memory; vassals lose cohesion under protection (`peaceDulls`), may fight each other (`vassalFeuds`), and are annexed only while their overlord has know-how to govern more cities (`annexCap`) ([vassals-design.md](vassals-design.md)).
- **Display only:** names, city labels, leaderboards and records, a chronicle with regional king lists (`ui/names.ts`, `ui/leaderboard.ts`, `ui/chronicle.ts`); trade routes, with no effect yet ([trade-design.md](trade-design.md)).

Built and off: trade tolls (`tolls`: no effect worth its cost), governors who take know-how (`governors`); two army rules (branch `army-rules`). Ahead: the rest of trade, climate events, technology, the rest of the story layer ([ROADMAP.md](ROADMAP.md)). Still missing: a Hittite-class Anatolia, an Egypt that holds the Levant, outsider dynasties at the cores.

## Validation (Near East, seeds 13–36, 2,750 years; year 0 = 3750 BCE; scored from 3000 BCE, City-states first and Egypt from year 0)

Score 1 is on the bar, higher is better; a target holds when its median is ≥ 1. With vassals, an overlord and his vassals count as one power in the first three politics targets. Three scores were redefined on Dec 22 ([decisions.md](decisions.md), "Mechanism switches and judging a change"), so older reports show other names. Guards pass whatever changes: they warn of breakage. Batch: `reports/livelier-default` (re-run it with `npm run batch -- --seeds 13-36 --label <name>`); in brackets after the seeds passing: fresh seeds 37–60 (`livelier-fresh`).

| Target | Median (P25) | Seeds passing |
| --- | --- | --- |
| City-states first | 1.13 (0.79) | 13 (18) |
| Unites, then breaks up (a century of one power in the alluvium, then a century of none; a count) | 1.00 (0.00) | 17 (20) |
| Egypt united (one power holds 75% of it; bar: half the time) | 0.88 (0.57): fails | 11 (6) |
| Collapse synchrony (bar ≤ 1.5×) | 1.45 (1.34) | 24 (24) |
| State lifetimes (median 150–450 years) | 1.41 (1.32) | 24 (24) |
| Stasis in range (24.6% of 25-year windows without border change; range 13–26%) | 1.06 (0.99) | 16 (19) |
| Guard: alluvial concentration | 1.22 (1.21) | 24 (24) |
| Guard: rivers as frontiers (noisy) | 2.68 (2.57) | 24 (24) |
| Guard: population swing (bar 25%) | 1.14 (1.05) | 21 (21) |
| Guard: alluvial density | 1.14 (1.09) | 23 (21) |

Highland resistance sits at its cap on every seed and is no longer reported (`milestone6` still asserts it). Egypt is united about as often as it was in history by the looser half-of-its-people measure (78% of the time).

- **Vassals:** largest bloc ever 28% of all people, falling to half in ~129 years; 14.8% of people live in vassal states.
- **Regions:** the alluvium is united 66% of the time (history: roughly a third), Egypt 78%. Largest power seated in each, share of all people: Egypt 16.0%, Upper Mesopotamia 7.8%, Anatolia 2.5%, the Levant 1.4%.
- **Opening:** towns stand for ~220 years before the alluvium's first king; 76% of early towns fail.
- **Cities and politics:** 85 polity births and 41 sacks per century; largest city 69,000 (mean over seeds of the biggest ever); urban share 35.2% alluvium, 35.7% Egypt, 3.5% highlands.
- **Herders:** 11.9% of people; margins cycle −0.30; raids take 2.0% of farmers' surplus; outsider dynasties almost never hold a core.
- **Egypt's people** (one seed): ~740,000 at 3000 BCE (Butzer: 870,000) and ~820,000 at 2250 (Butzer: 1.6 million in 2500).
- **Density against the alluvium** (`scripts/urbanization.ts`): Kura lowland 0.37 (Nov 1); last measured Oct 31: Anatolian plateau 0.19, Armenian highland 0.10, Caspian coast 0.30, Pontic coast 0.15.
- **Mesopotamia map** (small test map, no Egypt; last measured Oct 22, before raids went to every 2nd pass): consolidation fails on most seeds since the founding floor (4/24); stasis fails on every seed (8.9% against the Near East bar; it depends on hex size). City-states first passes on 3 of seeds 1–8 since the floodplain farmland (Dec 22); milestone 6 marks it a known failure (`it.fails`). [history/2026-10-22-microstates.md](history/2026-10-22-microstates.md).

## Performance

Years per second, sim only, 2,000 years, seed 13, Jack's laptop class (±5–10%), Dec 22: Near East (32,494 cells) 75, Mesopotamia (11,730 cells) 108. `npx tsx scripts/speed.ts <map> 13 2000`. `tolls` costs 16%. Older figures and where the time goes: [history/2026-10-22-audit.md](history/2026-10-22-audit.md), section 10.

- `npm test` takes ~40 s. A 24-seed batch ~3 min at 8 jobs, the default (half the threads: 8, 12 and 15 jobs do 537, 544 and 531 years/s in all). The knob screen (`npm run screen`, 512 runs) takes about an hour.
- The speed check is not in `npm test` (flaky under parallel load): run `npx tsx scripts/speed.ts near_east 13 2000 50` (exits 1 below 50 years/s; ~74 now) before and after a change that touches a hot loop.

## Known issues

- **On the [ROADMAP](ROADMAP.md):** walls are inert as a military mechanism (W averages 0.22; item 5); takeovers seldom reach the cores and cost ~8% of run time (item 6); states radiate evenly on open terrain (gap 9).
- **Egypt:** armies never reach the Levant (army strength falls e-fold every ~120–190 km from the capital; the Levant is 480–1,300 km off); it grows too little after 3000 BCE; its delta has ~4,600 km² of watered farmland against Butzer's 7,000–10,000. It unites too rarely (score 0.88).
- **The alluvium unites too early and holds too well** (year ~350 under an overlord, before Dec 23; Sargon is year ~1416). Candidate: irrigated fields there wore out with salt and had to lie fallow, Nile fields rarely did (Butzer 1976, p. 90).
- **Anatolia** has people (~900,000) but no big power; four tests of founding and hill travel didn't change that ([decisions.md](decisions.md), "Power and founding"). The Kura–Araxes reaches a city of 10,000 ~400 years after the alluvium (target 500); Anatolia and the Levant never do, and most of their people are ruled by nobody. Its west coast has no towns at all: the best site there could feed ~240 people and a town needs 300 (Jack, Dec 22: pressing, but after trade).
- **State sizes hardly grow after 2250 BCE** (8 seeds, Dec 23: the five biggest blocs hold 39% of people in 2250 and 40% in 1000; people, trade and capitals' know-how level off by 2500-2250): the most cities one southern king rules directly is ~7 in 3150 and in 1250 BCE. Early states are too big, late ones too small. `governors` with `vassalFeuds` (off) fixes the early half at the price of a stiller map ([birth-of-cities-design.md](birth-of-cities-design.md)).
- **Raids make unclaimed margins insecure,** so farmers there turn to herders (farmers −10%, all on the margins). Untested: raids feed insecurity only on held land. Raids take 6.1% of the Levant's surplus, 4.7% in the Kura–Araxes, 1.8% in Anatolia (6 seeds, years 1000–2750); without them the Levant gains ~50% more cities of 1,000+, but its swings in state coverage stay the same.
- **The scored window is inside the start-up transient** (Oct 24): in steady state *city-states first* passes 55% of the time (81% from year 0) and *Egypt unifies easily* ~50% (75–83% from year 0); every other target and guard holds; stasis rises to ~19.5%; φ_A falls from 0.17 to ~0.04. [history/2026-10-24-transient-check.md](history/2026-10-24-transient-check.md).
- **Highland towns** (Zagros, Urmia) are more urban than before Phase 2 (7.2%). The removed `townLeaveYears` (tried at 50 years) stopped towns emptying and refilling but raised urbanization everywhere; try it again with trade. **Rivers as frontiers is noisy** (±0.57 per seed from a 0.1% nudge): judge it on paired tests only. **Unites, then breaks up** is a count.
- **Some rivers are off** (`scripts/rivergauges.ts`): the Zabs, Karun and Seyhan carry ~0.5–0.65 of real flow, the Khabur, Menderes, Jordan and Qom Rud ~2×. Zagros crest rain is patchy for want of sourced stations. **Anshan's plain is thin** (~60 people per cell). [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md).
- **Scale effects:** the asabiyya frontier band is one hex wide (15 km), and migration and expansion speed are per edge; rivers as frontiers transfers worst to 15 km.
- **Marsh sits mostly outside unified states** (84% of marsh people stay outside a polity holding half the alluvium); likely higher than history.
- **Milestone 6 is fragile** under parameter changes (4 seeds, 3/4 per target); judge changes on the batch. **Agents may not be able to check rendering** (WebGL2 worked in the built-in browser on Dec 22, so try a screenshot first): overlays, city markers and the explain panel are otherwise tested by unit tests and text only.
- **Runs can't be saved and reloaded** yet. **Determinism holds per JavaScript engine only** (`Math.exp`). **Owned cells that become unfarmed** after a config change stay owned.
- **Paint tool:** the live preview doesn't reroute rivers; "Erase" of a built-in edit takes effect after the rebuild; cataracts can't be painted on the map edge; edits aren't saved in the browser (export first). **Map pipeline limits** (projected-rectangle coverage, closed basins listed by hand, Lake Moeris and Lake Nasser): [worldgen.md](worldgen.md), section 8.

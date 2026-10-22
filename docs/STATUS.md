# Status

Current state only. Last updated 2026-10-22, after the map cleanup and the water-balance runoff. What comes next: [ROADMAP.md](ROADMAP.md). The rules: [core-rules.md](core-rules.md). Why parameters have their values: [decisions.md](decisions.md). Session logs and older ablation tables: [history/](history/).

## Where we are

Two maps (Mesopotamia at 10 km, the Near East at 15 km, the default), the five core rules, and on top of them: wind-based river travel, marsh, oases, lakes and cataracts, culture with cultural frontiers, Phase 1 (cities, walls, war losses, persistence, nucleation) and Phase 2 (yearly harvests from rain and floods, power from a 30-year surplus average, devastation), and a map cleanup (rain corrected toward station normals, playas, river ends, the Kur, runoff from a monthly water balance, the upper Euphrates). Phase 3 steps 0–5 are built, off by default: measures, herders (`pastoralists`), switching (`switching`), the outer frontier (`outerFrontier`), raids (`raids`) and takeovers (`takeovers`). Next: Jack's adoption decision (step 6; [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md)). Still missing: an Uruk-class city (~40,000 people; the biggest city ever seen is ~30,000).

## Validation (current)

Near East, held-out seeds 13–36, 2,000 years (year 0 = 3000 BCE, so a run ends after the Late Bronze Age collapse at ~year 1,800). Each target has a score: 1 is on the bar, higher is better. A target holds when its median over seeds is ≥ 1. Egypt keeps a pass count.

| Target | Median score (P25) | Seeds passing |
| --- | --- | --- |
| Alluvial concentration | 1.14 (P25 1.04) | 22 |
| City-states first | 1.53 (P25 1.08) | 21 |
| Consolidation, then fragmentation | 1.0 (coarse: it counts episodes) | 23 |
| Highland resistance | at the cap | 24 |
| Rivers as frontiers | 1.41 (P25 1.10) | 20 |
| Egypt unifies easily | n/a | 18/24 |
| Population swing | 1.41: the median tile's largest fall is 35.6% (bar 25%) | 24 |
| Collapse synchrony (guard) | 1.47: far-apart collapses 1.02× chance (bar ≤ 1.5×) | 24 |
| State lifetimes (guard) | 1.23: median 371 y (range 150–450) | 24 |
| Alluvial density (guard) | 1.26 (bar 60% of carrying capacity) | 24 |
| Stasis (guard) | 1.14: 68.6% (bar ≥ 60%) | 24 |

Phase 3 measures (reported only; `reports/phase3-step0.md`): one polity holds ≥ 75% of Egypt's people **on no seed**, and of the alluvium for 100+ years on 2/24. The rain-fed dry margins (100–300 mm, no river or oasis) hold 3.4% of people and fall a median 56% from peak. With herders on (`reports/phase3-step1.md`): herders are 7.3% of people and 60% of the margins', and the run is ~15–20% slower (~100 → ~84 years/s). Adding switching (`reports/phase3-step2.md`, paired): herders 10.2%, margins cycle −0.33, rivers as frontiers 1.41 → 1.68 and swing up (significant), stasis 68.6 → 66.6% (still passes), Egypt 18 → 20/24; ~8% slower again. Adding the outer frontier (`reports/phase3-step3.md`, paired): births 145 → 136, median lifetime 373 → 391 y (significant), nothing else significant; no Egypt cell faces herders on this map. Adding raids (`reports/phase3-step4.md`, paired): alluvial concentration 1.14 → 1.21, alluvial density 1.25 → 1.37 and stasis 66.4 → 68.8% (all significant), births 136 → 117, Egypt 18 → 21/24, cohesion synchrony φ_A 0.17 → 0.28 (watch). All four on: ~62 years/s against ~105 with Phase 3 off. Adding takeovers (`reports/phase3-step5.md`, paired; hardness 10, settled outsiders): only stasis moves (−1 point, passes); 38 takeovers a run, 3.9 significant, none ever holds half the alluvium or Egypt.

Reports: `reports/rivers-ne.md` and `-meso.md` (paired against the previous map, `runoff-ne`/`-meso`); `reports/session-ne.md` pairs the final map against the Phase 2 baseline (no target moves significantly); quick ablation with givens: `reports/ablation-mapclean-quick.md`; the last full ablation: `reports/ablation-phase2.md` (before the map cleanup). Polity births: 151 per century; cohesion synchrony φ_A 0.15, population φ_P 0.27.

Mesopotamia (small test map, no Egypt): alluvial concentration 1.21, city-states 1.72, consolidation 1.0 (20/24), highlands at the cap, rivers 4.48, swing 1.65, alluvial density 1.37, lifetimes 1.38; **stasis 0.38 fails on every seed, as it did before Phase 2**. Stasis counts any border change in 25 years, so it depends on hex size (10 km cells give a polity many more cells that can flip); and Jack expects Sumer to turn over faster than the rest of the Near East (Oct 21). Its bar is set on the Near East.

Cities (Near East, held-out seeds, 2,000 years, means from year 300):

| | Near East | Mesopotamia |
| --- | --- | --- |
| Largest city, mean / biggest ever | 19,500 / 29,500 | 17,700 / 26,300 |
| Rank-size slope (Zipf is −1) | −0.63 | −0.74 |
| Urban share, alluvium / Egypt | 20.1% / 16.8% | 18.8% (alluvium) |
| Polity births per century | 151 | 62 |

How Egypt looks (Jack, Oct 21): it passes (18/24 now, 20/24 at the Phase 2 baseline; no step of the map cleanup moved it significantly), but it still tends not to stay politically united, and no polity unifies the alluvium the way Akkad did (ROADMAP open questions).

Cost of the urban fix (Oct 21): bigger cities pull borders around themselves, which cost rivers as frontiers at the time; Jack accepted it (his concern is states radiating evenly, gap 9). With Phase 2, rivers score 1.47.

## Performance baseline

Years per second, sim only, 2,000 years, seed 13, one run at a time on Jack's laptop (Ryzen 7 5800H, 8 cores / 16 threads). Runs vary ±5–10%. Measure with `npx tsx scripts/speed.ts <map> <seed> <years>`.

| | Before consolidation | After consolidation | After Phase 2 |
| --- | --- | --- | --- |
| Near East (32,494 cells) | 74 | ~110 | ~100 |
| Mesopotamia (11,730 cells) | 142 | ~210 | ~200 |

On Oct 22 (a slower day: the map before the water balance ran 82 years/s on the Near East, 162 on Mesopotamia), the water-balance map ran ~8–9% slower (75 and 148): more river edges and irrigated land, not the runoff step (~16,000–25,000 entries a year). The milestone 3 speed floor is now 75 years/s, since npm test runs files in parallel workers.

Runs vary ±5–10%, more with other programs open: compare configs in alternating runs. Phase 2's cost (~10–15%) is the yearly harvest step (~0.6 ms a year) and migration moving more people between cells with varied harvests; cost searches are unchanged ([history/2026-10-21-phase2-step4-pressure.md](history/2026-10-21-phase2-step4-pressure.md)). Weather drawn in multi-year blocks is an untested way to save some.

Where the time goes (before Phase 2): cost searches ~30%, migration ~15%, hinterland founding ~12%, asabiyya ~9%. Tried and dropped, for < 5% each: a box bound to skip founding checks, an early exit for the tribute search, row runs for the hinterland kernel. Faster still needs behavior changes, such as a projection floor relative to local resistance or founding checks every other pass. Details of the speed pass: [history/2026-10-21-consolidation.md](history/2026-10-21-consolidation.md).

Run times: `npm test` ~1 min; a 24-seed batch ~1.5 min; the quick ablation (9 rows + baseline, 8 seeds) ~4 min; the full 24-seed ablation ~12 min.

## Test and tooling facts

- The checks that guard behavior (pinned state hashes, determinism, UI smoke test) are listed in [architecture.md](architecture.md); commands are in [../CLAUDE.md](../CLAUDE.md). Snapshot sizes and the timeline budget: architecture.md, "Timeline".
- Agents can't check rendering: the built-in browser pane has no WebGL (noted Oct 20). Overlays, city markers and the explain panel are checked by unit tests and text output only, so they need a human look.

## Notes on targets (Jack's calls, Oct 21)

- "No walls" also switches off nucleation (checked in cities.ts; insecurity is also tracked for devastation). Intended: without walls, farmers don't move into town.
- Highland resistance (1–4% vs ≤ 30%) passes on every seed and is kept as a sanity check. Alluvial concentration was one too until Phase 2; its margin is now thin (see Known issues). Highland rule from the lowlands may be lower than history (Akkad and Ur III in the Zagros, Assyria, New Kingdom Egypt in the Levant hills), but the target is about resistance and holds.
- Consolidation's score is its episode count, so its median is coarse (0, 1, 2…).
- Mesopotamia is a small test map; the Near East contains it and Egypt, so batches and ablations run on the Near East.
- 2,000 vs 3,000 years (same runs scored at both): every target is the same except consolidation then fragmentation (Near East 23 → 20, Mesopotamia 22 → 20: less time for an episode) and Near East rivers as frontiers (15 → 13 seeds; median ratio unchanged).

## Known issues

Still true as of Oct 21. Older items (superseded or fixed) are in [history/2026-10-18-known-issues.md](history/2026-10-18-known-issues.md).

- **States radiate evenly.** New states grow in all directions at once on open terrain, and territories on uniformly farmable land (the rain-fed north) are roundish. ROADMAP gap 9.
- **Egypt is less united than its 23/24 suggests** (see Validation).
- **Some rivers are still off** (`scripts/rivergauges.ts`): routed basins are within ~15% of real ones (but the Khabur, 1.7×, and Jordan), yet the Greater and Lesser Zab, Karun and Seyhan carry ~0.5–0.65 of their real flow and the Khabur (karst), Great Menderes, Jordan and Qom Rud ~2×+. The Zagros crest rain is patchy (wet spots at Koohrang and Yasuj, ~550 mm between) for want of sourced crest stations.
- **Anshan's plain is still thin** (~60 people per cell): hex-mean slope mixes the Marvdasht plain with mountains, so canals barely spread, and its rain (~245 mm) is only partly corrected. The Kavir's river (~48 m³/s) still runs onto the playa, which grows nothing. [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md).
- **Rivers as frontiers is noisy:** one-hex map changes move its median by ~0.2 (1.44 → 1.25 from three playa hexes); judge it on paired tests, not one batch.
- **Civilization everywhere at once:** the Kura–Aras lowland and Gilan–Mazandaran are about as dense as the alluvium (Rule 1 has no forest or temperature, and farming starts everywhere). ROADMAP, "Civilization everywhere at once".
- **Highland towns** (Zagros, Urmia) are more urban than before Phase 2 (6.5% vs 4.4%): frequent border wars feed nucleation. Phase 3's pastoralists are the expected fix. Towns empty and refill faster than before (`townLeaveYears`, kept at 0, would fix that; revisit in Phase 4).
- **Scale effects left alone:** the asabiyya frontier band is one hex wide (15 km on the Near East map), and migration and expansion speed are per edge. Rivers as frontiers transfers worst to 15 km.
- **Marsh sits mostly outside unified states (Oct 18):** whenever one polity holds more than half the alluvium, 84% of marsh people stay outside it (dry land: 43%). Mostly geography (the marsh is at the southern edge), and likely higher than history, where Akkad, Ur III and Babylon held the south.
- **The milestone 6 check is fragile under parameter changes:** it runs 4 seeds and needs 3/4 per target (city-states first too, since Oct 22). Judge changes on the batch, not on that check.
- **Owned cells that become unfarmed after a config change** (e.g. β → 0) stay owned.
- **Paint tool limits:**
  - The live preview doesn't reroute rivers: a painted-on river edge isn't navigable, and navigable courses change through guide lines.
  - "Erase" of an edit already built into the map takes effect only after the rebuild.
  - Cataracts can't be painted on the map edge.
  - Edits aren't saved in the browser: export before closing (the page warns).
- **Snapshots don't store config.** Config changes drop the timeline's future, so that is fine, but a saved run can't be reloaded yet.
- **Determinism holds per JavaScript engine only** (`Math.exp`; spec's open point).
- **Map pipeline limits** (projected-rectangle coverage, closed basins listed by hand, Lake Moeris and Lake Nasser): [worldgen.md](worldgen.md), section 8.

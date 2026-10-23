# STATUS before the Oct 22 docs diet (verbatim)

Archived when STATUS.md was cut to current numbers and open problems. Several rows are before the founding floor and Phase 3 cadence changes; see the dated notes inside.


Current state only. Last updated 2026-10-22, after Phase 3 (pastoralists). What comes next: [ROADMAP.md](../ROADMAP.md). The rules: [core-rules.md](../core-rules.md). Why parameters have their values: [decisions.md](../decisions.md). Session logs and older ablation tables: [history/](./).

## Where we are

Two maps (Mesopotamia at 10 km, the Near East at 15 km, the default), the five core rules, and on top of them: wind-based river travel, marsh, oases, lakes and cataracts, culture with cultural frontiers, Phase 1 (cities, walls, war losses, persistence, nucleation), Phase 2 (yearly harvests, power from a 30-year surplus average, devastation), a map cleanup, and Phase 3 (herders on pasture, switching between farming and herding, the steppe–sown edge as a frontier, raids, outsider takeovers with settled outsiders). Next: take stock with Jack ([ROADMAP.md](../ROADMAP.md)). Still missing: an Uruk-class city (~40,000 people; the biggest ever seen is ~29,000), outsider dynasties at the cores, and a united Egypt.

## Validation (current)

Near East, held-out seeds 13–36, 2,000 years (year 0 = 3000 BCE, so a run ends after the Late Bronze Age collapse at ~year 1,800). Each target has a score: 1 is on the bar, higher is better. A target holds when its median over seeds is ≥ 1. Egypt keeps a pass count.

| Target | Median score (P25) | Seeds passing |
| --- | --- | --- |
| Alluvial concentration | 1.22 (P25 1.17) | 23 |
| City-states first | 1.70 (P25 1.40) | 20 |
| Consolidation, then fragmentation | 1.0 (P25 0.75; coarse: it counts episodes) | 18 |
| Highland resistance | at the cap | 24 |
| Rivers as frontiers | 1.56 (P25 1.50) | 21 |
| Egypt unifies easily | n/a | 22/24 |
| Population swing | 1.52: the median tile's largest fall is 38.7% (bar 25%) | 24 |
| Collapse synchrony (guard) | 1.52: far-apart collapses 0.98× chance (bar ≤ 1.5×) | 24 |
| State lifetimes (guard) | 1.23: median 368 y (range 150–450) | 24 |
| Alluvial density (guard) | 1.37 (bar 60% of carrying capacity) | 24 |
| Stasis (guard) | 1.28 (P25 1.20): 16.6% of 25-year windows of polities of 3+ cells (bar ≥ 13%, Oct 22; was 67.9% vs 60% counting every polity) | 24 |

Phase 3 measures (reported, no bars): herders are 10.8% of all people (61% on the rain-fed dry margins); margins cycle −0.26 (herding rises in dry decades); raids take 1.8% of farmers' surplus; 38 takeovers a run, 3.9 founding a significant polity, **none ever holds half the alluvium or Egypt**; one polity holds ≥ 75% of Egypt's people on no seed, of the alluvium for 100+ years on 4/24. Polity births: 116 per century (151 before Phase 3); cohesion synchrony φ_A 0.27 (0.15 before), population φ_P 0.27.

Reports: `reports/phase3-allon.md` (the defaults, paired against Phase 3 off, `phase3-step0`); `reports/ablation-phase3-quick.md` (each mechanism off in turn, 8 seeds); step-by-step paired batches `reports/phase3-step1` … `step5`. Older: `reports/ablation-phase2.md`.

Mesopotamia (small test map, no Egypt; `reports/phase3-meso.md`): alluvial concentration 1.24, city-states 1.50, consolidation 1.0 (13/24, from 20/24 before Phase 3), highlands 9.19, rivers 3.38, swing 1.58, alluvial density 1.41, lifetimes 1.48; **stasis fails on every seed (8.9% against the Near East bar of 13%; 0.42 against the old bar, as before Phase 3: 0.38). Stasis counts any border change in 25 years, so it depends on hex size, and Jack expects Sumer to turn over faster than the rest of the Near East (Oct 21); its bar is set on the Near East. Births 39 per century (62 before). Here one polity holds ≥ 75% of the alluvium for 100+ years on 12/24 seeds.

Cities (Near East, held-out seeds, 2,000 years, means from year 300):

| | Near East | Mesopotamia |
| --- | --- | --- |
| Largest city, mean / biggest ever | 20,200 / 29,100 | 20,500 / 28,600 |
| Rank-size slope (Zipf is −1) | −0.65 | −0.78 |
| Urban share, alluvium / Egypt | 18.5% / 16.8% | 17.8% (alluvium) |
| Polity births per century | 116 | 39 |

How Egypt looks (Jack, Oct 21–22): it passes (22/24), but no polity ever holds three quarters of it: the delta unifies and the south breaks off. Phase 3 can't help (no Egyptian cell faces herders); a reach (λ) limit is the likely cause (ROADMAP open questions).

Cost of the urban fix (Oct 21): bigger cities pull borders around themselves, which cost rivers as frontiers at the time; Jack accepted it (his concern is states radiating evenly, gap 9). With Phase 2, rivers score 1.47.

## Performance baseline

Years per second, sim only, 2,000 years, seed 13, one run at a time on Jack's laptop (Ryzen 7 5800H, 8 cores / 16 threads). Runs vary ±5–10%. Measure with `npx tsx scripts/speed.ts <map> <seed> <years>`.

| | Before consolidation | After consolidation | After Phase 2 | After Phase 3 |
| --- | --- | --- | --- | --- |
| Near East (32,494 cells) | 74 | ~110 | ~100 | ~55 |
| Mesopotamia (11,730 cells) | 142 | ~210 | ~200 | ~72 |

Phase 3 about halves the speed (Oct 22, alternating runs; Jack accepted). By profile: raids ~19% of run time (the tribal-strength kernel over 2λ_h), herders' growth and migration ~9%, switching ~7%, takeovers ~5%. An untested behavior change: raids every other pass (~−10%). The milestone 3 speed floor is 40 years/s (npm test runs files in parallel workers).

Runs vary ±5–10%, more with other programs open: compare configs in alternating runs. Phase 2's cost (~10–15%) is the yearly harvest step (~0.6 ms a year) and migration moving more people between cells with varied harvests; cost searches are unchanged ([history/2026-10-21-phase2-step4-pressure.md](2026-10-21-phase2-step4-pressure.md)). Weather drawn in multi-year blocks is an untested way to save some.

Where the time goes (before Phase 2): cost searches ~30%, migration ~15%, hinterland founding ~12%, asabiyya ~9%. Tried and dropped, for < 5% each: a box bound to skip founding checks, an early exit for the tribute search, row runs for the hinterland kernel. Faster still needs behavior changes, such as a projection floor relative to local resistance or founding checks every other pass. Details of the speed pass: [history/2026-10-21-consolidation.md](2026-10-21-consolidation.md).

Run times: `npm test` ~1.5 min; a 24-seed batch ~2.5 min; the quick ablation (14 rows + baseline, 8 seeds) ~11 min; the full 24-seed ablation ~35 min.

## Test and tooling facts

- The checks that guard behavior (pinned state hashes, determinism, UI smoke test) are listed in [architecture.md](../architecture.md); commands are in [../CLAUDE.md](../../CLAUDE.md). Snapshot sizes and the timeline budget: architecture.md, "Timeline".
- Agents can't check rendering: the built-in browser pane has no WebGL (noted Oct 20). Overlays, city markers and the explain panel are checked by unit tests and text output only, so they need a human look.

## Notes on targets (Jack's calls, Oct 21)

- "No walls" also switches off nucleation (checked in cities.ts; insecurity is also tracked for devastation). Intended: without walls, farmers don't move into town.
- Highland resistance (1–4% vs ≤ 30%) passes on every seed and is kept as a sanity check. Alluvial concentration was one too until Phase 2; its margin is now thin (see Known issues). Highland rule from the lowlands may be lower than history (Akkad and Ur III in the Zagros, Assyria, New Kingdom Egypt in the Levant hills), but the target is about resistance and holds.
- Consolidation's score is its episode count, so its median is coarse (0, 1, 2…).
- Mesopotamia is a small test map; the Near East contains it and Egypt, so batches and ablations run on the Near East.
- 2,000 vs 3,000 years (same runs scored at both): every target is the same except consolidation then fragmentation (Near East 23 → 20, Mesopotamia 22 → 20: less time for an episode) and Near East rivers as frontiers (15 → 13 seeds; median ratio unchanged).

## Known issues

- **Founding floor side effects (Oct 22):** the Near East numbers above are from before it except stasis; with it Egypt is 19/24 (22 before; 4 worse, 1 better), consolidation 2.0, rivers 1.80, city-states 1.63. On Mesopotamia, consolidation fell (median 1.0 → 0.0; 13 → 4 of 24 seeds; the floor alone gives 7) and `milestone6` no longer asserts it (judged on the Near East); `milestone3` runs with the floor off. [history/2026-10-22-microstates.md](2026-10-22-microstates.md).
- **States radiate evenly.** New states grow in all directions at once on open terrain, and territories on uniformly farmable land (the rain-fed north) are roundish. ROADMAP gap 9.
- **Egypt is less united than its 22/24 suggests** (see Validation).
- **No outsider dynasties at the cores** (Phase 3): takeovers happen on the margins (the Jezira, the southern Levant, Khorasan); Egypt has no herders beside it and the alluvium's states are out of the thin tribes' reach. Pushing more settled outsiders in (`settleMigration`) only flooded the margins.
- **Raids and insecurity on unclaimed margins:** raided stateless farmland becomes insecure, devastation cuts its output and farmers turn to herding: farmers fall ~10%, all on the margins (seed 1, year 519: 23% of farmed cells above 0.3 insecurity vs 5%). Untested variant: raids feed insecurity only on held land, or at half weight.
- **Cohesion synchrony φ_A rose 0.15 → 0.27** with Phase 3 (raids carry most of it). The collapse-synchrony guard still passes; watch it.
- **Some rivers are still off** (`scripts/rivergauges.ts`): routed basins are within ~15% of real ones (but the Khabur, 1.7×, and Jordan), yet the Greater and Lesser Zab, Karun and Seyhan carry ~0.5–0.65 of their real flow and the Khabur (karst), Great Menderes, Jordan and Qom Rud ~2×+. The Zagros crest rain is patchy (wet spots at Koohrang and Yasuj, ~550 mm between) for want of sourced crest stations.
- **Anshan's plain is still thin** (~60 people per cell): hex-mean slope mixes the Marvdasht plain with mountains, so canals barely spread, and its rain (~245 mm) is only partly corrected. The Kavir's river (~48 m³/s) still runs onto the playa, which grows nothing. [history/2026-10-22-map-cleanup.md](2026-10-22-map-cleanup.md).
- **Rivers as frontiers is noisy:** one-hex map changes move its median by ~0.2 (1.44 → 1.25 from three playa hexes); judge it on paired tests, not one batch.
- **Civilization everywhere at once:** the Kura–Aras lowland and Gilan–Mazandaran are about as dense as the alluvium (Rule 1 has no forest or temperature, and farming starts everywhere). ROADMAP, "Civilization everywhere at once".
- **Highland towns** (Zagros, Urmia) are more urban than before Phase 2 (highland urban share 7.4% with Phase 3): frequent border wars feed nucleation. Phase 3 didn't fix it (raids don't raise it either). Towns empty and refill faster than before (`townLeaveYears`, kept at 0, would fix that; revisit in Phase 4).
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
- **Map pipeline limits** (projected-rectangle coverage, closed basins listed by hand, Lake Moeris and Lake Nasser): [worldgen.md](../worldgen.md), section 8.

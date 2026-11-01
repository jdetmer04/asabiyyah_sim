# Status

Current state only; last updated 2026-11-01 after the food haul went on. Next: [ROADMAP.md](ROADMAP.md). Rules: [core-rules.md](core-rules.md). Why values are what they are: [decisions.md](decisions.md). Older tables and logs: [history/](history/) (the pre-diet STATUS is [history/2026-10-22-status-before-diet.md](history/2026-10-22-status-before-diet.md)).

## Where we are

Two maps (Mesopotamia 10 km, the Near East 15 km, the default) with the five core rules, wind-based river travel, marsh, oases, culture and cultural frontiers, cities (walls, war losses, persistence, nucleation), yearly harvests and devastation, a map cleanup, the founding floor, Phase 3 (herders, switching, the outer frontier, raids, outsider takeovers), the urbanization map layers (growing season, forest, fishing, steppe beyond the map edge), and the food haul. Names for places and polities, city labels, leaderboards and records, and a chronicle with regional king lists (display only, `ui/names.ts`, `ui/leaderboard.ts`, `ui/chronicle.ts`) are in. Phases 4–7 (trade, climate events, technology, rest of the story layer) are ahead ([ROADMAP.md](ROADMAP.md)). Still missing: an Uruk-class city (~40,000 people; the biggest seen is ~29,000), outsider dynasties at the cores, and a united Egypt.

## Validation (Near East, seeds 13–36, 2,750 years; year 0 = 3750 BCE; scored from 3000 BCE, City-states first and Egypt from year 0)

Score 1 is on the bar, higher is better; a target holds when its median is ≥ 1. Batch: `reports/bh-24` (re-run it with `npm run batch -- --seeds 13-36 --label <name>`).

| Target | Median (P25) | Seeds passing |
| --- | --- | --- |
| Alluvial concentration | 1.22 (1.19) | 23 |
| City-states first | 1.54 (1.23) | 21 |
| Consolidation, then fragmentation | 2.0 (1.0; an episode count) | 21 |
| Rivers as frontiers | 1.87 (1.71; noisy) | 24 |
| Egypt unifies easily | n/a | 22/24 |
| Population swing (bar 25%) | 1.66 | 24 |
| Collapse synchrony (guard; bar ≤ 1.5×) | 1.51 | 24 |
| State lifetimes (guard) | 1.34 | 24 |
| Alluvial density (guard) | 1.33 | 24 |
| Stasis (guard; 16.1% of 25-year windows of polities of 3+ cells, bar ≥ 13%) | 1.22 | 24 |

Highland resistance sits at its cap on every seed and is no longer reported (`milestone6` still asserts it).

Other measures: 76 polity births per century; largest city 16,800 on average (22,900 at most); rank-size slope −0.65; urban share 24.3% alluvium, 19.7% Egypt, 3.7% highlands. Phase 3: herders 14.6% of people (75% on the dry margins), margins cycle −0.28, raids take 2.7% of farmers' surplus; **no outsider takeover ever holds half the alluvium or Egypt**; no polity holds ≥ 75% of the alluvium or Egypt for 100+ years. Cohesion synchrony φ_A 0.05 from 3000 BCE (the old 0.16 was the fill-up). Density against the alluvium (`scripts/urbanization.ts`, Oct 31): Anatolian plateau 0.19, Armenian highland 0.10, Kura lowland 0.37, Caspian coast 0.30, Pontic coast 0.15.

Mesopotamia (small test map, no Egypt), last measured on Oct 22 before raids went to every 2nd pass: consolidation fails on most seeds since the founding floor (4/24), and stasis fails on every seed (8.9% against the Near East bar; it depends on hex size, so the bar is set on the Near East). [history/2026-10-22-microstates.md](history/2026-10-22-microstates.md).

## Performance

Years per second, sim only, 2,000 years, seed 13, Jack's laptop class (alternate runs; ±5–10%): `npx tsx scripts/speed.ts <map> 13 2000`.

| | Oct 21 (Phase 2) | Phase 3 | Oct 22 audit | Now (map layers) |
| --- | --- | --- | --- | --- |
| Near East (32,494 cells) | ~100 | ~55 | 70 | 68 |
| Mesopotamia (11,730 cells) | ~200 | ~72 | 92 | 85 |

Where the time goes (Near East, before the audit changes): Phase 3 is ~46% (raids 20, herder growth and migration 14, takeovers 8, switching 4), Dijkstra projection 14, farmer migration 10, founding 6, cities 6, asabiyya 6. Raids now run every 2nd field pass (−10%). Further, all behavior-changing and not done: takeovers on every 2nd pass (−4%, but 16% fewer takeovers), skipping near-empty cells in the yearly loops, a coarser tribal-strength field. Details and the profile: [history/2026-10-22-audit.md](history/2026-10-22-audit.md). `npm test` takes ~80 s; a 24-seed batch ~2 min. The speed check left `npm test` (flaky under parallel load): run `npx tsx scripts/speed.ts near_east 13 2000 50` (exits 1 below 50 years/s; it runs 60–70 now) before and after a change that touches a hot loop.

## Known issues

- **Walls are inert as a military mechanism** (they raise one cell's bar, W averages 0.22); they matter only as a gate for nucleation. Jack wants them to do more ([decisions.md](decisions.md), "Constants and the Oct 22 audit").
- **Takeovers never reach the cores** and cost ~8% of run time; the pasture on the alluvium and at the desert edge is the first thing to look at ([history/2026-10-22-audit.md](history/2026-10-22-audit.md), section 7).
- **States radiate evenly** on open terrain (ROADMAP gap 9). **Egypt** passes 20/24 but no polity holds three quarters of it: the delta unifies and the south breaks off, the reverse of history; a reach (λ) limit or the delta marsh are the suspects.
- **Civilization everywhere at once, nearly answered but not adopted:** `landPressure`, `reachRamp` and `canals` (all off) give no states before ~year 250, then the alluvium, then the rest, City-states first 20/24 and Egypt 16/24 ([urbanization-design.md](urbanization-design.md), "Built: the birth of cities"). As shipped, states still appear by year 10 (3740 BCE). The food haul keeps ~20 alluvium cities through unification, at the cost of a smaller top city (16,800). With a fixed founding pool (`hinterlandKm`) and no shrinking pool, polities spike again at ~year 300 and Egypt falls to 8/24; city memory with spillover (`cityMemory`, off; floor 20 km, λ 35 km) removes the clock and passes everything but Egypt (6/24).
- **Raids make unclaimed margins insecure,** so farmers there turn to herders (farmers −10%, all on the margins). Untested: raids feed insecurity only on held land.
- **The scored window is inside the start-up transient** (Oct 24, 8 seeds × 8,000–12,000 years): fast variables settle by year ~750, the polity count and mean asabiyya by ~2,000–3,000. In steady state *city-states first* passes 55% of the time (81% from year 0) and *Egypt unifies easily* ~50% (75–83% from year 0); every other target and guard holds; stasis rises to ~19.5%. φ_A (0.17) is mostly the transient's asabiyya trend: ~0.04 in steady state. [history/2026-10-24-transient-check.md](history/2026-10-24-transient-check.md).
- **Highland towns** (Zagros, Urmia) are more urban than before Phase 2 (7.2%); a slow exit for townsfolk (the removed `townLeaveYears`, tried at 50 years) stopped towns emptying and refilling but raised urbanization everywhere; try it again with trade.
- **Rivers as frontiers is noisy** (±0.57 per seed from a 0.1% nudge): judge it on paired tests only. **Consolidation** is an integer count.
- **Some rivers are off** (`scripts/rivergauges.ts`): the Zabs, Karun and Seyhan carry ~0.5–0.65 of real flow, the Khabur, Menderes, Jordan and Qom Rud ~2×. The Zagros crest rain is patchy for want of sourced stations. **Anshan's plain is thin** (~60 people per cell). [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md).
- **Scale effects:** the asabiyya frontier band is one hex wide (15 km), and migration and expansion speed are per edge; rivers as frontiers transfers worst to 15 km.
- **Marsh sits mostly outside unified states** (84% of marsh people stay outside a polity holding half the alluvium); likely higher than history.
- **Milestone 6 is fragile** under parameter changes (4 seeds, 3/4 per target); judge changes on the batch.
- **Agents can't check rendering** (the built-in browser has no WebGL): overlays, city markers and the explain panel are tested by unit tests and text only, so they need a human look.
- **Snapshots don't store config;** a saved run can't be reloaded yet. **Determinism holds per JavaScript engine only** (`Math.exp`). **Owned cells that become unfarmed** after a config change stay owned.
- **Paint tool:** the live preview doesn't reroute rivers; "Erase" of a built-in edit takes effect after the rebuild; cataracts can't be painted on the map edge; edits aren't saved in the browser (export first).
- **Map pipeline limits** (projected-rectangle coverage, closed basins listed by hand, Lake Moeris and Lake Nasser): [worldgen.md](worldgen.md), section 8.

# Status

Current state only; last updated 2026-12-22 after a review pass (speed and bug fixes, same results; [decisions.md](decisions.md), "Constants and the Oct 22 audit"). Next: [ROADMAP.md](ROADMAP.md). Rules: [core-rules.md](core-rules.md). Why values are what they are: [decisions.md](decisions.md). Older tables and logs: [history/](history/) (the pre-diet STATUS is [history/2026-10-22-status-before-diet.md](history/2026-10-22-status-before-diet.md)).

## Where we are

Two maps (Mesopotamia 10 km, the Near East 15 km, the default) with the five core rules, wind-based river travel, marsh, oases, culture and cultural frontiers, cities (walls, war losses, persistence, nucleation), yearly harvests and devastation, a map cleanup, the founding floor, Phase 3 (herders, switching, the outer frontier, raids, outsider takeovers), the urbanization map layers (growing season, forest, fishing, steppe beyond the map edge), the food haul, land pressure and city memory. Names for places and polities, city labels, leaderboards and records, and a chronicle with regional king lists (display only, `ui/names.ts`, `ui/leaderboard.ts`, `ui/chronicle.ts`) are in. Phases 4–7 (trade, climate events, technology, rest of the story layer) are ahead ([ROADMAP.md](ROADMAP.md)). Still missing: an Uruk-class city (~40,000 people; the biggest seen is ~29,000), outsider dynasties at the cores, and a united Egypt.

## Validation (Near East, seeds 13–36, 2,750 years; year 0 = 3750 BCE; scored from 3000 BCE, City-states first and Egypt from year 0)

Score 1 is on the bar, higher is better; a target holds when its median is ≥ 1. Batch: `reports/adopt2-24` (re-run it with `npm run batch -- --seeds 13-36 --label <name>`).

| Target | Median (P25) | Seeds passing |
| --- | --- | --- |
| Alluvial concentration | 1.22 (1.19) | 23 |
| City-states first | 1.49 (1.40) | 22 |
| Consolidation, then fragmentation | 2.0 (1.0; an episode count) | 24 |
| Rivers as frontiers | 1.78 (1.68; noisy) | 24 |
| Egypt unifies easily | n/a | 9/24 |
| Population swing (bar 25%) | 1.65 | 24 |
| Collapse synchrony (guard; bar ≤ 1.5×) | 1.49 | 24 |
| State lifetimes (guard) | 1.42 | 24 |
| Alluvial density (guard) | 1.34 | 24 |
| Stasis (guard; 18.1% of 25-year windows of polities of 3+ cells, bar ≥ 13%) | 1.41 | 24 |

Highland resistance sits at its cap on every seed and is no longer reported (`milestone6` still asserts it).

Other measures: 74 polity births per century; largest city 16,900 on average (23,300 biggest ever, mean over seeds); rank-size slope −0.66; urban share 21.6% alluvium, 15.9% Egypt, 3.3% highlands; ~21 alluvial cities of 1,000+ from 3000 BCE. Phase 3: herders 14.4% of people (74% on the dry margins), margins cycle −0.28, raids take 2.5% of farmers' surplus; **no outsider takeover ever holds half the alluvium or Egypt**; one polity holds ≥ 75% of the alluvium for 100+ years on 6/24 seeds, of Egypt on none. Cohesion synchrony φ_A 0.04 from 3000 BCE. Density against the alluvium (`scripts/urbanization.ts`, Nov 1): Kura lowland 0.37; the rest last measured Oct 31: Anatolian plateau 0.19, Armenian highland 0.10, Caspian coast 0.30, Pontic coast 0.15.

Mesopotamia (small test map, no Egypt), last measured on Oct 22 before raids went to every 2nd pass: consolidation fails on most seeds since the founding floor (4/24), and stasis fails on every seed (8.9% against the Near East bar; it depends on hex size, so the bar is set on the Near East). [history/2026-10-22-microstates.md](history/2026-10-22-microstates.md).

## Performance

Years per second, sim only, 2,000 years, seed 13, Jack's laptop class (alternate runs; ±5–10%): `npx tsx scripts/speed.ts <map> 13 2000`.

| | Oct 21 (Phase 2) | Phase 3 | Oct 22 audit | Nov 1 (map layers) | Now (Dec 22) |
| --- | --- | --- | --- | --- | --- |
| Near East (32,494 cells) | ~100 | ~55 | 70 | 68 | 86 |
| Mesopotamia (11,730 cells) | ~200 | ~72 | 92 | 85 | 123 |

Where the time goes (Near East, before the audit and Dec 22 changes): Phase 3 is ~46% (raids 20, herder growth and migration 14, takeovers 8, switching 4), Dijkstra projection 14, farmer migration 10, founding 6, cities 6, asabiyya 6. Raids now run every 2nd field pass (−10%). Further, all behavior-changing and not done: takeovers on every 2nd pass (−4%, but 16% fewer takeovers), skipping near-empty cells in the yearly loops, a coarser tribal-strength field. Details and the profile: [history/2026-10-22-audit.md](history/2026-10-22-audit.md). `npm test` takes ~80 s; a 24-seed batch ~2 min. The speed check left `npm test` (flaky under parallel load): run `npx tsx scripts/speed.ts near_east 13 2000 50` (exits 1 below 50 years/s; it runs 80–90 now) before and after a change that touches a hot loop.

## Known issues

- **Insecurity is undercounted on raided cells** (bug found Dec 22, not fixed: the fix moves targets, Egypt 9 → 3 of 24). **Raiders get less food than farmers lose** (neutral to fix). Both wait for Jack: [decisions.md](decisions.md), "Pastoralists".
- **Walls are inert as a military mechanism** (they raise one cell's bar, W averages 0.22); they matter only as a gate for nucleation. Jack wants them to do more ([decisions.md](decisions.md), "Constants and the Oct 22 audit").
- **Takeovers never reach the cores** and cost ~8% of run time; the pasture on the alluvium and at the desert edge is the first thing to look at ([history/2026-10-22-audit.md](history/2026-10-22-audit.md), section 7).
- **States radiate evenly** on open terrain (ROADMAP gap 9). **Egypt** passes 9/24 and no polity holds three quarters of it: the delta unifies and the south breaks off, the reverse of history; a reach (λ) limit or the delta marsh are the suspects.
- **The birth of cities is in, Egypt is the cost:** states rise gradually with no clock (land pressure, city memory with spillover; [urbanization-design.md](urbanization-design.md)). Egypt unifies on every seed (~2925 BCE) but loses head-to-head to the alluvium, which unifies ~680 years before Sargon (~3010 BCE): 9/24. The alluvium's timing is the first suspect. The Kura–Araxes reaches 10,000 ~400 years after the alluvium (target 500); Anatolia and the Levant never do, and hold 25% and 47% of their farmers under a state at year 2500.
- **Raids make unclaimed margins insecure,** so farmers there turn to herders (farmers −10%, all on the margins). Untested: raids feed insecurity only on held land. Raids take 6.1% of the Levant's surplus, against 4.7% in the Kura–Araxes and 1.8% in Anatolia (6 seeds, years 1000–2750); without them the Levant gains ~50% more cities of 1,000+, but its swings in state coverage stay the same.
- **The scored window is inside the start-up transient** (Oct 24, 8 seeds × 8,000–12,000 years): fast variables settle by year ~750, the polity count and mean asabiyya by ~2,000–3,000. In steady state *city-states first* passes 55% of the time (81% from year 0) and *Egypt unifies easily* ~50% (75–83% from year 0); every other target and guard holds; stasis rises to ~19.5%. φ_A (0.17) is mostly the transient's asabiyya trend: ~0.04 in steady state. [history/2026-10-24-transient-check.md](history/2026-10-24-transient-check.md).
- **Highland towns** (Zagros, Urmia) are more urban than before Phase 2 (7.2%); a slow exit for townsfolk (the removed `townLeaveYears`, tried at 50 years) stopped towns emptying and refilling but raised urbanization everywhere; try it again with trade.
- **Rivers as frontiers is noisy** (±0.57 per seed from a 0.1% nudge): judge it on paired tests only. **Consolidation** is an integer count.
- **Some rivers are off** (`scripts/rivergauges.ts`): the Zabs, Karun and Seyhan carry ~0.5–0.65 of real flow, the Khabur, Menderes, Jordan and Qom Rud ~2×. The Zagros crest rain is patchy for want of sourced stations. **Anshan's plain is thin** (~60 people per cell). [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md).
- **Scale effects:** the asabiyya frontier band is one hex wide (15 km), and migration and expansion speed are per edge; rivers as frontiers transfers worst to 15 km.
- **Marsh sits mostly outside unified states** (84% of marsh people stay outside a polity holding half the alluvium); likely higher than history.
- **Milestone 6 is fragile** under parameter changes (4 seeds, 3/4 per target); judge changes on the batch.
- **Agents may not be able to check rendering** (WebGL2 worked in the built-in browser on Dec 22, so try a screenshot first): overlays, city markers and the explain panel are otherwise tested by unit tests and text only.
- **Runs can't be saved and reloaded** yet. **Determinism holds per JavaScript engine only** (`Math.exp`). **Owned cells that become unfarmed** after a config change stay owned.
- **Paint tool:** the live preview doesn't reroute rivers; "Erase" of a built-in edit takes effect after the rebuild; cataracts can't be painted on the map edge; edits aren't saved in the browser (export first).
- **Map pipeline limits** (projected-rectangle coverage, closed basins listed by hand, Lake Moeris and Lake Nasser): [worldgen.md](worldgen.md), section 8.

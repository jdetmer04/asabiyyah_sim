# Core rules: archived sections (Oct 22, 2026)

Moved out of [core-rules.md](../core-rules.md) in the docs diet: finished milestones, the Oct 18 validation results and the Egypt target's history, and the superseded backlog and open questions. Verbatim, nothing edited. Current numbers: [STATUS.md](../STATUS.md); the order of work: [ROADMAP.md](../ROADMAP.md).

## Milestones

Six milestones, each ending in something to watch and an exit check; nothing moves on until the check passes.

1. **Map and viewer.** Pipeline produces the Mesopotamia box; the app shows terrain, rivers on edges and Ymax. Exit: rivers run where the Tigris and Euphrates run, and the fertile band hugs them.
2. **Population.** Rules 1–2 with density overlay and total-population plot. Exit: population settles near carrying capacity and concentrates along the rivers; changing β visibly moves it.
3. **Polities.** Rule 3 and Rule 4 with political overlay. Exit: polities form in high-surplus areas, borders snap to river and ridge edges, nothing flickers. Includes ownership-dependent river crossing and the river network.
4. **Asabiyya and fission.** Rule 5. Exit: at least some runs show expansion followed by fragmentation.
5. **Timeline and event log.** Snapshots, scrubber, event list. Exit: scrubbing back and replaying gives identical history.
6. **Tuning and validation.** Live sliders, batch runs over seeds, comparison against the targets below. Then expand to the Near East box.

Status (Oct 21, 2026): milestones 1–6 pass their exit checks on the Mesopotamia box (`checks/milestone*.test.ts`). The Near East box is built (`public/maps/near_east.chmap`, with the Nile, its delta, the Aswan cataract and the prevailing wind) and scored. "Egypt unifies easily" failed with the wind rule alone (4/24 on Oct 18, see below) and passes 22/24 at the current default, though Egypt still tends not to stay united. See [STATUS.md](../STATUS.md) and [worldgen.md](../worldgen.md).


## Validation: Oct 18 results and the Egypt target history

Results as of Oct 18 (`npm run batch`, held-out seeds 13–36, 3,000 years each, with the wind-based river rule and the cultural frontier). *Superseded Oct 21: these are pass counts before cities, walls and war losses. Current numbers (2,000 years, median scores) are in [STATUS.md](../STATUS.md); the sections below are kept as the record of how Egypt was reached.* "Rivers as frontiers" is measured on borders that last 200+ years.

| Target | Mesopotamia, historical seeds | Mesopotamia, random seeds | Near East, historical seeds | Near East, random seeds |
| --- | --- | --- | --- | --- |
| Alluvial concentration | 24/24 | 24/24 | 24/24 | 24/24 |
| City-states first | 24/24 | 20/24 | 22/24 | 17/24 |
| Consolidation, then fragmentation | 22/24 | 24/24 | 19/24 | 23/24 |
| Highland resistance | 24/24 | 24/24 | 24/24 | 24/24 |
| Rivers as frontiers | 24/24 | 23/24 | 24/24 | 24/24 |
| Egypt unifies easily | n/a | n/a | 16/24 | 17/24 |
| Polity births per century | 88 | 90 | 93 | 95 |

The Mesopotamia map has the marsh layer and, since Oct 18, lakes as sinks. Earlier stages of the same day, as (Mesopotamia; Near East):
- wind rule, no cultural frontier: 24, 23, 23, 24, 20; 24, 22, 17, 24, 21 with Egypt 4/24;
- before the wind rule: 24, 24, 18, 24, 23; 24, 23, 14, 24, 24 with Egypt 2/24.

**Egypt (Oct 18).** Scored on the Near East map against the alluvium in the same run. "Unified" means one polity holds at least 50% of the region's people. Egypt passes if it unifies first and its longest unified spell is longer than the alluvium's and at least 100 years. Before the wind rule the delta usually fell to one polity, but the valley split into a dozen nome-sized polities and Egypt touched 50% only for 25–75 years early on. With the wind rule Egypt unifies first in most runs (often by year 75), before the alluvium, but holds it for only 25–175 years: 4/24 pass. Findings:
- *Food isn't the problem.* At 15 km a valley hex mixes the floodplain with desert cliffs, so it has low irrigation access. Experimentally measuring slope on the valley floor only nearly tripled the valley's Ymax (to the alluvium's density), and Egypt fragmented *more*: more surplus, more founders.
- *Reach along a 700 km corridor is.* Aswan to Memphis by river at `riverTravelCost` 0.3 is ~210 km of flat-land cost, a power decay of about e⁷ at λ = 30 km. Making all rivers cheaper (0.15, boarding 10 km) passes Egypt 10/12. It also unifies the alluvium early: city-states first 1/12, rivers as frontiers 0/12. This is the spec's warning: "too cheap and every river valley unifies instantly".
- *A Nile-only discount would pass but is railroading.* Upstream on a hand-flagged Nile cheaper than downstream (factor 0.3) passed 23/24. Jack rejected it: no rule should single out a river.
- *The wind rule (adopted) is necessary but not sufficient.* It lets Egypt unify first, and it improves consolidation then fragmentation on both maps (18 → 23/24 on Mesopotamia). But Egyptian unity didn't last: every border counted as a frontier, so nome-versus-nome borders kept each small polity cohesive and quick to revolt.
- *The cultural frontier (adopted) supplies the missing piece.* Egypt passes 16/24 (17/24 from random culture seeds).
  - Egypt is unified 15–16% of the time against the alluvium's 3–6%.
  - Its longest unified spell is 125–160 years (median), against 50–100 for the alluvium.
  - That's still short of an Old Kingdom. Pastoralists on the desert edges (backlog 5) are the natural next mechanism: they would give a unified Egypt an outer frontier to stay cohesive against.


## Backlog and open questions

### Backlog, roughly in order

> **Superseded Oct 19, 2026:** the order of work now lives in [ROADMAP.md](../ROADMAP.md). The list below is kept as the original backlog.

1. **Tech scalars**: agriculture yield, military, administrative reach. Invention probability scales with connected population; techs diffuse across edges. Reach drives λ.
2. **Agriculture spread**: start with foragers everywhere and farming seeded in the hilly flanks around 8000 BCE, spreading as a wave.
3. **Coastal travel**: cheap movement *along* coasts and short sea hops, built the same way as the river network.
4. **Culture vector**: a few floats per cell that diffuse and drift; frontier asabiyya then keys on cultural difference, not just ownership. Names generated from the vector. *(Built Oct 18 except names; see Rule 5, "Culture and cultural frontiers".)*
5. **Pastoralists and the steppe**: low-density, mobile, high-asabiyya populations; chariots and later cavalry diffusing from the steppe, after Turchin et al. (2013).
6. **Climate shocks**: the 4.2-kiloyear aridification, the end of the Green Sahara.
7. **Secular cycles**: population pressure lowers per-capita surplus and raises instability.
8. **Dynasties and diplomacy**: rulers attached to polities, marriages as links, alliances as power sharing in Rule 4.
9. **Procedural worlds**: generated rasters fed through the same pipeline.
10. **LLM chronicle** over the event log.
11. **Persistent entities**: cities that outlast the polities ruling them, and diplomacy that lets small states survive by reorienting. Expected, together with tech and culture, to cut today's churn of short-lived breakaways.
12. **Earlier start**: a ~5000 BCE start where "agriculture" or "settlement" techs diffuse outward from Eridu (and Abydos, on the Egypt map). Builds on items 1 and 2.

### Open questions

- **River tuning:** how cheap should along-river travel be relative to land, and how big the boarding cost? Too cheap and every river valley unifies instantly; too expensive and the Egypt test fails. Also: a wind flag per river, or a general rule? *Decided Oct 18 (Jack: no rule that singles out a river): a general rule, with downstream at 0.2 of land per km, upstream towed at ×4, and upstream sailing as cheap as downstream with a ≥ 3 m/s tailwind from the prevailing-wind data (see "River network"). Making all rivers cheaper instead unifies Mesopotamia too.*
- Should marsh lower food potential (Ymax)? *Decided Oct 18 (Jack: follow the history): yes, marsh feeds at about 40% of irrigated farmland; see Rule 1.*
- Should extraction (τ) reduce the population's own surplus? It adds a real feedback (heavy states starve their peasants) but also a new failure mode. Leaving it out of v0. *Still out; the set-aside share σ in Rule 2 plays a related role.*
- Does a polity's capital stay put, or drift toward its surplus center over time? *v0: it stays put and moves only when captured or lost.*
- Start date and starting condition for v0. *Decided: farming already everywhere suitable, on a map corrected to c. 3000 BCE (rivers and Gulf coast). An earlier start is backlog item 12.*
- What does "interesting to watch" mean as a metric, for automated parameter sweeps? *The batch reports polity births per century and the variability of the largest polity's share; neither is used as a pass/fail target yet.*

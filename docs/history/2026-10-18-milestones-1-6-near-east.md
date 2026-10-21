# Milestones 1–6, culture, wind rule, Near East map (Oct 18–19)

> History file, moved from [docs/STATUS.md](../STATUS.md) on 2026-10-21; the text is unchanged in substance. Written Oct 18–19 (the Near East session and before). Runs were 3,000 years and results are seeds-passing counts out of 24 (held-out seeds 13–36); the default config has since changed (cities, walls, war losses, decay 0.01, 2,000-year median-score targets), so these numbers are not current. The two answered-questions sections are Jack's decisions of Oct 18. Current numbers and state: [STATUS.md](../STATUS.md). Where to start: [docs/README.md](../README.md).

## Where things stand

Milestones 1–6 from the spec are done for the **Mesopotamia box** (102 × 115
hexes at 10 km), each with an automated exit check in `checks/`. The **Near East
box** (211 × 154 at 15 km, with the Nile) is built and scored; its Egypt target
fails at the default config (see "Near East map" below).

| Milestone | Check | Result |
| --- | --- | --- |
| 1 Map and viewer | pipeline river report | Mesopotamia 23/23 on-map river sites within 1.5 hexes; Near East 37/37 (13 on the Nile) |
| 2 Population | `milestone2.test.ts` | P/K = 1.00; densest 100 cells on the alluvium |
| 3 Polities | `milestone3.test.ts` (Rule 5 off) | borders on rivers 1.6x, ridges 1.2x; no flicker |
| 4 Asabiyya and fission | `milestone4.test.ts` | rise-and-fall on every tested seed |
| 5 Timeline and event log | `milestone5.test.ts` | scrub back + replay is identical |
| 6 Tuning and validation | `milestone6.test.ts`, `npm run batch` | see below |

Validation on held-out seeds 13–36 (3,000 years each, default config: wind-based rivers and cultural frontiers):

| Target | Mesopotamia | Mesopotamia, random culture seeds | Near East | Near East, random culture seeds |
| --- | --- | --- | --- | --- |
| Alluvial concentration | 24/24 | 24/24 | 24/24 | 24/24 |
| City-states first | 24/24 | 20/24 | 22/24 | 17/24 |
| Highland resistance | 24/24 | 24/24 | 24/24 | 24/24 |
| Rivers as frontiers | 24/24 | 23/24 | 24/24 | 24/24 |
| Consolidation then fragmentation | 22/24 | 24/24 | 19/24 | 23/24 |
| Egypt unifies easily | n/a | n/a | **16/24** | **17/24** |
| Births per century | 88 | 90 | 93 | 95 |

Before culture (wind rule only): Mesopotamia 24, 23, 24, 20, 23; Near East 24, 22, 24, 21, 17, with Egypt 4/24. Before the wind rule: Egypt 2/24.

**Culture vector and cultural frontiers (Oct 18, docs/culture-design.md):**
- Culture is 3 floats per cell, seeded from about 20 coarse historical seeds in 10 families (`corrections/cultures.json`) or at random.
- It changes by contact (travel-cost weighted, including river round trips), drift at capitals, and assimilation by states.
- Rule 5 frontier strength is 0.3 across a same-culture border and 1 across a border between peoples.
- Overlays: "Culture (distance from a cell)" and "Cultural frontier".
- Effect:
  - Egypt 4 → 16/24 (17/24 from random seeds), unified 15–16% of the time against the alluvium's 3–6%;
  - Egypt's longest unified spell is 125–160 years (median), against 50–100;
  - Mesopotamian targets all hold;
  - births ~90 per century (from ~60).

"Mesopotamia" is the map rebuilt with lakes as sinks (Lake Urmia's basin had been spilling ~250 m³/s into the Tigris). On the Near East map, alluvial concentration counts the alluvium or Egypt (the spec's "and along the Nile").

**Wind-based river rule (Oct 18, Jack's direction: general mechanisms, no railroading):**
- Prevailing wind from NCEP/NCAR reanalysis per cell (`windX`/`windY`).
- One rule for every river:
  - downstream 0.2 of land cost per km;
  - upstream towed at ×4;
  - with a tailwind up the river's course (over 40 km) the factor falls to 1 at 3 m/s.
- The Nile sails (median factor 1.00) and the Tigris/Euphrates tow (4.00); no rule names a river.
- Overlays: "Prevailing wind" with arrows, and "River network (upstream cost)".
- Effect on held-out seeds (table above):
  - consolidation then fragmentation 18 → 23/24 on Mesopotamia, 14 → 17/24 on the Near East;
  - rivers as frontiers 23 → 20/24;
  - Egypt 2 → 4/24. Egypt now unifies first in most runs (often by year 75) but holds only 25–175 years.

**Near East map, per-km parameters and the Egypt target (to-dos 4 and 5, done; Egypt fails):**
- **Map** (`public/maps/near_east.chmap`, docs/worldgen.md section 9):
  - The Nile enters as a 2,800 m³/s inflow at Wadi Halfa (`corrections/inflows.json`).
  - The valley routes on terrain. The delta has one guided branch, the Sebennytic (Herodotus' "straight" course), plus lagoon coast and northern-delta marsh corrections.
  - The Aswan cataract lands on the main stem.
  - Lakes become sea and closed basins get sinks (`corrections/lakes.json`). Without them the Caspian was land and Iran's playas spilled straight fake rivers to the map edge.
- **Per km** (core-rules.md, "Scale"):
  - λ and the river costs are in km; θ and R₀ are per 10 km hex, scaled by area.
  - The 10 km map is bit-identical to before: same state hashes after 600 and 1,500 years.
  - Slope is sampled at 1.25 km on every map (the 15 km grid had read 12% flatter).
  - The Mesopotamia box built at 15 km reproduces the 10 km results except rivers as frontiers (15/24 vs 23/24).
- **Egypt target** (`sim/validation.ts`): Egypt (the region north of the First Cataract) must unify (one polity holding ≥ 50% of its people) before the alluvium does. Its longest unified spell must also be longer than the alluvium's, and at least 100 years.
  - Before the wind rule, the delta unified but the valley split into nome-sized polities: Egypt failed 2/24. With the wind rule: 4/24.
  - Richer valley land (floor slope) made it worse.
  - Cheaper rivers everywhere pass Egypt but unify the alluvium early (city-states 1/12).
  - A hand-set Nile discount (upstream ×0.3) passed 23/24; rejected by Jack as railroading.

**Marsh layer and paint tool (to-do 1, done):**
- **Marsh layer:** per-cell marsh fraction from `tools/pipeline/corrections/ancient_marsh.json`: the Ur–Eridu–Lagash fringe, the central marshes up to Amarah, and the Hawizeh. That is 125 hexes, 10% of the alluvium. It has a Marsh overlay. Tuned for history at Jack's direction:
  - Marsh feeds people at `marshYield` (0.7, about 40% of irrigated farmland), with no rain or river needed.
  - It adds `marshCrossCost` (4) x mean marsh to crossCost: a strong refuge, not an impenetrable one.
  - Evidence and the sweep are in core-rules.md (Rule 1 and Movement costs).
- **Cataract layer:** per vertex, cutting river travel. Only Aswan is listed, and it is off this map.
- **Paint tool:** the `Paint` button paints land/sea, marsh, river edges, cataracts and rainfall live. It can apply the edits to the run, and it exports `paint.json`, which `build_map` applies (docs/worldgen.md, section 7a). The export → rebuild round trip was checked on all five layers: every edit landed on the same hex, edge or vertex.

Performance: ~260–300 simulated years/s in Node and the browser worker.

## Answered questions (2026-10-18)

1. Next focus: deepen Mesopotamia first; write worldgen.md for a later Near East
   session.
2. Churn: acceptable for now; the concern is persistent entities, which future
   layers should provide.
3. Spec: revise core-rules.md for rule changes, noting the original rule and why
   it was replaced (done).
4. Start: keep c. 3000 BCE; a 5000 BCE start with diffusing settlement techs is a
   later idea.
5. Marsh food and refuge strength: follow the history. Marsh feeds at about 40% of
   irrigated farmland; it is a strong refuge but not an impenetrable one (cost 4).

## Answered and open (2026-10-18, Near East session)

7. Rebuilt Mesopotamia map with lakes as sinks: **keep** (Jack: more accurate).
6. Egypt: Jack prefers no Egypt-specific rule ("dynamic systems should approach
   history on their own behavior, not be railroaded"). So the Nile-only
   `windUpstreamFactor` 0.3 is not adopted. Direction:
   - Explain Egypt's early unification from general mechanisms that happen to
     favor the Nile:
     - prevailing wind against the current (sail upstream, drift downstream);
     - circumscription by desert;
     - one homogeneous culture along one corridor;
     - an outer frontier facing desert and Nubian peoples.
   - First test, one general transport rule for all rivers: downstream about 1/5
     of land cost (Diocletian's edict ratio is about 1:5 river vs land), upstream
     towing at 4x downstream, and wind-assisted upstream equal to downstream. With
     `riverTravelCost` 0.2 and `riverUpstreamFactor` 4, seeds 1-12:
     - Egypt 3/12 (default 2/24).
     - Mesopotamia map: city-states 11/12, consolidation 11/12, rivers 10/12.
     - Necessary but not sufficient.
   - **Done:** the wind field from data replaced the hand-set flag (see "Wind-based
     river rule" above). Egypt 4/24: it unifies first but doesn't hold.
   - **Done:** the culture vector (Egypt 16/24, 17/24 from random culture seeds).
   - Next candidate: pastoralists, so desert edges become real metaethnic
     frontiers (Egypt's unified spells are still short).

## Root README "Status" section as it stood on Oct 21

Moved from README.md on 2026-10-21. It was last written during Oct 18; its last bullet ("Not yet done: the in-app paint tool and a marsh layer") and the Egypt 4/24 figure were already out of date (both built Oct 18; Egypt see STATUS.md).

- **Milestone 1 (map and viewer): done.** Mesopotamia built from real terrain
  and rainfall; rivers follow the Tigris and Euphrates (c. 3000 BCE courses and
  Gulf coastline in the south, via corrections in `tools/pipeline/corrections/`).
- **Milestone 2 (population): exit check passes** (`checks/milestone2.test.ts`):
  population settles at carrying capacity, concentrates along the rivers, and
  shifts toward them as β rises. Live sliders for β, r and m; density and
  surplus overlays; total-population plot.
- **Milestone 3 (polities): exit check passes** (`checks/milestone3.test.ts`):
  polities are founded on land with ~7x the mean Ymax, borders between
  polities lie on big rivers ~1.6x and on ridges ~1.2x more often than chance,
  and no cell flickers; ~350 simulated years/s. Political and projection
  overlays, borders on edges, polity plots and inspect. The check runs with
  Rule 5 off (`rule5: false`) so it keeps testing milestone 3's rules.
- **Milestone 4 (asabiyya and fission): exit check passes**
  (`checks/milestone4.test.ts`): on every tested seed, polities reach 10-26%
  of the population and then fragment into successors within 300 years.
  Asabiyya overlay, mean-asabiyya plot, sliders for λ, r_A and δ.
- **Milestone 5 (timeline and event log): exit check passes**
  (`checks/milestone5.test.ts`): scrubbing back and replaying gives identical
  state and event history. Snapshots every 50 years (~230 KB each, ~28 MB for
  6,000 years); a timeline scrubber; a filterable event log whose entries jump
  the map to where they happened.
- **Milestone 6 (tuning and validation): done for Mesopotamia**
  (`checks/milestone6.test.ts`, `npm run batch`). Sliders for every parameter;
  a parallel batch runner scoring runs against the spec's validation targets.
  On held-out seeds 13-36: alluvial concentration, city-states first, highland
  resistance and rivers as frontiers pass 24/24; consolidation then
  fragmentation 18/24. The Near East box (`?map=near_east`, 15 km hexes, with the
  Nile) is built and the "Egypt unifies easily" target runs on it; at the
  default config Egypt rarely unifies (4/24: it unifies first, but doesn't hold). See docs/STATUS.md.
- Geometry pass: unfarmed land can't be claimed (borders follow the edge of
  farming), power projects over 12 neighbors (near-circular reach), local
  resistance is mostly cohesive people (rho P A), plus an "asabiyya by polity"
  view. Territories on uniformly farmable land still come out roundish.
- Not yet done from the spec's world section: the in-app paint tool and a
  marsh layer.

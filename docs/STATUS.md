# Status and to-dos

Last updated 2026-10-18, after the paint tool and marsh layer (second session that day). Design spec:
[core-rules.md](core-rules.md). Working rules and decisions: [CLAUDE.md](../CLAUDE.md).

## Where things stand

Milestones 1–6 from the spec are done for the **Mesopotamia box** (102 × 115
hexes at 10 km), each with an automated exit check in `checks/`:

| Milestone | Check | Result |
| --- | --- | --- |
| 1 Map and viewer | pipeline river report | 22/22 on-map river sites within 10.4 km (Diyarbakir falls off the map) |
| 2 Population | `milestone2.test.ts` | P/K = 1.00; densest 100 cells on the alluvium |
| 3 Polities | `milestone3.test.ts` (Rule 5 off) | borders on rivers 1.6x, ridges 1.2x; no flicker |
| 4 Asabiyya and fission | `milestone4.test.ts` | rise-and-fall on every tested seed |
| 5 Timeline and event log | `milestone5.test.ts` | scrub back + replay is identical |
| 6 Tuning and validation | `milestone6.test.ts`, `npm run batch` | see below |

Validation on held-out seeds 13–36 (3,000 years each), with the marsh layer:

| Target | Result | Before the marsh layer |
| --- | --- | --- |
| Alluvial concentration | 24/24 | 24/24 |
| City-states first | 22/24 (two runs unify at year 275, threshold 300) | 24/24 |
| Highland resistance | 24/24 | 24/24 |
| Rivers as frontiers | 21/24 | 24/24 |
| Consolidation then fragmentation | 19/24 | 18/24 |
| Egypt unifies easily | not run (needs the Near East box) | not run |

Births per century: 52.0 (46.6 before). Tuning seeds 1–12: consolidation 8/12.

**Marsh layer and paint tool (to-do 1, done):**
- **Marsh layer:** per-cell marsh fraction from `tools/pipeline/corrections/ancient_marsh.json`: the Ur–Eridu–Lagash fringe, the central marshes up to Amarah, and the Hawizeh. That is 125 hexes, 10% of the alluvium. It has a Marsh overlay. Tuned for history at Jack's direction:
  - Marsh feeds people at `marshYield` (0.7, about 40% of irrigated farmland), with no rain or river needed.
  - It adds `marshCrossCost` (4) x mean marsh to crossCost: a strong refuge, not an impenetrable one.
  - Evidence and the sweep are in core-rules.md (Rule 1 and Movement costs).
- **Cataract layer:** per vertex, cutting river travel. Only Aswan is listed, and it is off this map.
- **Paint tool:** the `Paint` button paints land/sea, marsh, river edges, cataracts and rainfall live. It can apply the edits to the run, and it exports `paint.json`, which `build_map` applies (docs/worldgen.md, section 7a). The export → rebuild round trip was checked on all five layers: every edit landed on the same hex, edge or vertex.

Performance: ~260–300 simulated years/s in Node and the browser worker.

## Changes to the spec's rules

Recorded in place in [core-rules.md](core-rules.md) as "Revised" notes, each
with the original rule and why it was replaced (σ in Rule 2, flatness-scaled
irrigation, 12-neighbour projection, τ = 1, R0 and farmed-land claims, the
asabiyya floor, capital-group exemption and no desert frontier, and marsh food in
Rule 1). The marsh term of crossCost was already in the spec; its form, tuning and
effect are recorded there too. Tuned values
and their reasoning are in CLAUDE.md.

## Known issues

- **Churn and no persistent entities:** ~52 polity births per century (47 before the marsh layer), many of
  them small breakaways of a few cells. The current tuning trades this for
  rise-and-fall cycles. Jack's view: fine for this stage; the real gap is the
  lack of persistent entities (e.g. a city-state that survives for centuries by
  reorienting diplomatically). Cities, diplomacy, tech and culture should cut
  churn later; don't tune it away now.
- **Roundish territories** on uniformly farmable land (rain-fed north). Hexagonal
  shapes are gone, but borders there are still geometric rather than geographic.
- **Empires stay modest:** peaks of ~15–25% of total population and ~55% of the
  alluvium. Larger reach (λ) makes empires that never fall.
- **Milestone 3 river metric** dropped from ~2.4x to ~1.6x after the farmed-land
  rule (its baseline is now mostly river corridor); thresholds were lowered. The
  long-lived-border metric in `sim/validation.ts` is the better measure (2.7–7.6x).
- **λ and crossing costs are per hex, not per km**, so parameters won't transfer
  to the 15 km Near East grid without conversion.
- Asabiyya mostly matters through power; its effect on resistance (ρPA) is real
  now, but the frontier still means "any different owner", not a different people.
- Owned cells that become unfarmed after a config change (e.g. β → 0) stay owned.
- **Marsh sits mostly outside unified states:** whenever one polity holds more than half the alluvium, 84% of marsh people stay outside it (dry land: 43%). That comes mostly from geography (the marsh is at the southern edge) and is likely higher than history, where Akkad, Ur III and Babylon held the south. Some long-lived borders moved from rivers onto marsh edges (rivers as frontiers 24/24 → 21/24).
- **The milestone 6 check is fragile under parameter changes:** it runs only 4 seeds
  and needs 3/4 per target. In the first marsh version, costs 1.5 and 2.5 passed it and 1, 2 and 3 failed one target; the current setting (4 with marsh food) passes.
  Judge changes on the batch (`npm run batch -- --seeds 13-36`), not on that check.
- **Paint tool limits:**
  - The live preview doesn't reroute rivers: a painted-on river edge isn't navigable, and navigable courses still change through guide lines.
  - "Erase" of an edit already built into the map takes effect only after the rebuild.
  - Cataracts can't be painted on the map edge.
  - Edits aren't saved in the browser: export before closing (the page warns).
- Snapshots don't store config; that's fine because config changes drop the
  timeline's future, but a saved run can't be reloaded yet.
- Determinism holds per JavaScript engine only (Math.exp; spec's open point).
- No automated UI tests; the UI was checked by hand in the browser.

Map pipeline (details in [worldgen.md](worldgen.md), section 8):
- The grid is a projected rectangle sized at mid-latitude, so it doesn't cover
  its lat/lon box exactly (Diyarbakir falls off Mesopotamia; the Near East box
  would lose its 42°N corners and gain land outside 26–60°E).
- Closed basins with runoff get invented outflow rivers (the priority flood
  fills every depression to its lowest rim), e.g. the Dead Sea/Jordan.
- Slope is measured at hex width / 8, so it changes with hex size; slope-based
  parameters need rechecking for a 15 km map.
- `parseChmap` requires every original array, including lon/lat, which `WorldMap`
  marks optional; `marsh` and `cataract` are optional, and new layers should be too.
- Small: off-map landmarks are exported unfiltered; `check_rivers` would crash
  with no river edges; the Ur/Eridu/Lagash sea printout is hard-coded; a guide
  ending inland leaves a 60 m pit.
- The spec says hex-center sampling and a HydroSHEDS check; the pipeline uses
  per-hex averages, routes on each hex's lowest pixel, and checks against
  landmark points instead.

## To-do, roughly in order

Decided 2026-10-18: **deepen Mesopotamia first**; the Near East box comes after
and is documented in [worldgen.md](worldgen.md) so it can be handed to another
session. Keep the c. 3000 BCE start ("keep it simple") for now.

1. ~~Paint tool and marsh layer~~ (done, see above; marsh food and cost tuned for history). Possible follow-ups: a "guide" brush for navigable river courses; a marsh-refuge metric in `sim/validation.ts` (ruler turnover in marsh vs dry alluvium).
2. **Readability:** polity names (generated), a per-polity chronicle view
   (lineage via parentId), capital markers.
3. **Toward persistent entities:** cities as a first-class layer (a capital's
   cell keeps an identity across owners), so history reads as "Uruk was taken
   by…" rather than "polity #412 split from #388". Design before building.
4. Convert per-hex parameters (λ, crossing costs) to per-km, so maps of other
   hex sizes work without retuning.
5. **Near East box and the Egypt target** (finishes milestone 6): Nile inflow at
   the southern boundary, ancient delta coast, Aswan cataract, wind flag, Egypt
   target in `sim/validation.ts`. Checklist in [worldgen.md](worldgen.md).
6. Spec backlog: tech scalars (λ growing with connected population), culture
   vector (frontier keyed to cultural difference), pastoralists, climate shocks,
   secular cycles; later a ~5000 BCE start with settlement techs diffusing from
   Eridu (and Abydos).
7. Save/load runs (seed + config + map) and shareable run links.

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

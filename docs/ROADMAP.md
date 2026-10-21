# Roadmap

The single to-do list. Agreed with Jack Oct 19, 2026; reorganized Oct 21. [STATUS.md](STATUS.md) records where things stand, [core-rules.md](core-rules.md) the rules, [decisions.md](decisions.md) why values are what they are. Finished work is one line with a pointer; the detail is in [history/](history/).

## What we're building

An **ancient-world history sim**: zero-player, on real terrain, where states, cities, borders and collapses come out of a few general mechanisms. Two goals, and they don't compete:

1. **Plausible history.** Runs should resemble the Bronze Age Near East in *pattern*, across many seeds: city-states before territorial states, Egypt unifying more easily than Sumer, empires rising and breaking, highlands and marshes resisting. It should not reproduce dates or events.
2. **Watchable history.** Like leaving a Paradox game in observer mode: a story worth coming back to. Names, chronicles and city identities make it readable. The story layer only *reads* the mechanisms; it never steers them.

## Where we are (Oct 21)

Phases 0 and 1 are built, and the consolidation session is done. On the Near East (seeds 13–36, 2,000 years) every target holds at median ≥ 1; Egypt passes 22/24 but still tends not to stay united. What exists and the numbers: [STATUS.md](STATUS.md).

## Next up, in order

Jack's direction (Oct 21): proceed down the phases. Each phase ends when its targets pass on held-out seeds and the ablation table is updated. A design doc goes to Jack before building anything big, as culture-design.md and cities-design.md did.

1. **Phase 2: shocks and population dynamics** (below). Next. Design approved Oct 21 ([shocks-design.md](shocks-design.md)); start at its build order, step 0 (measures only).
2. **Phase 3: outsiders** (pastoralists). Needs a design doc for Jack first.
3. Phases 4–7 in order (below).

Alongside the phases (unscheduled; pick up when a phase touches them):

- **Gap 9: states radiate evenly in open terrain.** Jack's main concern for the later phases (see the gaps below). Check whether Phase 3 (pastoralists), Phase 4 (trade) or Phase 6 (technology) curb it before adding a rule.
- **Uruk-class city.** The biggest city ever seen is ~30,000; Uruk had ~40,000. Probably needs most farmers within a day's walk to live in town under constant war, or trade and centrality (Phase 4). From cities-design.md, "Still missing".
- **Re-sweep `asabiyyaDecay`** (0.0075, 0.01, 0.015) now that walls and war costs exist. No sweep is recorded since Oct 20.
- **Delta marsh and Egypt.** Marsh's refuge cost in the northern Nile delta holds Egypt back (14 → 22/24 without marsh, Oct 20 ablation). The delta polygon, or marsh's refuge cost on a sailed river, is worth a look. [history/2026-10-20-phase0-ablation.md](history/2026-10-20-phase0-ablation.md).
- **Egypt exit test:** wait until Phases 1–3 settle (decision 3, Oct 19).

## Open questions for Jack

- **Targets with no threshold yet:** state lifetimes (median ~300 y for polities that ever held ≥ 1% of people), synchrony φ (≈ 0.4), stasis, urbanization, population fluctuation. What counts as a pass?
- **Does φ match what Jack sees by eye?** Slower decay *desynchronizes* by φ, which didn't match his impression of states falling in step. Either φ over 300 km tiles of asabiyya misses the in-step pattern (it may be in births or collapses rather than cohesion), or that pattern is seed-specific. Worth checking together.
- **Cities-design leftovers marked (Q):** do walls slow migration; should urban people add to power; should founding at a ruin also need S > θ. Built with the proposed defaults; not confirmed.

## Observed gaps

Jack's notes from watching runs (Oct 18–21), with their status.

| # | Gap | Status | Where |
| --- | --- | --- | --- |
| 1 | **No stasis.** Every border was contested every 5 years and conquest cost nothing, so polities were always at war and broke up as soon as they settled. | Phase 1 (walls, war costs) was the answer. Stasis is now measured (78% of polity-years in the round-2 baseline, 3,000 years); no threshold yet. | Phase 1 |
| 2 | **States fall in step.** Halving asabiyya decay gives longer peaceful stretches, but polities then rise and fall on nearly the same cycle. | Open. Cultural frontiers are the main synchronizer (φ 0.40 → 0.11 without them). | Phase 2 |
| 3 | **Egypt is culturally but not politically unified.** The delta stays one unit but doesn't dominate the valley. | Egypt passes 22/24, but still tends not to be united (Jack, Oct 21); less walled and warlike than Mesopotamia. | Phase 3 |
| 4 | **Population just reaches capacity and stays there** from about year 600. | Open. | Phase 2 |
| 5 | **No cities or walls.** Every rich cell is equally easy to take, and nothing persists when a polity dies. | Built (Phase 1). Uruk-class outlier still missing. | Phase 1 |
| 6 | **Places that depended on springs were empty:** Jericho, the Damascus Ghouta, the oases. | Done Oct 20 (oasis layer). | Phase 0 |
| 7 | **Opacity.** With many interacting rules, it's hard to say why anything happened. | Explain panel done Oct 20; overlays for everything. | Phase 0 |
| 8 | **Lake Urmia "fiefdoms".** Two seeds of different families sat ~100 km apart in a basin split by the lake. | Fixed Oct 20 (seed was in the lake; moved to Hasanlu). | Phase 0 |
| 9 | **States radiate evenly.** A new state grows in all directions at once, a hex-shaped blob, unless a river or ridge stops it (Jack, Oct 21). Rivers as frontiers is fine (they were frontiers and highways); open, non-river terrain may need to be more of an obstacle, at least early on. Later features (pastoralists, trade, technology) may curb it; check before adding a rule. | **Open. Jack's main concern.** | later phases |

## Rules for adding a mechanism

Every mechanism must:

- **name the historical hypothesis it represents** (Ibn Khaldun and Turchin on asabiyya; Turchin and Nefedov on secular cycles; Carneiro on circumscription; and so on), with sources in core-rules.md;
- be **general**, never about one place. No rule mentions Egypt or the Nile; places differ only through data (terrain, rivers, wind, rain, seeds);
- ship with an **overlay** before it influences anything;
- move at least one **validation target**, and be measured on held-out seeds;
- be **switchable off**, so the ablation table can show what it does. Screen with `--ablate --quick` (8 seeds), confirm on 24. Once a variant is adopted or rejected, remove its switch and old code path (core-rules.md keeps the Revised note); map data like marsh, oases and wind are "givens", ablated only with `--givens`.

Not allowed: mechanisms that exist to force an outcome (a bonus for "Egypt" polities, a rule that unifies a named region). If a historical pattern doesn't emerge, that's a finding to record, not a number to tune toward.

## Done

- **Phase 0: legibility and housekeeping** (Oct 19–20). Map switcher, explain panel, ablation table, oasis layer, Urmia seed fix, cohesion decay δ 0.015 → 0.01, lifetime and synchrony metrics. Detail: [history/2026-10-20-phase0-ablation.md](history/2026-10-20-phase0-ablation.md).
- **Phase 1: cities, walls and the cost of conquest** (Oct 20–21). All five steps built: tribute-fed cities, walls, conquest costs and sacks, war losses, persistence, nucleation, abandonment and gravity tribute. Design: [cities-design.md](cities-design.md); decisions: [decisions.md](decisions.md); results: [history/2026-10-20-phase1-steps-1-3.md](history/2026-10-20-phase1-steps-1-3.md), [history/2026-10-21-phase1-round2-ablation.md](history/2026-10-21-phase1-round2-ablation.md), [history/2026-10-21-urban-fix.md](history/2026-10-21-urban-fix.md). The hypothesis that insecurity drives urbanization is built as nucleation: the alluvium is 21.6% urban against Egypt's 16.9%.
- **Consolidation** (Oct 21). Switches retired, ablation tiered, pinned hashes, ~40% speed-up, median-score targets. [history/2026-10-21-consolidation.md](history/2026-10-21-consolidation.md).
- **Docs cleanup** (Oct 21): this reorganization.
- **Parameter table** (Oct 21): every parameter (name, label, doc, default, slider range, group) is defined once in `sim/paramTable.ts`; `SimConfig`, `defaultConfig` and the slider panel (with docs as tooltips) are derived from it. A test checks that each entry has a group, label, doc and a default inside its range. Left out: a separate `unit` field, because units are already in labels and docs and a second copy would drift.

## Phases still to do

### Phase 2: Shocks and population dynamics

Addresses gaps 2 and 4. Turchin and Nefedov's secular cycles; Goldstone.

Design: [shocks-design.md](shocks-design.md) (approved Oct 21). It measured the plateau: after year 600 every 300 km tile sits at 0.92–0.99 of carrying capacity with ~1% variation, because nothing but the conqueror's war losses removes people.

- **War losses:** cells that change hands lose people, more when sacked (walled). The conqueror's side (the cost of a polity's wars falls on its core culture, Jack's suggestion) was built in Phase 1 as `warCost`; sacks already cost a city people.
- **Harvest variability:** yearly yield shocks, correlated in space. Flood-fed land gets river-wide shocks rather than larger ones (Jack, Oct 21: follow the record). The Nile's flood was its fortune.
- **Demographic pressure:** as population nears capacity, surplus per person shrinks and internal instability (fission) rises. The plateau becomes the trigger of a cycle, not an endpoint.
- Expected: states desynchronize (each polity's cycle depends on its own population history and shocks); population fluctuates by tens of percent over centuries.

### Phase 3: Outsiders

Addresses gap 3, and the Bronze Age's defining pattern. Spec backlog 5; Turchin on metaethnic frontiers.

- **Pastoralists** on steppe, desert edges and mountains: few people, mobile, highly cohesive, culturally distinct. They give settled states a real outer frontier (a unified Egypt then has someone to stay cohesive against), raid rich neighbours, and occasionally conquer them (Gutians, Amorites, Kassites, Hyksos).
- A design doc goes to Jack first (the pastoralists card from Oct 18).
- Candidate: drought pushes marginal farmers into herding and pastoralists into the sown (Rowton's dimorphic society; the Amorites). Phase 2's harvest field is its input (shocks-design.md, section 14).

### Phase 4: Trade and centrality

- Mesopotamia had no metal, timber or good stone. Long-distance exchange (the Uruk "colonies"; Dilmun and Meluhha by sea) shaped where cities grew and why states cared about distant places.
- First step: market potential, a gravity measure of how many people a cell can reach cheaply. It's a second source of city growth besides being a capital (river confluences, crossings, gateways).
- Later: coastal and sea travel (spec backlog 3).
- Candidates from Phase 2 (shocks-design.md, section 14): epidemics spreading along connections (Mursili II's plague prayers), grain relief between states (Merneptah's grain to Hatti), and deportation of conquered people to the conqueror's core (Hittite NAM.RA).

### Phase 5: Climate events and the Bronze Age collapse (data, not rules)

- The 4.2-kiloyear aridification (often linked to Akkad's fall) and failed Nile floods (often linked to the First Intermediate Period), as time-varying rainfall and flow inputs from palaeoclimate reconstructions. The sim's response is the test.
- The **Late Bronze Age collapse** (c. 1200–1150 BCE) is the horizon (Jack, Oct 19). The goal is to simulate up to it, then the collapse itself, then its aftermath, before moving on to the Iron Age. Candidate inputs: the 3.2-kiloyear drought, plus the outsider and trade mechanisms of Phases 3–4 (the collapse hit a connected palace economy).
- This phase also fixes the run's calendar: year 0 = 3000 BCE, so the collapse falls around year 1,800.
- The data goes into Phase 2's climate input: rain multipliers per lattice node and flow multipliers per inflow (shocks-design.md, sections 6.1 and 14).

### Phase 6: Technology spreading

Spec backlog 1; Turchin et al. 2013.

- Writing and administration lengthen λ, and they spread through connected population.
- Bronze, then chariots, spreading from their origins (c. 1700 BCE), with cultural and military effects.

### Phase 7: Story layer (alongside the above, never steering it)

- Polity and city names generated from the culture vector, so neighbours and successors sound related.
- A per-polity chronicle view built from lineage (parentId), events and city captures.
- Later: an LLM-written chronicle over the event log (spec backlog 10); save and load runs, and shareable run links.
- Later still: a ~5000 BCE start with settlement spreading from Eridu and Abydos (spec backlog 12).

## Validation

Targets stay patterns across seeds, checked on held-out seeds 13–36 over 2,000 years (year 0 = 3000 BCE, so this ends after the collapse at ~year 1,800). A target holds when its median score over seeds is ≥ 1 (score 1 = on the bar); ablations judge a mechanism by a paired sign test against the baseline (scripts/targets.ts). Current values: [STATUS.md](STATUS.md).

| Target | Status | Data |
| --- | --- | --- |
| Alluvial concentration, city-states first, consolidation then fragmentation, highland resistance, rivers as frontiers | passing | spec |
| Egypt unifies easily | 22/24 (Oct 21) | spec |
| **State lifetimes**: a spread of short and long-lived polities, with some lasting centuries | measured, no threshold yet (median ~300 y for polities ever ≥ 1% of people) | historical king lists, coarse |
| **Stasis**: a measurable share of polity-years without border change | measured (Phase 1), no threshold yet | none (judgment) |
| **Desynchronized cycles**: rises and falls not in step across regions | measured, no threshold yet (φ ≈ 0.4; cultural frontiers are the main synchronizer) | none |
| **Population fluctuation**: regional population swings of tens of percent over centuries | new (Phase 2) | Adams' Mesopotamian surveys, broadly |
| **Urbanization**: a few big cities and many small ones (rank-size), top cities of tens of thousands, Sumer more urban than Egypt | measured (Phase 1): rank-size slope −0.69, largest ~22,000 (up to ~30,000), alluvium 21.6% vs Egypt 16.9%; no threshold yet | Reba et al. 2016 (city populations over 6,000 years), Adams |

Reba et al. is the main quantitative source for now: it fits our span and region, and city populations are what Phase 1 produces. Seshat is a later option. Its regions are few and coarse for this map, and its CC BY-NC-SA licence would carry over to derived data in the repo.

## Decisions (Oct 19)

1. **Run length:** aim to simulate up to the Late Bronze Age collapse, then the collapse, then the aftermath, then move on (see Phase 5). Runs can go longer; targets are judged on the Bronze Age span.
2. **Default map:** the Near East, with the map switcher.
3. **Egypt exit test:** wait until Phases 1–3 settle.

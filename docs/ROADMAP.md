# Roadmap

The single to-do list. Agreed with Jack Oct 19, 2026; reorganized Oct 21. [STATUS.md](STATUS.md) records where things stand, [core-rules.md](core-rules.md) the rules, [decisions.md](decisions.md) why values are what they are. Finished work is one line with a pointer; the detail is in [history/](history/).

## What we're building

An **ancient-world history sim**: zero-player, on real terrain, where states, cities, borders and collapses come out of a few general mechanisms. Two goals, and they don't compete:

1. **Plausible history.** Runs should resemble the Bronze Age Near East in *pattern*, across many seeds: city-states before territorial states, Egypt unifying more easily than Sumer, empires rising and breaking, highlands and marshes resisting. It should not reproduce dates or events.
2. **Watchable history.** Like leaving a Paradox game in observer mode: a story worth coming back to. Names, chronicles and city identities make it readable. The story layer only *reads* the mechanisms; it never steers them.

## Where we are (Oct 22)

Phases 0–2 and a map cleanup are built. On the Near East (seeds 13–36, 2,000 years) every target holds at median ≥ 1, including Phase 2's population swing; Egypt passes 23/24 but still tends not to stay united. What exists and the numbers: [STATUS.md](STATUS.md).

## Next up, in order

Jack's direction (Oct 21): proceed down the phases. Each phase ends when its targets pass on held-out seeds and the ablation table is updated. A design doc goes to Jack before building anything big, as culture-design.md and cities-design.md did.

1. **Phase 3: outsiders** (pastoralists). Design approved Oct 22 ([pastoralists-design.md](pastoralists-design.md)). Steps 0 (measures), 1 (herders; `pastoralists`), 2 (switching; `switching`) 3 (outer frontier; `outerFrontier`) 4 (raids; `raids`) and 5 (takeovers; `takeovers`) built Oct 22 ([history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md)). Takeovers now need 10× the conquest bar, and settled outsiders count from inside (Jack's option a): 3.9 significant a run, still none at the core. Herders settling by migration (`settleMigration`) floods the margins and still reaches no core: recommended for rejection. Step 6's decision package is in the history file; next: Jack's adoption decision. Finding: no Egypt cell faces herders on this map.
2. Then take stock (Jack), and Phases 4–7 in order (below).

Alongside the phases (unscheduled; pick up when a phase touches them):

- **Zagros and Taurus crest rain** (map, small): the Zabs, Karun and Seyhan carry ~0.5–0.65 of real flow; sourced crest stations would fix it. Catchments are done. [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md), "Catchments".

- **Civilization everywhere at once** (Jack, Oct 22): the Kura–Aras lowland and the Caspian coast hold people at ~0.8–0.9 of the alluvium's density, and the Anatolian plateau ~0.45 (history: far less). Causes: farming everywhere at year 0, no forest or temperature in Rule 1. Candidates in [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md), "Sanity check".
- **Gap 9: states radiate evenly in open terrain.** Jack's main concern for the later phases (see the gaps below). Check whether Phase 3 (pastoralists), Phase 4 (trade) or Phase 6 (technology) curb it before adding a rule.
- **Uruk-class city.** The biggest city ever seen is ~30,000; Uruk had ~40,000. Probably needs most farmers within a day's walk to live in town under constant war, or trade and centrality (Phase 4). From cities-design.md, "Still missing".
- **Delta marsh and Egypt.** Marsh's refuge cost in the northern Nile delta holds Egypt back (14 → 22/24 without marsh, Oct 20 ablation). The delta polygon, or marsh's refuge cost on a sailed river, is worth a look. [history/2026-10-20-phase0-ablation.md](history/2026-10-20-phase0-ablation.md).
- **Egypt exit test:** wait until Phases 1–3 settle (decision 3, Oct 19).

## Open questions for Jack

- **Urbanization** still has no bar.
- **No unified Egypt or "Akkad" moment yet** (Jack, Oct 21): Egypt passes its target but rarely stays united, and no polity unifies the alluvium the way Akkad did. Phase 3's outer frontier is the first candidate; then take stock. **Oct 22:** Phase 3's outer frontier doesn't reach Egypt (no Egyptian cell faces herders; its desert edges get < 100 mm, which matches station normals). Jack's observation: the delta unifies, pushes upstream, and the south breaks off, and no polity holds much more than ~8% of all people. Egypt holds only ~4–5% of the map's people, so the limit is likely reach, not size. By a rough estimate (not measured), Memphis to Aswan (~700 km) sailed at 0.2 of land cost is ~140 km of λ = 30 km, which leaves ~1% of a capital's power at the far end. Candidates: Phase 6 (writing lengthens λ), or river reach in Rule 3.
- **An earlier start, c. 4000–4500 BCE** (Jack, Oct 21), to model the birth of urban life rather than start with farming everywhere. Related to backlog 12 (settlement spreading from Eridu and Abydos). A big question for after Phase 3.
- **Cities-design leftovers marked (Q):** do walls slow migration; should urban people add to power; should founding at a ruin also need S > θ. Built with the proposed defaults; not confirmed.

## Observed gaps

Jack's notes from watching runs (Oct 18–21), with their status.

| # | Gap | Status | Where |
| --- | --- | --- | --- |
| 1 | **No stasis.** Every border was contested every 5 years and conquest cost nothing, so polities were always at war and broke up as soon as they settled. | Phase 1 (walls, war costs) was the answer. Stasis is now measured (78% of polity-years in the round-2 baseline, 3,000 years); no threshold yet. | Phase 1 |
| 2 | **States fall in step.** Halving asabiyya decay gives longer peaceful stretches, but polities then rise and fall on nearly the same cycle. | Closed (Jack, Oct 21): not seen in collapse timing since Phase 1 (0.99× chance beyond 600 km). Collapse synchrony stays as a guard. | Phase 1 |
| 3 | **Egypt is culturally but not politically unified.** The delta stays one unit but doesn't dominate the valley. | Egypt passes 22/24, but still tends not to be united (Jack, Oct 21); less walled and warlike than Mesopotamia. | Phase 3 |
| 4 | **Population just reaches capacity and stays there** from about year 600. | Done (Phase 2, Oct 21): yearly harvests and devastation give regional swings of ~34% (from 2%). | Phase 2 |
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
- **Phase 2: harvests and devastation** (Oct 21). Yearly rain and floods (mean-preserving, own Rng), power from a 30-year surplus average, devastation, δ 0.0075; famine and pressure tried and rejected. Design: [shocks-design.md](shocks-design.md) ("As built"); logs: Phase 2 steps 0–5 in [history/](history/), the adoption in [history/2026-10-21-phase2-step5-adopted.md](history/2026-10-21-phase2-step5-adopted.md).
- **Map cleanup** (Oct 22): rain corrected toward 83 station normals (WorldClim under-reads the southern Zagros 2–4×), a playa layer (a given), river ends for the Karakum rivers, a Kur guide, oases for Sialk, Hissar and Jiroft. Then runoff from a monthly water balance (WorldClim temperature) and upper Euphrates guides: the Euphrates and Tigris within ~30% of real flow. Then catchment guides (Seyhan, Karkheh, Dez, Zab, Ceyhan). Against Phase 2 no target moves significantly (alluvial concentration 1.09 → 1.14, Egypt 20 → 18/24). [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md).
- **Parameter table** (Oct 21): every parameter (name, label, doc, default, slider range, group) is defined once in `sim/paramTable.ts`; `SimConfig`, `defaultConfig` and the slider panel (with docs as tooltips) are derived from it. A test checks that each entry has a group, label, doc and a default inside its range. Left out: a separate `unit` field, because units are already in labels and docs and a second copy would drift.

## Phases still to do

### Phase 3: Outsiders

Addresses gap 3, and the Bronze Age's defining pattern. Spec backlog 5; Turchin on metaethnic frontiers.

- **Pastoralists** on steppe, desert edges and mountains: few people, mobile, highly cohesive, culturally distinct. They give settled states a real outer frontier (a unified Egypt then has someone to stay cohesive against), raid rich neighbours, and occasionally conquer them (Gutians, Amorites, Kassites, Hyksos).
- Design: [pastoralists-design.md](pastoralists-design.md) (approved Oct 22); build order in its section 12.
- Candidate: drought pushes marginal farmers into herding and pastoralists into the sown (Rowton's dimorphic society; the Amorites). Phase 2's harvest field is its input (shocks-design.md, section 14).

### Phase 4: Trade and centrality

- Mesopotamia had no metal, timber or good stone. Long-distance exchange (the Uruk "colonies"; Dilmun and Meluhha by sea) shaped where cities grew and why states cared about distant places.
- First step: market potential, a gravity measure of how many people a cell can reach cheaply. It's a second source of city growth besides being a capital (river confluences, crossings, gateways).
- Later: coastal and sea travel (spec backlog 3).
- **Revisit `townLeaveYears`** (Jack, Oct 21): farmers who moved into town in war leave over N years (0 now). At 50 it stops towns emptying and refilling but raises urbanization everywhere; trade gives cities another reason to persist, so try it again here. [history/2026-10-21-phase2-step3-devastation.md](history/2026-10-21-phase2-step3-devastation.md).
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
| Egypt unifies easily | 23/24 (Oct 22) | spec |
| **State lifetimes**: a spread of short and long-lived polities, with some lasting centuries | guard: median 150–450 y (now 352) | historical king lists, coarse |
| **Stasis**: a measurable share of polity-years without border change | guard: ≥ 60% (now 73%) | none (judgment) |
| **Desynchronized cycles**: rises and falls not in step across regions | guard: collapse synchrony ≤ 1.5× chance (now 0.99×); φ_A, φ_P reported | none |
| **Population fluctuation**: regional population swings of tens of percent over centuries | target: median tile's largest fall ≥ 25% (now 34%, passing) | Adams' Mesopotamian surveys, broadly |
| **Alluvial density** (guard, Oct 21): the alluvium stays well populated while populations swing | guard: mean ≥ 0.6 of carrying capacity from year 500 (now 0.74) | none (judgment) |
| **Urbanization**: a few big cities and many small ones (rank-size), top cities of tens of thousands, Sumer more urban than Egypt | measured (Phase 1): rank-size slope −0.69, largest ~22,000 (up to ~30,000), alluvium 21.6% vs Egypt 16.9%; no threshold yet | Reba et al. 2016 (city populations over 6,000 years), Adams |

Reba et al. is the main quantitative source for now: it fits our span and region, and city populations are what Phase 1 produces. Seshat is a later option. Its regions are few and coarse for this map, and its CC BY-NC-SA licence would carry over to derived data in the repo.

## Decisions (Oct 19)

1. **Run length:** aim to simulate up to the Late Bronze Age collapse, then the collapse, then the aftermath, then move on (see Phase 5). Runs can go longer; targets are judged on the Bronze Age span.
2. **Default map:** the Near East, with the map switcher.
3. **Egypt exit test:** wait until Phases 1–3 settle.

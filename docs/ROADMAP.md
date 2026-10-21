# Roadmap

Oct 19, 2026, agreed with Jack after the Near East, wind and culture work. This
is the single to-do list: [STATUS.md](STATUS.md) records where things stand and
[core-rules.md](core-rules.md) records the rules. Both point here for what comes
next.

## What we're building

An **ancient-world history sim**: zero-player, on real terrain, where states,
cities, borders and collapses come out of a few general mechanisms. Two goals,
and they don't compete:

1. **Plausible history.** Runs should resemble the Bronze Age Near East in
   *pattern*, across many seeds: city-states before territorial states,
   Egypt unifying more easily than Sumer, empires rising and breaking, highlands
   and marshes resisting. It should not reproduce dates or events.
2. **Watchable history.** Like leaving a Paradox game in observer mode: a
   story worth coming back to. Names, chronicles and city identities make it
   readable. The story layer only *reads* the mechanisms; it never steers them.

## Rules for adding a mechanism

Every mechanism must:

- **name the historical hypothesis it represents** (Ibn Khaldun and Turchin on
  asabiyya; Turchin and Nefedov on secular cycles; Carneiro on circumscription;
  and so on), with sources in core-rules.md;
- be **general**, never about one place. No rule mentions Egypt or the Nile;
  places differ only through data (terrain, rivers, wind, rain, seeds);
- ship with an **overlay** before it influences anything;
- move at least one **validation target**, and be measured on held-out seeds;
- be **switchable off**, so the ablation table (below) can show what it does.
  Screen with `--ablate --quick` (8 seeds), confirm on 24. Once a variant is
  adopted or rejected, remove its switch and old code path (core-rules.md keeps
  the Revised note); map data like marsh, oases and wind are "givens", ablated
  only with `--givens`.

Not allowed: mechanisms that exist to force an outcome (a bonus for "Egypt"
polities, a rule that unifies a named region). If a historical pattern doesn't
emerge, that's a finding to record, not a number to tune toward.

## Where we are (Oct 19)

Two maps (Mesopotamia at 10 km, the Near East at 15 km), per-km parameters, and
the five core rules. On top of those:

- rivers with wind-based upstream travel;
- marsh, lakes, sinks and cataracts;
- culture with cultural frontiers.

Validation on held-out seeds 13–36:
- Mesopotamia passes every target in 22–24 of 24 seeds.
- On the Near East map, Egypt unifies easily in 16/24 (17/24 from random culture seeds).

Observed gaps (Jack's notes from watching runs, Oct 18–19):

1. **No stasis.** Every border is contested every 5 years and conquest costs
   nothing, so polities are always at war and break up as soon as they settle.
2. **States fall in step.** Halving asabiyya decay (closer to Ibn Khaldun's three
   or four generations) gives longer peaceful stretches, but polities then rise
   and fall on nearly the same cycle. Nothing desynchronizes them.
3. **Egypt is culturally but not politically unified.** The delta stays one
   unit but doesn't dominate the valley.
4. **Population just reaches capacity and stays there** from about year 600.
5. **No cities or walls.** Every rich cell is equally easy to take, and nothing
   persists when a polity dies.
6. **Places that depended on springs are empty:** Jericho, the Damascus Ghouta,
   the oases.
7. **Opacity.** With many interacting rules, it's hard to say why anything
   happened.
8. **Lake Urmia "fiefdoms".** Two seeds of different families sit ~100 km
   apart in a mountain basin split by the lake, so the border between them stays
   a permanent full frontier. That's an artifact of seed placement; the stasis
   part is item 1.
9. **States radiate evenly.** A new state grows in all directions at once,
   a hex-shaped blob, unless a river or ridge stops it (Jack, Oct 21). Rivers
   as frontiers is fine (they were frontiers and highways); open, non-river
   terrain may need to be more of an obstacle, at least early on. Later
   features (pastoralists, trade, technology) may curb it; check before adding
   a rule.

## Phases

Each phase ends when its targets pass on held-out seeds and the ablation table is
updated. Designs for the bigger items go to Jack before building, as
docs/culture-design.md did.

### Phase 0: Legibility and housekeeping (small, do first)

- ~~**Map switcher**~~ (done Oct 19): a "Map" dropdown fed by
  `public/maps/index.json`, which `build_map` updates, so new maps appear without
  code changes. The Near East is the default; `?map=` keeps working.
- ~~**Explain panel**~~ (done Oct 20): click a cell for why it last changed
  hands (who, Π against the owner's Π or R, hysteresis, year), the contest now,
  and its polity's power as surplus × cohesion × τ. "Years since change of
  hands" overlay.
- ~~**Ablation table**~~ (done Oct 20): `npm run batch -- --ablate --map <map>`
  writes `reports/ablation-<map>.md`; rows live in `ABLATIONS` in
  scripts/batch.ts. Summary in STATUS.md. New `marsh` and `oasis` switches.
- ~~**Oasis layer**~~ (done Oct 20): `corrections/oases.json`, points with an
  area in km², treated as fully irrigated (no new parameter).
- ~~**Urmia seeds**~~ (done Oct 20): the seed sat in the lake; moved to Hasanlu.
  The basin is now one culture with the frontier on the Zagros.
- ~~**Cohesion decay**~~ (done Oct 20): δ 0.015 → 0.01 (halving to 0.0075 cost
  rivers as frontiers 24 → 19 on the Near East). Lifetime and synchrony (φ) metrics now reported by
  every batch; φ says slower decay *desynchronizes*, which needs checking
  against what Jack saw.

### Phase 1: Cities, walls and the cost of conquest (the biggest lever)

Addresses gaps 1, 3, 5 and part of 2. Design: [cities-design.md](cities-design.md). **All five steps built Oct 20–21** (results in STATUS.md). Remaining: urban share is too low and doesn't separate Sumer from Egypt (stronger nucleation next). The **consolidation session** (Oct 21) is done: adopted switches retired, ablation tiered (`--quick`, `--givens`, 2,000 years), pinned state hashes, a ~40% speed-up, median-score targets with paired ablations (STATUS.md). Next: the docs cleanup, then Phase 2/3.

- **Cities are where surplus goes.** A share of what a polity extracts flows to
  its capital and feeds an urban population above local carrying capacity
  (Uruk, c. 40,000 people, lived on its hinterland). There is one city per
  polity, so the lower Euphrates gets a city per city-state, not a wall on
  every rich bank.
- **Walls** are built slowly from a city's surplus and decay slowly.
- **Conquest costs.** Taking a walled cell needs a larger power ratio, the
  attempt spends the attacker's power, and a sack costs the city people. Borders
  become sticky; war has a price.
- **Cities outlive states.** When a polity dies, its city keeps its people and
  walls for a while, and new polities tend to form around old cities. Cities get
  stable identities (names later): "Uruk was taken by…".
- **Hypothesis to test, not assume:** insecurity drives urbanization. Where
  borders keep moving, rural people move behind the nearest walls; where it's
  secure, they disperse. If this works, constantly contested Sumer urbanizes and
  early-unified Egypt stays rural (the "civilization without cities" debate)
  from one general rule.
- Open design questions:
  - How much surplus flows to capitals, and over what distance?
  - Do cities count as their own polity's center automatically after a conquest?
  - Do walls slow migration?

### Phase 2: Shocks and population dynamics

Addresses gaps 2 and 4. Turchin and Nefedov's secular cycles; Goldstone.

- **War losses:** cells that change hands lose people, more when sacked
  (walled). Optionally, the cost of a polity's wars falls on its core culture
  (Jack's suggestion): big empires burn out their heartland.
- **Harvest variability:** yearly yield shocks, correlated in space, and larger
  for flood-fed land. The Nile's flood was its fortune.
- **Demographic pressure:** as population nears capacity, surplus per person
  shrinks and internal instability (fission) rises. The plateau becomes the
  trigger of a cycle, not an endpoint.
- Expected: states desynchronize (each polity's cycle depends on its own
  population history and shocks); population fluctuates by tens of percent over
  centuries.

### Phase 3: Outsiders

Addresses gap 3, and the Bronze Age's defining pattern. Spec backlog 5; Turchin
on metaethnic frontiers.

- **Pastoralists** on steppe, desert edges and mountains: few people, mobile,
  highly cohesive, culturally distinct. They give settled states a real outer
  frontier (a unified Egypt then has someone to stay cohesive against), raid
  rich neighbours, and occasionally conquer them (Gutians, Amorites, Kassites,
  Hyksos).
- A design doc goes to Jack first (the pastoralists card from Oct 18).

### Phase 4: Trade and centrality

- Mesopotamia had no metal, timber or good stone. Long-distance exchange (the
  Uruk "colonies"; Dilmun and Meluhha by sea) shaped where cities grew and why
  states cared about distant places.
- First step: market potential, a gravity measure of how many people a cell can
  reach cheaply. It's a second source of city growth besides being a capital
  (river confluences, crossings, gateways).
- Later: coastal and sea travel (spec backlog 3).

### Phase 5: Climate events and the Bronze Age collapse (data, not rules)

- The 4.2-kiloyear aridification (often linked to Akkad's fall) and failed Nile
  floods (often linked to the First Intermediate Period), as time-varying
  rainfall and flow inputs from palaeoclimate reconstructions. The sim's
  response is the test.
- The **Late Bronze Age collapse** (c. 1200–1150 BCE) is the horizon (Jack, Oct
  19). The goal is to simulate up to it, then the collapse itself, then its
  aftermath, before moving on to the Iron Age. Candidate inputs: the 3.2-kiloyear
  drought, plus the outsider and trade mechanisms of Phases 3–4 (the collapse
  hit a connected palace economy).
- This phase also fixes the run's calendar: year 0 = 3000 BCE, so the collapse
  falls around year 1,800.

### Phase 6: Technology spreading

Spec backlog 1; Turchin et al. 2013.

- Writing and administration lengthen λ, and they spread through connected
  population.
- Bronze, then chariots, spreading from their origins (c. 1700 BCE), with
  cultural and military effects.

### Phase 7: Story layer (alongside the above, never steering it)

- Polity and city names generated from the culture vector, so neighbours and
  successors sound related.
- A per-polity chronicle view built from lineage (parentId), events and city
  captures.
- Later: an LLM-written chronicle over the event log (spec backlog 10); save and
  load runs, and shareable run links.
- Later still: a ~5000 BCE start with settlement spreading from Eridu and Abydos
  (spec backlog 12).

## Validation

Targets stay patterns across seeds, checked on held-out seeds 13–36 over 2,000 years (year 0 = 3000 BCE, so this ends after the collapse at ~year 1,800). A target holds when its median score over seeds is ≥ 1 (score 1 = on the bar); ablations judge a mechanism by a paired sign test against the baseline (scripts/targets.ts).

| Target | Status | Data |
| --- | --- | --- |
| Alluvial concentration, city-states first, consolidation then fragmentation, highland resistance, rivers as frontiers | passing | spec |
| Egypt unifies easily | 16/24 | spec |
| **State lifetimes**: a spread of short and long-lived polities, with some lasting centuries | measured, no threshold yet (median ~300 y for polities ever ≥ 1% of people) | historical king lists, coarse |
| **Stasis**: a measurable share of polity-years without border change | new (Phase 1) | — |
| **Desynchronized cycles**: rises and falls not in step across regions | measured, no threshold yet (φ ≈ 0.4; cultural frontiers are the main synchronizer) | — |
| **Population fluctuation**: regional population swings of tens of percent over centuries | new (Phase 2) | Adams' Mesopotamian surveys, broadly |
| **Urbanization**: a few big cities and many small ones (rank-size), top cities of tens of thousands, Sumer more urban than Egypt | new (Phase 1) | Reba et al. 2016 (city populations over 6,000 years), Adams |

Reba et al. is the main quantitative source for now: it fits our span and
region, and city populations are what Phase 1 produces. Seshat is a later option.
Its regions are few and coarse for this map, and its CC BY-NC-SA licence would
carry over to derived data in the repo.

## Decisions (Oct 19)

1. **Run length:** aim to simulate up to the Late Bronze Age collapse, then the
   collapse, then the aftermath, then move on (see Phase 5). Runs can go longer;
   targets are judged on the Bronze Age span.
2. **Default map:** the Near East, with the map switcher.
3. **Egypt exit test:** wait until Phases 1–3 settle.

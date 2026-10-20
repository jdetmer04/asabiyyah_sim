# Design: cities, walls and the cost of conquest (draft for review)

ROADMAP Phase 1. Status: **draft, Oct 20, 2026; not built.** It changes Rule 4
(conquest) and adds state that feeds back into Rules 3–5, so it needs Jack's OK
first. Choices marked **(Q)** are open questions for review.

## Why

Gaps 1, 3, 5 and part of 2 in the roadmap:
- Every border is contested every pass and conquest costs nothing, so polities
  are always at war.
- Every rich cell is equally easy to take.
- Nothing persists when a polity dies.

Historically the unit that persisted was the city. Uruk, Ur, Lagash and Kish
outlived many dynasties, were walled, and were what conquerors fought over.

Three hypotheses, in the order we'd build them:

1. **Cities are where surplus goes.** A state's extracted surplus feeds people
   who don't farm: rulers, temples, soldiers, craftsmen. They live at the
   state's centers, so urban population follows tribute, not local farmland.
   (Uruk, c. 40,000 people, lived on its hinterland's surplus.)
2. **Walls make conquest costly.** Walls are built slowly from a city's
   surplus. They make a city much harder to take than open country, and taking
   one costs the attacker. Borders become sticky and war has a price.
3. **Insecurity drives urbanization** (to *test*, not assume). Where borders
   keep moving, farmers live behind the nearest walls and walk out to their
   fields; where it's safe, they disperse. If this holds, contested Sumer
   urbanizes (Adams: most of Early Dynastic Sumer's people lived in walled
   towns) and early-unified Egypt stays rural, the "civilization without
   cities", from one general rule.

## State

Cities are entities with stable ids, like polities: polity k is `polities[k-1]`,
city c is `cities[c-1]`. A `City` record holds:
- `id`
- `cell`: cities never move
- `foundedYear`
- `foundedBy`: the polity whose capital it was
- `lastOwner`

Per-cell typed arrays in `DynamicState` (and snapshots):
- `cityAt` (Int32): city id or 0;
- `urban` (Float32): U, people living in the city, separate from rural P;
- `walls` (Float32): W, 0 (none) to 1 (a full circuit, Uruk's ~9 km wall).

Per polity, `exhaustion` (E, in power units): the cost of its recent wars.
That's 12 bytes per cell more per snapshot (~140 KB on the 10 km map).

**Where cities come from.** A city is created at a polity's capital whenever
the capital is a cell without one: at founding, at a split, and when the
capital moves. So cities are born from states, and the lower Euphrates gets
roughly one city per city-state, not one on every rich bank. A city is never
deleted; an empty, unwalled one is just a ruin, and keeping it costs nothing.

## Dynamics

All of this runs in the field pass (every 5 years), in id order.

### 1. Tribute: surplus flows to cities

Each owned cell sends its positive surplus to the nearest city its owner holds,
by travel cost, and it arrives decayed by the same distance law as power:

T_c = Σ_j S_j⁺ · exp(−d_cj / λ), over cells j whose nearest city of their owner is c.

- d is the movement-graph cost, so rivers carry tribute cheaply and mountains
  don't. That's why river cities grow big, with no rule about rivers.
- λ is the existing administrative reach: what a state can collect is what it
  can command. **(Q)** Or a separate `tributeReachKm`?
- The surplus already exists (S = σY at equilibrium: "granaries, temples,
  elites"), and today nothing uses it except power. Tribute doesn't take food
  from farmers, so Rule 2 is unchanged.
- An empire with several cities feeds all of them, as provincial capitals.
  Conquered Uruk keeps its people as long as its conqueror holds the land
  around it.
- **(Q)** Should the capital take a cut of every province's tribute? It would
  make capitals the biggest cities. Proposed: no in v1, and see what the
  rank-size curve does without it.

Cost: one multi-source Dijkstra per polity per pass, from all its cities, on
top of today's one from the capital. That probably roughly doubles field-pass
time on the Near East map (~75 years/s now). We could merge the two searches
for single-city polities, which are most of them.

### 2. Urban population

Urban people grow toward what tribute can feed, with the same logistic form as
Rule 2:

dU_c = r_U (T_c − c U_c) / c

So U* = T_c / c. With no tribute (the city's polity died, or lost its
hinterland), U shrinks: the leavers become farmers in the city's cell, and
migration spreads them from there.
- **(Q)** Urban growth rate r_U: faster than rural r (cities grew by
  in-migration), say 0.05 per year.

Rough check, 10 km map:
- An alluvium cell produces S ≈ 300 food a year at equilibrium.
- A city-state holding ~50 cells within a λ or two gets T ≈ 5–15k, so U* ≈
  5–15k people.
- An empire's capital on the river network can get several times that.

That's the right order for tribute-fed cities. Reaching Uruk's ~40k needs
either a large realm or hypothesis 3 (farmers living in town).

### 3. Walls

Walls are built from the city's own tribute and decay slowly:

dW_c = g_W (1 − W_c) · min(1, T_c / T_wall) − δ_W W_c

- g_W: about a century to wall a well-fed city.
- δ_W: half-life of ~350 years once nobody maintains them.
- T_wall: tribute at which building runs at full speed (a small city-state's
  worth).
- **(Q)** Should walls cost tribute, so walled cities feed fewer people?
  Proposed: no in v1. Walls are a slow by-product of being a center; the cost
  of war goes through exhaustion (below).

### 4. Conquest costs (Rule 4 change)

- **Taking a walled city** needs a bigger margin:

  Π_k(j) > (1 + h + ω W_j) Π_owner(j)

  For an unclaimed walled city (a ruin, or after its polity died):
  Π_k(j) > (1 + ω W_j) R_j. With ω ≈ 2, a full wall means three times the
  owner's power instead of 1.2 times.
- **Conquest spends power.** When k takes an owned cell, it adds
  c_war · Π_owner(j) · (1 + ω W_j) to its exhaustion E_k: the price of
  beating the defender, larger for walls. E decays at rate ε per year, and
  k projects Power_k − E_k (floored at 0). Taking open country from a weak
  owner is cheap; storming a strong walled city is expensive, and a polity
  that conquers a lot has to stop for a while.
  - **(Q)** Only successful attacks are charged in v1. Failed sieges aren't
    tracked, since "attempts" don't exist in the rules.
  - **(Q)** Is E per polity enough, or should war's cost fall on the
    heartland's people (Jack's idea, Phase 2)? Proposed: E now; war losses on
    people in Phase 2.
- **Sack.** A city taken by conquest loses a share s_sack of U and some
  walls (ΔW = −w_sack).
- **City people resist.** R_j = R₀ + ρ (P_j + U_j) A_j. Defense is already
  cohesion-weighted, so a big cohesive city is hard to hold against its will.

### 5. Cities outlive states

- A polity whose capital falls moves its center to the **largest city it still
  holds** (by U), falling back to the highest-surplus cell as today. So states
  migrate between their cities instead of to a random rich field.
- A **revolt** (fission) group centers on its largest city if it has one. The
  revolt of a province is usually the revolt of its city.
- **Founding**: an unclaimed city cell founds with a higher probability,
  p (1 + U/U_ref). A ruin with walls and people re-founds quickly. **(Q)**
  Should founding also need S > θ there, or should a living city always
  qualify?
- **(Q)** Should a conqueror move its capital to a bigger city it has taken
  (Akkad to Babylon-like moves)? Proposed: no in v1. Capitals move only when
  lost, as now; the explain panel will show it.

### 6. Insecurity and nucleation (hypothesis 3, built last, its own switch)

- Each cell has an **insecurity** I_j: a moving average, over ~50 years, of
  whether it or a neighbour changed hands this pass. It reads the explain
  panel's change record, which then becomes state that matters.
- A share ν_j = ν_max I_j of a cell's farmers lives in the nearest walled city
  of its owner, if that city is within commuting reach (~15 km by travel cost:
  the city's cell and its ring on the 10 km map).
- They still farm their cell, so P and Rule 1 are unchanged. But they count as
  urban for the city's size, and they're behind walls: they are spared sack
  losses (Phase 2) and add to the city's resistance.
- Prediction to check, not tune toward: Sumer's urban share well above
  Egypt's.

**(Q)** Do walls slow migration? Proposed: no; that would block rural people
reaching the city.

## Overlays (before anything else uses them)

- **Cities:** marker size from city population (U plus nucleated farmers),
  ring from walls, faded for ruins. Labels by id now; names in Phase 7.
- **Urban population** and **Walls**: per-cell data overlays.
- **Tribute catchment:** which city each cell feeds.
- **Insecurity** (step 4).
- Explain panel:
  - City block: population, walls, tribute and where it comes from, owners
    over time.
  - The conquest line shows the wall term and the attacker's exhaustion.

## Parameters

| Parameter | Proposed | Meaning |
| --- | --- | --- |
| r_U | 0.05/yr | urban growth toward T/c |
| g_W | 0.02/yr | wall building speed at full tribute |
| T_wall | ~2,000 food/yr | tribute for full building speed |
| δ_W | 0.002/yr | wall decay (half-life ~350 y) |
| ω | 2 | how much a full wall raises the conquest bar |
| c_war | 0.5 | exhaustion per unit of defender strength |
| ε | 0.05/yr | exhaustion recovery (~20 y) |
| s_sack, w_sack | 0.3, 0.2 | share of city people and walls lost to a sack |
| U_ref | 5,000 | urban size that doubles founding probability |
| ν_max | 0.7 | top share of farmers living in town under constant insecurity |

The switches are `cities`, `walls` (wall term and sacks), `warCost`
(exhaustion) and `nucleation`. Each one gets an `ABLATIONS` row. With all of
them off, the sim is bit-identical to today's (checked with
`scripts/statehash.ts`).

## What it should do, and how we'd know

New measures in `sim/validation.ts`, reported first; thresholds are set with
Jack after seeing them.

| Expectation | Measure | Data |
| --- | --- | --- |
| Borders settle between wars | **Stasis**: share of polity-years with no border change | none (judgment) |
| Some states last centuries | Lifetimes (already reported): more 300+ y polities, and a long tail | king lists, coarse |
| A few big cities and many small ones | Rank-size slope of city populations (Zipf ≈ −1); top cities in the tens of thousands | Reba et al. 2016 |
| Cities persist across states | Median city lifetime vs polity lifetime; share of polities founded at an existing city | — |
| Sumer more urban than Egypt (only with nucleation) | Urban share of the alluvium's vs Egypt's people | Adams; Egyptological consensus |
| Existing targets hold | Batch on both maps, held-out seeds 13–36 | spec |

## Risks

- **Frozen maps.** Walls plus exhaustion could make borders that never move,
  so consolidation-then-fragmentation would fail. That's why ω, c_war and ε
  are the main levers, and each piece is switchable.
- **City-state lock-in.** If walls are strong early, Sumer never unifies.
  Walls take a century to build, so early states expand first and wall later.
  We'll see if that's enough.
- **Double counting.** Tribute and power both come from S. That's
  intentional (the same surplus feeds the city and the army), but it means a
  big city doesn't make its state any stronger except through resistance.
  **(Q)** Should urban people add to power (soldiers, craftsmen)? Proposed:
  no in v1.
- **Performance:** the second Dijkstra per polity (above).
- **Snapshots** grow by ~25%, on top of the explain panel's growth.

## Build order

1. Cities as entities: created at capitals, plus tribute, urban population,
   overlays and stats. No effect on other rules yet. Look at where cities form
   and how big they get; check rank-size.
2. Walls (building and decay), the conquest bar, sacks and city resistance.
   Batch.
3. Exhaustion (`warCost`). Batch, and a stasis check. Then re-sweep
   `asabiyyaDecay` (0.0075, 0.01, 0.015), since walls and war costs also cut
   churn.
4. Persistence: capital moves to the largest city, revolts center on cities,
   cities re-found more easily. Batch.
5. Nucleation (hypothesis 3), its own switch. Compare Sumer and Egypt urban
   shares on held-out seeds, with and without it.

Each step ends with the ablation table updated, as the roadmap requires.

# Design: cities, walls and the cost of conquest (as built, then the original proposal)

> **Read "As built" first:** it says what changed from the proposal, what was rejected and what is still missing. The original proposal after it describes the mechanisms (code comments cite its section numbers), so read only the sections you need, applying the changes. Values and the order of events: [decisions.md](decisions.md); current numbers: [STATUS.md](STATUS.md).

## As built (Oct 20): steps 1–3

Built while Jack was away, with his go-ahead for steps 2 and 3. Two changes
from the design came out of the batches. Both are switches, so they're easy
to revert.

**Step 1, cities and tribute:** as designed (`cities`, `urbanGrowth` 0.05,
`capitalShare` 0.15; both constants since Oct 22, sim/constants.ts). `sim/rules/search.ts` is now the one Dijkstra, shared
with power projection (state hashes unchanged). Tribute searches only through
the polity's own land and rivers (`ownedOnly`), which keeps the cost down: a
run is ~25–40% slower than without cities.

Results on held-out seeds:
- The largest city averages ~5,000 people on the Near East map and ~3,500 on
  Mesopotamia; the biggest ever is ~10,000.
- 12–13% of the alluvium's people live in cities, and 11% of Egypt's.
- The rank-size slope is −0.35, much flatter than Zipf's −1: too many cities
  of similar size, because every conquered capital stays a city and splits
  the tribute.

So tribute alone makes towns, not Uruk. That points to nucleation (step 5), a
bigger capital share, or trade (Phase 4).

**Step 2, walls:** as designed (`walls`, ω `wallStrength` 2, `wallBuild`
0.02, `wallTribute` 2,000, `wallDecay` 0.002, `sackLoss` 0.3,
`sackWallLoss` 0.2), with two changes:

- **Walls go up where there is war** (was `wallThreat`; adopted, switch removed Oct 21). Building speed is
  multiplied by the **insecurity** of the city's catchment: a ~50-year moving
  average of whether a cell or a neighbour was lost by its owner in a pass
  (state `insecurity`, overlay "Insecurity"). It was planned for step 5 and is
  brought forward. With walls wherever there was tribute, every capital walled
  itself: on the Near East map consolidation then fragmentation fell from 23
  to 12/24, and the alluvium rarely got past 50%. That's the city-state
  lock-in risk above. With threat-driven walls it's back to 21/24.
- **City people don't add to resistance** (was `cityResistance`; switch
  removed Oct 21). With them on, big provincial cities revolt so often that births per
  century went from 68 to 105–142.

Sacks of cities under 500 people (ruins, mostly) happen without an event.

**Step 3, war losses in the heartland:** as designed (`warCost`, c_war
`warCostRate` 0.5, q_max `warLossMax` 0.05 (at the time; code default is 0.02 since round 2, see below and `sim/paramTable.ts`), `warDebt` per polity). In
practice the cap binds for any polity that keeps conquering, so q_max matters
more than c_war.

Effects:
- Egypt goes from 9 to 15/24 with walls on.
- On Mesopotamia, churn rises from ~49 to ~82 births per century and the
  median lifetime falls from ~350 to ~290 years: the burn-out the design
  predicted.

**A target that sits on its threshold.** On the Near East map, alluvial
concentration is exactly 80% in all 24 seeds at the old defaults, which is
the pass bar. Density at equilibrium follows static carrying capacity, so
it's the same 100 cells every run. War losses shift 1–3 of those cells
elsewhere, and the target fails in most seeds. That's a threshold artifact,
not a real loss (the alluvium loses ~2% of its people). Jack to decide
whether the target should look at something less brittle.

Steps 4 (persistence: capital moves, revolts centered on cities, re-founding)
and 5 (nucleation) are not built.

## As built, round 2 (Oct 20, evening): retooling after Jack's first run

Jack ran ~2,000 years (seed 1, Near East) and saw city spam. There were 895
cities for 207 living polities: 554 provincial cities (291 under 500 people)
and 134 unheld ruins. The few big cities were surrounded by hundreds of towns.
He asked for small cities to go and for great cities instead. Changes, all
approved:

- **Founding and abandonment.** A capital is a tribute *seat* and becomes a
  city only once its tribute could feed `cityFoundMin` (1,000) people. A city
  smaller than `cityAbandonMin` (500) whose tribute can't bring it back up is
  abandoned: its people farm the cell again, its walls go, and its record
  stays (`abandonedYear`) for the history.
- **Gravity tribute** (`cityAttraction` α = 1). A cell pays the city
  maximizing size^α e^(−d/λ), not the nearest one. It's implemented as head
  starts λα ln(size_max/size) in the shared search, so it costs nothing extra.
  Big cities draw land a small town is nearer to; small towns starve and are
  abandoned. Seed 1 at year 1965 has 141 standing cities instead of 895 (15
  on the alluvium instead of 93), and the largest has ~10,000 people instead
  of ~5,000.
- **Step 4, persistence** (`cityPersistence`).
  - A polity that loses its capital moves to its largest city.
  - A polity moves voluntarily to a city more than m(d) times its capital's
    size, where m runs from 1.25 (same culture) to `capitalMoveForeign` = 10
    (fully foreign), on cultural distance. There's no penalty, and
    assimilation then pulls the realm toward the new capital's culture.
  - Revolts center on their largest city.
  - An unclaimed city founds a polity with yearly probability
    p U/`cityRefoundRef`.
- **Step 5, nucleation** (`nucleation`). A share `nucleationMax` (0.7) ×
  walls of the farmers within `commuteKm` (20) of a walled city live in it.
  They still farm and count in P. A city's size, used for gravity, capital
  moves, abandonment and stats, is its tribute-fed people plus these
  residents.
  - We first tried insecurity × walls, but insecurity is very local: near
    zero around most cities and high only on the border cells being fought
    over. That gave a few thousand residents on the whole map.
  - Walls already integrate insecurity over time (built where there is war,
    decaying over centuries), so they set the share alone.
- **War cap** `warLossMax` 0.05 → 0.02. At 0.05, war losses held the
  alluvium at ~0.8 of carrying capacity for centuries and pushed the
  densest-cells checks under their bars.

With the two Rule 1/Rule 3 variants on as well (core-rules.md), seed 1
(Near East) at year 1965 has:
- 143 standing cities, 22 on the alluvium;
- the largest at 11,000–15,000 people;
- a rank-size slope of −0.62;
- an urban share of 12–15% on the alluvium against 7–9% in Egypt (at year
  1000: 14.7% vs 7.4%).

**Urban fix (Oct 21).** Nucleation now follows current catchment insecurity
(share = 0.7 × min(1, I / `nucleationInsecurity` 0.1, now 0.13)) over a 30 km commute,
and cities found at 750 people. On held-out seeds the largest city averages
~22,000 (up to ~30,000), and 21.6% of the alluvium's people are urban against
16.9% of Egypt's. See [STATUS.md](STATUS.md) and [history/2026-10-21-urban-fix.md](history/2026-10-21-urban-fix.md) for the cost to rivers as frontiers.

Still missing: an Uruk-class outlier (~40,000). That probably needs most of
the farmers within a day's walk to live in town under constant war, or trade
and centrality (Phase 4).

---

# Original proposal

_Design: cities, walls and the cost of conquest (draft for review)_

> **Status: built Oct 20–21, 2026.** All five steps exist. The design sections below are the original proposal (parameter values there are proposals; the "As built" sections at the end say what changed). Current behavior is in [core-rules.md](core-rules.md) (Rule 4 "Revised" notes) and [decisions.md](decisions.md) ("Cities, walls and war"); results are in [history/](history/).

ROADMAP Phase 1. Status when written: steps 1–3 built Oct 20, 2026 (see "As built" at the end); steps 4–5 were built the evening of Oct 20 ("As built, round 2"). It changes Rule 4
(conquest) and adds state that feeds back into Rules 3–5, so it needs Jack's OK
first. Choices marked **(Q)** are still open; **Decided** marks Jack's answers
from the first review (Oct 20).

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
- `lastOwner` (dropped; `sim/state.ts` has `holder`, the owner of its cell at the last field pass, and `tribute`, plus `abandonedYear`)

Per-cell typed arrays in `DynamicState` (and snapshots):
- `cityAt` (Int32): city id or 0;
- `urban` (Float32): U, people living in the city, separate from rural P;
- `walls` (Float32): W, 0 (none) to 1 (a full circuit, Uruk's ~9 km wall).

That's 12 bytes per cell more per snapshot (~140 KB on the 10 km map). War
costs fall on the attacker's people (section 4). The only new per-polity
number is `warDebt`, the deferred part of that cost.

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
  can command. **Decided:** reuse λ, to keep the number of parameters for
  similar things low. The case for a separate reach would be that bulk grain
  travels worse overland than orders do. But land costs already make overland
  tribute decay fast and rivers cheap, so we only add one if the tests show a
  need.
- The surplus already exists (S = σY at equilibrium: "granaries, temples,
  elites"), and today nothing uses it except power. Tribute doesn't take food
  from farmers, so Rule 2 is unchanged.
- An empire with several cities feeds all of them, as provincial capitals.
  Conquered Uruk keeps its people as long as its conqueror holds the land
  around it.
- **Capital cut (decided: small).** Every other city of a polity sends a share
  κ_cap of its tribute on to the capital, decayed by the travel cost between
  the two: exp(−d / λ). Rich provincial cities can still rival the capital (an
  interesting dynamic, Jack), but surplus still flows toward it. Proposed
  κ_cap = 0.15.

Cost: one multi-source Dijkstra per polity per pass, from all its cities, on
top of today's one from the capital. That probably roughly doubles field-pass
time on the Near East map (~75 years/s when this was written; current speed in STATUS.md). We could merge the two searches
for single-city polities, which are most of them.

### 2. Urban population

Urban people grow toward what tribute can feed, with the same logistic form as
Rule 2:

dU_c = r_U (T_c − c U_c) / c

Here T_c is the city's own tribute: what it keeps after the capital's cut, plus
the cuts from the other cities if it is the capital.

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
  of war goes through heartland losses (below).

### 4. Conquest costs (Rule 4 change)

- **Taking a walled city** needs a bigger margin:

  Π_k(j) > (1 + h + ω W_j) Π_owner(j)

  For an unclaimed walled city (a ruin, or after its polity died):
  Π_k(j) > (1 + ω W_j) R_j. With ω ≈ 2, a full wall means three times the
  owner's power instead of 1.2 times.
- **Conquest costs the attacker's heartland** (decided: build it now rather
  than a per-polity exhaustion score). Big empires burn out the people who
  built them.
  - *Price.* Taking owned cell j costs k
    L = c_war · Π_owner(j) · (1 + ω W_j) / ρ cohesive people. Π / ρ converts
    the defender's strength into people, the same exchange rate as resistance
    (R = ρ P A). So beating a stronger, walled defender costs more lives.
  - *Who pays.* k's **heartland**: its cells, each weighted by cultural
    closeness to k's capital, w_i = max(0, 1 − d_i / d_ref), times its cohesive
    people P_i A_i. The price is split over the heartland in proportion to
    w_i P_i A_i. With culture off, every owned cell has w = 1. Conquered
    peoples don't fight the conqueror's wars; its own people do.
  - *Why cohesion and not just people.* The dead are drawn from the cohesive
    part of a cell. Removing x cohesive people from (P, A) gives
    P' = P − x and A' = (P A − x) / (P − x), so cohesion falls as well as
    numbers. That matters: near carrying capacity, fewer people means *more*
    surplus. At equilibrium dS/dP = (Ymax / L) e^(−P/L) − c ≈ −0.26 with
    today's parameters. So losses in people alone would make a conqueror
    stronger. Losses in cohesion weaken it, through power (S A) and
    resistance, and frontier cohesion has to rebuild.
  - *Cap.* A cell loses at most a share q_max (e.g. 0.05) of its people per
    pass. Any price beyond that is deferred to later passes (one number per
    polity, `warDebt`, in snapshots), so one great siege can't empty a
    heartland in a year.
  - Only successful conquests are charged. Failed sieges aren't tracked, since
    "attempts" don't exist in the rules. Defenders pay through sacks (below)
    and, in Phase 2, war losses on contested cells.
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
- **Conquerors move to bigger cities on a cultural sliding scale** (decided).
  After a pass, polity k moves its capital to a city c it holds if
  U_c > m(d) · U_capital, where d is the cultural distance from c to k's
  capital and

  m(d) = 1 + (M − 1) · min(1, d / d_ref)

  A city of k's own culture needs only to be bigger (m ≈ 1, with a small
  margin against flip-flopping). A city of a fully foreign culture must be M
  times bigger (proposed M = 10). A foreign city 1.5 times the size doesn't
  win; one 10 times the size does. A voluntary move carries no asabiyya
  penalty, and the old capital stays a city. Since assimilation pulls the
  realm toward the capital's culture, a conqueror that moves into a great
  foreign city slowly takes on that city's culture. That's the Akkadians in
  Sumer, the Kassites in Babylon, and nothing in the rules names them.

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
  - The conquest line shows the wall term and what the conquest cost the attacker's heartland.

## Parameters

| Parameter | Proposed | Meaning |
| --- | --- | --- |
| r_U | 0.05/yr | urban growth toward T/c |
| g_W | 0.02/yr | wall building speed at full tribute |
| T_wall | ~2,000 food/yr | tribute for full building speed |
| δ_W | 0.002/yr | wall decay (half-life ~350 y) |
| ω | 2 | how much a full wall raises the conquest bar |
| c_war | 0.5 | heartland losses per unit of defender strength (in units of Π/ρ people) |
| q_max | 0.05 | most of a heartland cell's people lost per pass |
| κ_cap | 0.15 | share of each city's tribute sent on to the capital |
| M | 10 | size ratio a fully foreign city needs to become the capital |
| s_sack, w_sack | 0.3, 0.2 | share of city people and walls lost to a sack |
| U_ref | 5,000 | urban size that doubles founding probability |
| ν_max | 0.7 | top share of farmers living in town under constant insecurity |

The switches are `cities`, `walls` (wall term and sacks), `warCost`
(heartland losses) and `nucleation`. Each one gets an `ABLATIONS` row. With all of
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

- **Frozen maps.** Walls plus war costs could make borders that never move,
  so consolidation-then-fragmentation would fail. That's why ω and c_war are
  the main levers, and each piece is switchable.
- **Burn-out spiral.** Heartland losses lower cohesion, which lowers power
  and resistance, which invites revolt. That's the point (overextension), but
  it could also make every conqueror collapse right after its first big war.
  Watch the lifetimes measure.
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
3. Heartland war losses (`warCost`). Batch, and a stasis check. Then re-sweep
   `asabiyyaDecay` (0.0075, 0.01, 0.015), since walls and war costs also cut
   churn.
4. Persistence: capital moves to the largest city, revolts center on cities,
   cities re-found more easily. Batch.
5. Nucleation (hypothesis 3), its own switch. Compare Sumer and Egypt urban
   shares on held-out seeds, with and without it.

Each step ends with the ablation table updated, as the roadmap requires.

# Design: the culture vector and cultural frontiers (as built, then the original proposal)

> **Read "As built" first:** it says what changed from the proposal, what was rejected and what is still missing. The original proposal after it describes the mechanisms (code comments cite its section numbers), so read only the sections you need, applying the changes. Values and the order of events: [decisions.md](decisions.md); current numbers: [STATUS.md](STATUS.md).

## As built (Oct 18)

Two changes from the design, both found by looking at the overlays and batches:

- **Drift at capitals, not in every cell.** Per-cell noise strong enough to make
  regions diverge turned neighbouring cells into noise within 1,500 years.
  Instead, each living polity's capital takes a random walk (`cultureDrift`, σ =
  0.006 per √year), and assimilation spreads it through the realm. Separated
  states of one culture still drift apart, and stateless land drifts only
  through contact.
- **A floor on frontier strength.** f = f_min + (1 − f_min) min(1, d / d_ref),
  with f_min (`cultureFrontierMin`) = 0.3. With f_min = 0, same-culture borders
  decayed cohesion to the floor (any f below δ/(r_A + δ) ≈ 0.13 does), power
  collapsed and births went from ~60 to ~480 per century.

Defaults:

| Parameter | Value |
| --- | --- |
| κ (contact rate) | 0.001 |
| σ (capital drift per √year) | 0.006 |
| γ (assimilation) | 0.002 |
| d_ref (distance for a full frontier) | 0.6 |
| f_min (same-culture frontier) | 0.3 |
| Random seeds | 16 |
| Seed blend width | 30 km |

Results are in core-rules.md, "Validation targets" (Oct 18 numbers); later numbers are in [STATUS.md](STATUS.md). With `culture: false,
cultureFrontier: false` the sim is bit-identical to the version before culture.

---

# Original proposal

_Design: culture vector and cultural frontiers (draft for review)_

> **Status: built Oct 18, 2026.** Current behavior is in [core-rules.md](core-rules.md) (Rule 5, "Culture and cultural frontiers") and [decisions.md](decisions.md) ("Culture"). The sections below are the original design plus "As built" at the end.

Spec backlog item 4. Status: **built Oct 18** (after Jack's review: seeded start instead of a random burn-in). Two changes came from testing; see "As built" at the end. Rule 5 changes, so this needs
Jack's OK first.

## Why

Rule 5 grows asabiyya wherever a cell faces a different owner. Every border is a
"metaethnic frontier", including the border between two neighbouring nomes of
the same people. On the Nile, the wind rule now lets a polity unify Egypt
early, but the old nome borders it absorbed keep breeding cohesive breakaways,
and Egypt holds unity for only 25–175 years (4/24 seeds). Turchin's frontier is
between *peoples*, not between any two rulers. Culture should be something
cells have and that changes with contact, so that "different people" can
emerge, rather than being drawn on the map.

## State

`K = 3` floats per cell (`c0`, `c1`, `c2`; one typed array each, in
`DynamicState` and snapshots, ~140 KB more per snapshot on the 10 km map). The
values have no meaning by themselves; only the distance between two cells
matters: d_ij = |c_i − c_j|.

## Dynamics (yearly, after asabiyya; deterministic, cells in index order, Jacobi update)

1. **Contact.** Each cell moves toward its neighbours at a rate set by how easy
   travel between them is, weighted by population (big populations assimilate
   small ones):

   Δc_i = κ Σ_j w_ij · P_j / (P_i + P_j) · (c_j − c_i)

   Neighbours are the 6 adjacent cells (w = 1 / landCost: mountains and marsh
   slow contact; rivers do *not* divide a culture), plus cells joined along
   the river network, with w = 1 / round-trip cost of that river link. That last
   term lets the same transport data drive culture: a river you can sail both
   ways (the Nile) mixes cultures faster than a river you have to tow up.
2. **Drift.** A small random step per cell per year, σ / √(P_i / P_ref),
   drawn from the sim's `Rng`. Small or isolated populations drift apart, and
   big connected ones change slowly.
3. **Rule.** Owned cells move toward their capital's culture at rate γ (language,
   cult and administration follow the state). A long-lived state makes its
   lands one people. That is the long-range mixing that cell-to-cell contact
   can't provide along a 700 km valley.

**Start: culture seeds, no burn-in.** Year 0 places a handful of culture
*seeds*, each a point with a culture vector. Every farmed cell takes the
culture of the seed it can reach most cheaply over terrain (one multi-source
Dijkstra on landCost, the same costs as contact, plus river links). So regions
follow geography from the first year: valleys and plains fill from their seed,
and borders fall on mountains, marsh and desert. Cells near a boundary get a
blend of the two nearest seeds, weighted by distance, so borders start soft.
Two seed sources share this code:

- **Historical** (default for the Bronze Age maps): a small corrections file,
  `cultures.json`, with about a dozen named seeds c. 3000 BCE, deliberately
  coarse. Each seed belongs to a *family*, and a seed's vector is its family's
  vector plus a small offset, so related cultures start close. Families: Egyptian
  (Upper, Lower), Sumerian, Semitic (north Babylonia/Akkad, Syria, Levant),
  Elamite, Zagros highlanders, Hurrian/Kura-Araxes (Caucasus, eastern Anatolia),
  Hattic/Anatolian, Iranian plateau, Nubian. Family distance ≈ d_ref (a full
  frontier); within a family ≈ 0.3 d_ref.
- **Random** (was `cultureStart: "random"`, then the boolean `cultureRandomStart`, removed Oct 22; random seeding now runs only when a map has no culture seeds, `CULTURE_SEED_COUNT` in sim/constants.ts): N seeds at random farmed cells with
  random vectors, from the run's seed. This is the "reproduces history without
  being told" test: run the batch both ways and compare.

Unfarmed cells (desert) take the nearest seed's culture but have no people, so
they don't matter until pastoralists exist.

## Rule 5 change

The frontier becomes a strength f_i in 0..1 instead of yes/no:

f_i = max over farmed neighbours j with a different owner of min(1, d_ij / d_ref)

ΔA_i = r_A A_i (1 − A_i) f_i − δ A_i (1 − f_i), with A ≥ A_min as now.

A different owner is still required (cohesion comes from conflict), but a
border between peoples counts fully, and one between same-culture rivals counts
little. Multi-cultural empires stay possible: power, resistance and conquest
are unchanged, and a conqueror slowly assimilates what it holds (γ).

Expected patterns:
- Three states dividing one culture have weak mutual frontiers, low cohesion
  against each other, and tend to merge.
- Three states of different cultures keep strong frontiers and cohesive edges.
  They should stay apart or cycle (unify, collapse, repeat) until a long-lived
  hegemon assimilates them. `cultureFrontier: false` keeps today's rule, like `rule5: false`, for
comparison.

## Overlays (before it affects anything)

- **Culture:** cultural distance from a clicked cell (scalar, fits the existing
  palette pipeline). Shows "who counts as us" from any place.
- **Cultural frontier:** f_i per cell.

## Parameters

κ (contact rate), σ (drift), P_ref, γ (assimilation by rulers), d_ref (distance
for a full frontier), `cultureStart` (historical or random; removed Oct 22, see Random above), number of random
seeds (constant). One config, both maps.

## What it should do, and how we'd know

| Expectation | Measure |
| --- | --- |
| Egypt: after one unification, the valley is one people; breakaways are weak and reunification fast | Egypt target (longest spell, share unified) |
| Highlands stay distinct and resist | Highland resistance; Culture overlay |
| Mesopotamia: unifiers rise at cultural edges (Akkad, Amorites, Elam) | First unifier's center vs the cultural frontier |
| Sumer still starts as many city-states | City-states first (a risk, below) |

## Risks

- **Too much cohesion lost.** If Egypt's whole population is one culture, its
  outer frontier is almost empty: the deserts have no people, so there is
  nobody "other" to face. Its asabiyya could then decay to the floor
  everywhere, and the state could fall apart from weakness. Turchin's Egypt
  faced Nubians, Libyans and Asiatics, so this likely needs **pastoralists**
  (backlog 5) in the deserts as well. If the Egypt test still fails, that's the
  next step, not a tweak.
- **Sumer may unify early**, since its city-states also share a culture.
  Drift and limited contact should keep some city-level difference, but this
  may need tuning of κ and σ.
- Snapshots and replay: new state must go into `Snapshot` (checked by
  `checks/milestone5.test.ts`).

## Build order

1. State, seeds (historical file and random), contact, drift, overlays (no
   effect on Rule 5 yet). Look at the maps.
2. Assimilation by rulers (γ).
3. Rule 5 frontier strength behind `cultureFrontier`; batches on both maps,
   tuning seeds 1–12, held-out seeds 13–36.

# Chronicle v2 — Core Rules

Oct 17, 2026 · @Jack · revised Oct 18, 2026 after milestones 1–6; marsh layer and paint tool added Oct 18; Near East map, per-km parameters and the Egypt target added Oct 18; cities, walls and war losses added Oct 20–21 (Rule 4 note below)

> **Revisions.** Rules that turned out to be wrong or to produce clearly undesirable behavior in the Mesopotamia runs were revised. Each change is marked in place with the original rule and why it was replaced. Parameters (docs, defaults, slider ranges) are defined once, in `sim/paramTable.ts`; the reasoning behind tuned values, and what was tried and rejected, is in [decisions.md](decisions.md). Sections written before Oct 21 (validation numbers, "Why this should cycle", snapshots, the tick order) keep their original figures, each with a dated note pointing to [STATUS.md](STATUS.md) for current ones; session logs are in [history/](history/).

## Index: which section to read

This file is long. Read only the section for the rule you are changing, plus its "Revised" notes (they are inside the section) and the matching section of [decisions.md](decisions.md). To find line numbers: `grep -n '^#' docs/core-rules.md`, then read with an offset and limit. A test (`checks/docs.test.ts`) fails if a heading here is missing from this table, so keep it in step with the file.

| If you are touching | Read | Also |
| --- | --- | --- |
| Food potential, carrying capacity, irrigation, marsh and oasis food, playas | [Rule 1](#rule-1--production-and-surplus) | decisions: Production |
| Growth, migration, the set-aside share σ | [Rule 2](#rule-2--population-growth-and-migration) | decisions: Population |
| Herders, pasture, switching, raids, outsider takeovers (Phase 3) | [Rule 2](#rule-2--population-growth-and-migration) ("Pastoralists"), then Rules 4 and 5 | decisions: Pastoralists (Phase 3); pastoralists-design.md |
| Founding polities, power, projection, λ | [Rule 3](#rule-3--polity-formation-and-power-projection) | decisions: Power and founding |
| Travel cost, rivers, wind, marsh as a barrier, cataracts | [Movement costs](#movement-costs-rivers-as-barriers-and-highways) | decisions: Movement, rivers and wind |
| Anything measured in km or per hex; map resolution | [Scale](#scale-costs-and-amounts-per-km-not-per-hex) | decisions: Start and scale |
| Who owns a cell: conquest, hysteresis, resistance, walls | [Rule 4](#rule-4--allegiance) | decisions: Allegiance; cities-design.md |
| Cohesion, fission, capital loss | [Rule 5](#rule-5--asabiyya-and-fission) | decisions: Asabiyya and fission |
| Culture vector, cultural frontiers | [Culture and cultural frontiers](#culture-and-cultural-frontiers) | decisions: Culture; culture-design.md |
| Why states rise and fall | [Why this should cycle](#why-this-should-cycle) | |
| Adding or tuning any mechanism: how the model amplifies | [Sensitivities](#sensitivities-read-before-adding-a-mechanism) | |
| Which parameters exist | [Parameters](#parameters) | `sim/paramTable.ts` |
| Order of rules in a year, determinism, snapshots | [Tick order, determinism and snapshots](#tick-order-determinism-and-snapshots) | architecture.md: Timeline |
| Cell and polity variables | [State variables](#state-variables) | `sim/state.ts` |
| Maps, grid, the pipeline, the paint tool | [World representation](#world-representation) ([Grid](#grid), [Map pipeline](#map-pipeline-run-once-offline), [Paint tool](#paint-tool-small-in-app)) | worldgen.md |
| Overlays, plots, the event log | [Instrumentation and UI](#instrumentation-and-ui) | architecture.md |
| What counts as a pass; the Egypt target's history | [Validation targets](#validation-targets) | STATUS.md for current numbers |
| Rarely needed | [Purpose and principles](#purpose-and-principles), [Non-goals for v0](#non-goals-for-v0), [The five core rules](#the-five-core-rules) (overview), [Architecture and stack](#architecture-and-stack), [Milestones](#milestones), [Backlog and open questions](#backlog-and-open-questions) ([Backlog](#backlog-roughly-in-order), [Open questions](#open-questions)) | |

## Purpose and principles

Chronicle v2 is a zero-player history sim in which states, borders and collapses emerge from a few local rules on a map of cells. The first target is a legible, watchable Bronze Age Near East on real terrain; procedural worlds come later.

- **Cells are the substrate; polities are labels.** A polity is a set of cells sharing an allegiance. Conquest changes who extracts surplus from a cell, not who lives there. *(Qualified Oct 21, 2026: with devastation, land that keeps changing hands produces less; see Rule 1.)*
- **Few rules, added one at a time.** No rule enters until the previous ones behave in ways we can explain from the overlays.
- **Geography decides borders.** Borders emerge where power-projection fields meet. Rivers and ridges sit on cell edges, so borders can and will follow them.
- **If you can't see it, it doesn't exist.** Every state variable ships with a map overlay before it influences anything else.
- **Deterministic and replayable.** Same seed, same history. That makes debugging possible and timeline scrubbing cheap.
- **Cheap enough to run fast.** Flat typed arrays, yearly ticks, expensive fields recomputed every few years.

## Non-goals for v0

Anything not needed to watch city-states form, consolidate and fragment is out of v0.

- Procedural world generation, biomes beyond what feeds carrying capacity, and generated names.
- Per-polity AI decision-making. Polity behavior comes from field rules only.
- Characters, rulers and dynasties. The architecture leaves room for them (see Architecture).
- Trade, culture, religion, disease and a tech tree. Each is a backlog item with a planned hook. *(Culture was built Oct 18 and cities Oct 20–21; trade, religion, disease and tech are still out. See ROADMAP.md.)*
- Sea travel. Coasts are impassable in v0, which is wrong for the Gulf and the Levant but fine for the first runs.
- LLM-written chronicles. A structured event log comes first; prose is optional garnish later.

## World representation

The world is a hex grid built automatically from real elevation and rainfall rasters, with rivers routed along hex edges, plus a small paint tool for historical corrections. No hand-drawn map is needed to start.

### Grid

- **Hexes, not squares.** Six equidistant neighbors give roughly isotropic distances, so cost fields don't produce diamond-shaped empires. Stored as offset rows in flat arrays.
- **Rivers and ridges live on edges.** Each cell has 6 edges (3 stored per cell to avoid duplication). An edge carries a crossing cost; a river edge is expensive to cross.
- **Scale.** First box: Mesopotamia, roughly 29–38°N by 38–49°E, at about 10 km per hex, which is about 10,000 cells. Second box: the wider Near East including the Nile, roughly 24–42°N by 26–60°E, at about 15 km, which is about 35,000 cells. *(Built: 102 × 115 = 11,730 cells and 211 × 154 = 32,494 cells. Parameters are per km, so one config serves both; see "Scale" under Movement costs.)*

### Map pipeline (run once, offline)

1. Download a global elevation raster (ETOPO 2022 or GEBCO) and a precipitation raster (WorldClim). Both are free.
2. A Python script (numpy and rasterio) crops the box, samples elevation and rainfall at each hex center, and computes slope.
3. Rivers: put elevation on hex *vertices* (mean of the 3 touching hexes), route rainfall downhill along the vertex network, and accumulate flow. Edges whose flow passes a threshold become rivers, with flow stored as a size. Optionally check the result against HydroSHEDS river lines.
4. Export one compact binary or JSON file the app loads: per-cell elevation, rainfall, slope, land/sea flag; per-edge river flow; the river vertex network with flow direction.

### Paint tool (small, in-app)

A brush for a handful of layers: land/sea, marsh, river edge on/off, cataract marks, rainfall nudge. It exists for historical corrections rather than world-building:

- The head of the Gulf sat much farther north around 4000 BCE, with Ur and Eridu near marsh and coast.
- The Euphrates and Tigris have shifted course since antiquity.
- The Sahara was wetter until roughly 3500 BCE. That is a fixed correction at first and a climate driver later.

The paint tool is also the seed of a future scenario editor.

> **Built (Oct 18, 2026).** The "Paint" button in the app's header opens the tool. Left-drag paints and right-drag pans. Each brush works on 1, 7 or 19 hexes:
> - **Land/sea:** turns cells into land or sea.
> - **Marsh:** sets a cell's marsh fraction.
> - **River edge:** turns a river on (with a flow) or off.
> - **Cataract:** marks a river corner.
> - **Rainfall:** changes rain by ± mm per stroke.
>
> Edits show live, Undo works, and "Apply to run" restarts the run on the painted map. "Export" downloads a `paint.json` in the pipeline's corrections format (`tools/pipeline/paint.py`). Saved as `tools/pipeline/corrections/paint.json`, the next `build_map` run applies it, so the pipeline stays the source of truth: land/sea and rainfall edits reroute the rivers there. Every painted value is absolute, so applying a file twice changes nothing. The map file stores the edits it was built with, and the tool starts from them, so a new export keeps the old edits.
>
> Painted-on river edges are crossing barriers and irrigate, but they aren't navigable: the travel network comes from routing, so a navigable river is moved with a guide line. Painting a river off removes it from the network too.

## State variables

v0 tracks about ten numbers per cell, one per edge, and a small table of polities. Static values come from the map; dynamic values change each tick.

| Variable | Lives on | Kind | Meaning |
| --- | --- | --- | --- |
| elevation, slope, rainfall, land/sea | cell | static | From the map pipeline |
| riverFlow | edge | static | 0 = no river; larger = bigger river |
| marsh | cell | static | Marsh fraction 0–1 (0 dry, 1 open reed marsh), from the pipeline's marsh layer |
| cataract | river vertex | static | 1 where rapids cut the river travel network |
| crossCost | edge | static | Movement cost across the edge (slope + marsh + river) |
| Ymax | cell | static (later: tech-dependent) | Maximum food output if fully worked |
| L | cell | static | Labor scale: people needed to work the land (L = laborPerFood × Ymax, so carrying capacity scales with Ymax) |
| P | cell | dynamic | Population |
| S | cell | dynamic | Surplus: production minus subsistence |
| A | cell | dynamic | Asabiyya (cohesion), 0 to 1 |
| culture | cell | dynamic | Culture vector (3 floats; only distances matter), see "Culture" under Rule 5 |
| owner | cell | dynamic | Polity id, or 0 for unclaimed |
| proj | cell | dynamic | Owner's projected power here (cached each field pass) |
| id, center, birthYear, parentId, power | polity | dynamic | Polity record; parentId traces splits |

All per-cell variables are stored as one typed array each (struct of arrays), indexed by cell number.

*Added since (Oct 20–21):* cities add per-cell `cityAt`, `urban`, `walls`, `insecurity` and `catchment`, a `City` record table, and a per-polity `warDebt`; the explain panel adds `change`. See [cities-design.md](cities-design.md) and `sim/state.ts`. Phase 3 (Oct 22) adds per-cell `herders`, `switchGap`, `raid`, `raidIncome` and `outsiders`, and the static pasture potential: [pastoralists-design.md](pastoralists-design.md).

## The five core rules

Five rules drive v0: production, population, polity formation and power, allegiance, and asabiyya with fission. Together they should produce rise-and-fall cycles without any rule that mentions cycles.

### Rule 1 — Production and surplus

Each cell's food potential comes from rainfall, flatness and river access; river access matters most where rain is scarce, which is why southern Mesopotamia is fertile only along the rivers. Output saturates as more people work the land.

```latex
Y_{max,i} = f(\text{rain}_i)\, g(\text{slope}_i) + \beta \cdot \text{riverAccess}_i
```

riverAccess is 0–1: cells on a river bank get access that grows with the river's flow, which then spreads across flat land up to an irrigation reach, decaying per hex (canals), and is finally scaled down by slope.

> **Revised.** Originally riverAccess was unspecified beyond "river access". Without the flatness scaling, rain-fed northern river valleys always out-produced the southern alluvium, because there the irrigation bonus stacks on rain-fed yield; no value of β fixed it. Canals need very flat land, so access is wide on the alluvium and thin where rivers run in incised valleys. That puts peak density in Sumer, as the validation target expects.

A cell's marsh fraction m (see State variables) feeds people differently: by fishing, water buffalo and rice, at a fixed potential that needs no rain or river.

```latex
Y_{max,i} = (1 - m_i)\left[f(\text{rain}_i)\, g(\text{slope}_i) + \beta \cdot \text{riverAccess}_i\right] + m_i \cdot Y_{marsh}
```

> **Revised (Oct 18, 2026, Jack: "err on the side of historicity").** Originally marsh had no effect on food. Marsh cells beside the rivers were then as rich as the best irrigated land, while marsh far from the rivers (much of the Hawizeh) produced nothing and couldn't even be claimed. The Ma'dan of the 1950s numbered about half a million on 15,000–20,000 km² of marsh, roughly 25–33 people per km². In the 1957 census, irrigated Hilla province had about 70 per km² and marsh-dominated Amara about 20. So marsh fed people at roughly 40% of irrigated farmland's density. Y\_marsh (`marshYield`) = 0.7, in units of ideal rain-fed farmland, is about 40% of the median farmed alluvium cell (1.73).

> **Revised (Oct 20, 2026, Jack approved as a switchable variant; `irrigationTopUp`, adopted; switch removed Oct 21, 2026).** Irrigation tops up missing rain instead of stacking on it: farm = f g + β access (1 − f).
> - Before, a flat river plain with moderate rain got rain-fed yield *plus* the full irrigation bonus. The Kura lowland (333 mm, two big rivers) out-produced Uruk (7,862 vs 6,910), and on the Near East map the densest 100 cells sat exactly at the 80% alluvium-or-Egypt bar.
> - Canals bring the water rain doesn't. With the change, alluvial concentration passes 24/24 on the Near East map.
> - The alluvium also unifies earlier (median first unification ~year 500 instead of ~900), which costs a few seeds of "city-states first" (which needs year ≥ 300).

A cell's oasis share o (map layer `oasis`, from `tools/pipeline/corrections/oases.json`) is land watered by springs or groundwater: it counts as fully irrigated whatever the rain or rivers, so riverAccess above becomes riverAccess + o (1 − riverAccess).

> **Added (Oct 20, 2026; ROADMAP Phase 0).** Before this, places that lived on springs were empty or nearly so: Jericho, the Damascus Ghouta (the Barada is below the map's river threshold), Palmyra, the Western Desert oases of Egypt, Dilmun (Bahrain) and al-Hasa. Each oasis is a point with an area of spring-fed farmland, filled into the nearest hexes, so it means the same at any hex size. Areas are modern or early-modern extents: Jericho ~10 km² irrigated from Ein es-Sultan; the Ghouta 190–370 km² (200 used, Kurd Ali's 20 × 10 km); Palmyra ~4 km² (420 ha of gardens at the Efqa spring); northern Bahrain ~42 km² under cultivation today. The Egyptian oases and al-Hasa are rough estimates, marked as such in the file. No new parameter: oasis land uses the canal irrigation bonus β. `oasis: false` switches it off.

A cell's playa share p (map layer `playa`, from `tools/pipeline/corrections/playas.json`) is the salt flat of a closed basin: it grows nothing, so the farmed part becomes (1 − m)(1 − p)[…], and canals don't spread onto a cell that is at least half playa.

> **Added (Oct 22, 2026, Jack approved; map cleanup).** The Kavir's salt floor was farmed: a ~48 m³/s river (Khorasan runoff routed 500 km across the desert, with no losses) irrigated it, giving 115 farmed cells and the map's highest urban share. Salt crust grows nothing, whatever water reaches it. Eight polygons, each counting only the basin floor (Kavir ≤ 760 m, Namak, Hoz-e Soltan, Gavkhouni, Bakhtegan and Tashk, Maharloo, Sabkhat al-Jabbul, Jaz Murian), so the fans at the edges (Kashan, Garmsar, Varzaneh, Marvdasht) stay farmable. A given: `playa: false` switches it off (ablated with `--givens`).

```latex
Y_i = Y_{max,i}\left(1 - e^{-P_i / L_i}\right) \qquad S_i = Y_i - c\,P_i
```

Surplus S is hump-shaped in population: low with too few workers, negative past carrying capacity. Carrying capacity K is simply where Y = cP, so it is never a separate parameter.

> **Revised (Oct 21, 2026, Phase 2; Jack approved [shocks-design.md](shocks-design.md)).** Ymax varies by year: Y_i = Ymax_i · H_i(t) · (1 − ε I_i) · (1 − e^(−P/L)), with L unchanged.
> - **Harvest H** (`harvests`, `sim/rules/climate.ts`): this year's rain and flood through the formula above, over a normal year. Rain varies on a ~400 km lattice (yearly, decadal and centennial parts, its own Rng); floods follow from runoff upstream plus off-map inflows found from the map's own flow. H is mean-preserving: each cell's long-run average is its calibrated Ymax.
> - **Devastation** (`devastation`): ε = 0.5 times the cell's insecurity (the ~50-year average of it or a neighbour changing hands). Strife lowers carrying capacity (Turchin and Korotayev).
> - Why: population sat at 0.92–0.99 of K with ~1% variation from year 600 on. With both, regional populations swing by about a third over centuries, and churn falls compared with harvests alone.
> - Tried and rejected: famine (deaths once the set-aside is eaten), which overshot and failed the stasis guard. History: [history/2026-10-21-phase2-step2-harvests.md](history/2026-10-21-phase2-step2-harvests.md), [step 3](history/2026-10-21-phase2-step3-devastation.md).

### Rule 2 — Population growth and migration

Growth follows surplus, so logistic behavior falls out of Rule 1. A fixed share σ of output (granaries, temples, elites) never turns into population growth. Migration flows down pressure gradients, slowed by edge cost.

```latex
\Delta P_i = r\,\frac{(1-\sigma)\,Y_i - c\,P_i}{c} \qquad \Rightarrow \qquad S_i = \sigma\,Y_i \text{ at equilibrium}
```

> **Revised.** Originally ΔP = r S / c. Population then grows until S = 0 everywhere, which starves Rules 3–5: founding needs S > θ and power is built from S. Polities could only form while populations were still growing, and all power faded once they settled. With σ ≈ 0.2 there is always a surplus, largest on the dense irrigated land, so city-states form there first. σ = 0 recovers the original rule.

```latex
u_i = \frac{c\,P_i}{Y_i + \epsilon} \qquad \text{flux}_{i \to j} = m\,\frac{\max(0,\, u_i - u_j)\,P_i}{\text{crossCost}_{ij}}
```

A cell's total outflow in one year is capped at a fixed share of its people (added: u blows up where Y ≈ 0, which otherwise emptied cells in one step).

> **Added (Oct 22, 2026, Phase 3; Jack approved [pastoralists-design.md](pastoralists-design.md)). Pastoralists.** A second population per cell, herders H, lives on pasture (`pastoralists`, `sim/rules/herders.ts`):
> - **Pasture**, a second product of Rule 1: G_max = yieldPerKm2 · area · `pastureYield` (0.04) · q(rain) · (1 − m)(1 − p), with q = rain / 300 mm capped at 1 and 0 below 100 mm (forage grows in proportion to rain; before the camel, herds can't live in deeper desert). No slope term, so mountains graze. Fields crowd it out: G = G_max (1 − 0.9 · field room · min(1, P/K)) × this year's rain factor.
> - **Growth and migration** as Rule 2, on H and pasture, at 4 × m, never onto land without pasture. Herders sit at ~1/15 of farmers' density, ~11% of all people.
> - **Switching** (`switching`; Rowton's dimorphic society): within a cell, people move toward whichever livelihood has the higher marginal product. They compare a ~10-year average of the relative gap and move 0.05 × gap a year. At carrying capacity the returns are equal, so droughts, devastation and emptied land move people.
> - Raids and takeovers: Rule 4; the outer frontier: Rule 5.
> - Results (Near East, seeds 13–36): alluvial concentration 1.14 → 1.22, population swing 1.41 → 1.52 and alluvial density 1.26 → 1.37 (all significant), Egypt 18 → 22/24, births 151 → 116 per century; cohesion synchrony φ_A 0.15 → 0.27; run speed about halved. No outsider takeover reaches the alluvium or Egypt. History: [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md).

### Rule 3 — Polity formation and power projection

An unclaimed cell whose surplus exceeds a threshold θ may found a polity, with yearly probability p × (S − θ)/θ. A polity's power is the cohesion-weighted surplus it extracts, projected outward with exponential decay over cost-distance from its center.

```latex
\text{Power}_k = \tau \sum_{i \in k} S_i^{+} A_i \qquad \Pi_k(j) = \text{Power}_k \, e^{-d_k(j)/\lambda}
```

Here d is a Dijkstra cost-distance over edge crossing costs, cut off where Π falls below a floor so each search stays local. λ is administrative reach: the main long-run progression knob once tech exists. The floor must stay below the smallest local resistance; then the cutoff never changes an outcome.

Each cell connects to its 6 neighbors and to the 6 second-ring cells between them ("diagonals", √3 hex widths away), at √3/2 times the cheaper of the two 2-step paths, so river and ridge costs on the way still count.

> **Revised (Oct 20, 2026, Jack approved as a switchable variant; `foundingHinterland`, adopted; switch removed Oct 21, 2026). θ (`foundingThreshold`) now only sets how much surplus a breakaway group needs in fission.** Founding tests the cell's *hinterland* surplus instead of its own. S\_pool(i) = Σ\_j S\_j⁺ e^(−dist\_ij/λ) sums positive surplus over unclaimed land within 3λ (straight-line km), and the yearly probability is p (S\_pool − Θ\_h)/Θ\_h with Θ\_h = 2,500 food/yr.
> - Why: with the per-cell rule, rain-fed land could never found a polity, even ideal flat land at full rain (surplus ~135 against θ = 150 on the 10 km map, ~300 against 338 at 15 km). The southern Levant was empty, though Early Bronze II–III Arad, Megiddo and Yarmuth were walled towns, and Ebla was a great rain-fed city.
> - Pooled surplus is an area sum, so it's the same at any hex size: the alluvium's median is ~7,000 on both maps. The southern Levant tops out ~3,300 and the Jezira ~5,500, so the alluvium still founds ~8 times faster.
> - Effect: 54–90% of foundings are now on rain-fed land, the southern Levant is held ~39% of the time instead of 8%, and Egypt unifies easily in 22/24 seeds instead of 13.

> **Revised.** Originally the Dijkstra ran over the 6 hex neighbors only. Distances on that graph are hex-shaped (up to ~15% off Euclidean), so every polity expanding over flat land grew as a hexagon. With 12 neighbors the error is under 6% and reach is near-circular.

τ is set to 1, so power is the full cohesion-weighted surplus. With a small τ, a single founding cell can never out-project its neighbors' resistance once population has settled, so polities could only form in the first centuries.

> **Revised (Oct 21, 2026, Phase 2).** With harvests on, the field pass (power, tribute, founding, fission) reads each cell's surplus averaged over ~`surplusMemory` (30) years instead of this year's: stores, treasuries and loyalty built over a generation. Surplus is a thin margin, so one season's would make power swing wildly; a 5-year mean tripled polity births. Details: [history/2026-10-21-phase2-step2-harvests.md](history/2026-10-21-phase2-step2-harvests.md).

> **Revised (Oct 22, 2026; `foundingFloor`).** The founder owns one cell, so its power is that cell's surplus, not the pool's. A cell may found only if its own surplus ≥ `foundingFloorShare` × θ (per area), and a polity of ≤ `microstateCells` cells with no city lapses to unclaimed when its surplus is below `microstateLapseShare` × that floor. Without this, hundreds of one-cell polities of ~100–300 people existed that could never grow or be absorbed. Details: [history/2026-10-22-microstates.md](history/2026-10-22-microstates.md).

### Movement costs: rivers as barriers and highways

The cost-distance graph treats a major river two ways: an obstacle to cross and a network to travel along. Both effects scale with river flow, so streams barely matter and only big rivers become frontiers and arteries.

**Terrain part.** Crossing an edge between cells i and j costs

```latex
\text{crossCost}_{ij} = 1 + c_{slope}\,\frac{s_i + s_j}{2} + c_{marsh}\,\frac{m_i + m_j}{2} + \text{river}_{ij}
```

Here s is slope, m is marsh fraction and c\_marsh is `marshCrossCost` (default 4), so a step between two full-marsh cells costs 5 times a dry one. Ownership never waives the marsh term. It also slows migration, which uses the same cost.

> **Marsh built (Oct 18, 2026).** The spec listed marsh as a term of crossCost without a form. It is linear in the mean marsh fraction, like slope. The lower-alluvium marshes c. 3000 BCE are seeded from `tools/pipeline/corrections/ancient_marsh.json`: the Ur–Eridu–Lagash fringe, the central marshes up to Amarah, and the Hawizeh. That is 125 hexes, 10% of the alluvium's cells.
>
> The cost is set for history, per Jack: a strong refuge, not an impenetrable one. The Sealand dynasty held the marshes against Babylon for two to three centuries. Assyrian sources call them the "unconquerable country", and Sennacherib's troops searched them for five days without finding Merodach-baladan. But Akkad and Ur III ruled Ur and Lagash, Sennacherib came back with a fleet, and the Kassites took the Sealand.
>
> Measured on seeds 1–12, with marsh food potential as in Rule 1. Ruler changes per marsh cell per century were 0.77 at a cost of 1.5, 0.66 at 3, 0.59 at 4 and 0.48 at 6, against about 0.55 on dry alluvium. So below about 4, marsh polities churn more than dry-land ones, which is no refuge. At 6 the alluvium almost never unifies. Whenever one polity holds more than half the alluvium, 74–88% of marsh people stay outside it (dry land: 43%) at every cost: that comes mostly from the marsh's position at the southern edge.
>
> The default is 4, so a step between two full-marsh cells costs 5 times a dry one. On held-out seeds 13–36:
>
> | Target | No marsh | First version (cost 1.5, no food term) | Now (cost 4, marsh food) |
> | --- | --- | --- | --- |
> | City-states first | 24/24 | 24/24 | 22/24 |
> | Consolidation then fragmentation | 18/24 | 19/24 | 19/24 |
> | Rivers as frontiers | 24/24 | 21/24 | 21/24 |
> | Polity births per century | 46.6 | 49.8 | 52.0 |
>
> The two city-states misses unify the alluvium at year 275, just under the 300-year threshold.

**Ownership-dependent crossing.** Each polity runs its own Dijkstra, so edge costs can depend on who is searching.

- A river edge with the searching polity's cells on both banks costs little to cross: it holds the boats, ferries and bridges.
- A river edge leading into another polity's land or unclaimed land costs the full amount, scaled by flow.

Rivers are therefore internal arteries for whoever holds both banks and defensive lines when contested. Once a polity spans the Nile valley, the river stops dividing it; before that, rivals on opposite banks face a real barrier.

**River network.** River vertices (the hex corners rivers run between) are nodes in the same Dijkstra.

- Moving vertex-to-vertex along a river is cheap, scaled by navigability (flow).
- A cell touching a river can board or leave the network for a fixed cost. Boarding plus leaving costs at least a full river crossing, so the network is never a free way across a contested river (a river vertex touches cells on both banks).
- Downstream can be cheaper than upstream. A per-river wind flag makes upstream travel cheap too, as on the Nile, where the current runs north and the prevailing wind blows south.

> **Revised (Oct 18, 2026, Jack: no rule that singles out a river).** The wind is data, not a per-river flag, and one transport rule holds for every river:
> - **Downstream:** `riverTravelCost` 0.2 of flat land per km, from 0.3. Diocletian's price edict puts inland-water freight at roughly 1/5 of land freight.
> - **Upstream:** boats are towed or rowed at `riverUpstreamFactor` 4 times the downstream cost (was 2), unless the prevailing wind blows upstream.
> - **Wind assist:** the tailwind is the wind component pointing up the river's course, measured over the next 40 km (hex edges zigzag ±60° off the course). The factor falls linearly from 4 to 1 as the tailwind rises from 0 to `windAssistRef` (3 m/s).
> - **The wind field:** the pipeline's per-cell `windX`/`windY`, the annual mean wind vector from NCEP/NCAR reanalysis (1981–2010 monthly means, 2.5°). A steady wind keeps its speed in the mean; a seasonal one averages down.
>
> Nothing names the Nile. The data gives Egypt a steady 3.1–3.6 m/s north wind up a north-flowing river: upstream factor 1.00 on the median Nile link. Iraq's north-westerly wind (~1.2 m/s, unsteady) blows down the south-east-flowing Tigris and Euphrates: factor 4.00 there and on the middle Euphrates. The Kura/Aras gets ~3.1.
- A cataract mark (paint tool, or `tools/pipeline/corrections/cataracts.json`) cuts the network at a vertex: the river has no downstream link there, though boarding above and below still works. The First Cataract at Aswan should then emerge as a long-lived southern frontier of Egypt. *(Built Oct 18. On the Near East map the Aswan mark lands on the Nile's main stem; in sampled runs polity borders do sit near it, not yet measured systematically.)*

This lets power reach far up and down a valley while dropping off fast into the desert or hills beside it: the shape of a riverine state.

### Scale: costs and amounts per km, not per hex

> **Revised (Oct 18, 2026).** Originally every movement cost and λ was "per hex", and θ, R₀ were amounts per cell, so the 10 km Mesopotamia tuning didn't carry over to the 15 km Near East map. Now:
> - **Distances are in km of flat land.** One flat step costs hexKm, slope and marsh terms multiply that (they slow travel per km), and λ (`adminReachKm`, 30), a river crossing (`riverCrossKm`, 200) and boarding (`riverBoardKm`, 20) are fixed distances. River travel (`riverTravelCost`) is a rate per km. Internally the sim counts in units of 10 km, so the 10 km map does exactly the arithmetic it did before: results there are bit-identical.
> - **Area amounts are per 10 km hex** (86.6 km²) and scale with cell area: θ (founding needs S > θ·a and its yearly probability is a times higher, so founding per km² doesn't depend on hex size; a breakaway group needs θ·a), R₀, and the irrigation decay (0.6 per 10 km).
> - **ρ P A stays per cell**: R_j is the resistance of the cell's own people, as the spec writes it. Dividing it by cell area as well (the "fully invariant" choice) was tried. On the Mesopotamia box rebuilt at 15 km, polities then hardly ever split: 7.6 births per century against 51.6 at 10 km, rivers as frontiers 4/12. The reason is that the asabiyya frontier is one hex wide, so 50% wider in km, and a polity two or three hexes across is all frontier. With ρPA per cell, the same 15 km box gives 40 births per century and, on held-out seeds 13–36, 24/24, 22/24, 17/24, 24/24 and 15/24 on the five Mesopotamia targets (10 km: 24, 24, 18, 24, 23). Rivers as frontiers is the one that doesn't transfer well.
> - **Slope** is measured by the pipeline at a fixed 1.25 km on every map (at hex/8, the 15 km grid read ~12% flatter on the same ground), so slope parameters carry over unchanged.
>
> Not scale-free, and left alone: the asabiyya frontier band (one hex), migration speed (per edge), and expansion speed (one ring of cells per field pass).

### Rule 4 — Allegiance

Each cell belongs to whoever projects the most power there, with friction. Polities can only take cells adjacent to their territory.

- An unclaimed cell j joins polity k if Π\_k(j) > R\_j, where R\_j = R₀ + ρ × P\_j × A\_j is local resistance (R₀ per 10 km hex, scaled by cell area; see "Scale"), and only if j is farmed land (Ymax > 0).
- An owned cell switches to challenger k only if Π\_k(j) > (1 + h) × Π\_owner(j). The hysteresis h stops borders from flickering.

Because d jumps at contested river crossings and at ridge edges, the point where two fields are equal tends to sit on those edges. Geographic borders need no special code.

> **Revised.** Originally R\_j = ρ × P\_j × A\_j with no restriction on which land can be claimed. Empty desert then has R = 0 and was claimed out to the edge of every polity's reach, which drew large hexagonal empires of sand. Now nobody rules land nobody farms, so borders stop where farming stops, and a small baseline R₀ is added for thinly settled land. ρPA (cohesive people) remains the main term.
>
> Tried and rejected: also requiring a challenger to beat R\_j before taking an owned cell. It increased churn rather than reducing it.

> **Revised (Oct 20, 2026, cities steps 2–3; Jack approved the design in [cities-design.md](cities-design.md)).**
> - Walls W\_j (0–1, city cells only) raise both bars. An owned cell needs Π\_k(j) > (1 + h + ω W\_j) Π\_owner(j); an unclaimed one needs Π\_k(j) > (1 + ω W\_j) R\_j.
> - Walls are built from a city's tribute in proportion to the insecurity of its catchment, and decay slowly.
> - A city taken by conquest is sacked: it loses part of its people and walls.
> - Each conquest also costs the conqueror c\_war Π\_owner(j)(1 + ω W\_j)/ρ cohesive people, paid by its culturally weighted heartland, at most q\_max of a cell per pass. The losses come out of the cohesive part, so A falls as well as P (a burn-out of the conqueror's core).
> - Walls and war losses are switchable (`walls`, `warCost`); with them off, the rule above is unchanged. Two choices were decided and their switches removed Oct 21, 2026: walls are built only where insecure (was `wallThreat`), and city people don't add to R (was `cityResistance`). Why and how it was tuned: cities-design.md, "As built".

> **Added (Oct 22, 2026, Phase 3; Jack approved).**
> - **Raids** (`raids`): each field pass, a farmed cell's raid share is raidMax (0.3) · T / (T + Π_owner + R), where T = ρ Σ H_j A_j e^(−d/λ_h) is the tribal strength of pastoral cells (most people herd) not held by its owner, within 2λ_h (λ_h = `herderReachKm`, 60 km, straight line). Raided cells lose that share of their surplus each year, paid to the raiders. They count raid / raidMax of a lost cell toward insecurity, so walls, nucleation and devastation follow (switch `raidInsecurity` removed Oct 22, 2026: always on; without it raids were nearly neutral).
> - **Takeovers** (`takeovers`): an owned cell falls to the tribes when T, plus settled outsiders within reach at full cohesion, exceeds `takeoverHardness` (10) × (1 + h + ωW) Π_owner. Ruling is harder than raiding. Connected fallen cells become a new polity with the tribes' cohesion, and the whole state passes to it if the capital falls. Settled outsiders are herders who settled through switching and keep an identity for ~100 years. ~38 takeovers a run, ~4 significant; none ever holds the alluvium or Egypt.
> - Tried and rejected: raids from the six neighbours only (no effect); herders migrating into farmland to settle (`settleMigration`, switch removed Oct 22, 2026: it flooded the margins with takeovers and still reached no core).

### Rule 5 — Asabiyya and fission

Cohesion grows where a cell faces outsiders and decays in the secure interior, after Turchin's metaethnic-frontier model.

```latex
\Delta A_i = \begin{cases} r_A A_i (1 - A_i) & \text{frontier: a neighbor has a different owner} \\ -\delta A_i & \text{interior} \end{cases} \qquad A_i \ge A_{min}
```

Unfarmed land (Ymax = 0) never makes a frontier: facing empty desert is not facing "others".

Fission: an owned cell revolts when its owner can no longer overawe it, that is when Π\_owner(j) < R\_j. Each connected group of revolting cells becomes a new polity centered on its highest-surplus cell (parentId = the old polity), or goes unclaimed if its total surplus is below θ. The group that contains the owner's center does not split off. A polity that loses its center relocates to its highest-surplus remaining cell and takes an asabiyya penalty on all its cells; it dies when it has no cells.

> **Revised.**
> - *Floor A\_min.* Originally none. Logistic growth from A = 0 can never restart, so interiors that decayed to 0 stayed inert forever. The floor is also the main lever for rise-and-fall: a low floor (0.01) lets an old empire's interior lose almost all its power, so it fragments.
> - *Capital group stays.* Originally any revolting group split off. A polity too weak to overawe its own capital then revolted in full and re-founded itself under a new id every field pass.
> - *Desert is not a frontier.* Originally any differently owned neighbor counted, so cohesion grew along empty desert edges.

#### Culture and cultural frontiers

> **Revised (Oct 18, 2026; design approved by Jack: docs/culture-design.md).** Originally any differently owned neighbour was a full frontier, so two neighbouring Egyptian nomes bred cohesion as if they were Egyptians facing Nubians. Now each cell has a culture vector (spec backlog 4), and frontier growth depends on cultural difference:
>
> ```latex
> \Delta A_i = r_A A_i (1 - A_i)\, f_i - \delta A_i (1 - f_i) \qquad f_i = \max_j \left[ f_{min} + (1 - f_{min}) \min\!\left(1, \frac{|c_i - c_j|}{d_{ref}}\right) \right]
> ```
>
> - **f:** taken over farmed neighbours j with a different owner, and 0 with none. A border between peoples is a full frontier (f = 1); a border between rivals of one culture counts f_min (`cultureFrontierMin`, 0.3).
> - **Why f_min:** with f_min = 0 as first designed, same-culture borders decayed cohesion to the floor, power collapsed everywhere, and polity births went from ~60 to ~480 per century as states fell apart into single cells. History has cohesive same-culture rivals (the Sumerian city-states), so rivalry alone breeds some cohesion.
> - `cultureFrontier: false` restores the old rule exactly.
>
> **Revised (Oct 22, 2026, Phase 3; Jack approved; `outerFrontier`).** Unfarmed land with herders (at least one person) counts as a neighbour, so a grazed desert edge is a frontier and empty desert still isn't. A pastoral cell (most people herd) facing a farming one adds `livelihoodDistance` (0.6, a full frontier) to d: the steppe–sown edge is a border between peoples. Tried first: the herders'-share difference times the distance, which raised cohesion slightly on most farmer borders (a disguised cut in δ). [pastoralists-design.md](pastoralists-design.md), section 6.1.
>
> **Culture dynamics** (every field pass; `sim/rules/culture.ts`):
> - **Start:** culture seeds spread over farmed land by terrain cost, blending near boundaries. Two kinds of seeds:
>   - historical: ~20 coarse seeds in 10 families, in `tools/pipeline/corrections/cultures.json`;
>   - random: `cultureRandomStart`.
> - **Contact:** neighbours converge at a rate set by travel ease, with larger populations dominating. River links count by round-trip cost, so the wind rule shapes culture as well as power.
> - **Drift:** each living polity's capital takes a slow random walk. Drift in every cell (as first designed) turned the map into noise.
> - **Assimilation:** a state pulls its lands toward its capital's culture.
>
> **Results** (held-out seeds 13–36; numbers in "Validation targets"):
> - Egypt unifies easily goes from 4/24 to 16/24 with historical seeds, and 17/24 with random seeds. The pattern comes from geography and rules, not from the seed file.
> - Mesopotamia keeps all its targets (24, 24, 22, 24, 24).
> - Births rise to ~90 per century.

### Why this should cycle

A successful polity turns frontier into interior, so its cohesion decays and its power falls. Peripheral cells far from the center, behind rivers or in highlands, then revolt first, and new polities with fresh frontier cohesion form in the gaps.

Observed (Oct 18; Mesopotamia, held-out seeds): one polity holds more than half the alluvium and then breaks up in about 75–80% of 3,000-year runs. The cost is churn, about 52 polity births per century (47 before the marsh layer), many of them small breakaways. There were no persistent entities such as cities that outlast the polities ruling them; urban centers, diplomacy, tech and culture were expected to reduce churn later. *(Update Oct 21: cities, walls and culture are built; births are ~100 per century on the Near East map. See [STATUS.md](STATUS.md).)*

### Sensitivities (read before adding a mechanism)

Learned in Phase 2 (Oct 21, 2026); they decide how any new mechanism will play out.

1. **Rule 1 amplifies yield.** Carrying capacity moves about 2.4 times as much as yield (L is fixed, so a 10% better yield raises K ~23%). Anything that changes yield (climate data, technology, trade) moves populations a lot; change yield gently.
2. **Surplus is a thin margin.** At equilibrium S = σY with σ = 0.2, so a 15% shortfall cuts surplus by three quarters. Anything reading raw yearly surplus swings hard; read it smoothed, as the field pass does.
3. **Insecurity is a hub.** Walls, nucleation and devastation all read it, so a change to how it's measured moves all three.
4. **Asabiyya decay δ is the churn lever,** and polity births per century is the best single health number (114 before Phase 2; ~150 after). Mechanisms that act on cohesion add churn: demographic pressure did, at every δ.

### Parameters

| Symbol | Meaning |
| --- | --- |
| r | Population growth rate per year |
| c | Food needed per person |
| σ | Set-aside share of output that never feeds growth (added) |
| β | Irrigation bonus for river access |
| m | Migration rate |
| θ, p | Surplus threshold and probability for founding a polity |
| τ | Extraction rate (set to 1) |
| λ | Administrative reach, km of flat land (`adminReachKm`) |
| ρ | Local resistance per cohesive person |
| R₀ | Baseline local resistance (added) |
| h | Border hysteresis |
| r\_A, δ | Asabiyya growth and decay rates |
| A\_min | Asabiyya floor (added) |

Supporting parameters (yield scale, irrigation reach and slope limits, slope/marsh/river crossing costs, river navigation, migration cap, capital-loss penalty and others) are listed with docs in `sim/paramTable.ts`. Culture parameters are in [culture-design.md](culture-design.md) and city, wall and war parameters in [cities-design.md](cities-design.md).

All parameters live in one config object exposed as live sliders.

## Tick order, determinism and snapshots

One tick is one year; cheap rules run every tick and the expensive power fields run every N years (start with N = 5).

1. Production and surplus (Rule 1).
2. Population growth (Rule 2).
3. Migration (Rule 2), computed into a scratch buffer and applied all at once so cell order doesn't matter.
4. Asabiyya update (Rule 5, with the cultural frontier).
5. Every N years: recompute Power and the cost-distance fields (Rule 3).
6. Every N years: allegiance changes, fission, then deaths and capital moves, then polity formation (Rules 3–5), in that order; then culture (contact, capital drift, assimilation).
7. Emit events for anything that changed state.

*Added since (Oct 20–21), in the same field pass:* war losses in conquerors' heartlands run after deaths and center moves (6); after polity formation come the insecurity update, then cities (capitals, tribute, urban people, walls, persistence, nucleation), then culture (7's contact, drift and assimilation). The order is in `sim/tick.ts`.

**Determinism.** One seeded PRNG (for example sfc32 or xoshiro128) owned by the sim; never Math.random. Polities are processed in id order and cells in index order. Math.exp can differ slightly between JavaScript engines, so either accept same-browser determinism or use a small lookup-table exp.

**Snapshots.** Store the full dynamic state every 50 simulated years. At about 10,000 cells it is roughly 200 KB per snapshot, so 6,000 years fits in memory. Scrubbing to any year = load the nearest earlier snapshot and replay forward. (Measured: ~230 KB per snapshot on the 11,730-cell Mesopotamia map. The event history is kept by the timeline rather than in snapshots, so jumping forward past snapshots doesn't lose events.)

*Update (Oct 21):* with the later state (culture, cities, change record) a snapshot is 85 bytes per cell with Phase 2 (77 before), ~2.8 MB on the Near East map. The timeline keeps one every 50 years for the last 500 years and one every 200 before that. See [architecture.md](architecture.md) ("Timeline").

## Instrumentation and UI

The UI is a map with switchable overlays, a few time-series plots, a timeline scrubber and an event log. The overlays are the debugger as well as the game.

**Map modes** (one per variable, built alongside it):

- Terrain: elevation shading, rivers drawn on edges.
- Ymax and surplus.
- Population density (log scale).
- Political: owner as flat color, borders drawn on edges.
- Asabiyya.
- Projection: the owner's Π per cell, which shows where control is thin.

**Inspect.** Click a cell to see all its values; click a polity to see its record, lineage (parentId chain) and size history.

**Plots.** Total population, number of polities, largest polity's share of population, mean asabiyya. These reveal cycles at a glance.

**Timeline.** Play, pause, speed, and a scrubber across the whole run, backed by snapshots.

**Event log.** Typed records such as `{year, type: "split", polity, parent, cells}`, filterable and clickable to jump the map. Event types for v0: founded, split, absorbed, died, center moved. A later LLM layer can turn this log into prose.

## Architecture and stack

TypeScript in the browser: the sim core runs in a Web Worker with no rendering dependencies, and the UI renders with WebGL. Wrap with Tauri if it ever goes to Steam.

- **sim/** — pure TypeScript, no DOM. Exposes `init(map, config, seed)`, `step(years)`, `snapshot()`, `restore(snap)`, `query(cell)`. This boundary is what makes a later Rust/WASM port a contained job.
- **ui/** — map renderer (PixiJS or raw WebGL; one texture per overlay, borders and rivers as edge geometry), plots, controls. Can reuse React for panels. *(Built: raw WebGL2, decided over PixiJS in Oct 2026; panels are plain HTML. See [architecture.md](architecture.md).)*
- **tools/** — the Python map pipeline.
- **config** — one typed parameter object, editable live.

**Performance budget.** At 10,000–35,000 cells, Rules 1, 2 and 5 are a few array passes per tick and cost well under a millisecond. The Dijkstra fields are the heavy part; with a cutoff and N = 5 they should still allow hundreds of simulated years per second. Profile at milestone 2 before optimizing anything.

**Extension hooks** (so later features don't need a rewrite):

- Polities are records with stable ids, lineage and birth/death years. Rulers and dynasties attach to polity ids later, and marriage links become edges between dynasties.
- Events are typed and emitted from one place, so diplomacy, characters and the LLM chronicle can all consume the same stream.
- Per-cell tech and culture become extra typed arrays; Ymax, λ and crossCost become functions of them instead of constants.
- Rule functions are separate modules called in a fixed order, so adding a rule means adding a module and a tick slot.

## Milestones

Six milestones, each ending in something to watch and an exit check; nothing moves on until the check passes.

1. **Map and viewer.** Pipeline produces the Mesopotamia box; the app shows terrain, rivers on edges and Ymax. Exit: rivers run where the Tigris and Euphrates run, and the fertile band hugs them.
2. **Population.** Rules 1–2 with density overlay and total-population plot. Exit: population settles near carrying capacity and concentrates along the rivers; changing β visibly moves it.
3. **Polities.** Rule 3 and Rule 4 with political overlay. Exit: polities form in high-surplus areas, borders snap to river and ridge edges, nothing flickers. Includes ownership-dependent river crossing and the river network.
4. **Asabiyya and fission.** Rule 5. Exit: at least some runs show expansion followed by fragmentation.
5. **Timeline and event log.** Snapshots, scrubber, event list. Exit: scrubbing back and replaying gives identical history.
6. **Tuning and validation.** Live sliders, batch runs over seeds, comparison against the targets below. Then expand to the Near East box.

Status (Oct 21, 2026): milestones 1–6 pass their exit checks on the Mesopotamia box (`checks/milestone*.test.ts`). The Near East box is built (`public/maps/near_east.chmap`, with the Nile, its delta, the Aswan cataract and the prevailing wind) and scored. "Egypt unifies easily" failed with the wind rule alone (4/24 on Oct 18, see below) and passes 22/24 at the current default, though Egypt still tends not to stay united. See [STATUS.md](STATUS.md) and [worldgen.md](worldgen.md).

## Validation targets

The sim is validated qualitatively against well-known patterns, across many seeds, not against exact dates. A rule set that only gets these right on one seed is overfitted.

| Pattern | What the sim should show | Rules mainly tested |
| --- | --- | --- |
| Alluvial concentration | Density and surplus peak in the southern alluvium and along the Nile, not in rain-fed hills | 1, 2 |
| City-states before territorial states | Many small polities in Sumer for a long stretch before any large one | 3, 4 |
| Consolidation, then fragmentation | Periodic unification (Akkad-like) followed by breakup into successors | 5 |
| Highland resistance | Zagros and Taurus cells stay independent or break away first | 3, 4, 5 |
| Egypt unifies easily | The Nile valley, a cheap linear corridor between deserts, unifies faster and stays unified longer than Mesopotamia | 3, 4 |
| Rivers as frontiers | A visible share of long-lived borders sits on river edges | 4 |

The Egypt-versus-Mesopotamia contrast is the strongest single test, because it should come from geography alone.

Results as of Oct 18 (`npm run batch`, held-out seeds 13–36, 3,000 years each, with the wind-based river rule and the cultural frontier). *Superseded Oct 21: these are pass counts before cities, walls and war losses. Current numbers (2,000 years, median scores) are in [STATUS.md](STATUS.md); the sections below are kept as the record of how Egypt was reached.* "Rivers as frontiers" is measured on borders that last 200+ years.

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

> **Superseded Oct 19, 2026:** the order of work now lives in [ROADMAP.md](ROADMAP.md). The list below is kept as the original backlog.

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

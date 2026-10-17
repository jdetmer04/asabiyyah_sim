# Chronicle v2 — Core Rules

Oct 17, 2026 · @Jack

## Purpose and principles

Chronicle v2 is a zero-player history sim in which states, borders and collapses emerge from a few local rules on a map of cells. The first target is a legible, watchable Bronze Age Near East on real terrain; procedural worlds come later.

- **Cells are the substrate; polities are labels.** A polity is a set of cells sharing an allegiance. Conquest changes who extracts surplus from a cell, not who lives there.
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
- Trade, culture, religion, disease and a tech tree. Each is a backlog item with a planned hook.
- Sea travel. Coasts are impassable in v0, which is wrong for the Gulf and the Levant but fine for the first runs.
- LLM-written chronicles. A structured event log comes first; prose is optional garnish later.

## World representation

The world is a hex grid built automatically from real elevation and rainfall rasters, with rivers routed along hex edges, plus a small paint tool for historical corrections. No hand-drawn map is needed to start.

### Grid

- **Hexes, not squares.** Six equidistant neighbors give roughly isotropic distances, so cost fields don't produce diamond-shaped empires. Stored as offset rows in flat arrays.
- **Rivers and ridges live on edges.** Each cell has 6 edges (3 stored per cell to avoid duplication). An edge carries a crossing cost; a river edge is expensive to cross.
- **Scale.** First box: Mesopotamia, roughly 29–38°N by 38–49°E, at about 10 km per hex, which is about 10,000 cells. Second box: the wider Near East including the Nile, roughly 24–42°N by 26–60°E, at about 15 km, which is about 35,000 cells.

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

## State variables

v0 tracks about ten numbers per cell, one per edge, and a small table of polities. Static values come from the map; dynamic values change each tick.

| Variable | Lives on | Kind | Meaning |
| --- | --- | --- | --- |
| elevation, slope, rainfall, land/sea | cell | static | From the map pipeline |
| riverFlow | edge | static | 0 = no river; larger = bigger river |
| crossCost | edge | static | Movement cost across the edge (slope + river + marsh) |
| Ymax | cell | static (later: tech-dependent) | Maximum food output if fully worked |
| L | cell | static | Labor scale: people needed to work the land |
| P | cell | dynamic | Population |
| S | cell | dynamic | Surplus: production minus subsistence |
| A | cell | dynamic | Asabiyya (cohesion), 0 to 1 |
| owner | cell | dynamic | Polity id, or 0 for unclaimed |
| proj | cell | dynamic | Owner's projected power here (cached each field pass) |
| id, center, birthYear, parentId, power | polity | dynamic | Polity record; parentId traces splits |

All per-cell variables are stored as one typed array each (struct of arrays), indexed by cell number.

## The five core rules

Five rules drive v0: production, population, polity formation and power, allegiance, and asabiyya with fission. Together they should produce rise-and-fall cycles without any rule that mentions cycles.

### Rule 1 — Production and surplus

Each cell's food potential comes from rainfall, flatness and river access; river access matters most where rain is scarce, which is why southern Mesopotamia is fertile only along the rivers. Output saturates as more people work the land.

```latex
Y_{max,i} = f(\text{rain}_i)\, g(\text{slope}_i) + \beta \cdot \text{riverAccess}_i
```

```latex
Y_i = Y_{max,i}\left(1 - e^{-P_i / L_i}\right) \qquad S_i = Y_i - c\,P_i
```

Surplus S is hump-shaped in population: low with too few workers, negative past carrying capacity. Carrying capacity K is simply where Y = cP, so it is never a separate parameter.

### Rule 2 — Population growth and migration

Growth follows surplus, so logistic behavior falls out of Rule 1. Migration flows down pressure gradients, slowed by edge cost.

```latex
\Delta P_i = r\,\frac{S_i}{c}
```

```latex
u_i = \frac{c\,P_i}{Y_i + \epsilon} \qquad \text{flux}_{i \to j} = m\,\frac{\max(0,\, u_i - u_j)\,P_i}{\text{crossCost}_{ij}}
```

### Rule 3 — Polity formation and power projection

An unclaimed cell whose surplus exceeds a threshold θ may found a polity, with yearly probability p × (S − θ)/θ. A polity's power is the cohesion-weighted surplus it extracts, projected outward with exponential decay over cost-distance from its center.

```latex
\text{Power}_k = \tau \sum_{i \in k} S_i^{+} A_i \qquad \Pi_k(j) = \text{Power}_k \, e^{-d_k(j)/\lambda}
```

Here d is a Dijkstra cost-distance over edge crossing costs, cut off where Π falls below a floor so each search stays local. λ is administrative reach: the main long-run progression knob once tech exists.

### Movement costs: rivers as barriers and highways

The cost-distance graph treats a major river two ways: an obstacle to cross and a network to travel along. Both effects scale with river flow, so streams barely matter and only big rivers become frontiers and arteries.

**Ownership-dependent crossing.** Each polity runs its own Dijkstra, so edge costs can depend on who is searching.

- A river edge with the searching polity's cells on both banks costs little to cross: it holds the boats, ferries and bridges.
- A river edge leading into another polity's land or unclaimed land costs the full amount, scaled by flow.

Rivers are therefore internal arteries for whoever holds both banks and defensive lines when contested. Once a polity spans the Nile valley, the river stops dividing it; before that, rivals on opposite banks face a real barrier.

**River network.** River vertices (the hex corners rivers run between) are nodes in the same Dijkstra.

- Moving vertex-to-vertex along a river is cheap, scaled by navigability (flow).
- A cell touching a river can board or leave the network for a fixed cost.
- Downstream can be cheaper than upstream. A per-river wind flag makes upstream travel cheap too, as on the Nile, where the current runs north and the prevailing wind blows south.
- A cataract mark (paint tool) cuts the network at a vertex. The First Cataract at Aswan should then emerge as a long-lived southern frontier of Egypt.

This lets power reach far up and down a valley while dropping off fast into the desert or hills beside it: the shape of a riverine state.

### Rule 4 — Allegiance

Each cell belongs to whoever projects the most power there, with friction. Polities can only take cells adjacent to their territory.

- An unclaimed cell j joins polity k if Π\_k(j) > R\_j, where R\_j = ρ × P\_j × A\_j is local resistance.
- An owned cell switches to challenger k only if Π\_k(j) > (1 + h) × Π\_owner(j). The hysteresis h stops borders from flickering.

Because d jumps at contested river crossings and at ridge edges, the point where two fields are equal tends to sit on those edges. Geographic borders need no special code.

### Rule 5 — Asabiyya and fission

Cohesion grows where a cell faces outsiders and decays in the secure interior, after Turchin's metaethnic-frontier model.

```latex
\Delta A_i = \begin{cases} r_A A_i (1 - A_i) & \text{frontier: a neighbor has a different owner} \\ -\delta A_i & \text{interior} \end{cases}
```

Fission: an owned cell revolts when its owner can no longer overawe it, that is when Π\_owner(j) < R\_j. Each connected group of revolting cells becomes a new polity centered on its highest-surplus cell (parentId = the old polity), or goes unclaimed if its total surplus is below θ. A polity that loses its center relocates to its highest-surplus remaining cell and takes an asabiyya penalty; it dies when it has no cells.

### Why this should cycle

A successful polity turns frontier into interior, so its cohesion decays and its power falls. Peripheral cells far from the center, behind rivers or in highlands, then revolt first, and new polities with fresh frontier cohesion form in the gaps.

### Parameters

| Symbol | Meaning |
| --- | --- |
| r | Population growth rate per year |
| c | Food needed per person |
| β | Irrigation bonus for river access |
| m | Migration rate |
| θ, p | Surplus threshold and probability for founding a polity |
| τ | Extraction rate |
| λ | Administrative reach |
| ρ | Local resistance per cohesive person |
| h | Border hysteresis |
| r\_A, δ | Asabiyya growth and decay rates |

All parameters live in one config object exposed as live sliders.

## Tick order, determinism and snapshots

One tick is one year; cheap rules run every tick and the expensive power fields run every N years (start with N = 5).

1. Production and surplus (Rule 1).
2. Population growth (Rule 2).
3. Migration (Rule 2), computed into a scratch buffer and applied all at once so cell order doesn't matter.
4. Asabiyya update (Rule 5).
5. Every N years: recompute Power and the cost-distance fields (Rule 3).
6. Every N years: allegiance changes, fission, polity formation (Rules 3–5), in a fixed order.
7. Emit events for anything that changed state.

**Determinism.** One seeded PRNG (for example sfc32 or xoshiro128) owned by the sim; never Math.random. Polities are processed in id order and cells in index order. Math.exp can differ slightly between JavaScript engines, so either accept same-browser determinism or use a small lookup-table exp.

**Snapshots.** Store the full dynamic state every 50 simulated years. At about 10,000 cells it is roughly 200 KB per snapshot, so 6,000 years fits in memory. Scrubbing to any year = load the nearest earlier snapshot and replay forward.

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
- **ui/** — map renderer (PixiJS or raw WebGL; one texture per overlay, borders and rivers as edge geometry), plots, controls. Can reuse React for panels.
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

## Backlog and open questions

### Backlog, roughly in order

1. **Tech scalars**: agriculture yield, military, administrative reach. Invention probability scales with connected population; techs diffuse across edges. Reach drives λ.
2. **Agriculture spread**: start with foragers everywhere and farming seeded in the hilly flanks around 8000 BCE, spreading as a wave.
3. **Coastal travel**: cheap movement *along* coasts and short sea hops, built the same way as the river network.
4. **Culture vector**: a few floats per cell that diffuse and drift; frontier asabiyya then keys on cultural difference, not just ownership. Names generated from the vector.
5. **Pastoralists and the steppe**: low-density, mobile, high-asabiyya populations; chariots and later cavalry diffusing from the steppe, after Turchin et al. (2013).
6. **Climate shocks**: the 4.2-kiloyear aridification, the end of the Green Sahara.
7. **Secular cycles**: population pressure lowers per-capita surplus and raises instability.
8. **Dynasties and diplomacy**: rulers attached to polities, marriages as links, alliances as power sharing in Rule 4.
9. **Procedural worlds**: generated rasters fed through the same pipeline.
10. **LLM chronicle** over the event log.

### Open questions

- **River tuning:** how cheap should along-river travel be relative to land, and how big the boarding cost? Too cheap and every river valley unifies instantly; too expensive and the Egypt test fails. Also: a wind flag per river, or a general rule?
- Should extraction (τ) reduce the population's own surplus? It adds a real feedback (heavy states starve their peasants) but also a new failure mode. Leaving it out of v0.
- Does a polity's capital stay put, or drift toward its surplus center over time?
- Start date and starting condition for v0: farming already everywhere suitable around 5000 BCE (simplest), or wait for backlog item 2?
- What does "interesting to watch" mean as a metric, for automated parameter sweeps? Candidates: number of polity births per century, variance of the largest polity's share.

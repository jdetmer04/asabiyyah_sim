# Map modes and UI/worker data flow audit (read-only, by code reading; nothing was run or timed)

Files read: ui/overlays.ts, main.ts, protocol.ts, fields.ts, simWorker.ts, explain.ts, params.ts, paint.ts, render/*, sim/timeline.ts, sim/index.ts (query), sim/state.ts, sim/statics.ts, rules/hinterland.ts, rules/culture.ts, checks/ui.test.ts.
Sizes: Near East = 211 x 154 = 32,494 cells; one Float32Array = 130 KB. "N" below = that cell count. Costs are my estimates from loop structure, not measurements.

## Mechanics shared by all overlays

- Overlay = `values(input) -> Float32Array(N)` + `style()` (palette/min/max/log). `showOverlay()` (main.ts:199) calls both, uploads the array as an R32F texture (one `texSubImage2D`, 130 KB) and redraws.
- `showOverlay()` runs: (a) on mode switch, (b) after every `applyConfig` (any slider/checkbox input), (c) after every paint-tool refresh (`mapChanged`), (d) on each worker "state" message only if `current.dynamic` (main.ts:513), (e) on click, only for `culture`.
- Nothing is cached: static overlays are recomputed on (a)-(c) only; dynamic on every update. Nothing is recomputed per frame. Drawing is on demand (`requestDraw`, collapsed per rAF), one instanced draw call.
- No overlay feeds back into the sim. Non-viewing uses: paint.ts forces `terrain` / `marsh` / `rainfall` while painting; main.ts special-cases `catchment` (legend text), `wind` (arrow DOM layer), `culture` (reference cell); checks/ui.test.ts loops over every overlay as a finite-values smoke test (so adding/removing overlays needs no test edit).
- The inspector (`Sim.query` -> explain.ts + the "cell" table in main.ts:528) already shows elevation, rainfall, slope, marsh, oasis, playa, Ymax, riverAccess, P, S, A, culture, frontier, proj, change reason, city (people, residents, walls), harvest, herders/gap/raid/outsiders. So the static input overlays are redundant with the inspector except for seeing spatial patterns.
- Statics: the main thread keeps its own `statics = computeStatics(...)` (main.ts:52), recomputed on every config change and on every paint refresh. Only 6 overlays need it: ymax, riverAccess, moveCost, riverNet, pasture, culturalFrontier (Ymax).

## 1. Overlay table (35 modes, not 36)

S = static (map/statics), D = dynamic (worker fields). "Redo" = when values() reruns. Cost per run, N = 32.5k.

| # | id / label | Computes (source) | S/D | Redo | Cost | Same source / near-duplicate of | Live? |
|---|---|---|---|---|---|---|---|
| 1 | terrainPolitical "Terrain + political" (default) | owner id (`Float32Array.from(owner)`); shader mixes polity color over hillshaded elevation | D | every update | 1 alloc/copy; GPU: 5 texture fetches/frag | identical values to #16; same `owner` as borders layer | yes |
| 2 | terrain | map.elevation, no copy | S | mode, config | landRange loop | paint tool uses it for land/river/cataract layers | yes |
| 3 | rainfall | map.rainfall | S | mode, config | landRange | input of Ymax; inspector | yes |
| 4 | slope | map.slope | S | mode, config | landRange | input of Ymax g(slope); inspector shows it | yes (input only) |
| 5 | marsh | map.marsh or zeros | S | mode, config | none | paint tool uses it | yes (`marsh` given) |
| 6 | oasis | map.oasis | S | same | none | same family as 5, 7 | yes |
| 7 | playa | map.playa | S | same | none | same family | yes |
| 8 | runoff | map.runoffMm | S | mode, config | landRange | feeds climate flow (harvests); near rainfall | yes |
| 9 | wind | hypot(windX, windY); also ~880 DOM arrows (WIND_STEP 6) created on select | S | mode, config | 880 divs repositioned on every draw/pan | only used by river sailing cost (feeds riverNet) | yes |
| 10 | riverNet | per cell min over its vertices of upCost/downCost (moveGraph) | S (config-dep.) | mode, config | O(N x ~6) alloc | related to moveCost (#15), wind (#9) | yes. Unit text mentions cataract marks, but those are drawn in every mode |
| 11 | culture "distance from a cell" | `cultureDistance(culture, i, ref)`; ref = selected cell else view centre at recompute time | D | every update + on click; goes stale on pan | O(N x 3 dims) | culturalFrontier uses the same distance | yes |
| 12 | culturalFrontier "Rule 5" | `frontierStrength` per land cell: 6 neighbours x cultureDistance; reads owner, culture, herders, P, Ymax | D | every update | O(N x 6 x 3) ~1-3 ms main thread | same function as the inspector's "frontier strength" | yes |
| 13 | ymax | statics.Ymax | S | mode, config | landRange | contains riverAccess (#14), marsh, rain, slope | yes |
| 14 | riverAccess | statics.riverAccess | S | same | none | strict input of #13; inspector shows it | yes (input only) |
| 15 | moveCost | mean crossCost over 6 edges | S | mode, config | O(N x 6) alloc | related to #10 | yes |
| 16 | political | owner id, palette Political (gray = unclaimed) | D | every update | copy | **duplicate of #1** (same array; only palette differs) | yes |
| 17 | projection | fields.proj, no copy, log | D | every update | landRange | owner's Pi; explain panel shows the same per cell | yes |
| 18 | urban "Cities" | urban + residents (alloc), log | D | every update | O(N) | city markers (size ~ sqrt people, capital gold) show the same on the same cells | yes |
| 19 | residents "Farmers living in town" | fields.residents, log | D | every update | landRange | strict subset of #18; marker + inspector show it | yes (nucleation on) |
| 20 | walls | fields.walls | D | every update | none | marker ring thickness shows the same (w > 0.05) | yes (walls on) |
| 21 | insecurity | fields.insecurity | D | every update | none | feeds devastation (inspector line) | yes |
| 22 | harvest | fields.harvest (1.0 if harvests off) | D | every update | none | part of surplus (#35) | yes (on by default) |
| 23 | herders per km2 | H / area (alloc) | D | every update | O(N) | #24, #28 | yes (pastoralists on) |
| 24 | herderShare | H / (P+H) (alloc) | D | every update | O(N) | **near-duplicate of #23** (same H; shows H vs P) | yes |
| 25 | switchGap | fields.switchGap, diverging | D | every update | none | drives herders<->farmers (#23) | yes (switching on) |
| 26 | raid | fields.raid | D | every update | none | herders next door; derived from H | yes (raids on) |
| 27 | outsiders | outsiders / P (alloc) | D | every update | O(N) | settled herders; takeovers | yes but mostly 0 until herders settle after a takeover (not verified) |
| 28 | pasture | statics.pasture?.Gmax (zeros if pastoralists off) | S | mode, config | landRange | static potential, not the yearly pasture the growth rule uses (scratch.pasture) | yes |
| 29 | catchment | Float32Array.from(catchment), Political palette | D | every update | copy | same palette as #16 but a different variable (city id) | yes |
| 30 | hinterland | `hinterlandSurplus(map,grid,config,S,owner)` / Theta_h: for every land cell a kernel sum over unclaimed cells within 3 lambda | D | every update | **heaviest**: land cells x ~130 offsets (lambda 30 km, 15 km hex) ~2M mult-adds, est. 3-8 ms main thread; scales ~lambda^2 (lambda slider goes to 100 km: ~20x) | reads S, owner; shown "founding" logic only | yes |
| 31 | stability "Years since change" | max(1, year - changeYear) | D (changes every year even if nothing else does) | every update | O(N) | the explain panel gives the reason; log scale | yes |
| 32 | polityAsabiyya | pop-weighted mean A per owner: 2 Float64Array + 2 passes | D | every update | O(N) x2 | smoothing of #33; inspector "Cohesion"/mean A shows it per polity | yes |
| 33 | asabiyya | fields.A | D | every update | none | #32 | yes |
| 34 | density | P / area (alloc), log | D | every update | O(N) | #35, #18 | yes |
| 35 | surplus | fields.S, symmetric diverging | D | every update | landRange | #22 harvest, #34 | yes |

No dead overlay found: every one reads state that is live under default config. Several have "(needs X on)" captions that are now stale since all Phase 3 switches are on by default (harvest, herders, switchGap, raid, outsiders, pasture); they only matter when ablated, when the arrays are zero-filled.
State variables that have no overlay: `raidIncome` (derived from `raid`), `surplusMean`, `warDebt` (per polity, shown in explain), climate anomaly arrays (`z`, `decadal`, `centennial`; only their product `harvest` is shown), `scratch` challenger fields (explain "Now" line). Not a project-rule breach for anything that influences rules except possibly the climate anomaly itself.

## 2. Proposed consolidation (35 -> ~21 modes; ~12 if the 9 static inputs are folded into a collapsed group)

Keep the rule "each state variable has an overlay" by using a variant selector (small second dropdown or `<optgroup>`), not by deleting mechanism overlays.

Cut outright (4, no information lost):
- `political` (#16): duplicate of #1. Make "terrain under colors" a checkbox on the single political mode.
- `slope` (#4): pure input, in inspector.
- `riverAccess` (#14): fold into Ymax variant.
- `polityAsabiyya` (#32): derived average of #33; the inspector's polity breakdown already gives cohesion and mean A. (Keep only if you want a state-level view; then make it a variant of Cohesion.)

Fold into one mode with a variant (each saves a menu entry, not code):
- Land: `marsh` / `oasis` / `playa` -> "Special land" (paint still maps marsh).
- Water: `rainfall` / `runoff`.
- Potential: `ymax` / `pasture` (/ riverAccess).
- Movement: `moveCost` / `riverNet` (/ wind arrows).
- Herders: `herders` / `herderShare`.
- Cities: `urban` / `residents` / `walls` (nucleation and walls state still have an overlay).
- City reach: `catchment` / `hinterland`.
- Culture: `culture` / `culturalFrontier`.

Keep as is: terrainPolitical (with palette checkbox), terrain, projection, asabiyya, stability, density, surplus, harvest, insecurity, switchGap, raid, outsiders (candidate to retire once takeovers are settled).

Grouped picker (optgroups): Politics (political, projection, cohesion, years since change, culture/frontier) | Cities (cities variants, city reach) | People and economy (density, surplus, harvest, insecurity) | Herders (herders, switching gap, raids, outsiders) | Land inputs, collapsed (terrain, water, special land, potential, movement, wind).

Essential for debugging a mechanism: projection + surplus + asabiyya + stability (Rules 1-4); culture/frontier (Rule 5); city reach + cities variants (cities, nucleation, walls); harvest (climate); insecurity (devastation); herders, switchGap, raid, outsiders (Phase 3). Hinterland is essential for founding but is the expensive one.

## 3. Worker message flow and performance, ranked by impact/effort

Flow: UI sends `step {years}` (speed menu: 1 yr per 1000..50 ms, or per frame; 5/20/100 yr per frame). Worker runs `timeline.step(years)` then ONE `state` message per step message (not per year, not per frame). Fields: 20 typed arrays (13 Float32 + 4 Int32 + 3 culture) + capitals = about 2.6 MB per message, built by `fieldsOf` with `.slice()` copies, then posted with the buffers in the transfer list (zero-copy; no structured clone). Plus `stats` (small), new events since last message, and on `replace` (reset/seek/setConfig) the full events list and stats history (structured-cloned, a few hundred small objects; fine). Copy cost is ~0.3 ms; negligible beside the sim (~55 years/s on Near East = ~18 ms/year). Slicing is not a problem; the allocation churn (2.6 MB per update, up to ~60/s at "1 yr/frame") only adds GC.

Ranked findings:

1. **Slider drag runs full recompute on the main thread, per input event (HIGH impact, LOW effort).** `params.ts` uses the `input` event; `applyConfig` (main.ts:240) then does `computeStatics(map, grid, config)` on the main thread (moveGraph, crossCost, production/irrigation, climate statics, contacts, pasture), posts `setConfig` (the worker does the same computeStatics again, discards all future snapshots/events past the current year, and replies with a `replace` state), then recomputes the overlay. No debounce. Fix: debounce or use `change` for sliders; make the main-thread `statics` lazy (compute only when the current overlay is one of the 6 that need it, memoized per config/map version). I did not time computeStatics; it is the heaviest static step but unmeasured.
2. **Paint tool recomputes statics every animation frame during a stroke (HIGH for painting, same fix as 1).** `paint.refresh` -> `mapChanged` -> `computeStatics` + `applyEdits` copy of map layers. The overlays shown while painting (terrain, marsh, rainfall) do not need statics.
3. **Startup does a blocking duplicate computeStatics on the main thread (MED, same fix as 1)** at top-level before first paint, while the worker computes the same.
4. **Inspector query per update (MED-LOW, MED effort).** When a cell is selected the UI sends `query` after every state message (main.ts:514). `Sim.query` does: `polityInfo` full O(N) scan, builds a parts array and sorts it (polity cells), `cityInfo` is called twice, each an O(N) scan of `catchment`, `harvestInfo` re-runs the whole `computeHarvest` (allocates a full Float32Array and re-solves river flow) just for one cell, plus `frontierStrength`, `challenge`. Est. 1-3 ms vs ~18 ms per simulated year, so up to ~10% at 1 yr/step, negligible at 5+ yr/step. Fix: cache per-polity cell lists/aggregates and catchment counts per tick, or skip the query when the sim is playing fast and refresh on pause.
5. **Seek latency (MED, no cheap fix).** Seek restores the nearest snapshot and replays year by year in the worker with no progress report. Snapshots every 50 y within the last 500 y, every 200 y before that, so replay is up to 50 y (~1 s) or 200 y (~3-4 s at 55 y/s). Scrubbing coalesces requests but each target blocks the worker. Options: "seeking..." indicator, snapshotInterval 25 (2x memory), or keep dense snapshots for the viewed range.
6. **Per-update main-thread work (LOW-MED, LOW effort), each ms-scale:** `borderLines` allocates one JS object (+ colour array) per border edge and `EdgeLayer.setLines` allocates per-line literal arrays; rebuilt on every update even when ownership did not change (skip when owner is unchanged). `renderEvents` rebuilds innerHTML for up to 300 `<li>` every update even with no new events and no filter change. `showCities` scans all N cells (iterate `cities` instead). `hinterland` overlay (see table). `statsEl.innerHTML` each update.
7. **DOM labels repositioned every draw (LOW).** `onDraw` writes `style.left/top` on all site, cataract, wind (880 in wind mode) and city elements on every pan/zoom frame; `transform` on a container or per-element would avoid layout.
8. **Timeline snapshots (not a significant cost).** `copyState` of ~3.6 MB (about 110 B/cell cap, 32.5k cells) every 50 years = a memcpy per 50 years; memory ~17 snapshots at 2000 years (~60 MB), 143 MB at 6000 years per decisions.md (budget 150). Snapshot count is bounded by the thinning rule. Fine. Minor: `postState` calls `timeline.events()` which `slice`s the whole history per message (O(events), small).
9. **Fields sent but not needed by current mode (LOW).** Transfer is free; copy ~0.3 ms. Not worth sending per-mode subsets.

## 4. Dead / stale UI code

- No unreferenced module or export found in ui/. All `Fields` members are consumed (changeYear by stability, cityAt/capitals by markers, catchment, proj, etc.).
- Duplicates rather than dead: `political` vs `terrainPolitical`; `polityColor.ts` (CSS) duplicates the shader's `polityColor` (must stay in sync for swatches).
- Stale captions: "(needs pastoralists/raids/takeovers/harvests on)" units, now all default-on.
- `culture` overlay: `style` takes unused args; reference cell goes stale when panning (only recomputed on update/click) while its label promises "view's center".
- `Palette.Political`/`TerrainPolitical` legend stops are empty strings (handled by the early return in `showOverlay`; fine).
- Event type `centerMoved` is off by default in the filters; harmless.

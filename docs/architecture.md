# Architecture notes

How the code is organized and the conventions it relies on, beyond the hard rules in [../CLAUDE.md](../CLAUDE.md). Moved here from CLAUDE.md on 2026-10-21. The spec's own architecture section is in [core-rules.md](core-rules.md) ("Architecture and stack"). Map-pipeline conventions are in [worldgen.md](worldgen.md), section 10.

## Rendering

Raw WebGL2, no framework (decided over PixiJS, Oct 2026). `ui/render/`:
- `hexLayer.ts`: all cells in one instanced draw; overlay values are an R32F data texture (one texel per cell, `texelFetch` by col/row) colored by a palette in the shader. Switching or updating an overlay = uploading one Float32Array.
- `edgeLayer.ts`: thick lines along hex edges (rivers now, borders later), with a minimum on-screen width.
- Text and panels are plain HTML over or beside the canvas.
- World space is hex-width units, y down; geometry helpers (`cornerOffset`, `edgeCorners`, `cellAt`) live in `sim/grid.ts`.
- New map modes go in `ui/overlays.ts`.

## Parameters

`sim/paramTable.ts` is the only list of sim parameters: each entry has a group, slider label, doc, default and slider range (and `onReset` for values read only at the start of a run). `sim/config.ts` derives `SimConfig` and `defaultConfig` from it; `ui/params.ts` builds the slider panel from it, with each doc as the slider's tooltip. `sim/paramTable.test.ts` checks every entry has a group, label and doc, a unique label, and a default inside its range. The table is pure data, so it stays in `sim/` (no DOM). Entry order is the panel order.

## Paint tool

`ui/paint.ts` is the controller; `ui/paintEdits.ts` holds the edit model, `applyEdits` and the paint.json format (mirrored by `tools/pipeline/paint.py`). Rules for it are in [worldgen.md](worldgen.md), section 10 and 7a; the built tool is described in core-rules.md ("Paint tool").

## Timeline

`sim/timeline.ts` wraps a Sim: snapshots every `snapshotInterval` (constant, 50, sim/constants.ts) years over the last 500 years and every 4 intervals before that (memory: ~3.6 MB per Near East snapshot since Phase 3, ~143 MB for 6,000 years), stats every 5, and the authoritative event history (the sim's own EventLog loses events when a later snapshot is restored directly). Seeking restores the nearest earlier snapshot and replays. Config changes discard everything after the current year. Snapshots copy `DynamicState` generically (`copyState`/`restoreState` in sim/state.ts), so new state is captured automatically as long as it lives in `DynamicState` (numbers, typed arrays, arrays, plain records); state kept anywhere else makes replays diverge, which checks/milestone5.test.ts catches.

Sizes (Oct 21, before Phase 3; the ~3.6 MB / ~143 MB figures above are current, see checks/milestone5.test.ts and STATUS.md): a snapshot was 85 bytes per cell with Phase 2 (77 before; the budget test then allowed 88), ~2.8 MB on the Near East map. The timeline keeps one every 50 years for the last 500 years and one every 200 before that: ~120 MB for 6,000 years then. Scrubbing far back replays up to 200 years (~2 s). The memory budget in the test is 150 MB.

## Names

`ui/names.ts` (display only; decisions.md, "Story layer"). The worker posts a `world` message (seed, year-0 culture) on init and reset; the UI builds the cell-name table from it. State messages carry city records (cell, founding year) incrementally like events, plus `capitalIds` next to `capitals`. `PolityNames.sync` reads events, cities and capitals and is reset whenever the event list is replaced (a seek or config change can rewrite the future, and ids with it). `explain.ts`'s `swatch` shows names through `setLabels`; the id is in the tooltip.

Leaders and records: `ui/leaderboard.ts`. The worker steps one year at a time, calls `RecordBook.sample` after each (it keeps every 5th year), and sends `board` with every state message; `setConfig` calls `truncateAfter`. Rows jump the map to the capital or city.

Chronicle: `ui/chronicle.ts`. The worker builds culture regions at the start of a run and adds a `takeSample` every 5 years to a `Chronicler`, which turns samples plus the event log into entries; state messages carry them like events. `setConfig` calls `truncateAfter`, which drops later samples and replays the rest (the chronicle is a pure function of samples and events). The worker computes the culture regions and sends them in the `world` message (names, the inspector's region row, the "Culture regions" map mode, which also swaps the borders to region borders and shows region names); and merges entries with headline events by year.

## Place panel

`ui/story.ts` (`storyHtml`) is the default view of a clicked cell; `ui/explain.ts` (the equations) and the cell table sit in collapsed `<details>` under it. Both read the same `CellInfo` query; the story also gets names, regions, current kings and unities (from the chronicle) and the cell's insecurity through a `StoryContext`.

## Milestone checks

`checks/*.test.ts` run the sim on `public/maps/*.chmap` and assert each milestone's exit criteria; they run with `npm test`. Besides the milestone files: `neareast.test.ts` (map structure, Egypt scored), `statehash.test.ts` (four pinned full-state hashes, two with mechanisms off; Mesopotamia seed 7 at 600 years, Near East seed 3 at 300), `determinism.test.ts` (no `Math.random` or clocks in sim source), `ui.test.ts` (headless overlay smoke test), `ui/app.test.ts` (the whole app under happy-dom: load, play, leaders, chronicle, kings, history, place panel; run it after any change to main.ts), `docs.test.ts` (docs links, the docs table of contents, the core-rules index, size caps on CLAUDE.md and STATUS.md).

## Validation and batch

`sim/validation.ts` scores a run against the spec's targets, and also reports polity lifetimes (polities that ever held ≥1% of all people) and synchrony (Loreau–de Mazancourt φ of mean asabiyya over ~300 km tiles after year 500; 0 independent, 1 in step). Regions:
- alluvium: < 60 m, 28.5–34°N, 43.5–49.5°E;
- highlands: land > 700 m (highland resistance is population-weighted, so unfarmed land counts for nothing);
- Egypt: land 24.05–31.8°N, 29–33.6°E. Egypt is scored only on maps that have it, and it also counts for alluvial concentration.

`npm run batch` runs seeds in parallel child processes (one shared queue of worker processes for all runs) and writes `reports/`.
- `--compare <label>` reruns an earlier batch's seeds with a new `--config` and adds a paired before/after table (to judge a parameter change).
- Reading a report: batch reports lead with the median and 25th percentile over seeds. Ablation cells give the median, its change, and how many seeds got worse (↓) and better (↑) than on the same seed in the baseline; a cell is bold when a sign test gives p ≤ 0.1 (7 of 8 seeds, 17 of 24). Full reports go to `reports/` (git-ignored).
- Typical loop for a change that touches behavior: `npm test` and typecheck; `--ablate --quick` to screen, then without `--quick` to confirm; `--compare <label> --config '<change>'` to judge a parameter change; if hashes changed on purpose, `statehash.ts` and update the pins.
- Reports judge each target by its median score over seeds (`TargetResult.score`, 1 = on the bar) and ablations by a paired sign test against the baseline (scripts/targets.ts).
- `npx tsx scripts/speed.ts <map> <seed> <years>` gives years/s (baseline in [STATUS.md](STATUS.md)).
- `npx tsx scripts/statehash.ts <map> <seed> <years>` prints a full-state hash (and years/s); use it to confirm a refactor changes nothing.
- `scripts/topcities.ts` lists the biggest cities with the nearest landmarks.
- When tuning, check held-out seeds too (the spec warns against single-seed overfitting). The levers for rise-and-fall are in [decisions.md](decisions.md) ("Mechanism switches and ablation").

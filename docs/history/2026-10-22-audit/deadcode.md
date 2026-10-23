# Chronicle v2: dead code / duplication audit (read-only)

Method: `tsc --noUnusedLocals --noUnusedParameters` on all three tsconfigs; a grep script over every `export` (scratchpad/exports.sh); manual grep of every DynamicState / Scratch / ClimateStatics field and every boolean config switch; reading search/power/hinterland/herders/tribute/cities/allegiance/validation/tick. Nothing run beyond tsc. "HASH" = could change the pinned hashes in checks/statehash.test.ts; everything not marked HASH cannot.

Overall: the codebase is clean. tsc finds only 4 unused names; no commented-out code; no TODO/FIXME in TS or Python source. No scratch buffer or state array is written-but-never-read. Python pipeline: every module is imported by build_map.py or tests, and every corrections/*.json is loaded by exactly one module and cited in docs. Nothing to remove there.

## 1. Dead code and stale text (all tiny, all no-HASH)

| Where | What |
|---|---|
| sim/rules/culture.ts:33 `contactPairs(map, ...)` and :179 (`const { map, grid, rng } = ctx`) | `map` unused (tsc TS6133). |
| ui/overlays.ts:139, ui/render/edgeLayer.ts:125 (`riverLines(grid, ...)`), sim/rules/power.test.ts:26 | unused param / unused `grid` (tsc). |
| sim/rules/power.ts:16 `polityById` | exported, zero callers anywhere. Delete. |
| sim/events.ts:16 `SimEventType` | exported, zero uses. |
| sim/rules/climate.ts:41 `ClimateStatics.cols` | stored (:219), never read through `st.cols` (only the local `cols`). `nodes` is used. |
| sim/state.ts:51-58 `DerivedStatics.irrigationSource` | only needed to build climate statics (statics.ts:19) and read by checks/climate.test.ts; no sim rule reads `ctx.statics.irrigationSource`. Keep or drop from the long-lived statics; trivial. |
| Exports used only in tests or not at all (drop the `export`): `DIRS`, `opposite` (grid.ts), `createClimateState`, `offMapWater`, `TRIBAL_CUTOFF`, `raiderWeights`, `tribalStrength`, `upstreamFactor`, `touchesPolity`, `INSECURITY_YEARS`, `createChangeRecord`, `Scratch`, `SearchOptions`, `ProductionStatics`, most `validation.ts` bar constants (SWING_BAR, STASIS_BAR, ... 13 of them), `GroupId`, `ParamGroup`, `CityInfo`/`CellChange`/`PowerBreakdown`. | Noise only. |
| Stale comments | tick.ts:21 "harvests ... (read by no rule yet)" (production reads it); climate.ts:24 "Step 1: no rule reads it yet"; herders.ts:12 "Step 1: ... no other rule reads them yet" (raids/takeovers do); hinterland.ts:4 "founding variant `foundingHinterland`" (no such switch); scripts/statehash.ts:4 "pins two" (four); checks/milestone3.test.ts:20-21 two consecutive near-duplicate comment lines; milestone3 test titled "hundreds of simulated years per second" asserts > 40. |

### Switches (CLAUDE.md: retire decided switches)
- `cultureRandomStart` (paramTable.ts:400, culture.ts:85): default false, never set true in any test, script, ablation or UI. The random-seed path itself must stay (maps without seeds, testMap), but the switch is dead: remove the param, keep `seeds.length === 0` branch. No HASH.
- All 19 other booleans default true and are each turned off by an ABLATIONS row or a test, so none has a dead off-path by that measure. `rule5` has no ABLATIONS row (only checks/milestone3). `cultureFrontier` and `culture` are both off in "no culture". Whether the settled ones can be retired is Jack's call (docs/decisions.md): candidates that look settled: `marsh`, `oasis`, `playa` (givens), `cityPersistence`, `nucleation`, `warCost`. Retiring any would remove branches in the hot code (e.g. `config.cities && config.cityPersistence` is repeated in fission.ts:60, allegiance.ts:106, power.ts:~120; `config.cities && config.walls` in allegiance.ts:65,76) and would drop pinned hash configs 3 and 4 (statehash.test.ts:13-22), so HASH-neutral only if the pins that use the off paths are rewritten.

## 2. Duplicated logic (ranked by value/effort)

1. **Herder migration copies farmer migration** (herders.ts:~125-150 vs population.ts:36-70). Same pressure u, flux, outflow cap, apply; differences: `G[to]>0` gate and rate multiplier. One `pressureMigration(pop, u, rate, canEnter)` removes ~30 lines. Float order is the same if kept loop-for-loop, so no HASH if done carefully; verify with statehash.
2. **Kernel-window walk repeated 4x**: hinterland.ts:`hinterlandAt`, herders.ts `tribalStrength` and `raidShares` (:238-265, :393), each re-deriving row/col/odd-even offsets/bounds check. A `forEachKernelCell(grid, kernel, i, cb)` helper. No HASH.
3. **costSearch relax block is pasted 5 times** (search.ts: neighbor, diagonal, board-to-vertex, vertex-to-cell, down, up): `if (nd < dist[node]) { if (dist==Inf) touched[...]; dist=nd; if (label) label[...]; heap.push }`. A local `relax(node, nd)` closure; check speed first (it is the hot loop; closure may cost) and it must keep push order (HASH if order changes ties).
4. **Per-polity arrays `new X(polities.length + 1)`** 9 places (allegiance.ts:33,95-120, power.ts:23,78, war.ts:34, stats.ts:27, validation.ts:292). Not a perf issue (single pass over cells, indexed by owner), just a pattern. `cellsNear` (power.ts:75) recomputes per field pass with `seen.includes`; could be folded into one owner pass shared by computePower/projectFields/settlePolities. Low value.
5. **Polity-population / urban sums computed in 4 places**: sim/stats.ts `computeStats`, validation.ts `RunRecorder.sample` (:286-462, 177 lines, ~8 separate passes over cells), sim/index.ts polity query (:266-282), ui/explain. `RecorderSample` could call `computeStats` for total/largest/urban rather than re-summing. Medium effort.
6. **`parseChmap(buf.buffer.slice(byteOffset, byteOffset+byteLength))` pasted 10 times** (checks/milestone2,3,4,5,6, neareast x2, scripts/topcities, rivergauges, batch, hash). scripts/hash.ts already exports `loadMap(name)`; every checks/ file and topcities/rivergauges/batch should use it. Also `parseChmap` lives in ui/ but is a sim-side loader used by scripts and tests; moving it to sim/ (or a shared io module) would stop scripts importing from ui/. Easy, no HASH.
7. **Perf nit, hinterland.ts:`kernel()`**: builds a template-string cache key on every `hinterlandAt` call (once per unclaimed land cell with S>0 per field pass, power.ts:123). Hoist the kernel lookup out of the loop. No HASH.
8. grid.ts vs grid.py: documented as intentional; the two have pinned tests. paint.ts/paintEdits.ts vs tools/pipeline/paint.py similarly parallel; just note.

## 3. Complexity hot spots
- validation.ts: `RunRecorder.sample` 177 lines, `scoreRun` 150 lines; the file is 948 lines and the largest in sim/. sim/ importing nothing from ui but carrying scoring/target code that only scripts, checks and (nothing in ui) use: consider moving to `scripts/` or `sim/validation/`.
- climate.ts `computeClimateStatics` 145 lines, 40+ field `ClimateStatics` (many single-use arrays like nextSource/steadyAtSource/inflowSource); herders.ts `takeovers` 99 lines; ui/explain.ts `explainHtml` 119 lines; movement.ts `buildMoveGraph` 98 lines.
- `kernel(grid, hexKm, reachKm, cutoff = 3)`: cutoff is only ever 3 or TRIBAL_CUTOFF; fine. `DerivedStatics` optional `climate?`/`pasture?` forces `!` assertions (`ctx.statics.pasture!`, `surplusMean!`).
- Fields extraction (ui/fields.ts) copies 20 arrays and 6 conditionally-allocates zero arrays every post; fine.

## 4. Python pipeline
No unused modules, no unused correction files (each JSON is loaded by one module and cited by README/worldgen.md). tools/data is 937 MB and .venv 220 MB, both git-ignored (data/raw ignored; reports/ and dist/ ignored). Nothing to remove.

## 5. Tests (checks/ and sim/): what they cover and overlap
Estimated sim-years per file (cannot run; no timings): milestone2 ~7,500 (Mesopotamia, harvests off), milestone6 10,000 (4 seeds x 2500), milestone4 6,000 (3 seeds x 2000), milestone5 ~3,000 (1200+437+763+600), climate ~2,500 on Near East (the heaviest per year), statehash 1,600, milestone3 ~1,200, neareast 500, ui 300 + sim/ unit tests (population 2000, herders 2000+, timeline 400+, thin 1200+333, war 500, cities 600).
Redundancy:
- **milestone4 and milestone6 re-run the same full-rules Mesopotamia seeds** (1-3 at 2000 yr vs 1-4 at 2500 yr). milestone4's rise-and-fall could use the sim milestone6 already builds, or be dropped into one file: ~6,000 years saved.
- **Scrub-replay-equals-fresh is tested three times**: sim/timeline.test.ts (400/137), sim/timeline.thin.test.ts (1200/333), checks/milestone5 (1200/437). milestone5's other test is the snapshot-memory budget (keep).
- checks/ui.test.ts runs `init(NE,{},3).step(300)` identical to the second statehash pin; checks/milestone2 "is stable" re-simulates 1400+100 years the `base` run already did (use a snapshot at year 1400); sim/rules/population.test.ts (2000 y) overlaps milestone2's capacity check.
- milestone3.test.ts:112 speed test is machine/load dependent (and now noisy while profiling); it is a floor of 40 yr/s. Better as scripts/speed.ts only.
- determinism.test.ts and docs.test.ts are cheap and useful.
Since vitest runs files in parallel workers, wall time is roughly the longest file (milestone6, then climate/milestone2), so dedup gains less wall time than CPU time. Merging milestone4 into milestone6 shortens neither the critical path, so first target milestone6's 4x2500 serial loop (split into `it.each(SEEDS)`, runs in parallel inside the file only with `describe.concurrent`).

## Ranked list
Top value for low effort (none changes hashes): (a) delete `polityById`, `SimEventType`, `ClimateStatics.cols`, the 4 unused params, `cultureRandomStart` switch; (b) use `loadMap` in the 10 duplicated parse sites; (c) fix the 7 stale comments; (d) hoist `kernel()` in `hinterlandAt`; (e) drop unneeded `export`s.
Medium: dedup herder/farmer migration; kernel-window helper; merge milestone4/6 and the three scrub tests; RunRecorder/computeStats shared sums.
HASH-risky (re-pin required): retiring any settled switch whose off-path is pinned (marsh/oasis/playa/cityPersistence/nucleation/walls/warCost); touching costSearch relaxation order; changing float accumulation in migration.

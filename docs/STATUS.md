# Status

Current state only. Last updated 2026-10-21, after the consolidation session. What comes next: [ROADMAP.md](ROADMAP.md). The rules: [core-rules.md](core-rules.md). Why parameters have their values: [decisions.md](decisions.md). Session logs and older ablation tables: [history/](history/).

## Where we are

Two maps (Mesopotamia at 10 km, the Near East at 15 km, the default), the five core rules, and on top of them: wind-based river travel, marsh, oases, lakes and cataracts, culture with cultural frontiers, and Phase 1 (cities, walls, war losses, persistence, nucleation). All five city steps are built. Phase 0 and the consolidation session are done. Still missing: an Uruk-class city (~40,000 people; the biggest city ever seen is ~30,000).

## Validation (current)

Near East, held-out seeds 13–36, 2,000 years (year 0 = 3000 BCE, so a run ends after the Late Bronze Age collapse at ~year 1,800). Each target has a score: 1 is on the bar, higher is better. A target holds when its median over seeds is ≥ 1. Egypt keeps a pass count.

| Target | Median score (P25) | Seeds passing |
| --- | --- | --- |
| Alluvial concentration | 1.25 | 24 |
| City-states first | 1.59 | 21 |
| Consolidation, then fragmentation | 1.0 (coarse: it counts episodes) | 20 |
| Highland resistance | at the cap | 24 |
| Rivers as frontiers | 1.13 (P25 0.95) | 13 |
| Egypt unifies easily | n/a | 22/24 |

Mesopotamia (small test map, no Egypt): 1.25, 1.70, 1.0, at the cap, rivers 3.69; every target passes on all 24 seeds except consolidation (20).

Cities (after the Oct 21 urban fix, held-out seeds, 3,000-year runs; default-config results have not changed since, per the pinned hashes):

| | Near East | Mesopotamia |
| --- | --- | --- |
| Largest city, mean / biggest ever | 22,300 / 29,600 | 20,300 / 26,500 |
| Rank-size slope (Zipf is −1) | −0.69 | −0.73 |
| Urban share, alluvium / Egypt | 21.6% / 16.9% | 18.8% (alluvium) |
| Polity births per century | 100 | 72 |

How Egypt looks (Jack, Oct 21): it passes 22/24 on the target, but it still tends not to be politically united, and it is less walled and less warlike than Mesopotamia. Lifetime (median ~300 y for polities that ever held ≥ 1% of people) and synchrony (φ ≈ 0.4) are measured but have no pass threshold yet.

Cost of the urban fix: rivers as frontiers on the Near East fell (20 → 15 seeds at the time, in the old pass-count form; the median long-lived-border ratio went from 1.86 to 1.69× chance, bar 1.5). Bigger cities pull borders around themselves. Rivers were frontiers *and* highways, so Jack accepted this; his concern is states radiating evenly (ROADMAP gap 9).

## Performance baseline

Years per second, sim only, 2,000 years, seed 13, one run at a time on Jack's laptop (Ryzen 7 5800H, 8 cores / 16 threads). Runs vary ±5–10%. Measure with `npx tsx scripts/speed.ts <map> <seed> <years>`.

| | Before consolidation | After |
| --- | --- | --- |
| Near East (32,494 cells) | 74 | ~110 |
| Mesopotamia (11,730 cells) | 142 | ~210 |

Where the time goes: cost searches ~30%, migration ~15%, hinterland founding ~12%, asabiyya ~9%. Tried and dropped, for < 5% each: a box bound to skip founding checks, an early exit for the tribute search, row runs for the hinterland kernel. Faster still needs behavior changes, such as a projection floor relative to local resistance or founding checks every other pass. Details of the speed pass: [history/2026-10-21-consolidation.md](history/2026-10-21-consolidation.md).

Run times: `npm test` ~1 min; the quick ablation (7 rows + baseline, 8 seeds) ~3 min; the full 24-seed ablation ~7 min (estimated).

## Test and tooling facts

- `checks/statehash.test.ts` pins four full-state hashes (two with mechanisms off). A change that alters behavior fails `npm test` until the pins are updated, with the reason in the commit.
- `checks/determinism.test.ts` fails if sim code uses `Math.random` or a clock.
- `checks/ui.test.ts` is a headless smoke test: every overlay and the explain panel on a real run.
- Snapshots: 77 bytes per cell, ~2.7 MB per Near East snapshot. The timeline keeps one every 50 years for the last 500 years and one every 200 before that: ~110 MB for 6,000 years. Scrubbing far back replays up to 200 years (~2 s). Budget in the test: 150 MB.
- Snapshots copy `DynamicState` generically, so a new state field needs no snapshot code.
- Agents can't check rendering: the built-in browser pane has no WebGL (noted Oct 20). Overlays, city markers and the explain panel are checked by unit tests and text output only, so they need a human look.

## How to run things

Commands are in [../CLAUDE.md](../CLAUDE.md) ("Commands"). The usual loop for a change that touches behavior:

1. `npm test` and `npm run typecheck`.
2. `npm run batch -- --ablate --quick` to screen (8 seeds), then without `--quick` to confirm (24 seeds).
3. `npm run batch -- --compare <label> --config '<change>'` to judge a parameter change (paired before/after).
4. If hashes changed on purpose: `npx tsx scripts/statehash.ts <map> <seed> <years>` and update the pins.

How to read a batch or ablation report: batch reports lead with the median and 25th percentile over seeds. Ablation cells give the median, its change, and how many seeds got worse (↓) and better (↑) than on the same seed in the baseline; a cell is bold when a sign test gives p ≤ 0.1 (7 of 8 seeds, 17 of 24). Full reports go to `reports/` (git-ignored).

## Notes on targets (Jack's calls, Oct 21)

- "No walls" also switches off nucleation (insecurity is only tracked with walls on). Intended: without walls, farmers don't move into town.
- Alluvial concentration (96–100% vs an 80% bar) and highland resistance (1–4% vs ≤ 30%) pass on every seed. They are kept as sanity checks. Highland rule from the lowlands may be lower than history (Akkad and Ur III in the Zagros, Assyria, New Kingdom Egypt in the Levant hills), but the target is about resistance and holds.
- Consolidation's score is its episode count, so its median is coarse (0, 1, 2…).
- Mesopotamia is a small test map; the Near East contains it and Egypt, so batches and ablations run on the Near East.
- 2,000 vs 3,000 years (same runs scored at both): every target is the same except consolidation then fragmentation (Near East 23 → 20, Mesopotamia 22 → 20: less time for an episode) and Near East rivers as frontiers (15 → 13 seeds; median ratio unchanged).

## Known issues

Still true as of Oct 21. Older items (superseded or fixed) are in [history/2026-10-18-known-issues.md](history/2026-10-18-known-issues.md).

- **States radiate evenly.** New states grow in all directions at once on open terrain, and territories on uniformly farmable land (the rain-fed north) are roundish. ROADMAP gap 9.
- **Egypt is less united than its 22/24 suggests** (see Validation).
- **Lifetime and synchrony are metrics, not targets yet:** pass thresholds need a decision (ROADMAP validation table).
- **Scale effects left alone:** the asabiyya frontier band is one hex wide (15 km on the Near East map), and migration and expansion speed are per edge. Rivers as frontiers transfers worst to 15 km.
- **Marsh sits mostly outside unified states (Oct 18):** whenever one polity holds more than half the alluvium, 84% of marsh people stay outside it (dry land: 43%). Mostly geography (the marsh is at the southern edge), and likely higher than history, where Akkad, Ur III and Babylon held the south.
- **The milestone 6 check is fragile under parameter changes:** it runs 4 seeds and needs 3/4 per target. Judge changes on the batch, not on that check.
- **Owned cells that become unfarmed after a config change** (e.g. β → 0) stay owned.
- **Paint tool limits:**
  - The live preview doesn't reroute rivers: a painted-on river edge isn't navigable, and navigable courses change through guide lines.
  - "Erase" of an edit already built into the map takes effect only after the rebuild.
  - Cataracts can't be painted on the map edge.
  - Edits aren't saved in the browser: export before closing (the page warns).
- **Snapshots don't store config.** Config changes drop the timeline's future, so that is fine, but a saved run can't be reloaded yet.
- **Determinism holds per JavaScript engine only** (`Math.exp`; spec's open point).
- **Map pipeline limits** (projected-rectangle coverage, closed basins listed by hand, Lake Moeris and Lake Nasser): [worldgen.md](worldgen.md), section 8.

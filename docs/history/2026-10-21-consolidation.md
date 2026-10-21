# Consolidation session (Oct 21)

> History file, moved from [docs/STATUS.md](../STATUS.md) on 2026-10-21; the text is unchanged in substance. Written Oct 21. No new mechanisms and no tuning. Runs were 2,000 years and targets are median scores. The standing facts from this session (pinned hashes, ablation tiers, robust targets, performance baseline) are repeated in STATUS.md, which is the place to read current values. Current numbers and state: [STATUS.md](../STATUS.md). Where to start: [docs/README.md](../README.md).

No new mechanisms and no tuning. Default-config results are bit-identical to the urban fix below (pinned hashes).

- **Pinned hashes.** `checks/statehash.test.ts` pins full-state hashes (every array in a snapshot, polities, cities, war debts, Rng): Mesopotamia seed 7 at 600 years, Near East seed 3 at 300. A behavior change fails `npm test` until the pins are updated, with the reason in the commit.
- **Retired switches:** `irrigationTopUp`, `foundingHinterland`, `wallThreat` (adopted), `cityResistance` (rejected). Their old code paths are gone; core-rules.md keeps the Revised notes. θ (`foundingThreshold`) is now only fission's bar.
- **Ablation tiers.** `npm run batch -- --ablate` runs 7 hypothesis rows (culture dynamics, cultural frontier, cities, walls, war losses, persistence, nucleation); `--givens` adds marsh, oases, wind, no culture and nearest-city tribute; `--quick` screens on seeds 13–20, Near East only. Batch and ablation default to 2,000 years and the Near East map.
- **2,000 vs 3,000 years** (seeds 13–36, same runs scored at both): every target is the same except consolidation then fragmentation (Near East 23 → 20, Mesopotamia 22 → 20: less time for an episode) and Near East rivers as frontiers (15 → 13 seeds; median ratio unchanged). No validation window needed changing: they start at years 100–500 and none ends.
- **Robust targets** (Jack chose Oct 21). Each target has a score, 1 on the bar and higher better. Batch reports lead with the median and 25th percentile over seeds (a target holds at median ≥ 1); ablation cells give the median, its change, and how many seeds got worse (↓) and better (↑) than on the same seed in the baseline, bold when a sign test gives p ≤ 0.1 (7 of 8 seeds, 17 of 24). Egypt keeps a pass count. Bars are unchanged.
- **Speed** (scripts/speed.ts, 2,000 years, seed 13, one run at a time on Jack's 8-core laptop): see the baseline below. The quick ablation (7 rows + baseline, 8 seeds) takes ~3 min; the full 24-seed ablation should be ~7 min (estimated). `npm test` takes ~1 min.
- **Snapshots are bigger than we thought:** 77 bytes per cell, ~2.7 MB per Near East snapshot (the old test counted 5 arrays and said ~30 MB for 6,000 years). The timeline now keeps one every 50 years for the last 500 years and one every 200 before that: ~110 MB for 6,000 years instead of ~330 MB; scrubbing far back replays up to 200 years (~2 s). Budget in the test: 150 MB.
- `npm run batch -- --compare <label> --config '<change>'` reruns an earlier batch's seeds and reports, per target, the median before and after and how many seeds got worse or better (same sign test as ablations).
- A test fails if sim code uses `Math.random` or a clock (checks/determinism.test.ts).
- Snapshots copy `DynamicState` generically: a new state field needs no snapshot code. Four pinned hashes (two with mechanisms off).
- `cities.ts` is split into tribute, walls (and insecurity), nucleation and persistence. A headless UI smoke test (`checks/ui.test.ts`) calls every overlay and the explain panel on a real run.

**Performance baseline** (years/s, sim only, 2,000 years, seed 13, one run at a time on Jack's laptop: Ryzen 7 5800H, 8 cores / 16 threads; runs vary ±5–10%):

| | Before consolidation | After |
| --- | --- | --- |
| Near East (32,494 cells) | 74 | ~110 |
| Mesopotamia (11,730 cells) | 142 | ~210 |

The gains:
- A polity's power-projection search stops once it has settled every cell it owns or borders. This is exact: nothing else reads the rest of the search.
- Migration runs over precomputed neighbor links (+10% on the Near East).
- The quick ablation takes 3 min (was ~4 min before the worker pool, and ~5 min before the speed pass).

What's left in a profile: cost searches ~30%, migration ~15%, hinterland founding ~12%, asabiyya ~9%. Tried and dropped, for < 5%: a box bound to skip founding checks, an early exit for the tribute search, and row runs for the hinterland kernel. Faster still needs behavior changes, e.g. a projection floor relative to local resistance, or founding checks every other pass.

**Baseline under the new reports** (Near East, seeds 13–36, 2,000 years; median score, then seeds passing): alluvial concentration 1.25 (24), city-states first 1.59 (21), consolidation 1.0 (20), highland resistance at the cap (24), rivers as frontiers 1.13 (13; P25 0.95), Egypt 22/24. Mesopotamia: 1.25, 1.70, 1.0, at the cap, rivers 3.69; all 24 except consolidation 20.

Notes (Jack's calls, Oct 21):
- **"No walls" also switches off nucleation** (insecurity is only tracked with walls on). Intended: without walls, farmers don't move into town. The row says so.
- Alluvial concentration (96–100% vs an 80% bar) and highland resistance (1–4% vs ≤ 30%) pass on every seed: kept as sanity checks. Highland rule from the lowlands may be lower than history (Akkad and Ur III in the Zagros, Assyria, New Kingdom Egypt in the Levant hills), but the target is about resistance and holds.
- Rivers as frontiers is fine as is: rivers were frontiers *and* highways. Jack's concern is elsewhere: new states radiate evenly in all directions (a hex pattern); non-river terrain could be more of an obstacle, at least early on (ROADMAP gap 9).
- Consolidation's score is its episode count, so its median is coarse (0, 1, 2…).
- Mesopotamia is a small test map; the Near East contains it and Egypt, so batches and ablations run on the Near East.
- `scripts/_cities.ts` is now `scripts/topcities.ts` (biggest cities with nearest landmarks).

# Status and to-dos

Last updated 2026-10-21, after the consolidation session (below), Phase 1 round 2 (all five city steps, two founding/irrigation variants) and steps 1–3 (cities, walls, war losses; see [cities-design.md](cities-design.md), "As built") and Phase 0 of [ROADMAP.md](ROADMAP.md). Older sections below are from Oct 18–21 and use 3,000-year runs and pass counts. Design spec:
[core-rules.md](core-rules.md). Working rules and decisions: [CLAUDE.md](../CLAUDE.md).

## Consolidation (Oct 21)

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

## Urban fix (Oct 21, after the ablation below)

Jack found urban share had halved and cities felt too few. Changes:
- **Nucleation now follows the city catchment's current insecurity**, not its walls: share = 0.7 × min(1, I / 0.1) of the farmers within 30 km (`nucleationInsecurity`, `commuteKm`). Old walls kept Egypt's farmers in town long after peace; now they drift out.
- **Cities found at 750 people** (was 1,000).

Held-out seeds 13–36:

| | Near East before → after | Mesopotamia before → after |
| --- | --- | --- |
| Targets (alluvium, city-states, consol., highlands, rivers, Egypt) | 24, 21, 21, 24, 20, 21 → 24, 21, 23, 24, **15**, 22 | 24, 23, 23, 24, 24 → 24, 24, 22, 24, 24 |
| Largest city (mean / biggest ever) | 13,900 / — → **22,300 / 29,600** | 11,000 → 20,300 / 26,500 |
| Rank-size slope | −0.62 → −0.69 | −0.65 → −0.73 |
| Urban share, alluvium / Egypt | 11.5% / 10.2% → **21.6% / 16.9%** | 9.7% → 18.8% |
| Births per century | 94 → 100 | 66 → 72 |

The cost is rivers as frontiers on the Near East map. The median long-lived-border ratio falls from 1.86 to 1.69× chance (bar 1.5): rivers are still frontiers, but less sharply. Bigger cities pull borders around themselves (persistence showed the same effect). It's a trade-off for Jack, and a candidate for the robust-targets pass.

The ablation table below predates this fix.

## Phase 1 round 2 (Oct 21): ablation

Everything in [cities-design.md](cities-design.md) is built:
- abandonment (cities found at 1,000 people, are abandoned below 500);
- gravity tribute;
- persistence;
- nucleation;
- threat-driven walls and war losses (cap 2%);
- plus `irrigationTopUp` and `foundingHinterland` (core-rules.md, Rules 1 and 3).

Ablation on held-out seeds 13–36, 3,000 years. Full tables (17 rows) are in reports/ablation-*.md; selected rows here.

| Near East | Alluvium | City-states | Consol. | Highlands | Rivers | Egypt | Births/c | Median life | Stasis | Largest city | Urban % alluvium / Egypt |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **baseline** | 24 | 21 | 21 | 24 | 20 | **21** | 94 | 370 y | 78% | 13,900 | 11.5 / 10.2 |
| no wind rule | 24 | 21 | 19 | 24 | 23 | 0 | 97 | 371 y | 79% | 13,700 | 11.4 / 11.7 |
| no culture dynamics | 24 | 21 | 24 | 24 | **7** | 21 | 119 | 347 y | 81% | 14,200 | 11.5 / 10.0 |
| no cultural frontier | 24 | 22 | 16 | 24 | 23 | 15 | 53 | 478 y | 75% | 13,400 | 11.4 / 12.1 |
| irrigation stacked on rain | **6** | 24 | 22 | 24 | 21 | 20 | 96 | 372 y | 77% | 13,900 | 11.7 / 10.2 |
| per-cell founding | 24 | 21 | 22 | 24 | 22 | **14** | 54 | 364 y | 64% | 13,700 | 11.5 / 11.4 |
| nearest-city tribute | 24 | 20 | 22 | 24 | 19 | 21 | 90 | 384 y | 79% | 8,700 | **18.8** / 12.1 |
| no persistence | 24 | 21 | 19 | 24 | **24** | 20 | 89 | 379 y | 79% | 13,300 | 11.6 / 9.6 |
| no nucleation | 24 | 21 | 20 | 24 | 22 | 21 | 94 | 368 y | 79% | 10,700 | 7.6 / 7.3 |
| no war losses | 24 | 21 | 23 | 24 | 16 | 17 | 99 | 401 y | 81% | 13,600 | 10.9 / 9.8 |
| walls everywhere | 24 | 21 | 22 | 24 | 22 | 18 | 91 | 389 y | 79% | 18,600 | 20.3 / 20.9 |
| no walls | 24 | 21 | 20 | 24 | 15 | 22 | 101 | 356 y | 78% | 10,200 | 8.1 / 7.2 |
| no cities | 24 | 21 | 20 | 24 | 20 | 21 | 91 | 365 y | 78% | — | — |
| no culture | 24 | 21 | 16 | 24 | 19 | 11 | 55 | 466 y | 75% | 13,900 | 11.0 / 12.0 |

Mesopotamia baseline: 24, 23, 23, 24, 24; 66 births per century, median life 304 y, stasis 30%, largest city 11,000, 9.7% urban on the alluvium. Every ablation row stays within 1–2 seeds of it on every target, except "no culture" (consolidation 19).

What it says:
- **Best Near East scores yet.** Egypt unifies easily in 21/24. That's thanks to hinterland founding (14 without it) and the wind rule (0 without it). The top-up rule is what keeps alluvial concentration at 24 (6 without it).
- **Culture is load-bearing.** Without culture dynamics, rivers as frontiers collapses on the Near East (7/24). Without cultural frontiers, consolidation and Egypt drop, and cycles lose their synchrony (φ 0.35 → 0.08).
- **Walls help rivers as frontiers** (15 → 20). Persistence costs it (24 → 20): when capitals move to cities, borders form around cities rather than along rivers.
- **Urban share is too low and doesn't separate Sumer from Egypt** (11.5% vs 10.2%). Gravity tribute loses more in transit (nearest-city tribute gives 18.8%), and nucleation adds only ~4 points. Next: stronger nucleation (catchment insecurity, longer commute) and a milder city threshold. Jack agreed Oct 21.
- **The ablation is getting expensive** (~1 hour). Plan agreed with Jack: tier it (map "givens" like marsh, oases and wind rarely; hypothesis mechanisms always), screen with 8 seeds, score 2,000 years, retire switches once decided, and add a pinned-hash regression test. That's a consolidation session before Phase 2/3.

## Phase 1 steps 1–3 (Oct 20, evening)

Built while Jack was away. Defaults: cities on; walls on, built where insecure (`wallThreat`), ω = 2; city resistance off; war losses on (c_war 0.5, cap 5% per pass); decay 0.01.

Ablation, held-out seeds 13–36 (full tables in reports/ablation-*.md):

| Near East | Alluvium | City-states | Consol. | Highlands | Rivers | Egypt | Births/c | Median life | Stasis | Largest city |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baseline (all on) | **5** | 22 | 21 | 24 | 24 | 15 | 64 | 391 y | 65% | 5,300 |
| no war losses | 24 | 23 | 21 | 24 | 24 | **9** | 61 | 453 y | 70% | 5,100 |
| walls everywhere | 14 | 22 | **14** | 24 | 24 | 13 | 46 | 498 y | 77% | 6,000 |
| with city resistance | 9 | 22 | 22 | 24 | 24 | 15 | 87 | 372 y | 64% | 5,400 |
| no cities (= no walls) | 4 | 22 | 22 | 24 | 24 | 16 | 74 | 342 y | 62% | — |

| Mesopotamia | Alluvium | City-states | Consol. | Highlands | Rivers | Births/c | Median life | Stasis | Largest city |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baseline (all on) | 24 | 24 | 22 | 24 | 24 | 82 | 288 y | 33% | 3,900 |
| no war losses | 24 | 23 | 24 | 24 | 24 | 49 | 353 y | 35% | 3,500 |
| walls everywhere | 24 | 24 | 17 | 24 | 24 | 65 | 338 y | 43% | 4,100 |
| no cities (= no walls) | 24 | 24 | 22 | 24 | 24 | 90 | 276 y | 30% | — |

What it says:
- **Walls built where insecure** keep rivers as frontiers at 24/24 on the Near East map (it was 21 without them) and raise stasis. Walls built wherever there is tribute lock the alluvium into city-states (consolidation 14/24).
- **Walls cost Egypt** (9/24 without war losses). **War losses restore it** (15/24), but raise Mesopotamian churn (49 → 82 births per century) and shorten lives there: conquerors burn out.
- **Near East alluvial concentration fails (5/24), but it's an artifact:** every seed sat exactly on the 80% bar before, and war losses move 1–3 of the densest 100 cells elsewhere. Needs Jack's call on the target.
- **Cities stay small:** largest ~4–5k, rank-size slope −0.35 against Zipf's −1, 12–15% urban. Sumer is barely more urban than Egypt (14.5% vs 12.2%), so the insecurity-urbanization hypothesis needs nucleation (step 5).
- Not checked in a browser: the built-in browser pane has no WebGL. Unit tests and text output only, so the overlays, city markers and explain panel need a look.
- Steps 4 (persistence) and 5 (nucleation) aren't built.

## Phase 0 results (Oct 20)

**Ablation table** (`npm run batch -- --ablate --map <map>`; held-out seeds 13–36, 3,000 years; full tables in reports/ablation-*.md, which are not committed). Seeds passing per target, then births per century, median lifetime of significant polities (ever ≥ 1% of all people), polities lasting 300+ years, and synchrony φ (0 independent, 1 in step).

Near East:

| Switched off | Alluvium | City-states first | Consol. then frag. | Highlands | Rivers | Egypt | Births/c | Median life | 300+ y | φ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baseline | 24 | 20 | 21 | 24 | 24 | 14 | 95 | 310 | 105 | 0.40 |
| marsh | 24 | 20 | 22 | 24 | 24 | **22** | 103 | 306 | 110 | 0.36 |
| oases | 24 | 20 | 24 | 24 | 24 | 15 | 93 | 310 | 104 | 0.39 |
| wind rule | 24 | 21 | 18 | 24 | 24 | **0** | 94 | 310 | 105 | 0.42 |
| culture dynamics | 24 | 17 | 23 | 24 | 20 | 16 | 110 | 311 | 100 | 0.33 |
| cultural frontier | 24 | 20 | 21 | 24 | 23 | **7** | 64 | 360 | 100 | **0.11** |
| both culture switches | 24 | 20 | 22 | 24 | 23 | 6 | 66 | 354 | 102 | 0.11 |

Mesopotamia:

| Switched off | Alluvium | City-states first | Consol. then frag. | Highlands | Rivers | Births/c | Median life | 300+ y | φ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baseline | 24 | 24 | 22 | 24 | 24 | 92 | 275 | 121 | 0.37 |
| marsh | 24 | 20 | 23 | 24 | 23 | 89 | 277 | 117 | 0.31 |
| oases | 24 | 24 | 22 | 24 | 24 | 93 | 275 | 122 | 0.35 |
| wind rule | 24 | 24 | 23 | 24 | 23 | 93 | 280 | 123 | 0.39 |
| culture dynamics | 24 | 20 | 24 | 24 | 23 | 107 | 284 | 117 | 0.42 |
| cultural frontier | 24 | 20 | 24 | 24 | 21 | 48 | 288 | 130 | **0.16** |
| both culture switches | 24 | 23 | 24 | 24 | 20 | 48 | 283 | 128 | 0.13 |

What it says:
- **The wind rule is what makes Egypt work** (14 → 0 without it). Cultural frontiers are second (14 → 7).
- **The northern-delta marsh holds Egypt back** (14 → 22 without marsh). It's the refuge (travel) cost, not the food: `marshCrossCost: 0` alone gives Egypt 20/24, and marsh barely changes the delta's food potential. The marsh polygon covers 46 of the delta's 100 farmed hexes (~38 hex-equivalents), and the delta holds ~62% of Egypt's food potential, so "Egypt unified" mostly means "the delta unified". On Mesopotamia marsh is what keeps city-states first (24 → 20 without it). So marsh does its job in Sumer and hurts in the delta; the delta polygon (or marsh's refuge cost on a sailed river) is worth a look.
- **Cultural frontiers synchronize the cycles** (φ 0.40 → 0.11 without them) and double births per century. Frontiers between peoples are long fixed lines, so every state facing them gains and loses cohesion together.
- Oases change no target (expected: they're small and remote). Differences of 1–3 seeds are within run-to-run noise at 24 seeds.
- The baseline moved from the Oct 18 table (Near East city-states 22 → 20, consolidation 19 → 21, Egypt 16 → 14) because of the Urmia and Troy seed fix and the oases.

**Cohesion decay: 0.01 adopted Oct 20 (Jack).** It was 0.015. Halving `asabiyyaDecay` (0.015 → 0.0075), seeds 13–36:

| | Near East base → half | Mesopotamia base → half |
| --- | --- | --- |
| City-states first | 20 → 23 | 24 → 24 |
| Consolidation then fragmentation | 21 → 19 | 22 → 20 |
| Rivers as frontiers | 24 → **19** | 24 → 24 |
| Egypt unifies easily | 14 → 12 | n/a |
| Births per century | 95 → 55 | 92 → 38 |
| Median lifetime of significant polities | 310 → 488 y | 275 → 415 y |
| Synchrony φ | 0.40 → 0.26 | 0.37 → 0.25 |

An intermediate `asabiyyaDecay` of 0.01 (same seeds): Near East city-states 24, consolidation 23, rivers 21, Egypt 15, 68 births per century, median lifetime 401 y, φ 0.32; Mesopotamia city-states 23, consolidation 23, rivers 24, 52 births per century, median lifetime 341 y, φ 0.30. At least as good as the baseline on every target but Near East rivers (−3), with ~30–45% less churn.

Halving it gives longer-lived states and much less churn, at the cost of 5 seeds of rivers as frontiers on the Near East map and slightly fewer consolidation episodes. By φ, slower decay makes cycles *less* synchronized, not more, which doesn't match what Jack saw by eye. Either φ over 300 km tiles of asabiyya misses the in-step pattern (it may be in polity births or collapses rather than cohesion), or that pattern is seed-specific. Worth checking together before adopting.

**Urmia fiefdoms (fixed):** the Urmia-basin culture seed, and the Troy seed, sat on water cells and spread nowhere. The basin was split between Transcaucasia (Kura-Araxes) to the north and the Lullubi (Zagros) to the south, with the cultural frontier across the lake. Moved to Hasanlu (Urmia, Kura-Araxes-related Period VII) and to Troy's real position. Now the whole basin is Kura-Araxes and the frontier runs along the Zagros south of it. A check asserts every seed is on land.

**Explain panel:** clicking a cell shows why it last changed hands (claimed, conquered, split off, lapsed to unclaimed, founded), with the Π that won and what it beat, the contest now (owner's Π against R and the strongest rival's Π against the bar), and the owner's power as surplus × cohesion × τ. The "Years since change of hands" overlay maps stability. Checked by unit tests and text output, not in a browser: the app's built-in browser pane has no WebGL.

**Oases:** 10 points with areas (Jericho, Ghouta, Palmyra, Dakhla, Kharga, Bahariya, Farafra, Siwa (off the map), Dilmun, al-Hasa). The Egyptian oases and al-Hasa are rough estimates. After 400 years they hold hundreds to a few thousand people each (the Ghouta ~3,400), where before they were empty.

## Where things stand

Milestones 1–6 from the spec are done for the **Mesopotamia box** (102 × 115
hexes at 10 km), each with an automated exit check in `checks/`. The **Near East
box** (211 × 154 at 15 km, with the Nile) is built and scored; its Egypt target
fails at the default config (see "Near East map" below).

| Milestone | Check | Result |
| --- | --- | --- |
| 1 Map and viewer | pipeline river report | Mesopotamia 23/23 on-map river sites within 1.5 hexes; Near East 37/37 (13 on the Nile) |
| 2 Population | `milestone2.test.ts` | P/K = 1.00; densest 100 cells on the alluvium |
| 3 Polities | `milestone3.test.ts` (Rule 5 off) | borders on rivers 1.6x, ridges 1.2x; no flicker |
| 4 Asabiyya and fission | `milestone4.test.ts` | rise-and-fall on every tested seed |
| 5 Timeline and event log | `milestone5.test.ts` | scrub back + replay is identical |
| 6 Tuning and validation | `milestone6.test.ts`, `npm run batch` | see below |

Validation on held-out seeds 13–36 (3,000 years each, default config: wind-based rivers and cultural frontiers):

| Target | Mesopotamia | Mesopotamia, random culture seeds | Near East | Near East, random culture seeds |
| --- | --- | --- | --- | --- |
| Alluvial concentration | 24/24 | 24/24 | 24/24 | 24/24 |
| City-states first | 24/24 | 20/24 | 22/24 | 17/24 |
| Highland resistance | 24/24 | 24/24 | 24/24 | 24/24 |
| Rivers as frontiers | 24/24 | 23/24 | 24/24 | 24/24 |
| Consolidation then fragmentation | 22/24 | 24/24 | 19/24 | 23/24 |
| Egypt unifies easily | n/a | n/a | **16/24** | **17/24** |
| Births per century | 88 | 90 | 93 | 95 |

Before culture (wind rule only): Mesopotamia 24, 23, 24, 20, 23; Near East 24, 22, 24, 21, 17, with Egypt 4/24. Before the wind rule: Egypt 2/24.

**Culture vector and cultural frontiers (Oct 18, docs/culture-design.md):**
- Culture is 3 floats per cell, seeded from about 20 coarse historical seeds in 10 families (`corrections/cultures.json`) or at random.
- It changes by contact (travel-cost weighted, including river round trips), drift at capitals, and assimilation by states.
- Rule 5 frontier strength is 0.3 across a same-culture border and 1 across a border between peoples.
- Overlays: "Culture (distance from a cell)" and "Cultural frontier".
- Effect:
  - Egypt 4 → 16/24 (17/24 from random seeds), unified 15–16% of the time against the alluvium's 3–6%;
  - Egypt's longest unified spell is 125–160 years (median), against 50–100;
  - Mesopotamian targets all hold;
  - births ~90 per century (from ~60).

"Mesopotamia" is the map rebuilt with lakes as sinks (Lake Urmia's basin had been spilling ~250 m³/s into the Tigris). On the Near East map, alluvial concentration counts the alluvium or Egypt (the spec's "and along the Nile").

**Wind-based river rule (Oct 18, Jack's direction: general mechanisms, no railroading):**
- Prevailing wind from NCEP/NCAR reanalysis per cell (`windX`/`windY`).
- One rule for every river:
  - downstream 0.2 of land cost per km;
  - upstream towed at ×4;
  - with a tailwind up the river's course (over 40 km) the factor falls to 1 at 3 m/s.
- The Nile sails (median factor 1.00) and the Tigris/Euphrates tow (4.00); no rule names a river.
- Overlays: "Prevailing wind" with arrows, and "River network (upstream cost)".
- Effect on held-out seeds (table above):
  - consolidation then fragmentation 18 → 23/24 on Mesopotamia, 14 → 17/24 on the Near East;
  - rivers as frontiers 23 → 20/24;
  - Egypt 2 → 4/24. Egypt now unifies first in most runs (often by year 75) but holds only 25–175 years.

**Near East map, per-km parameters and the Egypt target (to-dos 4 and 5, done; Egypt fails):**
- **Map** (`public/maps/near_east.chmap`, docs/worldgen.md section 9):
  - The Nile enters as a 2,800 m³/s inflow at Wadi Halfa (`corrections/inflows.json`).
  - The valley routes on terrain. The delta has one guided branch, the Sebennytic (Herodotus' "straight" course), plus lagoon coast and northern-delta marsh corrections.
  - The Aswan cataract lands on the main stem.
  - Lakes become sea and closed basins get sinks (`corrections/lakes.json`). Without them the Caspian was land and Iran's playas spilled straight fake rivers to the map edge.
- **Per km** (core-rules.md, "Scale"):
  - λ and the river costs are in km; θ and R₀ are per 10 km hex, scaled by area.
  - The 10 km map is bit-identical to before: same state hashes after 600 and 1,500 years.
  - Slope is sampled at 1.25 km on every map (the 15 km grid had read 12% flatter).
  - The Mesopotamia box built at 15 km reproduces the 10 km results except rivers as frontiers (15/24 vs 23/24).
- **Egypt target** (`sim/validation.ts`): Egypt (the region north of the First Cataract) must unify (one polity holding ≥ 50% of its people) before the alluvium does. Its longest unified spell must also be longer than the alluvium's, and at least 100 years.
  - Before the wind rule, the delta unified but the valley split into nome-sized polities: Egypt failed 2/24. With the wind rule: 4/24.
  - Richer valley land (floor slope) made it worse.
  - Cheaper rivers everywhere pass Egypt but unify the alluvium early (city-states 1/12).
  - A hand-set Nile discount (upstream ×0.3) passed 23/24; rejected by Jack as railroading.

**Marsh layer and paint tool (to-do 1, done):**
- **Marsh layer:** per-cell marsh fraction from `tools/pipeline/corrections/ancient_marsh.json`: the Ur–Eridu–Lagash fringe, the central marshes up to Amarah, and the Hawizeh. That is 125 hexes, 10% of the alluvium. It has a Marsh overlay. Tuned for history at Jack's direction:
  - Marsh feeds people at `marshYield` (0.7, about 40% of irrigated farmland), with no rain or river needed.
  - It adds `marshCrossCost` (4) x mean marsh to crossCost: a strong refuge, not an impenetrable one.
  - Evidence and the sweep are in core-rules.md (Rule 1 and Movement costs).
- **Cataract layer:** per vertex, cutting river travel. Only Aswan is listed, and it is off this map.
- **Paint tool:** the `Paint` button paints land/sea, marsh, river edges, cataracts and rainfall live. It can apply the edits to the run, and it exports `paint.json`, which `build_map` applies (docs/worldgen.md, section 7a). The export → rebuild round trip was checked on all five layers: every edit landed on the same hex, edge or vertex.

Performance: ~260–300 simulated years/s in Node and the browser worker.

## Changes to the spec's rules

Recorded in place in [core-rules.md](core-rules.md) as "Revised" notes, each
with the original rule and why it was replaced (σ in Rule 2, flatness-scaled
irrigation, 12-neighbour projection, τ = 1, R0 and farmed-land claims, the
asabiyya floor, capital-group exemption and no desert frontier, and marsh food in
Rule 1). The marsh term of crossCost was already in the spec; its form, tuning and
effect are recorded there too. Tuned values
and their reasoning are in CLAUDE.md.

## Known issues

- **Snapshots grew** with the explain panel's change record: 49 bytes per cell (was 32). 3,000 years of 50-year snapshots is ~35 MB on Mesopotamia and ~95 MB on the Near East. `checks/milestone5.test.ts`'s ~30 MB budget only counts the original five arrays. If memory bites, pack the record (16-bit year, or float16 Π) or snapshot less often.
- **Lifetime and synchrony are metrics, not targets yet:** pass thresholds need a decision (see ROADMAP validation table).

- **Churn and no persistent entities:** ~52 polity births per century (47 before the marsh layer), many of
  them small breakaways of a few cells. The current tuning trades this for
  rise-and-fall cycles. Jack's view: fine for this stage; the real gap is the
  lack of persistent entities (e.g. a city-state that survives for centuries by
  reorienting diplomatically). Cities, diplomacy, tech and culture should cut
  churn later; don't tune it away now.
- **Roundish territories** on uniformly farmable land (rain-fed north). Hexagonal
  shapes are gone, but borders there are still geometric rather than geographic.
- **Empires stay modest:** peaks of ~15–25% of total population and ~55% of the
  alluvium. Larger reach (λ) makes empires that never fall.
- **Milestone 3 river metric** dropped from ~2.4x to ~1.6x after the farmed-land
  rule (its baseline is now mostly river corridor); thresholds were lowered. The
  long-lived-border metric in `sim/validation.ts` is the better measure (2.7–7.6x).
- **Egypt's unity is short:** with culture it passes 16/24, but its unified spells are 125–160 years, not an Old Kingdom's centuries. The likely next mechanism is pastoralists on the desert edges (backlog 5): an outer frontier a unified Egypt could stay cohesive against.
- **More churn with culture:** ~90 polity births per century (from ~60).
- **Earlier Egypt issue** (before culture): Also on the Near East map: consolidation of the alluvium is rarer (14/24), and the delta has a single channel (no Pelusiac/Canopic branches, since routing has no distributaries).
- **Scale effects left alone:** the asabiyya frontier band is one hex wide (so 15 km wide on the Near East map), and migration and expansion speed are per edge. Rivers as frontiers transfers worst to 15 km (15/24 on the 15 km Mesopotamia box).
- **Near East performance:** ~75 simulated years/s per process (32k cells), so a 24-seed batch takes ~2 minutes.
- Asabiyya mostly matters through power; its effect on resistance (ρPA) is real
  now, but the frontier still means "any different owner", not a different people.
- Owned cells that become unfarmed after a config change (e.g. β → 0) stay owned.
- **Marsh sits mostly outside unified states:** whenever one polity holds more than half the alluvium, 84% of marsh people stay outside it (dry land: 43%). That comes mostly from geography (the marsh is at the southern edge) and is likely higher than history, where Akkad, Ur III and Babylon held the south. Some long-lived borders moved from rivers onto marsh edges (rivers as frontiers 24/24 → 21/24).
- **The milestone 6 check is fragile under parameter changes:** it runs only 4 seeds
  and needs 3/4 per target. In the first marsh version, costs 1.5 and 2.5 passed it and 1, 2 and 3 failed one target; the current setting (4 with marsh food) passes.
  Judge changes on the batch (`npm run batch -- --seeds 13-36`), not on that check.
- **Paint tool limits:**
  - The live preview doesn't reroute rivers: a painted-on river edge isn't navigable, and navigable courses still change through guide lines.
  - "Erase" of an edit already built into the map takes effect only after the rebuild.
  - Cataracts can't be painted on the map edge.
  - Edits aren't saved in the browser: export before closing (the page warns).
- Snapshots don't store config; that's fine because config changes drop the
  timeline's future, but a saved run can't be reloaded yet.
- Determinism holds per JavaScript engine only (Math.exp; spec's open point).
- No automated UI tests; the UI was checked by hand in the browser.

Map pipeline (details in [worldgen.md](worldgen.md), section 8):
- The grid is a projected rectangle sized at mid-latitude, so it doesn't cover
  its lat/lon box exactly (Diyarbakir falls off Mesopotamia; the Near East box
  would lose its 42°N corners and gain land outside 26–60°E).
- Closed basins need listing by hand (`lakes.json` polygons and sinks): the
  priority flood spills any unlisted one as an invented river. `--basin-report`
  lists spilling pits but can't tell basins from gorges and guide ends.
- Lake Moeris (Faiyum) can't be a lake: as an outlet it captures the whole Nile.
  Lake Nasser stays land (the Nile crosses its flat surface to Aswan).
- `parseChmap` requires every original array, including lon/lat, which `WorldMap`
  marks optional; `marsh` and `cataract` are optional, and new layers should be too.
- Small: off-map landmarks are exported unfiltered; `check_rivers` would crash
  with no river edges; a guide ending inland leaves a 60 m pit. One global
  `RIVER_CHECKS`/`SITES` list serves both boxes.
- The spec says hex-center sampling and a HydroSHEDS check; the pipeline uses
  per-hex averages, routes on each hex's lowest pixel, and checks against
  landmark points instead.

## To-do

Moved to [ROADMAP.md](ROADMAP.md) (Oct 19): one list, in phases, with the rules for
adding mechanisms and the validation plan. Earlier items are folded into it.

## Answered questions (2026-10-18)

1. Next focus: deepen Mesopotamia first; write worldgen.md for a later Near East
   session.
2. Churn: acceptable for now; the concern is persistent entities, which future
   layers should provide.
3. Spec: revise core-rules.md for rule changes, noting the original rule and why
   it was replaced (done).
4. Start: keep c. 3000 BCE; a 5000 BCE start with diffusing settlement techs is a
   later idea.
5. Marsh food and refuge strength: follow the history. Marsh feeds at about 40% of
   irrigated farmland; it is a strong refuge but not an impenetrable one (cost 4).

## Answered and open (2026-10-18, Near East session)

7. Rebuilt Mesopotamia map with lakes as sinks: **keep** (Jack: more accurate).
6. Egypt: Jack prefers no Egypt-specific rule ("dynamic systems should approach
   history on their own behavior, not be railroaded"). So the Nile-only
   `windUpstreamFactor` 0.3 is not adopted. Direction:
   - Explain Egypt's early unification from general mechanisms that happen to
     favor the Nile:
     - prevailing wind against the current (sail upstream, drift downstream);
     - circumscription by desert;
     - one homogeneous culture along one corridor;
     - an outer frontier facing desert and Nubian peoples.
   - First test, one general transport rule for all rivers: downstream about 1/5
     of land cost (Diocletian's edict ratio is about 1:5 river vs land), upstream
     towing at 4x downstream, and wind-assisted upstream equal to downstream. With
     `riverTravelCost` 0.2 and `riverUpstreamFactor` 4, seeds 1-12:
     - Egypt 3/12 (default 2/24).
     - Mesopotamia map: city-states 11/12, consolidation 11/12, rivers 10/12.
     - Necessary but not sufficient.
   - **Done:** the wind field from data replaced the hand-set flag (see "Wind-based
     river rule" above). Egypt 4/24: it unifies first but doesn't hold.
   - **Done:** the culture vector (Egypt 16/24, 17/24 from random culture seeds).
   - Next candidate: pastoralists, so desert edges become real metaethnic
     frontiers (Egypt's unified spells are still short).

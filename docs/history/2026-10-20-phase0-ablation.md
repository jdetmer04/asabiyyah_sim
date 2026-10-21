# Phase 0 results and first ablation table (Oct 20)

> History file, moved from [docs/STATUS.md](../STATUS.md) on 2026-10-21; the text is unchanged in substance. Written Oct 20 with 3,000-year runs and seeds-passing counts (held-out seeds 13–36). Includes the cohesion-decay sweep that led to δ = 0.01, the Urmia seed fix, the explain panel and the oasis layer. Current numbers and state: [STATUS.md](../STATUS.md). Where to start: [docs/README.md](../README.md).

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

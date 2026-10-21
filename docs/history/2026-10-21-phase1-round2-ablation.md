# Phase 1 round 2: persistence, nucleation, gravity tribute (Oct 21)

> History file, moved from [docs/STATUS.md](../STATUS.md) on 2026-10-21; the text is unchanged in substance. Written Oct 21 with 3,000-year runs and seeds-passing counts (held-out seeds 13–36). The ablation table here predates the urban fix. Full 17-row tables were in reports/ablation-*.md (not committed). Current numbers and state: [STATUS.md](../STATUS.md). Where to start: [docs/README.md](../README.md).

Everything in [cities-design.md](../cities-design.md) is built:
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

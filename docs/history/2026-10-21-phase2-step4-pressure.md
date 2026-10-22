# Phase 2, step 4: demographic pressure and the decay re-sweep (Oct 21, 2026)

> Session log. Design: [../shocks-design.md](../shocks-design.md), section 6.5 (option A). Open this for the δ × κ sweep, why pressure is recommended for rejection, why δ 0.0075 is recommended, and where Phase 2's run time goes. Defaults unchanged, so the pinned hashes hold.

## What was built

- **`pressure`** (switch) and **`pressureDecay`** κ 1: interior cohesion decays at δ (1 + κ π), with π = clamp((P − P*)/(K − P*), 0, 1), P* = L ln(Ymax / (c L)) the surplus peak (0.675 K with today's values). No new state: π comes from P and L (`pressureAt` in asabiyya.ts).
- Overlay "Demographic pressure"; explain line; ablation row "no pressure".
- **Speed:** production writes each cell's yield scale (harvest × devastation) to `scratch.yieldScale`, and migration reads it instead of recomputing it.

## How much pressure there is (seed 13, people-weighted)

| Year | No Phase 2: mean π, people above 0.5 | Harvests + devastation |
| --- | --- | --- |
| 400 | 0.46, 49% | 0.52, 55% |
| 800 | 0.86, 98% | 0.60, 62% |
| 1,200 | 0.90, 98% | 0.61, 62% |
| 2,000 | 0.90, 99% | 0.68, 70% |

As the design expected, pressure only varies once something moves population off K.

## Sweep: δ × κ (seeds 13–20, base harvests + devastation, median scores)

| δ | κ | Alluv. | City-st. | Consol. | Rivers | Egypt | Swing | Coll. sync | Lifetimes | Stasis | Births | Life (y) | Stasis % | φ_A | φ_P |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.005 | 0 | 1.08 | 1.70 | **0.50** | 1.40 | 6/8 | 1.32 | 1.47 | **0.97** | 1.13 | 123 | 463 | 67.1 | 0.11 | 0.30 |
| 0.0075 | 0 | 1.08 | 1.61 | 1.00 | 1.40 | 7/8 | 1.30 | 1.51 | 1.20 | 1.15 | 150 | 379 | 68.1 | 0.18 | 0.30 |
| 0.0075 | 0.5 | 1.07 | 1.56 | 1.50 | 1.40 | 6/8 | 1.32 | 1.49 | 1.29 | 1.14 | 160 | 358 | 68.8 | 0.17 | 0.28 |
| 0.0075 | 1 | 1.08 | 1.62 | 1.00 | 1.48 | 8/8 | 1.31 | 1.52 | 1.32 | 1.14 | 174 | 347 | 67.9 | 0.13 | 0.30 |
| 0.0075 | 2 | 1.06 | 1.55 | 1.00 | 1.13 | 8/8 | 1.32 | 1.54 | 1.40 | 1.13 | 198 | 321 | 67.8 | 0.12 | 0.30 |
| 0.01 | 0 | 1.13 | 1.62 | 1.00 | 1.36 | 8/8 | 1.34 | 1.48 | 1.29 | 1.13 | 172 | 346 | 68.6 | 0.22 | 0.30 |
| 0.01 | 0.5 | 1.01 | 1.55 | 1.00 | 1.61 | 7/8 | 1.31 | 1.47 | 1.35 | 1.15 | 191 | 330 | 68.8 | 0.15 | 0.30 |
| 0.01 | 1 | 0.96 | 1.59 | 1.00 | 1.22 | 8/8 | 1.36 | 1.49 | 1.44 | 1.15 | 210 | 313 | 69.0 | 0.14 | 0.29 |
| 0.01 | 2 | 1.10 | 1.54 | 2.00 | 1.30 | 8/8 | 1.33 | 1.52 | 1.48 | 1.14 | 242 | 310 | 68.4 | 0.09 | 0.30 |
| 0.015 | 0 | 1.10 | 1.35 | 1.00 | 1.41 | 8/8 | 1.30 | 1.47 | 1.50 | 1.19 | 227 | 298 | 71.0 | 0.19 | 0.31 |
| 0.015 | 0.5 | 1.10 | 1.39 | 2.00 | 1.36 | 8/8 | 1.31 | 1.54 | 1.55 | 1.17 | 262 | 285 | 70.3 | 0.11 | 0.30 |
| 0.015 | 1 | 0.91 | 1.33 | 2.00 | 1.19 | 7/8 | 1.29 | 1.51 | 1.57 | 1.17 | 286 | 287 | 70.8 | 0.13 | 0.30 |
| 0.015 | 2 | 0.99 | 1.49 | 1.00 | 1.21 | 8/8 | 1.30 | 1.48 | 1.64 | 1.16 | 326 | 272 | 69.1 | 0.09 | 0.30 |

- **Pressure raises churn at every δ** (births climb with κ: 172 → 191 → 210 → 242 at δ 0.01), adds no swing (32–33% throughout), and often costs alluvial concentration (0.91–0.96 at κ 1). Its only gain is lower cohesion synchrony (φ_A 0.22 → 0.09), and gap 2 is already closed. Recommended: **reject**.
- **δ is the churn lever.** 0.0075 cuts births to 150 with every target holding; 0.005 fails consolidation (0.50) and overshoots lifetimes (463 y, bar 450). The Oct 20 rejection of 0.0075 (rivers as frontiers 24 → 19 seeds) doesn't recur on this base (1.40).

## Confirmation: δ 0.0075 on 24 seeds (base harvests + devastation, paired with δ 0.01)

| Target | δ 0.01 | δ 0.0075 |
| --- | --- | --- |
| Alluvial concentration | 1.09 | 1.11 |
| City-states first | 1.62 | 1.61 |
| Consolidation | 1.00 | 1.00 |
| Rivers as frontiers | 1.45 | 1.40 |
| Egypt | 21/24 | 20/24 |
| Population swing | 1.32 | 1.33 |
| Collapse synchrony | 1.49 | 1.53 |
| State lifetimes | 1.31 | 1.20 (↓24: the median moves toward the 450 y cap) |
| Stasis | 1.14 | 1.14 |
| Births per century | 175 | 152 |
| Median lifetime | 338 y | 379 y |

Urban shares (seeds 13–16): alluvium 21.6%, Egypt 16.6%, Kura 11.1%, Zagros/Urmia 6.5%, Anatolia 7.8%, Levant 11.5%; cities ≥ 3,000 halving within 25 years 6.4%.

## Where Phase 2's run time goes

CPU profile, Near East seed 13, 1,000 years:

| Function | Phase 2 off | Harvests + devastation, δ 0.0075 |
| --- | --- | --- |
| costSearch | 2.49 s | 2.60 s |
| migration | 1.44 s | 1.81 s (1.98 before the shared yield scale) |
| founding | 1.14 s | 1.07 s |
| asabiyya | 0.96 s | 0.98 s |
| computeHarvest | — | 0.62 s |
| output | 0.28 s | 0.39 s |
| total | 9.6 s | 11.4 s |

So the cost is the mechanisms (+15–18%), not extra polities: cost searches are unchanged. Migration does more work because varied harvests make pressure gradients between more cells. Measured: ~83–93 years/s against ~102–108 with Phase 2 off.

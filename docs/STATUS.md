# Status and to-dos

Last updated 2026-10-18, end of the first build session. Design spec:
[core-rules.md](core-rules.md). Working rules and decisions: [CLAUDE.md](../CLAUDE.md).

## Where things stand

Milestones 1–6 from the spec are done for the **Mesopotamia box** (102 × 115
hexes at 10 km), each with an automated exit check in `checks/`:

| Milestone | Check | Result |
| --- | --- | --- |
| 1 Map and viewer | pipeline river report | 22/22 river sites within 10.4 km |
| 2 Population | `milestone2.test.ts` | P/K = 1.00; densest 100 cells on the alluvium |
| 3 Polities | `milestone3.test.ts` (Rule 5 off) | borders on rivers 1.6x, ridges 1.2x; no flicker |
| 4 Asabiyya and fission | `milestone4.test.ts` | rise-and-fall on every tested seed |
| 5 Timeline and event log | `milestone5.test.ts` | scrub back + replay is identical |
| 6 Tuning and validation | `milestone6.test.ts`, `npm run batch` | see below |

Validation on held-out seeds 13–36 (3,000 years each): alluvial concentration,
city-states first, highland resistance and rivers as frontiers 24/24;
consolidation then fragmentation 18/24. **Egypt unifies easily: not run** (needs
the Near East box).

Performance: ~260–300 simulated years/s in Node and the browser worker.

## Changes to the spec's rules

All approved or recorded in CLAUDE.md. The spec text in core-rules.md has
**not** been updated to match yet.

- Rule 2: set-aside share σ, so equilibrium surplus is σY instead of 0 (approved).
- Rule 1: irrigation access scaled by flatness (canals need flat land).
- Rule 4: resistance R = R0 + ρPA with a small baseline R0; unfarmed land
  (Ymax = 0) can't be claimed.
- Rule 5: unfarmed land isn't an asabiyya frontier; asabiyya has a floor; the
  revolting group holding a polity's capital doesn't split off.
- Rule 3: power projects over 12 neighbours (second-ring diagonals), not 6.
- τ = 1 (extraction rate); a lower τ makes polities founded late unable to grow.

## Known issues

- **Churn:** ~47 polity births per century, many of them small breakaways of a
  few cells. The current tuning trades this for rise-and-fall cycles.
- **Roundish territories** on uniformly farmable land (rain-fed north). Hexagonal
  shapes are gone, but borders there are still geometric rather than geographic.
- **Empires stay modest:** peaks of ~15–25% of total population and ~55% of the
  alluvium. Larger reach (λ) makes empires that never fall.
- **Milestone 3 river metric** dropped from ~2.4x to ~1.6x after the farmed-land
  rule (its baseline is now mostly river corridor); thresholds were lowered. The
  long-lived-border metric in `sim/validation.ts` is the better measure (2.7–7.6x).
- **λ and crossing costs are per hex, not per km**, so parameters won't transfer
  to the 15 km Near East grid without conversion.
- Asabiyya mostly matters through power; its effect on resistance (ρPA) is real
  now, but the frontier still means "any different owner", not a different people.
- Owned cells that become unfarmed after a config change (e.g. β → 0) stay owned.
- Snapshots don't store config; that's fine because config changes drop the
  timeline's future, but a saved run can't be reloaded yet.
- Determinism holds per JavaScript engine only (Math.exp; spec's open point).
- No automated UI tests; the UI was checked by hand in the browser.

## To-do, roughly in order

1. **Near East box and the Egypt target** (finishes milestone 6):
   - Pipeline: inject Nile inflow (~2,800 m³/s) at the southern edge, since its
     sources lie outside the box; same check for the Euphrates/Tigris padding.
   - Corrections: ancient Nile delta coast; carry over the Mesopotamian guides
     and Gulf coast; a cataract mark at Aswan (First Cataract).
   - Sim: per-river wind flag (cheap upstream travel on the Nile); cataracts cut
     the river network.
   - Convert per-hex parameters (λ, crossing costs) to per-km so they transfer.
   - Add the Egypt-vs-Mesopotamia target to `sim/validation.ts`.
2. **Paint tool** from the spec (land/sea, marsh, river edge, cataract, rainfall
   nudge), writing the same corrections files the pipeline reads; a marsh layer
   that adds crossing cost.
3. **Readability:** polity names (generated), an event "chronicle" view per
   polity (lineage via parentId), capital markers.
4. Update core-rules.md with the rule changes above.
5. Spec backlog: tech scalars (λ growing with connected population), culture
   vector (frontier keyed to cultural difference), pastoralists, climate shocks,
   secular cycles.
6. Save/load runs (seed + config + map) and shareable run links.

## Open questions for Jack

1. Next focus: the Near East box (Egypt test) first, or deepen Mesopotamia
   (paint tool, marsh, names/chronicle) first?
2. Is ~47 polity births per century acceptable, or should we trade some
   rise-and-fall for calmer maps?
3. Should core-rules.md be revised now to record the rule changes, or kept as
   the original design with deviations tracked in CLAUDE.md?
4. Start date and starting condition (spec open question): keep "farming
   everywhere suitable, c. 3000 BCE map corrections", or move to ~5000 BCE?

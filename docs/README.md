# Docs: table of contents

Chronicle v2 is a zero-player history sim of the Bronze Age Near East. Read [../CLAUDE.md](../CLAUDE.md) first (hard rules, commands, process), then the two files below. Everything else is read only in the situation named. If a number lives in two places, [STATUS.md](STATUS.md) wins.

## Every session

| File | What it is |
| --- | --- |
| [STATUS.md](STATUS.md) | Current state: validation numbers, speed, known problems. The only home for current metrics |
| [ROADMAP.md](ROADMAP.md) | What's next, open questions for Jack, rules for adding a mechanism |

## When you need it

| File | Read when |
| --- | --- |
| [core-rules.md](core-rules.md) | Changing sim behavior. The spec; long, so use its index and read one section |
| [decisions.md](decisions.md) | Changing rule X (read section X), or logging a decision: why values are what they are, what was rejected |
| [cities-design.md](cities-design.md) | Touching `sim/rules/cities.ts` and its parts (tribute, walls, nucleation, persistence, war) |
| [shocks-design.md](shocks-design.md) | Touching `sim/rules/climate.ts`, harvests or devastation |
| [pastoralists-design.md](pastoralists-design.md) | Touching `sim/rules/herders.ts` or anything that reads herders |
| [culture-design.md](culture-design.md) | Touching `sim/rules/culture.ts` |
| [vassals-design.md](vassals-design.md) | Touching `sim/rules/vassals.ts` or its parameters. On since Dec 22 |
| [urbanization-design.md](urbanization-design.md) | Touching the growing-season, forest, fishing or steppe layers, the food haul, land pressure, city memory (all on) or canals (off). "As built" first; the build log is in history |
| [birth-of-cities-design.md](birth-of-cities-design.md) | Touching `sim/rules/towns.ts`: towns before kings, how cities and states are born (on since Dec 22); governors who take know-how (off) |
| [trade-design.md](trade-design.md) | Touching `sim/rules/trade.ts`: trade routes by land, river and sea (shown); tolls (built, off: no effect); metal shortage as a possible next step |
| [architecture.md](architecture.md) | UI, rendering, timeline and snapshots, milestone checks, `sim/validation.ts`, batch scripts |
| [worldgen.md](worldgen.md) | Rebuilding or extending a map, or a correction file; section 11: what moves on a rebuild and what not to redo |
| [../tools/README.md](../tools/README.md) | Setting up the Python map pipeline |
| [modelling-primer.md](modelling-primer.md) | New to modelling, or planning methodology: vocabulary (forcing, spin-up, attractors, equifinality, pre-registration), how ecology, climate science and cliodynamics work, and a checklist of what Chronicle does and lacks |

The built design docs open with "As built" (what changed from the proposal, what was rejected); the proposal after it describes the mechanisms, and code comments cite its section numbers.

## History (how something was decided or measured; not current)

Session logs and archives. Run lengths and the form of results differ from today's, and each file says so at the top.

| File | What it holds |
| --- | --- |
| [history/2026-12-22-settings-review.md](history/2026-12-22-settings-review.md) | Which settings and mechanisms matter: the knob screens and the full ablation, with a proposal for a shorter panel |
| [history/2026-11-01-urbanization-log.md](history/2026-11-01-urbanization-log.md) | Urbanization build log (Oct 29 to Nov 1): map layers, spin-up, canals, land pressure, food haul, city memory, raid walls, the Kura plain, sweeps, Jack's answers |
| [history/2026-11-01-transhumance-design.md](history/2026-11-01-transhumance-design.md) | Shelved, not built: seasonal herders on low ground (the Kura plain) |
| [history/2026-10-24-transient-check.md](history/2026-10-24-transient-check.md) | Which validation targets pass only during the start-up transient: four 2,000-year windows of 8,000-year runs, the transient's end, what it means for a spin-up |
| [history/2026-10-22-audit.md](history/2026-10-22-audit.md) | **Start here for cleanup work.** Simplification and performance audit: profile, speed table, parameter sensitivity sweep, map modes, dead code, stale docs, where the ablation workflow fell short. Evidence: [params A](history/2026-10-22-audit/params_A.md), [params B](history/2026-10-22-audit/params_B.md), [map modes](history/2026-10-22-audit/mapmodes.md), [dead code](history/2026-10-22-audit/deadcode.md), [stale docs](history/2026-10-22-audit/staledocs.md) |
| [history/2026-10-22-core-rules-archive.md](history/2026-10-22-core-rules-archive.md) | Sections cut from core-rules: milestones, Oct 18 validation results, Egypt target history, old backlog |
| [history/2026-10-22-roadmap-before-diet.md](history/2026-10-22-roadmap-before-diet.md), [history/2026-10-22-status-before-diet.md](history/2026-10-22-status-before-diet.md) | The old ROADMAP (observed gaps, long Done list, validation table) and STATUS (old known-issues and performance notes) |
| [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md) | Phase 3: design approval, map survey and literature, measures, steps 1–6 (herders, switching, outer frontier, raids, takeovers, decision package) |
| [history/2026-10-22-microstates.md](history/2026-10-22-microstates.md) | One-cell polities, the founding floor and lapse, the stasis composition effect |
| [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md) | Map cleanup: station rain, playas, river ends, the Kur guide, before/after batch |
| [history/2026-10-21-map-cleanup-notes.md](history/2026-10-21-map-cleanup-notes.md) | What Phase 2 found wrong with the map, before the cleanup |
| [history/2026-10-21-phase2-step0-measures.md](history/2026-10-21-phase2-step0-measures.md), [step1-climate](history/2026-10-21-phase2-step1-climate.md), [step2-harvests](history/2026-10-21-phase2-step2-harvests.md), [step3-devastation](history/2026-10-21-phase2-step3-devastation.md), [step4-pressure](history/2026-10-21-phase2-step4-pressure.md), [step5-adopted](history/2026-10-21-phase2-step5-adopted.md) | Phase 2 (shocks): measures, climate input, harvests, devastation, why pressure was rejected, adoption |
| [history/2026-10-21-consolidation.md](history/2026-10-21-consolidation.md), [urban-fix](history/2026-10-21-urban-fix.md), [phase1-round2-ablation](history/2026-10-21-phase1-round2-ablation.md) | Retired switches and the speed pass; nucleation follows insecurity; Phase 1 round 2 |
| [history/2026-10-20-phase0-ablation.md](history/2026-10-20-phase0-ablation.md), [phase1-steps-1-3](history/2026-10-20-phase1-steps-1-3.md) | Phase 0 ablation (marsh, oases, wind, culture); cities, walls and war losses, first ablation |
| [history/2026-10-18-milestones-1-6-near-east.md](history/2026-10-18-milestones-1-6-near-east.md), [known-issues](history/2026-10-18-known-issues.md) | Milestones 1–6, the Near East map, Jack's Oct 18 answers; the old known-issues list |

`checks/docs.test.ts` (in `npm test`) fails on broken links, a docs file missing from this page, a core-rules section missing from its index, or CLAUDE.md/STATUS.md over their size caps. When you move text between files, fix the links and the doc names cited in code comments (`grep -rn "docs/" sim scripts checks ui tools`).

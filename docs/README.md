# Docs: table of contents

Chronicle v2 is a zero-player history sim of the Bronze Age Near East. Agents should read [../CLAUDE.md](../CLAUDE.md) first (hard rules and commands), then the files marked "every session" below. Everything else is read only in the situation named.

## Read in every session

| File | What it is | Read when |
| --- | --- | --- |
| [../CLAUDE.md](../CLAUDE.md) | Hard rules, grid, commands, mechanism switches | Loaded automatically |
| [STATUS.md](STATUS.md) | Current state: validation numbers, performance baseline, known issues | At the start of a session; update it at the end |
| [ROADMAP.md](ROADMAP.md) | The to-do list: next steps in order, open questions for Jack, observed gaps, phases, rules for adding a mechanism | Choosing what to work on, or adding a mechanism; update it at the end |

## Read in a situation

| File | What it is | Read when |
| --- | --- | --- |
| [core-rules.md](core-rules.md) | The design spec (Jack wrote the original), with "Revised" notes where a rule changed | Before changing sim behavior |
| [decisions.md](decisions.md) | Why parameters have their values, grouped by rule; what was tried and rejected | Before changing rule X (read section X); when making a new decision (add to it) |
| [cities-design.md](cities-design.md) | Design of cities, walls, war losses, persistence and nucleation, plus "As built" | Touching `sim/rules/cities.ts` and its parts, or Phase 4 (trade) |
| [shocks-design.md](shocks-design.md) | Design of Phase 2 (harvests, devastation; famine and pressure rejected) and the measures that judge it, plus "As built" | Touching `sim/rules/climate.ts` or devastation, or Phase 5 (climate data feeds the same input) |
| [map-cleanup-notes.md](map-cleanup-notes.md) | What Phase 2 found wrong in the Near East map (Kavir, Kur and Anshan, the Iranian coast), ideas, what moves on a rebuild; done Oct 22 | Any map correction (what moves on a rebuild) |
| [pastoralists-design.md](pastoralists-design.md) | Design of Phase 3 (herders, switching, the outer frontier, raids, outsider takeovers), plus "As built" | Touching `sim/rules/herders.ts`, or anything that reads herders |
| [culture-design.md](culture-design.md) | Design of the culture vector and cultural frontiers, plus "As built" | Touching `sim/rules/culture.ts`, or Phase 3 (pastoralists) |
| [architecture.md](architecture.md) | Rendering, timeline, milestone checks, validation and batch tooling | Working on the UI, snapshots, `sim/validation.ts` or the batch scripts |
| [worldgen.md](worldgen.md) | The map pipeline walkthrough, `.chmap` format, corrections, Near East checklist; section 10 is the short conventions | Rebuilding or extending a map, or changing a correction file |
| [../tools/README.md](../tools/README.md) | Short pipeline README: setup, source data, run | Setting up the Python pipeline |

## History (read only to see how something was decided or measured)

Written during the sessions named in the filenames. They are not current: run lengths and the form of the results (seeds passing vs median scores) differ, and each file says so at the top.

| File | What it holds |
| --- | --- |
| [history/2026-10-18-milestones-1-6-near-east.md](history/2026-10-18-milestones-1-6-near-east.md) | Milestones 1–6, culture, the wind rule, the Near East map and the Egypt target; Jack's Oct 18 answers; the old README status |
| [history/2026-10-18-known-issues.md](history/2026-10-18-known-issues.md) | The whole "Known issues" list as of Oct 18–19, including items since superseded |
| [history/2026-10-20-phase0-ablation.md](history/2026-10-20-phase0-ablation.md) | Phase 0 ablation table (marsh, oases, wind, culture) and the cohesion-decay sweep |
| [history/2026-10-20-phase1-steps-1-3.md](history/2026-10-20-phase1-steps-1-3.md) | Cities, walls and war losses: first ablation |
| [history/2026-10-21-phase1-round2-ablation.md](history/2026-10-21-phase1-round2-ablation.md) | Persistence, nucleation, gravity tribute, the two Rule 1/Rule 3 variants: 17-row ablation |
| [history/2026-10-21-urban-fix.md](history/2026-10-21-urban-fix.md) | Nucleation follows insecurity; before/after urban numbers |
| [history/2026-10-21-consolidation.md](history/2026-10-21-consolidation.md) | Retired switches, ablation tiers, pinned hashes, robust targets, the speed pass |
| [history/2026-10-21-phase2-step0-measures.md](history/2026-10-21-phase2-step0-measures.md) | Phase 2 measures (swing, collapse synchrony, guards) and their baseline; collapse timing by distance |
| [history/2026-10-21-phase2-step1-climate.md](history/2026-10-21-phase2-step1-climate.md) | Phase 2 climate input: off-map inflows, the speed passes, harvest statistics by zone, the mean-yield finding |
| [history/2026-10-21-phase2-step5-adopted.md](history/2026-10-21-phase2-step5-adopted.md) | Phase 2 adoption: the full ablation after Phase 2, test changes for the new defaults, the replay bug, Mesopotamia stasis |
| [history/2026-10-21-phase2-step4-pressure.md](history/2026-10-21-phase2-step4-pressure.md) | Phase 2 step 4: the δ × κ sweep, why pressure is recommended for rejection, δ 0.0075, where the run time goes |
| [history/2026-10-21-phase2-step3-devastation.md](history/2026-10-21-phase2-step3-devastation.md) | Phase 2 step 3: devastation's batches and ablation, regional urbanization, why cities empty and refill, the townsfolk variant |
| [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md) | Phase 3: design approval, the map survey and literature behind it, step 0's measures (hegemony, dry margins) and baseline, step 1's herders (where they live, speed), step 2's switching (rates, paired batch), step 3's outer frontier (where it applies, why Egypt gets none), step 4's raids (reach, cutoff, insecurity), step 5's takeovers (hardness, settled outsiders, none at the core), step 6's decision package (all on vs off, leave-one-out) |
| [history/2026-10-22-microstates.md](history/2026-10-22-microstates.md) | Why hundreds of one-cell polities existed, the founding floor and lapse, churn and hysteresis, the stasis composition effect |
| [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md) | Map cleanup: WorldClim vs station normals, the station rain correction, playas, river ends in the Karakum, the Kur guide, before/after batch |
| [history/2026-10-21-phase2-step2-harvests.md](history/2026-10-21-phase2-step2-harvests.md) | Phase 2 step 2: harvests in Rule 1, why power reads a 30-year surplus average, famine's trade-off, the quick ablation |

## Keeping these up to date

The end-of-session checklist is in [../CLAUDE.md](../CLAUDE.md). `checks/docs.test.ts` (part of `npm test`) fails on broken links, a docs file missing from this page, a core-rules section missing from its index, or CLAUDE.md/STATUS.md over their size caps. When you move text between files, fix the links and the doc names cited in code comments (`grep -rn "docs/" sim scripts checks ui tools`).

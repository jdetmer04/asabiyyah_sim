# Chronicle v2 docs/reports audit (read-only, Oct 22 2026)

Sizes: CLAUDE.md 5 KB; docs/*.md 270 KB (2,840 lines); docs/history 118 KB (16 files); reports/ 14 MB, 294 files. At roughly 4 bytes per token, docs/*.md is about 67k tokens and history about 30k.

## Ranked by value / effort

### 1. Stale parameter and switch names in design docs (cheap to fix, high confusion)
Checked every backticked camelCase identifier in CLAUDE.md and docs/ against sim/, scripts/, ui/, checks/, tools/. 15 do not exist in code. Most are correctly marked "removed" in history or decisions. These are not:
- docs/shocks-design.md section 9 (Parameters) and section 10 (Switches) still list `famine`, `famineLethality`, `pressure`, `pressureDecay` as proposals. Both were rejected and removed. Sections 7 and 8 also cite `famineLoss` and `surplusSum`, which are not in code. The "As built" section at the end says so, but the middle is read as live.
- docs/pastoralists-design.md section 8 lists `takeoverSettle` and `herderResistance`, which do not exist. Its own "As built" says "There is no takeoverSettle". Sections 9 and 12 call the switch `takeover`; the code and ABLATIONS use `takeovers`.
- docs/cities-design.md lists `lastOwner` as state (not in code). Its first "As built" and Parameters table give `warLossMax` 0.05; the code default is 0.02 and the round-2 section says so. docs/pastoralists-design.md section 8 header says "proposals, to be tuned on seeds 1-12".
- docs/culture-design.md cites `cultureStart: "random"`; the code has `cultureRandomStart` (boolean) and `cultureSeedCount`.
- `adminReach` in decisions.md:159 should be `adminReachKm`.
- docs/worldgen.md cites `tools/pipeline/corrections/paint.json`, which is not on disk (generated or optional; check).

### 2. CLAUDE.md hypothesis list is incomplete
CLAUDE.md "Hypotheses (always ablated)" omits `foundingFloor`. scripts/batch.ts ABLATIONS has 16 hypothesis rows including "no founding floor". Every other name matches. `rule5` is listed as used by milestone3 and is (checks/milestone3.test.ts). The givens list matches (marsh, oasis, playa, windAssistRef 0, no culture, cityAttraction 0), but decisions.md:153 omits `playa`.
Fix: delete the hand-copied list in CLAUDE.md and decisions.md and write "the ABLATIONS table in scripts/batch.ts is the list".

### 3. Numbers that contradict each other (STATUS vs ROADMAP vs others)
- ROADMAP "Validation" table is a second, older copy of STATUS: lifetimes median 352 y (STATUS 368), collapse synchrony 0.99x (STATUS 0.98x), swing 34% (STATUS 38.7%), alluvial density 0.74 (STATUS 1.37 as a score), urbanization slope -0.69 and 21.6% vs 16.9% (STATUS -0.65 and 18.5% vs 16.8%), largest city ~22,000 (STATUS 20,200 mean). ROADMAP also repeats "Egypt 22/24", while STATUS Known issues says the founding floor makes it 19/24. The Near East table is "before the floor except stasis", so which numbers are current is unclear.
- Speed: ~55 y/s now (STATUS). Stale elsewhere: shocks-design.md:59 "guard >= 100 y/s", cities-design.md:95 "~75 years/s now", worldgen.md:536 "~110 now", milestone3 comment "~72 alone" (that is the Mesopotamia figure). architecture.md Timeline gives two snapshot sizes in consecutive paragraphs (3.6 MB / 143 MB and 2.8 MB / 120 MB; the milestone5 test comment says 3.6 / 143).
- core-rules Sensitivities #4 says births "~150 after Phase 2"; STATUS says 116 (after the Phase 3 and the floor).
- Phase 3 headline numbers (18 -> 22/24, births 151 -> 116, phi_A 0.15 -> 0.27) are repeated in 5 places: ROADMAP Done, decisions, core-rules, pastoralists-design As built, STATUS. Each later revision must be made 5 times, and the floor was not.

### 4. Redundancy: what a session pays for
Minimum read per CLAUDE.md and README: CLAUDE.md (5 KB) + README (7 KB) + STATUS (12.4 KB) + ROADMAP (16.6 KB) = 41 KB, about 10k tokens, every session. For a rule change add the core-rules section (the Rules block is 31 KB, one slice typically 4-8 KB) and a decisions section (2-4 KB), so about 15-17k tokens. If the matching design doc is read too (22-36 KB each) it becomes 25-30k.
Where the duplication is:
- The four design docs (93 KB, about 23k tokens) are mostly original proposals now superseded. Each holds the real content in its "As built" section (10-30% of the file). Proposals, Options-considered, Questions-for-Jack, Build-order sections repeat decisions.md and history. Pastoralists section 12 "Build order" is a second copy of the history log, with results.
- core-rules.md (57 KB) has "Revised" blockquotes that restate decisions.md, a Backlog marked "Superseded" by ROADMAP, a Milestones section (milestones 1-6 done), Validation targets (4.7 KB; STATUS and ROADMAP duplicate it) and Non-goals/Architecture and stack (also in architecture.md). About 12 KB can go without losing the rule text.
- README (7 KB) has a 16-row history table with long descriptions that repeat file names; STATUS has the long "Where the time goes / tried and dropped" paragraph (history already has it) and a Mesopotamia paragraph.
- ROADMAP: "Observed gaps" (9 rows, mostly closed), "Done" (11 bullets that restate STATUS and history) and the "Validation" section duplicate STATUS.
Suggested trim: STATUS to about 60 lines (numbers table, speed in one line, 8 open issues). ROADMAP to about 70 lines (next, open questions, rules for adding a mechanism, later phases, with Done as a bare list of links). Design docs: cut each to its "As built" plus the Hypotheses/Sources, or move the originals to history/ with a one-line stub. Savings: roughly 25-30k tokens of the 97k total, and about 4k from the every-session read.

### 5. reports/ is not a repo problem, but it is a doc problem
- 14 MB, 294 files (125 .json at 9.6 MB, 125 .md at 3.1 MB, 44 log-*.txt at 0.9 MB), all dated Oct 20-22 (Oct 18: 8 files).
- git: 0 tracked files (git ls-files reports = 0); .gitignore has `reports/`. So disk-only; no repo bloat.
- Docs cite about 20 report .md files by path (phase3-allon/step0/step1/meso, ablation-phase2/phase3-quick/mapclean-quick/step2-quick/step3-quick, mapclean-*, runoff-*, phase2-step0-baseline). Those paths do not exist on a fresh clone, so the citations dangle. docs/history has the tables that matter.
- Obsolete: all 44 log-*.txt (stdout copies of the .md; none cited). The 80-odd sweeps (sw-d*-k*, s2-*, s3-*, v-*, q-*, p3s5-*, decay-*, urban2-*, micro-*, meso-*), none cited by name, make up about 9.6 MB of the 13.5 MB by a crude match. The .json files are only needed for `--compare <label>`.
- Suggested: delete log-*.txt and the uncited sweeps (or move them to reports/archive/). Keep the roughly 21 cited .md/.json pairs and the baseline you compare against. Add a one-line rule: "reports/ is scratch; a result that matters is copied into a history file."
- Other large generated files: public/maps near_east.chmap 2.6 MB, mesopotamia.chmap 0.94 MB, committed on purpose (3.4 MB total). tools/data/raw is ignored. Nothing else large; the tracked tree is about 4.8 MB.

### 6. Process overhead (CLAUDE.md end-of-session checklist)
Checklist: tests/typecheck; STATUS; ROADMAP; decisions.md; a new dated history file; tell Jack the decisions. Plus, per change, a switch, ABLATIONS row, overlay, validation target, "Revised" note in core-rules, retire switches with a dated note, and docs.test.ts guards.
Valuable: test/typecheck, determinism and statehash pins, decisions.md (what was tried and rejected is the only thing code cannot show), the "tell Jack decisions and the run command", the "push only when asked" and "ask before changing a spec equation" rules, and "retire decided switches".
Ceremony: STATUS and ROADMAP both hold a current-numbers copy; the "Revised" note in core-rules duplicates decisions.md; a new history file for every session (16 already, one 28 KB); the "detailed tables and narrative" rule when reports/ already has them; the design doc plus the "As built" plus decisions plus history plus core-rules for one change (5 places). docs.test.ts enforces link integrity and the index, which is cheap and fine, but not that facts agree.
Lighter process:
1. Single source of numbers: only STATUS (a table) holds current metrics; everything else links to it. Delete the ROADMAP Validation table and the headline numbers in ROADMAP Done and core-rules.
2. One log: decisions.md (date, who, why, rejected) per decision. Add a history file only when a session produced tables worth keeping (and copy them from reports/ then).
3. core-rules.md describes the current rule only; the "Revised" note is one line pointing to the decisions.md row.
4. When a design is built, replace the design doc with its "As built" (git has the original).
5. Make the ablation list, defaults and switches self-documenting: ABLATIONS in batch.ts and paramTable.ts are the truth; the docs say "see X" instead of copying names and defaults.
6. Optional guards in docs.test.ts: fail if a backticked identifier in docs/ (outside history/) is not in sim/ or scripts/ (this audit's script found 15 in about 20 lines of shell), and raise the STATUS size cap in bytes rather than lines.

## Smaller notes
- The Egypt/phase-3 "Not achieved" paragraph and Egypt-reach hypothesis appear in STATUS, ROADMAP (open questions and gap 3), pastoralists-design and decisions; one place would do.
- docs/map-cleanup-notes.md (6 KB) is marked done Oct 22 and overlaps history/2026-10-22-map-cleanup.md (13 KB); candidate for merge into history.
- Spec file paths cited in docs all exist except paint.json above. All function names in backticks with () exist.

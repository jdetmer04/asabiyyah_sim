# Roadmap

The to-do list. Current numbers: [STATUS.md](STATUS.md). Why values are what they are: [decisions.md](decisions.md). The old roadmap (observed-gaps table, long Done list, validation table) is [history/2026-10-22-roadmap-before-diet.md](history/2026-10-22-roadmap-before-diet.md).

## What we're building

An **ancient-world history sim**: zero-player, on real terrain, where states, cities, borders and collapses come out of a few general mechanisms. Two goals that don't compete:

1. **Plausible history.** Runs resemble the Bronze Age Near East in *pattern*, across many seeds: city-states before territorial states, Egypt unifying more easily than Sumer, empires rising and breaking, highlands and marshes resisting. Not dates or events.
2. **Watchable history.** Like a Paradox game in observer mode. Names, chronicles and city identities make it readable; the story layer only *reads* the mechanisms, it never steers them.

## Next up

Phases 0–3, the map cleanup and the Oct 22 audit's safe items are done. Jack's direction: keep the sim fast and simple, then proceed down the phases; a design doc goes to Jack before anything big.

0. Done (Dec 22): the insecurity and raid-payout bugs fixed and retuned ([decisions.md](decisions.md), "Pastoralists").
1. **Overlords and vassals** (Jack, Dec 22: first; then trade, Phase 4; city biographies once there is more to tell). Done, on by default ([vassals-design.md](vassals-design.md)). Open: whether consolidation's 25% bar suits blocs.
1. **Read the knob screen** (`npm run screen -- --report`), then the full ablation; propose to Jack ~20–30 visible sliders, constants for the rest, and score fixes (stasis as a range, hegemonies and interregna instead of consolidation's 25% bar, Egypt without the race against the alluvium).
1. **Salt and fallow** (idea, Dec 22; needs Jack's OK and a design): irrigated land wears out where floods don't flush it. Then retry friendly marching (branch `army-rules`; Jack is interested).
1. **Walls that matter militarily** (Jack, Oct 22). Idea: a walled city raises the conquest bar for its catchment, not just its own cell; tune ω down first. Expect a big effect on consolidation and city-states. [decisions.md](decisions.md), "Constants and the Oct 22 audit".
2. **Takeovers that reach the cores.** Look at pasture on the alluvium (`pastureFarmShare`) and at the desert edge (`pastureRainMin`) before adding anything; Jack finds takeovers too rare. Judge with `--compare`.
3. **Audit leftovers** ([history/2026-10-22-audit.md](history/2026-10-22-audit.md)), small and optional: fold the map modes into variants (33 now, in five picker sections); ablate the `doubt` rows when a decision needs it (nothing decisive on Oct 22). Decided against: a kernel-window helper (the loop is pasted in 4 hot places; a callback form would cost speed for ~20 lines) and sharing sums between `RunRecorder.sample` and `computeStats` (the recorder is 0.6% of a run).
4. **Take stock** with Jack, then Phases 4–7.

Unscheduled (pick up when a phase touches them):

- **Gap 9: states radiate evenly** in open terrain (Jack's main concern). Check whether Phase 3 curbed it, then Phase 4 or 6, before adding a rule.
- **Civilization everywhere at once** and the 6× start-up boom ([urbanization-design.md](urbanization-design.md)): step A (map layers) done Oct 29, on by default; steps B (spin-up) and C (canals) built, both off: each breaks the cores' politics (Egypt, city-states first); year 0 moved to 3750 BCE and land pressure and a reach ramp built Oct 31 (off); with canals they give city-states first without the spike. Five-step plan approved Nov 1 ([design](urbanization-design.md), "The plan from here"): food haul on and the founding pool on its own scale; land pressure and city memory with spillover adopted Nov 1, ramp retired: no clock, Egypt 6/24. Memory delay adopted Nov 1: Anatolia and the Levant partly online, Egypt 9/24 (4/24 after the Dec 22 fixes). Raid walls built (off): works, but brief. Kura plain: accepted as a scope limit (design, "The Kura plain, read from the Bronze Age"); canals delay it but cost City-states first (16/24). Next: why the alluvium unifies so early (Egypt ties it), then canals, land pressure on power, Reba et al.
- **Delta marsh and Egypt.** The marsh refuge cost in the delta holds Egypt back, and the sim unifies the delta first (history went south to north). [history/2026-10-20-phase0-ablation.md](history/2026-10-20-phase0-ablation.md).
- **Zagros and Taurus crest rain** (map, small): sourced crest stations would fix the Zabs, Karun and Seyhan flows.
- **Egypt exit test:** after Phases 1–3 settle (decision 3, Oct 19).

## Open questions for Jack

- **Urbanization** still has no bar.
- **An earlier start, c. 4000–4500 BCE** (to model the birth of urban life): adds ≥ 50% run time and needs a Rule 1 where farming spreads. After the speed and parameter work.
- **Cities-design leftovers marked (Q):** do walls slow migration; should urban people add to power (tested Dec 22: a stiller map, rejected; decisions.md, "Cities"); should founding at a ruin also need S > θ. Built with the proposed defaults.
- **Overlay rule relaxed** to "overlay or inspector line" (Oct 22, my choice): confirm.
- **Takeovers on every 2nd pass** would save ~4% but cut them 16%; left on every pass.

## Rules for adding a mechanism

Every mechanism must:

- **name the historical hypothesis** it represents (Ibn Khaldun and Turchin on asabiyya; Carneiro on circumscription; Rowton on dimorphic society; and so on), with sources in core-rules.md;
- be **general**, never about one place: no rule mentions Egypt or the Nile; places differ only through data (terrain, rivers, wind, rain, seeds);
- ship with an **overlay or inspector line** before it influences anything;
- move at least one **validation target** or measure, judged with `--compare` and confirmed on held-out seeds;
- state its **run-time cost** (% of a run, from the profile) and earn it: above ~10% it needs a clear effect on a target, or a slower cadence (every Nth field pass; raids run every 2nd). The Near East run is 70 years/s; keep it near there;
- be **switchable off while under test**, with a row in `ABLATIONS`; once decided, retire the switch and old code path (decisions.md keeps the record). Map data (marsh, oases, playas, wind) are "givens", ablated only with `--givens`.

Not allowed: mechanisms that exist to force an outcome (a bonus for "Egypt" polities, a rule that unifies a named region). If a historical pattern doesn't emerge, that's a finding to record, not a number to tune toward.

## Phases still to do

### Phase 4: Trade and centrality

- Mesopotamia had no metal, timber or good stone. Long-distance exchange (the Uruk "colonies"; Dilmun and Meluhha by sea) shaped where cities grew and why states cared about distant places.
- First step: market potential, a gravity measure of how many people a cell can reach cheaply. A second source of city growth besides being a capital (confluences, crossings, gateways). Mind the cost: it is another kernel over the grid.
- Later: coastal and sea travel. Revisit the slow exit for townsfolk (the removed `townLeaveYears`; [history/2026-10-21-phase2-step3-devastation.md](history/2026-10-21-phase2-step3-devastation.md)).
- Candidates from Phase 2 (shocks-design.md, section 14): epidemics along connections (Mursili II's plague prayers), grain relief between states (Merneptah's grain to Hatti), deportation of conquered people (Hittite NAM.RA).

### Phase 5: Climate events and the Bronze Age collapse (data, not rules)

- The 4.2-kiloyear aridification (often linked to Akkad's fall) and failed Nile floods (First Intermediate Period) as time-varying rainfall and flow inputs from palaeoclimate reconstructions; the sim's response is the test.
- The **Late Bronze Age collapse** (c. 1200–1150 BCE, year ~1,800) is the horizon: simulate up to it, then the collapse, then its aftermath, before the Iron Age. Candidate inputs: the 3.2-kiloyear drought plus the outsider and trade mechanisms of Phases 3–4.
- The data goes into Phase 2's climate input: rain multipliers per lattice node and flow multipliers per inflow (shocks-design.md, sections 6.1 and 14).

### Phase 6: Technology spreading

Writing and administration lengthen λ and spread through connected population; bronze, then chariots (c. 1700 BCE), with cultural and military effects (Turchin et al. 2013).

### Phase 7: Story layer (alongside the above, never steering it)

- Done (Oct 23, ahead of order): place and polity names from year-0 culture, dynasty ordinals, size titles (`ui/names.ts`).
- Done (Oct 23): city name labels; leaderboards and records (`ui/leaderboard.ts`, sampled every 5 years in the worker).
- Done (Oct 23): the chronicle (`ui/chronicle.ts`): regional kingship and unity over culture regions, first titles, obituaries, big sacks, revolts and takeovers; the default view of the event log.
- Done (Oct 23): the place panel (`ui/story.ts`), a plain-English reading of a cell; the explain panel is collapsed under it. Culture-region map mode; parameter groups and plots collapsed by default.
- Done (Oct 23): firsts in the chronicle, a Kings tab (per-region king lists), "History of X" (a state's events), an app smoke test (`ui/app.test.ts`).
- Next (Jack, Oct 23): simple diplomacy with tributary states, shown in shades of the overlord's colour: done Dec 22; named wars can now follow. Maybe a per-region hegemon ribbon. Declined: auto-pause, lineage colours (decisions.md, "Story layer").
- Later: a per-polity chronicle from lineage, events and city captures.
- Later: an LLM-written chronicle over the chronicle and event log; save and load runs and shareable links; a ~5000 BCE start with settlement spreading from Eridu and Abydos.

## Targets and guards

Patterns across seeds, checked on held-out seeds 13–36 over 2,750 years (scored from 3000 BCE); a target holds when its median score is ≥ 1. Current values: [STATUS.md](STATUS.md). The bars:

- **Targets** (spec): alluvial concentration, city-states before territorial states, consolidation then fragmentation, rivers as frontiers, Egypt unifies easily (judged by seeds passing), population swing (median tile's largest fall ≥ 25%; Adams' surveys, broadly).
- **Guards:** state lifetimes (median 150–450 y), collapse synchrony (≤ 1.5× chance), alluvial density (≥ 0.6 of carrying capacity from year 500), stasis (≥ 13% of 25-year windows, polities of 3+ cells), highland resistance (a sanity check at its cap, not reported).
- Done (Oct 24): the transient check (`scripts/transient.ts`, [history/2026-10-24-transient-check.md](history/2026-10-24-transient-check.md)): city-states first and Egypt lean on the start-up transient, the rest hold in steady state; a spin-up would need ~2,000 years and a stationary form of those two targets.
- **Urbanization:** measured (rank-size slope, largest city, alluvium vs Egypt), no bar. Reba et al. 2016 (city populations over 6,000 years) is the main source; Seshat is a later option (its CC BY-NC-SA licence would carry over).

## Decisions (Oct 19)

1. Run length: simulate up to the Late Bronze Age collapse, then the collapse, then the aftermath (Phase 5); targets are judged on the Bronze Age span.
2. Default map: the Near East, with the map switcher.
3. Egypt exit test: wait until Phases 1–3 settle.

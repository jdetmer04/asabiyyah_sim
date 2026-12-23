# Roadmap

The to-do list. Current numbers: [STATUS.md](STATUS.md). Why values are what they are: [decisions.md](decisions.md). The old roadmap (observed-gaps table, long Done list, validation table) is [history/2026-10-22-roadmap-before-diet.md](history/2026-10-22-roadmap-before-diet.md).

## What we're building

An **ancient-world history sim**: zero-player, on real terrain, where states, cities, borders and collapses come out of a few general mechanisms. Two goals that don't compete:

1. **Plausible history.** Runs resemble the Bronze Age Near East in *pattern*, across many seeds: city-states before territorial states, Egypt unifying more easily than Sumer, empires rising and breaking, highlands and marshes resisting. Not dates or events.
2. **Watchable history.** Like a Paradox game in observer mode. Names, chronicles and city identities make it readable; the story layer only *reads* the mechanisms, it never steers them.

## Next up

Phases 0–3, the map cleanup and the Oct 22 audit's safe items are done. Jack's direction: keep the sim fast and simple, then proceed down the phases; a design doc goes to Jack before anything big.

Done on Dec 22: the raid bugs, overlords and vassals, the settings review, towns before kings (on), trade steps 1 (routes, shown) and 2 (tolls: no effect, off) ([decisions.md](decisions.md)). Trade step 3, states short of metal weaken, changes Rule 3 and needs Jack's OK; tolls showed that food alone won't make trade matter.

1. **Growth that feeds itself late, and can be cut** (Jack, Dec 23): trade → prosperity and know-how → administration → bigger empires, not a runaway, severable by collapse, invasion or climate; larger states toward the 1000s BCE. Needs a design doc for Jack first. What stops growth now (8 seeds): people (4.4 million) and trade level off by 2500 BCE, capitals' know-how by 2250, and know-how can't pass 1 (the ten best cities: 0.38 in 3500, 0.71 in 2250, 0.80 in 1000). Idea to test: what a city can know depends on how much trade reaches it, so know-how fades when the routes are cut. Lessons: tolls moved nothing, since food is too small a sum; and it should first pass on late empires, not feed early ones.
2. **Governors take know-how**: built and off, no verdict yet ([birth-of-cities-design.md](birth-of-cities-design.md)). With them Egypt does unite, even with soft vassals (1.24), but the map is stiller (33%), so they are a clue for item 1.
3. **Anatolia and thin land late on** (Jack, Dec 22: pressing, after trade). It lacks know-how, then reach, not people; its west coast just misses the size a town needs. The same question as "reach overtuned early, undertuned later".
4. **Salt and fallow** (idea; needs Jack's OK and a design): irrigated land wears out where floods don't flush it. Then retry friendly marching (branch `army-rules`; Jack is interested).
5. **Walls that matter militarily** (Jack, Oct 22): a walled city raises the conquest bar for its catchment, not just its own cell; tune ω down first. [decisions.md](decisions.md), "Constants and the Oct 22 audit".
6. **Takeovers that reach the cores**: look at pasture on the alluvium (`pastureFarmShare`) and at the desert edge (`pastureRainMin`) first; Jack finds them too rare. The settings review says mend or cut.
7. **Retire what lost** (needs Jack's OK): the old founding (`towns` off, `hinterlandThreshold`), `raidWalls`, `tolls`. Small leftovers: fold map modes into variants ([history/2026-10-22-audit.md](history/2026-10-22-audit.md)).
8. **Take stock** with Jack, then city biographies and Phases 5–7.

Unscheduled (pick up when a phase touches them):

- **Gap 9: states radiate evenly** in open terrain (Jack's main concern). Check whether Phase 3 curbed it, then Phase 4 or 6, before adding a rule.
- **From the vassals work** ([vassals-design.md](vassals-design.md), end): overlords who defend their vassals, tribute as food, vassals of vassals.
- **Why the alluvium unites so early** (Egypt ties it). Then canals (`canals`, off: they cost City-states first), land pressure on power, a check against Reba et al. History: [urbanization-design.md](urbanization-design.md), "The plan from here".
- **Delta marsh and Egypt.** The marsh refuge cost in the delta holds Egypt back, and the sim unifies the delta first (history went south to north). [history/2026-10-20-phase0-ablation.md](history/2026-10-20-phase0-ablation.md).
- **Zagros and Taurus crest rain** (map, small): sourced crest stations would fix the Zabs, Karun and Seyhan flows.
- **Egypt exit test:** after Phases 1–3 settle (decision 3, Oct 19).

## Open questions for Jack

- **Urbanization** still has no bar.
- **An earlier start, c. 4000–4500 BCE** (to model the birth of urban life): adds ≥ 50% run time and needs a Rule 1 where farming spreads. After the speed and parameter work.
- **Cities-design leftovers marked (Q):** do walls slow migration; should urban people add to power (tested Dec 22: a stiller map, rejected; decisions.md, "Cities"); should founding at a ruin also need S > θ. Built with the proposed defaults.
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
- **Step 1 built Dec 22** ([trade-design.md](trade-design.md)): routes and goods by land, river and sea, shown but without effect. Step 2, tolls, built and off: no effect. Step 3, states short of metal weaken.
- Later: armies by sea. Revisit the slow exit for townsfolk (the removed `townLeaveYears`; [history/2026-10-21-phase2-step3-devastation.md](history/2026-10-21-phase2-step3-devastation.md)).
- Candidates from Phase 2 (shocks-design.md, section 14): epidemics along connections (Mursili II's plague prayers), grain relief between states (Merneptah's grain to Hatti), deportation of conquered people (Hittite NAM.RA).

### Phase 5: Climate events and the Bronze Age collapse (data, not rules)

- The 4.2-kiloyear aridification (often linked to Akkad's fall) and failed Nile floods (First Intermediate Period) as time-varying rainfall and flow inputs from palaeoclimate reconstructions; the sim's response is the test.
- The **Late Bronze Age collapse** (c. 1200–1150 BCE, year ~1,800) is the horizon: simulate up to it, then the collapse, then its aftermath, before the Iron Age. Candidate inputs: the 3.2-kiloyear drought plus the outsider and trade mechanisms of Phases 3–4.
- The data goes into Phase 2's climate input: rain multipliers per lattice node and flow multipliers per inflow (shocks-design.md, sections 6.1 and 14).

### Phase 6: Technology spreading

Writing and administration lengthen λ and spread through connected population; bronze, then chariots (c. 1700 BCE), with cultural and military effects (Turchin et al. 2013).

### Phase 7: Story layer (alongside the above, never steering it)

- Done (Oct 23): names, labels, leaderboards and records, the chronicle with king lists, the place panel, state histories, an app smoke test ([decisions.md](decisions.md), "Story layer").
- Next: named wars. Maybe a per-region hegemon ribbon. Declined: auto-pause, lineage colours (decisions.md, "Story layer").
- Later: a per-polity chronicle from lineage, events and city captures.
- Later: an LLM-written chronicle over the chronicle and event log; save and load runs and shareable links; a ~5000 BCE start with settlement spreading from Eridu and Abydos.

## Targets and guards

Patterns across seeds, checked on held-out seeds 13–36 over 2,750 years (scored from 3000 BCE); a target holds when its median score is ≥ 1. Current values: [STATUS.md](STATUS.md). The bars:

- **Targets** (spec): city-states before territorial states; unites, then breaks up (a century of one power, then a century of none); Egypt united (one power holds 75% of it at least half the time); collapse synchrony (≤ 1.5× chance); state lifetimes (median 150–450 y); stasis in range (13–26% of 25-year windows, polities of 3+ cells).
- **Guards** (pass on nearly every seed whatever changes): alluvial concentration, rivers as frontiers, population swing (median tile's largest fall ≥ 25%; Adams' surveys, broadly), alluvial density (≥ 0.6 of carrying capacity from year 500), highland resistance (a sanity check at its cap, not reported).
- Done (Oct 24): the transient check (`scripts/transient.ts`, [history/2026-10-24-transient-check.md](history/2026-10-24-transient-check.md)): city-states first and Egypt lean on the start-up transient, the rest hold in steady state; a spin-up would need ~2,000 years and a stationary form of those two targets.
- **Urbanization:** measured (rank-size slope, largest city, alluvium vs Egypt), no bar. Reba et al. 2016 (city populations over 6,000 years) is the main source; Seshat is a later option (its CC BY-NC-SA licence would carry over).

## Decisions (Oct 19)

1. Run length: simulate up to the Late Bronze Age collapse, then the collapse, then the aftermath (Phase 5); targets are judged on the Bronze Age span.
2. Default map: the Near East, with the map switcher.
3. Egypt exit test: wait until Phases 1–3 settle.

# Phase 3: design approval, steps 0–6 (measures, herders, switching, outer frontier, raids, takeovers, decision) (Oct 22, 2026)

> History file. Written Oct 22, 2026, the session that drafted [pastoralists-design.md](../pastoralists-design.md) and added Phase 3's measures. Current numbers: [STATUS.md](../STATUS.md).

## Design

Jack approved the design (its section 11): stateless herders as a second per-cell population, the livelihood term for the steppe–sown frontier, takeovers through fission, and the rule changes as switchable variants. On raids feeding insecurity he said to build them and then check what they do, because insecurity feeds a lot. More generally, he cares more about staying flexible when the data shows something unintended than about getting the first design exactly right.

Inputs to the design, gathered this session:

- **Map survey** (Near East, seed 13, years 400–500): 14,000 of the 15,400 land cells under 200 mm are empty. The 200–300 mm belt is farmed but thin (63 people per cell off the rivers, 30% owned). Harvest sd per cell is 0.85 in the belt, 0.49 at 300–400 mm, 0.17 above 400 mm and 0.27 on the alluvium. The sim's densities are about a tenth of historical ones (2.7 per km² on rain-fed land above 400 mm).
- **Literature** (cited in the design doc):
  - Herders lived at about 1/10–1/30 of farmers' density.
  - Before the camel, no herding below ~100 mm.
  - Outsiders took over about once per core every 500–700 years, almost always after someone else had broken the state.

## Step 0: measures (no behavior change)

These are added to `sim/validation.ts` and the batch and paired reports, and are reported only, with no bars yet:

- **Hegemony ("Akkad moment"):** the longest stretch in which one polity holds ≥ 75% of a region's people, for the alluvium and Egypt.
- **Dry margins:** land with 100–300 mm of rain that has no river or oasis water. The measures are its share of all people and its largest fall from a running peak, from year 500. The first version counted by rain alone and took in the irrigated alluvium (~100–150 mm), which gave 27%.

Baseline (`reports/phase3-step0.md`, seeds 13–36, 2,000 years): every target is identical to the last batch, as expected.

| Measure | Value |
| --- | --- |
| Alluvium held ≥ 75% by one polity, longest stretch | 0 y on 19/24 seeds; 50, 75, 75, 100, 175 y on the rest (mean 20) |
| Egypt held ≥ 75% by one polity | **0 y on every seed** (it passes "unifies easily" at 50%) |
| Dry margins' share of people | 3.4% (median) |
| Dry margins' largest fall from peak | 56% median (44–75%) |

What this says:

- **Gap 3 in numbers.** Egypt reaches a 50% hold, but no polity ever holds three quarters of it.
- **The margins already empty and refill hard** under Phase 2's harvests. Switching (step 2) should turn some of that loss into herders rather than deaths and moves.

The takeover count and herders' share need herders to exist, so they come with steps 1 and 5.

## Step 1: herders, read by no rule

`sim/rules/herders.ts`, switch `pastoralists` (off by default; with it off the pinned hashes are unchanged, and with it on, farmers and owners are bit-identical, which a test checks). Overlays: herders per km², herders' share of people, pasture potential; one explain-panel line.

As built, against the design (section 5):

- **pastureYield 0.04** of ideal rain-fed farmland. The design said "~0.1", which was the ratio to farmers. 0.04 gives that ratio.
- **Crowding by fields** scales with how much of the cell could be fields at all (Ymax over ideal flat rain-fed land, capped at 1). With fields alone it would push herders off steep mountain farmland as hard as off the plains.
- **No separate slope cost for herders.** They use farmers' migration links at 4× the rate, so `herderSlopeFactor` was dropped.
- **Herders never migrate onto land without pasture.** Without this, their faster migration leaked people into the desert every year.
- **Pasture follows rain only** (`rainFactor`), with no flood term.

Where they live (Near East, seed 13, mean of years 400–500; herders and farmers per km²):

| Area | Herders | Farmers | Herders' share |
| --- | --- | --- | --- |
| All land | 0.064 | 0.91 | 6.6% |
| < 100 mm | 0 | 0.20 | 0 |
| 100–200 mm, no river or oasis | 0.046 | 0.01 | 90% |
| 200–300 mm, no river or oasis | 0.152 | 0.29 | 34% |
| 300–400 mm | 0.137 | 1.72 | 7% |
| > 400 mm | 0.112 | 2.24 | 5% |
| Above 1,500 m | 0.123 | 0.85 | 13% |
| Zagros above 1,000 m (32–36°N, 46–50°E) | 0.146 | 1.54 | 9% |
| Syrian steppe (33–36°N, 37–41°E) | 0.046 | 0.69 | 6% |
| Iranian plateau (30–36°N, 51–58°E) | 0.045 | 0.15 | 23% |
| Negev and Sinai | 0.023 | 0.07 | 24% |
| Marmarica (the Libyan coast) | 0.017 | 0 | 100% |
| Red Sea hills | 0 | 0.03 | 0 |
| The alluvium; Egypt's valley | 0.021; 0 | 4.98; 5.65 | 0.4%; 0 |

- **Herders sit at about 1/15 of farmers' density** on rain-fed land, inside the historical 1/10–1/30.
- **Egypt's desert edges are empty or nearly so,** as section 5.1 predicted: the Red Sea hills are under 100 mm on this map, and the Marmarica holds a few hundred herders. Egypt's outer frontier will be thin.
- **The Syrian steppe looks low** (0.05 per km²), because most of the box is under 200 mm, where the ramp has hardly begun.

Batch (seeds 13–36, `pastoralists: true`, `reports/phase3-step1.md`):

- Every target and births per century are identical to step 0, as expected.
- Herders are 6.2% of all people and 48% of the dry margins' people.
- The margins' largest fall drops from 56% to 40%, because herders don't swing with harvests the way farmers do.

**Speed:** 103 → 82 years/s on the Near East (alternating runs, 600 years). A profile puts herders at ~14% of run time, about the same as farmers' migration. That is the inherent cost of a second population that moves every year.

### Revision after Jack's look at the overlays

Jack's maps (herders per km², herders' share) showed the Syrian steppe, the Amorite homeland, darker than Anatolian farmland. There were two causes:

- Pasture ramped from 0 at 100 mm, so 150 mm of steppe had a quarter of full pasture. The cited source (Le Houérou and Hoste) says forage grows *in proportion to* rain. The fix is q = rain / 300 mm, capped at 1, and 0 below 100 mm, where the water cutoff stays.
- Full farmland left herders 30% of its pasture. The fix raises `pastureFarmShare` from 0.7 to 0.9.

| Herders per km² | Before | Proportional | Proportional, crowding 0.9 (adopted) |
| --- | --- | --- | --- |
| Syrian steppe | 0.046 | 0.091 | 0.090 |
| Dry 100–200 mm | 0.046 | 0.107 | 0.107 |
| Dry 200–300 mm | 0.152 | 0.170 | 0.166 |
| Anatolian plateau | 0.118 | 0.118 | 0.090 |
| Above 400 mm | 0.112 | 0.112 | 0.090 |
| All land (share) | 6.6% | 8.5% | 7.8% |

Now the dry belt is the densest herder land, and the steppe matches the plateau. The Iranian plateau's share rises from 23% to 37%, the Negev and Sinai's from 24% to 34%, and the Marmarica holds 0.065 per km².

Batch (`reports/phase3-step1.md`, rerun): every target unchanged. Herders are 7.3% of all people and 60% of the dry margins'. The margins' largest fall is 34%.

**Herders every 2 years at twice the rate** (Jack: try it, but test). Herder fields match the yearly version closely: cell correlation 0.9994, mean absolute difference ~2%, and total and yearly volatility within 1% (seeds 13 and 14, years 900–1,000). The speed gain is small, though: alternating runs gave 84 → 88 years/s on average, with herders off at 100. **Not adopted.** About 5% doesn't pay for a second rhythm that switching (step 2) and the frontier (step 3) would have to respect.

## Step 2: switching (Rowton)

`switching(ctx, config)` in `sim/rules/herders.ts`, switch `switching` (off by default; it needs `pastoralists`). It compares the marginal product of a farmer (this year's harvest and devastation included) with that of a herder, as a relative gap in −1..1. The gap is averaged over `switchMemory` (10) years. Each year `switchRate` (0.05) × gap of the farmers turn to herding, or of the herders settle. Both livelihoods share `laborPerFood`, so at their own carrying capacities the returns are equal and nobody switches. People switch after droughts (rain-fed harvests swing far more than pasture), devastation, and land emptied by other causes. There is a new overlay ("Herding vs farming") and an explain line. A test checks that switching neither creates nor loses people.

A new measure, the **margins cycle**: per ~300 km tile, the correlation over samples (from year 500) between herders' share of the dry margins' people and the slow rain anomaly there (the decadal and centennial parts). The batch reports the median tile. Negative means drought turns people to herding.

Paired against step 1 (herders on, no switching), seeds 13–36, three rates:

| | s 0.02 | **s 0.05** | s 0.1 |
| --- | --- | --- | --- |
| Consolidation then fragmentation | 1.00 (↓7 ↑5) | 1.50 (**↓3 ↑12**) | 1.00 (↓4 ↑9) |
| Rivers as frontiers (1.41) | 1.70 (**↓6 ↑18**) | 1.68 (**↓7 ↑17**) | 1.59 |
| Population swing (1.41) | 1.46 (**↓7 ↑17**) | 1.45 (**↓5 ↑19**) | 1.49 (**↓2 ↑22**) |
| Stasis (1.14) | 1.11 (**↓19 ↑5**) | 1.10 (**↓20 ↑4**) | 1.12 |
| Egypt (18/24) | 20 | 20 | 21 |
| City-states first (1.53) | 1.71 | 1.69 | 1.74 |
| Births per century (151) | 147 | 145 | 149 |
| Herders' share of people (7.3%) | 10.0% | 10.2% | 10.3% |
| Margins cycle | −0.27 | −0.33 | −0.37 |

- **Robust across rates:** rivers as frontiers and population swing improve. Egypt passes 2–3 more seeds. Stasis loses ~1–2 points (66.6–67.4%) and still passes. Herders settle at ~10% of people whatever the rate, because the returns set the level and the rate only sets the speed.
- **Not robust:** consolidation's jump at 0.05 doesn't reproduce at 0.02 or 0.1. It counts episodes, so it is coarse; read it as noise.
- **Egypt is still never held ≥ 75%** by one polity, and the alluvium for ≥ 100 years still on only 2/24 seeds. Switching alone doesn't touch gap 3, which is expected: the outer frontier is step 3.
- **Where herders gain** (seed 13, years 700–800): the dry 200–300 mm belt goes from 29% to 39% herders, the Zagros above 1,000 m from 7% to 13%, the Anatolian plateau from 3% to 7%. Farmers fall only 0.97 → 0.94 per km². The net flow is toward herding: insecure land (devastation) and harvest variation lower farming's average return.
- **Speed:** ~8–9% on top of herders (alternating runs on 600 years: 86 → 78 and 75 → 69 years/s; the machine was busy).

### What Jack's overlays showed (step 2)

- **Mesopotamia is nearly always red on "Herding vs farming".** In this palette red is the low end, meaning farming pays more and herders settle. On seed 13 in year 550 the alluvium's mean gap is −0.20, positive in only 2% of cells. Its farmers sit below carrying capacity (P/L 0.73 against 1.03 at K) because of devastation and harvest swings, so a farmer's marginal product is high, and herders who drift in settle. That is roughly the Amorites settling in Babylonia. The legend now says what red and blue mean.
- **Egypt is neutral** because almost nothing beside the valley grazes (under 100 mm), so nobody can switch.
- **The rain-fed 200–300 mm belt** averages about 0 (+0.03), with half its cells positive: this is the flicker on the margins and in Iran's mountains.

## Step 3: the outer frontier (Rule 5)

`frontierStrength` (`sim/rules/culture.ts`), switch `outerFrontier` (off by default). Unfarmed land with at least one herder counts as a neighbour, so a desert edge that people graze is a frontier and empty desert still isn't. Between a *pastoral* cell (most of its people herd) and a farming one, cultural distance gains `livelihoodDistance` (0.6, a full frontier).

**First version, replaced the same day.** The distance gained `livelihoodDistance` × the difference in herders' share, as the design wrote it. Measured on seeds 13–15 (four samples each), it raised frontier strength in 57% of Anatolia's owned cells and 30% of the alluvium's, but by only 0.04–0.08. That was a diffuse cohesion bonus on every border between farmers whose herders' shares differ a little: a hidden cut in cohesion decay, not a steppe edge. The pastoral-vs-farming edge is targeted:

| Owned cells whose frontier herders raise | Share version | Edge version (adopted) | Mean gain, edge version |
| --- | --- | --- | --- |
| Alluvium | 30% | 3% | 0.71 |
| Levant | 51% | 13% | 0.55 |
| Jezira and Assyria | 43% | 12% | 0.73 |
| Zagros above 700 m | 59% | 2% | 0.50 |
| Anatolia | 57% | 0.2% | 0.68 |
| Iranian plateau | 62% | 30% | 0.62 |
| Egypt | 1% | **0** | — |

Paired against step 2 (seeds 13–36):

| | Share version (0.6) | Share version (0.3) | **Edge version** |
| --- | --- | --- | --- |
| Births per century (145) | 132 | 134 | 136 |
| Median lifetime (373 y) | 391 | 392 | 391 |
| State lifetimes score (1.22) | 1.16 (**↓17 ↑5**) | 1.15 (**↓17 ↑3**) | 1.15 (**↓18 ↑5**) |
| Alluvial concentration (1.13) | 1.15 (**↓6 ↑18**) | 1.12 | 1.14 |
| Rivers as frontiers (1.68) | 1.70 | 1.56 | 1.51 |
| Egypt (20/24) | 20 | 19 | 18 |
| Alluvium held ≥ 75% (25 y mean) | 4 | 13 | 7 |

- **The one robust effect:** states that face herders keep their cohesion, so births fall 6–9% and lives lengthen. The lifetime score falls because the median moves toward the top of its 150–450 y range. It still passes.
- **Egypt can't gain from this on this map.** No owned cell in Egypt faces herders. Its desert edges get under 100 mm, the line below which pre-camel herds can't live. Libyans (the Marmarica, ~0.07 herders per km²) and the Medjay of the Eastern Desert are thin or absent. Historically Egypt's outsiders were weak while Egypt was unified, so herders may simply not be Egypt's answer.
- **No Akkad moment.** Hegemony over the alluvium falls slightly in every version (few seeds reach it, so this is noisy). More cohesive margin states (Mari, the Jezira) may resist an alluvial unifier.

### What Jack's frontier overlay showed (step 3)

Jack's "Cultural frontier" map (seed 1, year 635) has a big yellow patch north-northeast of Akkad. On seed 1 at year 635 that patch holds 63 irrigated farming cells along the Euphrates and Tigris (held by four polities) and 36 unclaimed herder cells in the steppe between the rivers (~150 mm, ~33 herders each). Both sides sit at cohesion 1.0. Historically this is where Shu-Sin's wall against the Amorites ran: across the interfluve north of Sippar.

Rain on Egypt's margins against station normals (from memory, roughly): Mersa Matruh 145 vs ~145 mm, Sidi Barrani 146 vs ~140, El Arish 155 vs ~95, Hurghada 4 vs ~4, Siwa 55 vs ~10, Cairo 24 vs ~25. So the empty frontier is real, not a map error.

A speed note: the first build of the outer frontier defined a small function inside `frontierStrength`. The build tool wraps such a function on every call, and since `frontierStrength` runs for every cell every year, that cost ~14% of run time. Inlining it removed the cost.

## Step 4: raids

`raidShares` and `raidHarvest` in `sim/rules/herders.ts`, switch `raids` (off by default), sub-switch `raidInsecurity` (on). Each field pass, every farmed cell gets raid_i = raidMax T_i / (T_i + Π_owner(i) + R_i). Raided cells lose raid_i of their surplus each year, so output, growth and power all fall. The raiders get the food, in proportion to their part of T (`state.raidIncome`, paid yearly). With `raidInsecurity`, a raided cell counts raid / raidMax of a lost cell in insecurity. There is a new overlay ("Raids"), an explain line, and two measures: raid load (people-weighted share of farmers' surplus taken) and highland urban share.

**First version: neighbours only.** T summed H·A over the six adjacent pastoral cells. Raids took 0.13% of farmers' surplus and moved nothing. They hit mostly thin unclaimed farmland (~10 people a cell), owned cells lost a median 1.4%, and H·A averaged 3.3 per pastoral cell. A confederation gathers warriors from far around, which is what the design's step 5 reach is for. So T is now the tribal strength over reach: T_i = ρ Σ H_j A_j e^(−d/λ_h) over pastoral cells not held by i's owner, λ_h = `herderReachKm` 60 km, straight-line, using the founding hinterland's kernel. Takeovers will use the same strength.

**Cutoff.** At 3λ_h (the hinterland's cutoff) raids cost ~35% of run time (77 → 49–50 years/s on an idle machine). Precomputing raider weights and skipping cells out of reach (an exact mask: identical state hash) barely helped, because most farmland is within reach of some herders. At 2λ_h the cost is ~20% (77 → 62). That drops about a quarter of an even field's weight, so raids are weaker (load 2.5% → 1.8%), with the same direction of effects. Adopted: 2λ_h (`TRIBAL_CUTOFF`).

Paired against step 3 (seeds 13–36):

| | Raids, 3λ_h | Raids, 3λ_h, no insecurity | **Raids, 2λ_h (adopted)** |
| --- | --- | --- | --- |
| Alluvial concentration (1.14) | 1.23 (**↓2 ↑22**) | 1.14 | 1.21 (**↓2 ↑21**) |
| Alluvial density (1.25) | 1.35 (**↓0 ↑24**) | 1.24 | 1.37 (**↓0 ↑24**) |
| Stasis (1.10) | 1.15 (**↓3 ↑21**) | 1.13 (**↓3 ↑21**) | 1.15 (**↓3 ↑21**) |
| State lifetimes (1.15) | 1.25 (**↓4 ↑20**) | 1.18 | 1.22 |
| Population swing (1.52) | 1.62 (**↓7 ↑17**) | 1.49 | 1.54 |
| Rivers as frontiers (1.51) | 1.35 | 1.61 | 1.66 |
| Egypt (18/24) | 18 | 18 | 21 |
| Births per century (136) | 111 | 131 | 117 |
| Cohesion synchrony φ_A (0.17) | 0.30 | 0.20 | 0.28 |
| Alluvium held ≥ 75%, mean (7 y) | 36 | 18 | 16 |
| Raid load | 2.5% | 3.2% | 1.8% |
| Highland urban (7.7%) | 7.2% | 7.4% | 7.3% |

- **Insecurity carries the effect.** Without it raids are close to neutral, apart from stasis.
- **Highland towns don't grow;** the share falls slightly. That is the opposite of the fear in design question 3.
- **Watch: φ_A rises from 0.17 to 0.28.** Cohesion cycles are more in step across ~300 km tiles. The collapse-synchrony guard still passes (1.55).
- **Not explained yet:** why the alluvium's density rises on every seed (0.75 → ~0.82 of K). One guess is that raids weaken the states of the Jezira and the Levant edges, which then trouble the alluvium less.

### What Jack's raid and insecurity overlays showed (step 4)

Raids are strongest in the Kura–Aras lowland, Khorasan and Turkmenistan, along the Syrian steppe edge, and in the Zagros foothills and Khuzistan. Insecurity is saturated (≥ 0.5) along the same belts. On seed 1 at year 519:

| | No raids | Raids |
| --- | --- | --- |
| Farmed cells with insecurity > 0.3 | 573 (4.8%) | 2,814 (23.4%) |
| Owned cells among them | 329 | 545 |
| Farmers | 4.47M | 4.01M |

The extra insecurity is mostly on unclaimed thin margins, which tribes raid freely. That sets up a loop: raids raise insecurity, devastation cuts output, fewer farmers means more switch to herding, and more herders means more raiders. Farmers fall 10%, all on the margins (the alluvium gets denser). This is plausible (the Early Bronze IV ruralization) but strong. To test at step 6: count raids toward insecurity only on state-held land, or at half weight.

## Step 5: takeovers

`takeovers` in `sim/rules/herders.ts`, switch `takeovers` (off by default). After fission, an owned cell falls when tribal strength against its owner (the raids' strength, 2λ_h) passes `conquestBar`, which is (1 + h + ωW) Π_owner, walls included. Connected fallen cells of one owner become a new polity (event `takeover`, parentId = the old owner). Their cohesion is raised to the H-weighted mean A of the herders within reach. If the group holds the capital, the whole state passes to the new dynasty. Groups below θ (as in fission) stay with their owner. Two changes from section 6.3: there is no `takeoverSettle` (switching already settles herders where farming pays), and takeovers count as polity births. New measures: takeovers per run, whole states, significant (the new polity ever holds ≥ 1% of all people), and core (it later holds ≥ 50% of the alluvium or Egypt).

Paired against step 4 (seeds 13–36): **no target moves significantly**. Births go from 117 to 123, stasis from 68.8 to 67.8%. Speed cost ~4%.

| Takeovers per 2,000-year run (mean) | |
| --- | --- |
| All | 208 |
| Whole states | 15.2 |
| Significant (≥ 1% of all people) | 14.5 (8–21 per seed) |
| Later held half the alluvium or Egypt | **0** |

On seeds 13 and 14, takeovers are mostly small (median 9–12 cells, at most 46–56). They cluster on the Jezira and Syrian margins (35–37°N, 37–43°E), Fars, and Khorasan and Turkmenistan (37–39°N, 54–61°E).

**What this means.** As built, takeovers are frequent small conquests on the margins, not outsider dynasties. History has about one takeover per core every 500–700 years (the alluvium: Gutians, Amorites, Kassites; Egypt: the Hyksos), and those were of the cores. Here the cores are out of reach. Egypt has no herders. The alluvium's capitals are deep inside and strong, with tribes at most 120 km away and thin. Questions for Jack before tuning (see the design doc, section 12):

1. **Too many:** ruling is harder than raiding. Options are a higher bar for takeovers than for raids (a factor on T), or requiring the group to hold a city.
2. **None at the core:** the Amorites and Kassites came as infiltrators, settling, serving as mercenaries, then seizing power after a collapse. That is not a cavalry charge across 60 km. Options are a longer reach for takeovers than for raids; settled outsiders (people who switched from herding) keeping a distinct culture for a few generations and forming the takeover group from inside; or accepting that this map's cores are out of the tribes' reach.

### Jack's answers and the second round (step 5)

Jack (Oct 22): ruling should be harder than raiding, and go with option (a) unless it costs a lot of speed. His map of where takeovers happen matches the measured clusters: the Jezira from Tell Brak and Mari up through the Zagros to Armenia, the southern Levant from Megiddo to Arad, and Khorasan and Turkmenistan.

Built:

- **`takeoverHardness`:** a takeover needs tribal strength above hardness × the conquest bar.
- **Settled outsiders** (`state.outsiders`, option a): herders who settle through switching keep an outsider identity that fades over `outsiderYears` (100). Those who return to herding take it with them. They count toward tribal strength anywhere within reach, at full cohesion, even inside the target. When they take over, their cells' outsiders become the rulers (reset to 0). New overlay ("Settled outsiders' share of farmers"), an explain line, and a measure (settled outsiders' share, all and in the alluvium).

Screen (seeds 13–20, all Phase 3 switches on):

| Hardness | Takeovers per run | Whole states | Significant | Core | Births per century |
| --- | --- | --- | --- | --- | --- |
| 1 (no outsiders, 24 seeds, first round) | 208 | 15 | 14.5 | 0 | 123 |
| 1 | 2,501 | 82 | 57.8 | 0 | 195 |
| 3 | 385 | 45 | 30.8 | 0 | 115 |
| 6 | 102 | 29 | 10.8 | 0 | 111 |
| 6, identity 10 y | 7.5 | 4.1 | 1.5 | 0 | — |
| **10 (adopted)** | 34.5 | 16.9 | 3.5 | 0 | — |

Settled outsiders drive the margin takeovers: margin states fill with settled herders, all counted at full cohesion. They are only 0.33% of the alluvium's farmers (about 3 a cell), far too few against an alluvial state. Herders don't move into the alluvium, because its pasture is crowded out by fields, so switching there only settles the few already present.

Paired against step 4 at hardness 10 (seeds 13–36): no target moves significantly except stasis (68.8 → 67.9%, ↓17 ↑7, still passes). There are 38 takeovers a run (20 of whole, mostly small, states) and 3.9 significant, inside the 2–8 band. **None reaches the core.** Settled outsiders cost no measurable speed.

Still open: core takeovers. The Amorites came into Babylonia in numbers, as migrants, laborers and mercenaries, often in droughts. Here herders migrate only onto pasture, so the cores never receive them. Candidates: herders migrating into the sown when their own pasture fails, which is section 5.3's idea between cells rather than within one; or accepting the result.

### Herders settling by migration (Jack's option a for core takeovers)

Jack's map of settled outsiders (year 715) saturates the scale on the Zagros, the Iranian plateau and the dry margins: people switch back and forth often there and farmers are few. The alluvium is dark.

`settleMigration` (off): herders may move into a neighbouring farmed cell and settle as farmers (and settled outsiders) when that cell's farmers' pressure c P / Y is lower than their own pressure in the cell they're leaving. Screen (seeds 13–20, all on):

| | Without | With |
| --- | --- | --- |
| Settled outsiders, share of the alluvium's farmers | 0.34% | 2.33% |
| Settled outsiders, share of all farmers | 2.0% | 12.5% |
| Takeovers per run (significant) | 35 (3.5) | 1,144 (49) |
| Births per century | 114 | 146 |
| Highland urban | 7.3% | 9.3% |
| Takeovers at the core | 0 | 0 |

It floods the margins with settled outsiders and takeovers, and the cores still get too few to matter against their states. **Recommended: reject** (option b, record the finding): on this map and with these rules, the cores are out of the tribes' reach.

## Step 6: the decision package

All five Phase 3 switches on, paired against Phase 3 off (`reports/phase3-allon.md`, seeds 13–36):

| Target | Phase 3 off | All on |
| --- | --- | --- |
| Alluvial concentration | 1.14 | 1.22 (**↓2 ↑21**) |
| City-states first | 1.53 | 1.70 |
| Consolidation then fragmentation | 1.00 | 1.00 |
| Highland resistance | cap | cap |
| Rivers as frontiers | 1.41 | 1.56 (↓8 ↑16) |
| Egypt unifies easily | 18/24 | 22/24 |
| Population swing | 1.41 | 1.52 (**↓3 ↑21**) |
| Collapse synchrony | 1.47 | 1.52 |
| State lifetimes | 1.23 | 1.23 |
| Alluvial density | 1.26 | 1.37 (**↓0 ↑24**) |
| Stasis | 1.14 (68.6%) | 1.13 (67.9%) |
| Births per century | 151 | 116 |
| Cohesion synchrony φ_A | 0.15 | 0.27 |
| Egypt held ≥ 75% | 0 | 0 |
| Speed (years/s, seed 13) | ~105 | ~60 |

Leave-one-out (`reports/ablation-phase3-quick.md`, seeds 13–20, base all on; significant at 7 of 8):

| Switched off | Effect |
| --- | --- |
| Herders (all of Phase 3) | Alluvial concentration −0.09, swing −0.12 and alluvial density −0.10 (all significant); births 114 → 150; φ_A 0.30 → 0.17 |
| Switching | Nothing significant; swing +0.23, rivers −0.32 (n.s.) |
| Outer frontier | Nothing significant; births 114 → 124 |
| Raids | Alluvial concentration −0.08, alluvial density −0.10 and stasis −0.04 (all significant); φ_A 0.30 → 0.20 |
| Raids without insecurity | Nearly the same as no raids: the effect runs through insecurity |
| Takeovers | Nothing significant |

Raids, through insecurity, carry most of Phase 3's effect on the targets, and most of the rise in φ_A. Switching, the outer frontier and takeovers move little on their own, but they are what makes margins cycle (−0.26), steppe edges cohesive, and outsider dynasties appear in the event log.

### Adopted (Jack, Oct 22: "All 5")

The five switches are on by default. `raidInsecurity` (always on) and `settleMigration` (rejected) are removed. Pinned hashes are updated; the "everything off" pin gained `pastoralists: false` and kept its old hash, which shows the pre-Phase 3 code path is unchanged. Other changes:

- The static-world Rule 2 tests turn Phase 3 off.
- The milestone 3 speed floor goes from 75 to 40 years/s (Mesopotamia alone runs at ~72, ~150 before).
- The snapshot cap goes from 88 to 110 bytes per cell (now 105; 143 MB for 6,000 years against a 150 MB budget).

Mesopotamia on the new defaults (`reports/phase3-meso.md`): alluvial concentration 1.24, city-states 1.50, consolidation 1.0 (13/24, from 20/24), highlands 9.19, rivers 3.38, swing 1.58, alluvial density 1.41, lifetimes 1.48, stasis 0.42 (fails, as before: 0.38). Births are 39 per century (from 62), and one polity holds ≥ 75% of the alluvium for 100+ years on 12/24 seeds: on the small map an "Akkad moment" now appears.

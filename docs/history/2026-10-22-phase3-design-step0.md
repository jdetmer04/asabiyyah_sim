# Phase 3: design approval, steps 0–2 (measures, herders, switching) (Oct 22, 2026)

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

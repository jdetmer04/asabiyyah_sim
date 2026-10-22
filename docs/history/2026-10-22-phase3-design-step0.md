# Phase 3: design approval and step 0 measures (Oct 22, 2026)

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

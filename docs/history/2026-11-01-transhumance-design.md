# Design: transhumance (shelved)

> **Shelved Nov 1 (Jack), not built.** The evidence for the Bronze Age is too thin to make this the sim's explanation of the Kura plain. Kept for the measurements and the record.

## 1. Why

The Kura plain (below 300 m) runs ahead of everything that should hold it back. By year 1000–2750, 89% of its farmers are under a state, raids take only 3.6% of its surplus, 5% of its people herd, and its 5.1 cities reach 10,000 by year 612. The highlands around it have 27% herders and 0.2 cities (6 seeds, [urbanization-design.md](../urbanization-design.md), "Held-land raids and the Kura plain"). Stronger raids and walls delayed it by only ~250 years, so the plain isn't short of raid strength. Its interior is short of raiders.

The sim keeps herders on one cell all year (`herders.ts`: "the seasonal round is folded into one yearly average per cell"). So a flock can stay on land under snow, and a plain can be free of herders because fields took its pasture. Pasture has no temperature term at all.

**Hypothesis:** high pasture works only in summer, so the people who use it need low ground in winter. Low ground beside mountains therefore carries a seasonal pastoral presence that a year-round count misses, and a state on it has neighbours who are also its seasonal guests.

## 2. What the record supports

- **Plains as winter grazing: well attested, but late.** High summer grazing overlooked the Shirvan, Qara-Bagh and Moghan plains, which gave large winter pastures, in Safavid times ([Tapper, *Frontier Nomads of Iran*](https://resolve.cambridge.org/core/books/frontier-nomads-of-iran/moghan-and-ardabil-in-safavid-times/04BDE8C08335BE68A4E93EC04413BB1C)). A route of ~200 km links Greater Caucasus pasture to the central Azerbaijani lowland ([Khinalig landscape](https://websites.umass.edu/infochs/2024/06/10/the-khinalig-cultural-landscape-azerbaijan)).
- **Distances.** Bakhtiari migrations reach about 300 km ([Iranica](https://iranicaonline.org/articles/baktiari-tribe)). That supports a trek scale of 200–300 km.
- **For the Bronze Age, it's debated.** Kura–Araxes has often been read as transhumant, but zooarchaeology and botany have called the extent of mobility into question, and Sos Höyük looks like a permanent farming settlement ([Longford and Sagona 2021](https://eprints.whiterose.ac.uk/181187); [*The Kura-Araxes economy*](https://books.openedition.org/momeditions/12702?dir=next)). Authors warn against projecting ethnography back into the past. Short vertical moves are the safer reading.

So this is a plausible general mechanism, not an established fact about 3000 BCE. I found no Bronze Age evidence for long Zagros treks in this search.

## 3. Measured (seeds 13 and 14, year 1500)

"Cold" means `gdd5` under 2,000. 12% of all herders are on cold land. Cold herders within reach of each area:

| Area | Farmers | Own herders | Cold herders within 200 km | Per farmer |
| --- | --- | --- | --- | --- |
| Kura plain | 120,000 | 5,400 | 15,700–18,000 | **0.13–0.15** |
| Cilicia | 53,000 | 150 | 5,300–8,300 | **0.10–0.16** |
| Levant | 100,000–190,000 | 19,500 | 4,000–5,800 | 0.03–0.04 |
| Jezira | 170,000–340,000 | 7,000–10,800 | 8,400–9,400 | 0.03–0.05 |
| Anatolia | 570,000–760,000 | 74,000–99,000 | 6,400 | 0.01 |
| Susiana | 118,000–180,000 | 4,400–6,900 | ~50 | 0.00 |
| Alluvium | 780,000–840,000 | 4,800 | ~50 | 0.00 |
| Nile | 150,000–230,000 | 300 | 0 | 0.00 |

What that means:

- It lands on the Kura plain without naming it: visitors would be ~3× its own herders. The Levant, Jezira, alluvium and Nile are barely touched, which matters given their troubles.
- **Cilicia is hit as hard.** That's a real cost of the mechanism, and it should be judged, not excused.
- **Susiana gets nothing at 2,000 gdd,** although the Zagros is the classic case, so the cut may be too low. 25% more herders sit between 2,000 and 3,000 gdd, and raising it brings the Zagros in but also much of plateau Anatolia. This is the main parameter to test.
- **Scale may fall short.** 16,000 visitors against 120,000 farmers isn't overwhelming, and the delay from stronger raids alone was brief. Step 1 may not be enough.

## 4. Mechanism

No new map data: `gdd5` is already a layer. Cells stay as they are, with no seasonal time step. Runs in the raid pass.

**Step 1: winter visitors.** Statics, once per run:

- Cold pasture cells: `gdd5 < winterGdd`.
- Each lists up to 8 warm pasture cells within `trekKm` (default 250) by move cost, weighted by Gmax exp(−cost / trekKm). The weights sum to 1. Passes and slopes count through the existing move graph, so a range is a real barrier.

Each raid pass (every 10 years):

```
V_i = sum over cold cells j of  winterShare * H_j A_j * weight_ji
```

V is added to tribal strength through the slot off-map herders already use (`off`). That matters in two ways: the slot counts "whoever holds the cell", so a state can't cancel visitors by owning the plain, and it skips the rule that a raider cell must be mostly herders. The food they take goes to their home cells. `H` doesn't move, so farmers, cities, conquest and takeovers are untouched except through raids and insecurity.

Destination weights use Gmax, not this year's pasture, so visitors keep coming as fields fill the plain. That conflict is the point. It reaches the plain's interior because Gmax is high there, where the rim alone would only repeat today's border pattern.

**Step 2: winter ceiling (only if Step 1 is too weak).** A cold cell's stock is limited by the winter forage it can reach: scale its pasture by min(1, forage reachable / forage needed). Fields filling the plain then shrink highland herds, so the settling of a plain costs the mountains people, and those herders must fight or leave. This changes herder numbers everywhere and Phase 3's balance with them, hence a separate step.

**Not proposed:** visitors eating into fields directly, seasonal time steps, moving `H` between cells, or anything that names a region.

## 5. Costs and rules

- **Run time:** statics once; ~7,000 cold cells × 8 links per raid pass, no new kernel. Expect under 2%; to be measured.
- **Switch and row:** `transhumance`, off, with a row in `ABLATIONS`. Parameters `winterGdd` (2,000), `trekKm` (250), `winterShare` (0.5).
- **Overlay:** "Winter herders" (V) before it affects anything.
- **Hypothesis:** Barth and Rowton on seasonal rounds; Khazanov on herders needing the sown.

## 6. How to judge it

Compare on seeds 13–20, then confirm on 13–36, against the current default.

| Question | Measure | Want |
| --- | --- | --- |
| Does the Kura plain stop leading? | under a state, cities of 1,000+, first 10,000 | lag ≥ 500 years behind the alluvium, fewer cities |
| Do the highlands open up? | Kura highland cities and share under a state | up, not down |
| Bystanders | Cilicia, Susiana, Levant, Jezira cities | no large fall |
| Core | every target; Egypt, City-states first | no worse |
| Takeovers | per run | any rise near the cores is a bonus |

If the Kura plain still leads after Step 1 and a sweep of `winterGdd` and `trekKm`, I'd stop and record it as a finding, in line with Jack's preference for a small ahistorical civilization over a rule aimed at the region. Trade (Phase 4) is the other missing reason.

## 7. Questions for Jack

1. Is a seasonal presence that is debated for the Bronze Age acceptable, given that the sources are stronger for later periods?
2. Start with Step 1 only? I'd say yes.
3. Is Cilicia losing ground an acceptable price, if that's what the numbers show?

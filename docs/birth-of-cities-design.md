# Design: towns before kings

Dec 22, 2026. **On by default since that night** (Jack: "free towns are fine to be a default"; switch `towns`, `sim/rules/towns.ts`). "What happens now" below is how it was before. Jack: cities founded together once population passes a threshold is "a comparatively 'gamey'/'thin' model of the birth of civilization"; adjust or add mechanics for how urbanization spread, accepting that any start date is *in medias res*. Earlier attempts (spin-up, canals, land pressure, reach ramp): [urbanization-design.md](urbanization-design.md).

## What happens now

A cell founds a **state** when the surplus of the unclaimed land around it (straight-line distance) passes a bar. The state's seat becomes a **city** as soon as its tribute can feed 750 people. So the king comes first, and his city with him.

| Measured on the current sim | |
| --- | --- |
| Years from a state's founding to its city (2 runs, ~150 cities each) | median 0–5 |
| First city of 1,000 in the alluvium, 10th–90th percentile of 48 seeds | year 50–100 |
| ... in Egypt | year 100–150 |
| States in Anatolia, years 200 → 300 (2 runs) | 1 → 24, 53 → 142 |
| Largest city in the alluvium at year 100 (2 runs) | ~16,000 and ~24,000 |

Four things make it thin:
1. **One cause.** People grow from a tenth of what the land can feed, everywhere at once, so the opening is a race to fill up, and land quality fixes the order.
2. **No towns.** Nothing exists between a village and a capital.
3. **No failure.** A first city almost never fizzles for reasons of its own.
4. **No spread.** Know-how passes between cities, but founding ignores it, so Anatolia's 100 states owe nothing to anyone.

## What the record suggests

Read = checked in a source today, at least its abstract. Memory = mine, to be checked before anything is calibrated on it.

- **Big settlements could form without a visible king.** Tell Brak around 4000 BCE was several separate clusters with gaps between them, which filled inward over the next centuries (read: [Ur et al. 2007](https://dash.harvard.edu/bitstreams/7312037c-4f76-6bd4-e053-0100007fdf3b/download)). The north was urbanizing before southern colonies arrived (read: [Oates et al. 2007](https://resolve.cambridge.org/core/journals/antiquity/article/early-mesopotamian-urbanism-a-new-view-from-the-north/54C97BC63333E3416D5A096FD70883A6)).
- **Egypt went the other way:** petty kingdoms and rich elites with modest towns; Hierakonpolis is put at 1,500–10,000 people, and even that is disputed (read: [Lankester 2021](https://www.sociostudies.org/journal/articles/2914777/)).
- **Communities split when they outgrow their institutions** ("scalar stress"; read: [Alberti 2014](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3953443/), after Johnson 1982).
- **Cheap water transport** let southern towns trade, specialize and learn from each other (memory: Algaze 2008). **Free land blunts power:** people under a would-be king can leave until the land around is full (memory: Carneiro 1970).
- **By 3750 BCE** Uruk, Susa, Brak and Eridu were already old or large (memory; sizes to be checked).

## As built

1. **Towns** (`townShare`, `townRate`). Every unclaimed cell gives a share of its surplus to one town, by the gravity tribute uses (size and travel cost, so rivers count). The share runs from half of `townShare` to all of it as the town's know-how G grows; at full know-how it is a tithe (half the surplus, which is a fifth of output). A place whose villages could feed 300 people (`TOWN_FOUND_MIN`), on land no standing town draws more strongly, may found one. Towns are ordinary cities with no holder (`foundedBy` 0). The minimum is small on purpose: Arslantepe was a strong centre at a non-urban site (read: [Frangipane 2018](https://link.springer.com/article/10.1007/s10814-017-9106-2)).
2. **Splits** (`townLimit`). A town holds `townLimit` (1 + 9 G) people together. Above that it may split: half its people leave for the best land in its own hinterland, or go back to farming, and mother and daughter each keep half the know-how. Then they compete for one hinterland, so either may starve.
3. **Institutions.** City memory grows in towns with the offerings they gather, and by contact. By itself a town learns at most 0.3 (`TOWN_MEMORY_MAX`): running a town isn't running a country.
4. **Kings** (`kingRate`). Only a town can get a first king. The yearly chance is `kingRate` × (1 − (1 − crowding × hemmed-in)(1 − insecurity)(1 − G)), plus up to 10% as states take its villages, in full once a third of their surplus is lost (`KING_NEXT_DOOR`, `KING_ALARM`; at first any state at its fields gave the full 10%): assemblies are thought to have chosen war leaders in emergencies, who then kept the power (Jacobsen 1943, read in summaries only; disputed). Size doesn't enter, so a small town in a crowded valley is as likely as a big one on a plain. A city whose state fell founds a new one as before.
5. **Defence.** A town holds its villages against states with the power its offerings buy. This adds a term to Rule 4's resistance, on land that gives to a free town only. A king takes all the surplus and a town a fraction, so kings still win, but not for free.
6. **The opening.** The first pass draws the towns already there, as if founding had run for 1,000 years: rich, well-connected places are likely, but which ones, and how old, is up to the seed.

**What was tried on the way** (6 to 24 seeds each):

| Tried | What happened |
| --- | --- |
| A second route to a king, from villages without a town (the draft) | Every patch of good land rolled its own dice: kings by year 30, before the towns |
| Towns that don't defend themselves (missing from the draft) | The first king walked over 30 free towns in a century |
| Towns of 750 people or more; a share of 5–8% of output | The Levant and Anatolia stayed empty for ~1,500 years |
| A state next door as a mild pressure only | No rivals crowned in time: one king took the alluvium |
| `kingRate` 0.001 | ~40 towns each roll, so the first king still came by year ~25 |
| Towns that learn everything | The first king started with an empire's reach and united the alluvium within ~100 years |

**Not built yet:** know-how spreading by travel cost (it still goes by straight-line distance).

## What it should change, said before any run

1. In the alluvium, towns come before the first king by a century or more, in most runs.
2. At least a third of towns founded in the first 300 years fail.
3. The region and date of the first city of 10,000 differ between runs: 10th–90th percentile at least 200 years apart.
4. No region goes from almost no states to dozens within a century.
5. Egypt gets kings with small towns more often than the alluvium does. Not tuned for: if it doesn't come out, that is a finding.

**It fails if** towns everywhere climb together anyway, if later centuries get stiller, or if it needs a rule that names a place. It may also help the alluvium stay divided longer, since each town has its own identity before anyone rules it.

## Results (Dec 22, seeds 13–36; fresh seeds 37–60 in brackets)

`{"towns":true,"initialPopFraction":0.4,"growthRate":0.007}` against the current defaults. Reports: `v-towns`, `v-towns-fresh`, against `t-base`, `dec22-scores-fresh`.

| Prediction | Before | With towns | |
| --- | --- | --- | --- |
| 1. Free towns for 100+ years before the alluvium's first king, in most runs | 0 of 24 | 16 (16) of 24; median 130 (155) years | holds |
| 2. A third of early towns fail | 0 of 24 runs | 24 (24); about three quarters fail | holds |
| 3. First city of 10,000: dates 200+ years apart | 25 years apart | 25 | **fails**: some towns are near 10,000 from the start |
| 4. No region goes from almost no states to dozens in a century (24+) | 24 of 24 runs do | 15 (17) do; the average burst fell from 61 to 26 | partly |
| 5. Egypt's first king has a smaller town than the alluvium's | 11 of 24 | 24 (23) | holds |

The first king of all comes from the alluvium in 7 (8) runs, Egypt 6 (3), Upper Mesopotamia 5 (5), elsewhere 6 (8); before, from the alluvium in 21. People at year 500 are 1.5 times those at the start (was 5.8).

Passing seeds: city-states first 18 → 18 (13 → 18), unites then breaks up 23 → 19 (24 → 24), Egypt united 14 → 11 (16 → 12), stasis in range 19 → 11 (18 → 13), population swing 24 → 18 (24 → 18), alluvial density 24 → 22 (24 → 21). Births, submissions and annexations fall by about a third. No slower (194 s against 219 s a batch).

**Population growth is a separate choice.** With towns and the 40% start but today's 2% growth (`v-towns-g20`), population swing stays at 24 of 24 and the opening is similar; the slower 0.7% is what softens the swings. 2% a year is far above what farming societies kept up; 0.7% is my judgement, without a source yet.

**Weak spots.** Free towns in the alluvium reach ~20,000 people, well above what they should hold together (5,500): they split, but grow back faster. The map gets slightly stiller. First cities of 1,000 stand everywhere from the start, so that measure no longer says anything.

## Second round (Dec 22): early states too big, late ones too small

Jack, after watching: "it seems like early on adm reach (or one of its many proxies) is overtuned and later on it's undertuned", and the domino of kings is "a bit overtuned". Seed 150211 in 3335 BCE: one bloc of 95,000 km² in the south.

**Checked against the record.** Sumer as a whole was about 51,000 km², a network of city-based polities, several with more than one town (Lagash, Umma); some stayed local, while Kish held sway over distant cities. Lagash's territory: about 1,816 km² (read: [Hritz 2021](https://www.ancientportsantiques.com/wp-content/uploads/Documents/PLACES/IndOc-Gulf/LagashUmma-Hritz2021.pdf)); other estimates run to about 3,200 (search summaries only). Seals naming groups of cities, c. 3200–2750 BCE, are the main evidence for a "league"; whether it was political, cultic or economic is disputed (search summaries only; the main paper couldn't be opened).

**Measured** (medians; towns on, 40% start, 0.7% growth; 16 seeds before, 8 after, 4 of them only to 2250 BCE):

| | before: 3150 | 3000 | 2500 | after: 3150 | 3000 | 2500 |
| --- | --- | --- | --- | --- | --- | --- |
| Largest state in the alluvium (km²) | 35,000 | 41,000 | 60,000 | 10,000 | 27,000 | 52,000 |
| Share of the alluvium's people ruled | 98% | 99% | 98% | 46% | 82% | 98% |
| Median know-how of all states | 0.38 | 0.43 | 0.55 | 0.21 | 0.20 | 0.30 |

The mean southern state after: 1,600 km² in 3150, 3,000 in 3000, 15,000 in 2500.

**Why.** Power fades as exp(−distance / reach), so a state holds land out to about 4–5 times its "reach": 20 km already meant a kingdom. And any state of power 3,000 (a middling city-state) taught its capital everything there was to know, so all of them learned at the same pace and stopped together.

**Adopted behind `towns`:** the graded alarm above. On 24 fresh seeds (`w-alarm-fresh`) the biggest burst of new states falls from 30 to 23 (z −2.3) and nothing else moves clearly; Egypt united passes 9 (was 12, z −1.0), stasis 8 (was 13, z −1.5). **Tried and not adopted:** two reach packages, both with `adminReachKm` 35 → 50.

| | Short: `reachFloorKm` 12, `memoryFullPower` 15,000 | Gentle: 15, 8,000, `memoryContactKm` 500 |
| --- | --- | --- |
| Early southern states (small samples) | about Lagash's size | as big as before |
| Still 25-year windows (bar 26%) | 26.6 → 34.6%, 0 of 24 seeds pass | 26.2 → 23.7%, 19 of 24 pass (fresh seeds) |
| Late | fewer empires (13.8 → 10.8) | Upper Mesopotamia grows a second great power (9 → 16% of all people), the largest bloc 27 → 30%; unites then breaks up passes 18 of 24, was 24 |

A shorter reach makes small states and frozen borders at once: with reach λ, a shift r in relative strength moves a border by about λ ln(r) / 2, which at 12 km is far less than a hex. So reach is the wrong knob for early sizes. The gentle package is worth trying again for the late half. Reports: `w-reach12` (seeds 13–36), `w-reach15-fresh` (37–60).

| Tried (4–8 seeds) | What happened |
| --- | --- |
| Shorter early reach only (10) | Little change: know-how was already 0.4 by 3150 BCE |
| Early reach 8 | Too fragmented: most southern states a single hex |
| Early reach 15 | Largest southern state ~30,000 km² by 3150 BCE again |
| `memoryFullPower` 40,000 | City-states until after 2250 BCE |
| Alarm in proportion to land lost, without the one-third cap | The south's kings came only around 3000 BCE |
| Late reach 65–70 | ~100,000–150,000 km² in the alluvium by 2500–2250 BCE, no help elsewhere |

**Finding: Anatolia and the Levant lack know-how first, then reach; not people.** Share of the region's people under any state, medians over years 2250–1050 BCE:

| | Now | Full know-how for all (`cityMemory` off) | ... and reach 35 → 50 |
| --- | --- | --- | --- |
| Anatolia | 3–9% | 37–38% | 69–86% |
| Levant | 23–49% | 54–69% | 71–85% |

(4 seeds each: 37–40, and 13–16 for the last column.) Anatolia goes from 2–6 states to about 24. Its largest power is still small beside the south's, so this is a precondition for a Hatti, not a Hatti. The same change wakes the Kura plain as much (24–47 → 67%), so know-how handed out evenly won't quiet Azerbaijan. Know-how that travels by routes doesn't either, nor does it wake Anatolia (prototypes, [trade-design.md](trade-design.md)). Letting it pass between cities at twice the distance (`memoryContactKm` 500) barely helps.

**The number that points to a better fix:** the most cities one southern king rules directly is 7 in 3150 BCE and 7.5 in 1250 BCE (medians, 16 seeds). It doesn't grow at all. In the usual account (search summaries of general sources; disputed in detail) hegemons before Akkad ruled over cities that kept their own kings, and Sargon's dynasty replaced those kings with governors.

## Governors take know-how (Dec 22)

Jack: "Build governors take know how, and let's see how/if it works." Built behind the switches `governors` and `vassalFeuds`, both off (`sim/rules/governors.ts`).

1. **The limit.** A state rules directly at most 1 + `governCities` × G² cities, its capital included (8 at full know-how, so 9): 1 or 2 for the first kings.
2. **No governor, no land.** Land goes with the city it feeds: a state without room takes neither a foreign city nor its villages.
3. **Beaten cities keep a king** and become vassals, with their villages and without a sack. A free town gives in once the victor's power at its gates beats its own.
4. **Annexation** waits for the same room.
5. **Too many cities** (the capital was sacked or moved): about every 10 years the most weakly held one's governor makes himself king, and a vassal.
6. **Feuds** (`vassalFeuds`): two vassals of one overlord may take each other's land. Umma and Lagash fought for generations over a border Mesilim of Kish had drawn (search summaries only).

**Said before any run, and what happened.** Sizes: 4 fresh seeds (37–40); scores: 24 fresh seeds (37–60), against the same settings without the two switches (`w-alarm-fresh`).

| Said | Governors alone (`w-gov-fresh`) | With feuds (`w-gov-feud-fresh`) | |
| --- | --- | --- | --- |
| At most 1–3 cities per southern king before 3000 BCE | 2 in 3150 | 2 in 3150 | holds |
| ... and three times as many by 1500 | 5.5 | 6 | holds, just |
| Leagues get no smaller (largest ever, % of people; was 26) | 29 | 27 | holds |
| Still windows stay within 13–26% (was 27.1) | 46.6 | 37.0 | **fails**, 0 of 24 seeds |
| It fails if sacks dry up (was 24 a century) | 18 | 23 | no |
| ... or if Egypt stops uniting (was 9 of 24) | 24 | 23 | no: it unites far more |

Largest southern state, km² (4 seeds):

| | 3335 BCE | 3150 | 3000 | 2500 | 2250 |
| --- | --- | --- | --- | --- | --- |
| Without | 14,000 | 26,000 | 33,000 | 44,000 | 55,000 |
| Governors and feuds | 3,000 | 8,000 | 14,000 | 37,000 | 45,000 |

Other scores with both (without): city-states first 21 (19), unites then breaks up 20 (21), lifetimes 15 (23), population swing 19 (19), alluvial density 15 (18). Empires of 10%+ of all people fall from 13.7 to 9.7 a run. About 15% slower.

**Why it is stiller.** Free states and overlords are exactly as lively as before: 7% of windows still among those of 11+ cells, with or without governors (3 seeds, before feuds). All the added stillness is small vassals under an overlord's peace: more of them (48 → 64% of windows), and stiller (41 → 57%). So part of the failure is what the score counts. It was not redefined.

**Weak spots.** Growth stops around 2250 BCE, as before, so late great powers still don't come. A hegemon can gather too much too early: in seed 150211 one has 45 vassals and 127,000 km² by 3335 BCE. New states come in bigger bursts (23 → 35 in a century).

| Also tried (seeds 13–20 or 13–16) | What happened |
| --- | --- |
| The limit on cities only, not their villages | Kings took all the fields and starved the towns: *bigger* kingdoms (~60,000 km² by 3150 BCE) |
| 20 or 40 cities at full know-how, limit on cities only | The limit hardly ever bound |
| Vassals count on each other when breaking free | Full strength: lively again (26.9%), but Egypt united on 0 of 8. A third: Egypt 1–4 of 8, still 28–34%. No middle that works; removed |
| Feuds, and villages of rival states free to take | Still 31%, but the south united 76% of the time and fewer sacks |

Next: trade ([trade-design.md](trade-design.md), a draft). It won't wake Anatolia; that needs its own look.

## Jack's answers (Dec 22)

Show towns nobody rules. Towns at year 0 go in semi-random but plausible places: placing known ones "would somewhat violate our principles of not trying to directly pick winners and losers". This before trade, as a natural couple. The starting population should stop exploding, as a quick second goal.

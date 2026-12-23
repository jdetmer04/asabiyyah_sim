# Trade: design

Step 1 built Dec 22, 2026 (Jack: "I am fine with step 1", with inland and coastal trade "buffed at least a little if at all plausible"). Step 2, tolls, is built and off: it changes nothing worth having. Step 3 is not built.

## As built: step 1, routes you can see

`sim/rules/trade.ts`; map modes "Trade routes" and "Copper and tin"; a line in a city's panel. It is worked out only when looked at and changes no history: with the old settings all four pinned state hashes come out as before.

- **Mines:** 365 copper and tin sites from [GlobaLID](https://github.com/archmetalDBM/GlobaLID-database) (Klein et al. 2022, CC BY 4.0), rules in `tools/pipeline/ores.py`. No site was added or removed by hand. A 15 km cell counts once however many samples it has.
- **Travel per km:** coastal sea 1/6 of flat land and boats two thirds of what the sim's armies pay, so that a towed river costs a third of land there and back. The ratio, sea 1, river 2, land 6, was fitted to Bronze Age finds by Flückiger et al. (2024). They let ships sail only along the coast; here open water costs as much as land, so that islands can be reached (my choice), and the coast is in sight up to 30 km out (my choice).
- **Who buys where:** every city spends 10% of its tribute, half on metal and half on timber, from every source at once: weight over distance to the power 1.9.
- **Changed from the draft:** mines and forests are grouped into 76 blocks of 200 km, and the best ways out of each are found once per run (0.6 s). After that a year's trade is only sums. This replaces one approximate search a year; metal and timber are separate goods because that now costs nothing.

**Share of all trade passing each place** (median of 4 seeds, 37–40). No rule names any of them:

| | 3000 BCE | 2250 BCE | 1500 BCE |
| --- | --- | --- | --- |
| Levant coast (Byblos, Ugarit) | 39% | 39% | 36% |
| Nile mouth | 39% | 38% | 35% |
| Euphrates at Carchemish | 35% | 34% | 36% |
| Euphrates at Mari | 33% | 30% | 36% |
| The straits at Troy | 11% | 11% | 11% |
| Head of the Gulf | 6% | 5% | 5% |
| Kura plain | 5% | 5% | 5% |
| Assur | 3% | 3% | 4% |
| Kanesh | 0.5% | 0.5% | 0.5% |

**It hardly depends on which mines are listed.** With a random 30% of them dropped (3 draws on each of 4 seeds, 2250 BCE), no corridor in the table moves by more than about 3 points.

| Said before | What happened |
| --- | --- |
| Hashes unchanged | holds |
| Both gateways survive real mines and coastal sailing | the Nile mouth does; the Gulf shrank to about 5% |
| Goods call at Levantine ports | holds: the busiest coast on the map |
| Under 10% slower | no cost now. If step 2 runs it every 25 years: 23 ms each plus 0.6 s once, about 3 s in a 37 s run, so 8% |

**Weak spots.** Oman gives southern Mesopotamia 16% of its metal; one estimate for Sumer is about half (Giardino 2019, in Flückiger et al.). Anatolia, at the head of the rivers, gives 51%. Ships hug the Iranian shore and pass Bahrain by, so there is no Dilmun. Kanesh is off every route, because the sim has nobody carrying tin from the east. None of this was tuned.

**What it says about step 2.** In seed 38, 2750 BCE, a town of 13,000 near Mari that nobody rules would spend 80 food a year on goods, while goods worth 8,220 pass its gates. Even a small toll would change what it is.

## As built: step 2, tolls (off)

Switch `tolls`, knobs `tradeShare` (0.1) and `tollShare` (0.03). Every 25 years (`TRADE_YEARS`) the routes are worked out again. A city spends a tenth of its tribute on goods and feeds fewer people for it. Each town the goods pass, on the spot or one cell off, by land, river or sea, keeps 3% of what comes by; the mines and forests at the far end earn the rest. A free town keeps its toll whole; a ruled one's counts as surplus on its cell, so it feeds the town and its king's power. A busy road also counts toward founding a town. No food is made, only moved.

3% is what Kanesh took on entry; the whole road from Assur cost 6–10% (Flückiger et al. 2024). 10% per town was tried as the extreme.

| Said before | What happened |
| --- | --- |
| Bigger, longer-lived gateway towns | wrong. The fifth of towns with most goods passing are no bigger (6,380 people against 6,680, z −1.2) and no older; at 10% they are smaller (6,010, z −2.8). Seeds 37–44 |
| More wars over them | wrong: sacks 22.9 a century against 24.3 (z −2.0) |
| Little change to Anatolia, none to total population | holds |
| Drop it if nothing moves at \|z\| ≥ 2.8 | nothing does, in any batch measure, on 24 fresh seeds (37–60) |

What did move: more gateway towns stay free of kings (9% against 5%, z 2.8), and at 10% the Nile mouth has five towns instead of under three (z 5.4), with the same number of people between them. At 10% the map is stiller (stasis 26.8% against 24.5%, z 3.5).

**Why so little.** Tolls are only about 6% of a gateway's tribute at 3%, and 12% at 10%. Everything here is counted in food, and compared with what farmland gives, a cut of a tenth of the cities' food is small. Real gateways lived on metal and silver, which food can't buy at any price once the road is cut. That is step 3's idea, not step 2's.

**Cost:** 60 years/s against 72, so 16% slower, more than the 8% I expected.

# The draft (Dec 22)

The prototype numbers below used `towns` on, mines placed from memory, and ships free to cross open sea.

## In short

Cities want metal and timber that their own land lacks. Goods travel from mines and forests to cities by the cheapest way, including the sea. Whoever holds the places they pass through takes a cut. Later, a state cut off from metal gets weaker.

- **What it should give:** gateway cities, a reason to fight over far-away places, and states that depend on each other, so that a war in one place hurts another.
- **What it won't give:** a livelier Anatolia. I expected that and tested it six ways; none worked (below).

## The history it rests on

- **Southern Mesopotamia had no metal.** Copper came down the rivers from the north, and up the Gulf from Magan (Oman) by way of Dilmun ([Flückiger et al. 2024](https://econ-papers.upf.edu/papers/1878.pdf), working paper, read in part).
- **Routes make cities and rulers.** The same paper finds early cities likelier on the corridors between mines and farmland, and argues that bottlenecks gave a new elite something to tax. This is the hypothesis to test, not a settled fact.
- **Trade falls off with distance about as it does now.** Assyrian merchants' tablets give an elasticity of 1.9 (standard error 0.19): twice as far, about a quarter of the trade. Local rulers protected caravans and kept up roads in return for tolls. Large cities tend to sit where natural routes cross ([Barjamovic et al. 2019](https://www.keremcosar.com/publications/BCCH-BronzeAgeTrade-qje.pdf), read in part).
- **Distance also protects.** At Hacınebi on the upper Euphrates, Uruk's merchants did not dominate the locals ([review of Stein](https://journals.openedition.org/lhomme/7975?lang=en), from a search summary). So trade should not simply make the far side a colony.

## What the prototypes showed

**The sea is the missing piece.** Today nothing can cross water. Travel cost in km of flat land, with sea at 0.2 per km (the same as going down a river) and 15 km to load or unload:

| From – to | Land and river only | With the sea |
| --- | --- | --- |
| Memphis – Byblos | 988 | 233 |
| Memphis – Ugarit | 1,314 | 254 |
| Ugarit – Troy | 1,974 | 300 |
| Uruk – Bahrain | no way | 243 |
| Uruk – Kanesh | 1,662 | 1,662 |
| Uruk – Kura plain | 1,615 | 1,482 |

**Gateways appear by themselves.** Cities spent 10% of their tribute on metal and timber. In 12 snapshots (4 seeds, three dates) the Nile mouth was always one of the two richest places on the routes, and the head of the Gulf was in the top five in 10. Without the sea, the head of the Gulf was never in the top five; the Nile delta still earned well, being next to its own cities. The richest gateway earned 1.6 to 5.9 times the median city's tribute. No rule names either place.

**Anatolia stays asleep.** Share of its people under a king; each row is the median of 3 or 4 seeds, so differences of a few points mean nothing:

| Version | 2250 BCE | 1750 BCE |
| --- | --- | --- |
| No trade | 3% | 2% |
| Know-how travels by route, reaching 250 km / 500 km (with governors on; without routes 18% / 5%) | 1% / 3% | 3% / 4% |
| Cities buy goods, 10% / 25% of tribute | 3% / 4% | 4% / 5% |
| Passing goods also teach a town know-how | 8% | 6% |
| The same, and reach grows to 50 km instead of 35 | 13% | 12% |
| Reach to 50 km alone, no trade | 5% | 6% |

Why (one seed, looked at closely): Anatolia's trade income was at most 2% of its farm surplus. Its farmed land yields 60–110 units of surplus a cell, against 375–760 in southern Iraq, so a king there must hold far more land for the same strength. That is a question of reach over thin land, not of trade. The Kura plain woke *earlier* with trade in most versions, so trade won't quiet Azerbaijan either.

This corrects what I wrote earlier the same day, that know-how along trade routes was the way to wake Anatolia.

## The design

**Goods.** One bundle, "metal and timber", from two map layers: `forest` (exists) and a new optional ore layer. Ore comes from a published list of ancient mines and deposits, all of them, none added or removed to help a region. The prototype's 18 copper districts were placed from my memory and must be replaced. Tin and other goods from beyond the map enter at its edge, as off-map pasture already does.

**Routes.** Every 25 years, one search from all the larger cities at once, over land, rivers and sea. Each mine or forest sells to the city that pulls hardest: size over distance to the power 1.9, the measured value, so it is not a knob. (The prototype used an exponential fall-off instead, and one search handles the power law only approximately, where a small city lies in the way of a big one.) War makes a route dearer: land cost × (1 + insecurity). Armies still can't cross the sea.

**Open sea dearer than the coast.** The prototype charged the same for both, so ships from Cyprus and the Aegean sailed straight to the Nile and passed the whole Levant by. Hugging the shore should be cheaper than losing sight of it. How much cheaper needs a source before step 1; it decides whether the Levant's ports earn anything.

**Tolls.** Cities spend a share of their tribute on goods. That spending pays for the journey, and each stretch of the road earns its part as extra surplus for whoever holds it. Since surplus is what towns live on and states fight over, gateways should grow and be fought over with no further rule.

**Metal and strength (last).** A state's power falls when its cities get less metal than they want. This is what could make great powers need each other, and fall together.

## Steps, each judged alone

| Step | What | What I expect | Drop it if |
| --- | --- | --- | --- |
| 1 | Routes and goods, shown on the map, no effect on history | State hashes unchanged; the two gateways above survive the real ore data and coastal sailing; goods call at Levantine ports; under 10% slower | Routes look arbitrary, or hang on one uncertain mine |
| 2 | Tolls | Bigger, longer-lived gateway towns; more wars over them; little change to Anatolia, and none to total population | Nothing moves at \|z\| ≥ 2.8, or the biggest states simply get bigger |
| 3 | Metal shortage weakens states | Hegemons fall sooner; falls cluster in time after 2000 BCE | The map gets stiller, or Egypt stops uniting |

Step 3 is the riskiest and changes Rule 3 (power), so it needs Jack's OK by itself.

**Knobs:** the share of tribute spent (step 2) and how much metal matters (step 3). Sea and loading costs go to `constants.ts` unless a sweep shows they matter.

**Overlay and inspector:** routes drawn by how much they carry; a city's line says what it buys, from where, and what passing goods earn it.

**Cost, measured:** 15 ms an update. Every 10 years that was 4 s a run; every 25 years should be under 2 s, roughly 5–10%.

## Weak spots

- **The Levant is bypassed** in the prototype, though Byblos and Ugarit lived off this trade (from memory; needs a source). If coastal sailing with a sourced cost doesn't fix that, the routes are wrong.
- Who gains is partly set by where the ore layer puts mines. It is data, but uncertain data. Step 1 should be repeated with random mines dropped, to see which gateways survive.
- The richest get richer: big cities buy most, and the south already leads. Step 2 may feed hegemons, the thing Jack finds overdone.
- Each mine sells to one city. Real trade was shared; sharing would need a search for every city, much dearer.
- One bundle can't tell copper from tin from cedar. Two would be the next step if one proves worth it.

## Jack's answers (Dec 22)

Step 1: yes. Trade is worth having now; inland and coastal trade should count for more if plausible. `towns` becomes the default. Anatolia is "decently pressing" but can wait.

Anatolia then needs its own look: what lets a state hold thin land late, when reach is too short, without making early states bigger still. That is the same complaint as "overtuned early, undertuned later".

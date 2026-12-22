# Overlords and vassals

Design and first version, Dec 22, 2026. Built, **on by default** since Dec 22 (`vassals`). Judged Dec 22: with a fixed army reach southern Iraq unites far too early ("Results"); a reach that grows with city memory fixes the timing ("Growing army reach"). Jack adopted it that afternoon. Rule: `sim/rules/vassals.ts`. Tests: `sim/rules/vassals.test.ts`.

## Why

A state grows only by taking land hex by hex, and its power fades from one capital. So in three runs no state averaged more than ~13% of the people over any 250 years, and the 2,000 years after the start-up looked alike. Kings of this period often ruled through other kings instead: a letter from Mari (18th century BCE) says no king is strong alone, and counts the ten or fifteen who follow Hammurabi and the twenty who follow Yamhad.

**Hypothesis:** armies reach further than tax collectors. Between the land a king can govern and the land he can only threaten lie states that keep their king and pay for peace. Large empires are mostly such states, so they grow fast and break fast.

Jack's decisions (Dec 22): culture decides who submits and who revolts; submission is a ruler's judgement, partly personality and chance, not a fixed cutoff; no vassals of vassals at first; existing scores may move. Small states should come free again after an empire, and some become the next power.

## The rule

Every field pass (5 years) vassals hand over the levy. Every second pass each king decides:

| Quantity | Meaning |
| --- | --- |
| Threat T | overlord's power × exp(−distance / (m × his administrative reach)), m = 6 (`armyReach`), or growing to it from `armyReachFloor` with his capital's memory, at the other's capital; 0 beyond 3 such lengths |
| Pride B | the smaller state's own power, more with walls, up to twice as much against a fully foreign overlord |
| Hold H | T / B, times exp(overlord's temper − vassal's temper) |

- **Submitting:** even odds at H = 1, rising smoothly with H. He picks the overlord with the greatest hold.
- **Breaking free:** even odds at H = 0.6 for kin, rising to 1 for a fully foreign overlord. Kin stand by a weakening overlord; foreigners go as soon as his grip slips. Each one that goes takes its levy along, so losses can cascade.
- **Changing sides:** with a free state's odds, to a rival whose hold is at least 1.2× his overlord's.
- **Rulers:** each has a temper, drawn anew when a king dies (reigns average 20 years). It counts on both sides: a proud vassal resists, a forceful overlord is feared, and his heir may not be.
- **Annexation:** after 60 years, or 60 / (1 + rebellions), a vassal bordering its overlord's land becomes provinces if he could govern it.
- **Peace:** states under one overlord don't take each other's land. Outsiders face a higher bar for a vassal's land (`vassalGuard` 0.5, as walls would).
- When an overlord falls or submits, his vassals are free.

Shown as shades of the overlord's color on both political maps, in the place panel and inspector, and as events ("submitted", "changed sides", "threw off X's new king").

## What it should change, and what would sink it

Said before the batch, so the result can't choose the test:

1. The largest bloc regularly passes 20% of the people, and falls to half its peak within ~150 years.
2. Vassals break from foreigners more often per year than from kin.
3. Some empires are founded by former vassals.
4. It fails if the map freezes (stasis far up), if small states vanish, or if most targets drop below 1. "Egypt unifies", "City-states first" and "Consolidation" now count an overlord's bloc as one power, so they mean something slightly different.

First looks, one or two seeds each, on earlier drafts of the rule: blocs up to 32% that rose over ~100 years and fell by half in ~125. Not evidence yet.

A two-seed rehearsal with the defaults (the full batch bore it out): largest bloc 23% of the people, empires falling to half in ~106 years, breaks more frequent under foreigners (0.27 against 0.18 per 100 vassal-years), two thirds of breaks under a new king. **Warning sign:** one bloc takes the alluvium early and it never breaks up again (city-states first 0.42, consolidation 0, stasis up from 1.38 to 1.92). Two "loose" settings in the sweep aim at that. Prediction 3 turned out too easy: nearly every state is a vassal at some time, so every empire's founder was.

## Results (Dec 22, 20 settings, seeds 13–36)

`npm run sweep:vassals` (59 minutes on 12 cores) runs off, the defaults, each parameter low and high, and two loose mixes; it can be stopped and restarted, and writes `reports/sweep-vassals.md`. Means over seeds unless marked; "one power" counts an overlord with his vassals.

| | Off | Defaults | Loose and short | Army reach 3 |
| --- | --- | --- | --- | --- |
| Largest bloc ever, % of all people (median) | n/a | 26 | 20 | 19 |
| Seeds where it passes 20% | n/a | 23 | 13 | 6 |
| Empire falls to half its peak (median years) | n/a | 81 | 142 | 109 |
| Alluvium first under one power (median year; 0 = 3750 BCE) | ~740 | ~210 | ~310 | ~400 |
| Alluvium under one power, % of the time | 21 | 59 | 43 | 41 |
| Unify-then-break episodes | 1.5 | 0.7 | 0.9 | 1.3 |
| Egypt under one power, % of the time | 19 | 87 | 71 | 70 |
| Egypt target, seeds passing | 4 | 8 | 12 | 15 |
| Stasis score (higher = stiller) | 1.35 | 1.89 | 1.47 | 1.59 |

Against the predictions:

1. **Holds** with the defaults: 23 of 24 seeds pass 20%, and the median fall is under 150 years on all 24 (empires still standing at the end are not counted).
2. **Holds:** foreigners break away more often than kin on 24 of 24 seeds (medians 0.27 against 0.18 per 100 vassal-years).
3. True but empty, as the rehearsal said.
4. **Partly fails.** Small states survive and most targets hold, but city-states first drops below 1 (z −8.3 against off), consolidation falls (z −4.5) and the map is stiller (z +12.6). Sacks fall from 21 to 14 per century.

What the parameters do: army reach matters most (3 against 6: alluvium under one power z −7.2, bloc size z −8.0), and it trades one goal for the other. Tempers set the pace (wild: falls in ~47 years, z −6.9; none: ~114). Ignoring culture makes southern Iraq freeze harder (z +4.6). A heavy levy freezes borders most (stasis 2.61). Protection, annexation speed and the vassals' leaving point matter little. No setting kept both big blocs and a late first union.

**Likely cause:** `armyReach` multiplies every state's reach by the same amount from the first year, so young city-states a day's march apart submit to each other at once. So the multiplier should grow with the capital's memory G, which already sets administrative reach: next section.

## Growing army reach (Dec 22, second round)

m = `armyReachFloor` + (`armyReach` − `armyReachFloor`) × G. With the floor at 1, a new capital's army goes no further than its tax collectors; big blocs wait for old, strong capitals, with no clock and no named place. 6 is the old fixed reach; the default is 1.

The bar, set before the run: blocs still pass 20% on most seeds; city-states first back to 1; the alluvium unites clearly later *and* breaks up more often than with fixed reach. Seeds 13–36, then fresh seeds 37–60 (never used before); medians for the first four rows, means below.

| | Off | Fixed 6 | Growing 1→6 | Off, fresh | Fixed, fresh | Growing, fresh |
| --- | --- | --- | --- | --- | --- | --- |
| Largest bloc ever, % of people | n/a | 25 | 25 | n/a | 27 | 24 |
| Empire falls to half (years) | n/a | 75 | 75 | n/a | 75 | 75 |
| City-states first | 1.58 | 0.67 | 1.39 | 1.55 | 0.62 | 1.17 |
| Alluvium first under one power (year) | 738 | 213 | 575 | 1150 | 200 | 400 |
| Seeds with a bloc over 20% | n/a | 23 | 23 | n/a | 24 | 21 |
| Alluvium under one power, % of the time | 21 | 59 | 49 | 20 | 64 | 55 |
| Unify-then-break episodes | 1.50 | 0.67 | 0.62 | 1.50 | 0.54 | 0.88 |
| Egypt target, seeds passing | 4 | 8 | 20 | 7 | 6 | 16 |
| Stasis score (higher = stiller) | 1.35 | 1.89 | 1.74 | 1.33 | 1.89 | 1.80 |

**Two of three pass on both sets of seeds; the third passes by half.** The alluvium unites later (z +7.0, fresh +5.9), but episodes don't rise beyond noise (z −0.2, fresh +1.4).

**Why the episodes stay low:** the map isn't frozen. On 8 seeds from 3000 BCE a new power took the alluvium 46 times, ~6 per run against ~2 without vassals (4 seeds), and a unifier typically lasted ~200 years. Between two powers the largest share usually falls to 25–50% (43 of 60 times), and under the target's 25% only 5 times. That bar was set for single states, not blocs. It has not been changed: moving a bar after seeing the result is Jack's decision.

Variants (seeds 13–36): from 2 instead of 1 unites earlier (city-states 1.23); full reach 4 gives the loosest alluvium (37% of the time) and the most episodes (0.92) but blocs over 20% on only 9 seeds; full reach 9 gives 33% blocs and holds the alluvium 62% of the time; wild tempers halve an empire's life to ~50 years; the loose mix comes close (44%, 0.88) but has blocs over 20% on 15 seeds. Growing 1→6 is the best balance. Cost: a batch takes ~20% longer than without vassals (149 against 124 s).

## Pushback on "live fast, die hard"

It fits Akkad (~150 years), Ur III (~100) and Hammurabi's empire, which shrank under his son. It doesn't fit Old Kingdom Egypt (~500 years) or the Hittites (~400, with bad patches). The long-lived ones had a compact core of one people; the short-lived ones were spread over many. Culture-based loyalty should give both. (Dates from general knowledge, not checked against sources.)

## Not built

- Tribute as food: the levy moves power only, so an imperial capital doesn't grow on it yet.
- An overlord marching to a vassal's defence, or to punish a rebel. Protection is a flat bonus.
- Vassals of vassals, marriages, treaties between equals.
- Named kings (the tempers are there to hang names on).
- A long-run direction. This gives waves, not an arc; that needs trade and administration that build up.

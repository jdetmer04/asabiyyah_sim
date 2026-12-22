# Overlords and vassals

Design and first version, Dec 22, 2026. Built, **off by default** (`vassals`), not yet judged on a batch. Rule: `sim/rules/vassals.ts`. Tests: `sim/rules/vassals.test.ts`.

## Why

A state grows only by taking land hex by hex, and its power fades from one capital. So in three runs no state averaged more than ~13% of the people over any 250 years, and the 2,000 years after the start-up looked alike. Kings of this period often ruled through other kings instead: a letter from Mari (18th century BCE) says no king is strong alone, and counts the ten or fifteen who follow Hammurabi and the twenty who follow Yamhad.

**Hypothesis:** armies reach further than tax collectors. Between the land a king can govern and the land he can only threaten lie states that keep their king and pay for peace. Large empires are mostly such states, so they grow fast and break fast.

Jack's decisions (Dec 22): culture decides who submits and who revolts; submission is a ruler's judgement, partly personality and chance, not a fixed cutoff; no vassals of vassals at first; existing scores may move. Small states should come free again after an empire, and some become the next power.

## The rule

Every field pass (5 years) vassals hand over the levy. Every second pass each king decides:

| Quantity | Meaning |
| --- | --- |
| Threat T | overlord's power × exp(−distance / (6 × his administrative reach)), at the other's capital; 0 beyond 3 such lengths |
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

A two-seed rehearsal with the defaults: largest bloc 23% of the people, empires falling to half in ~106 years, breaks more frequent under foreigners (0.27 against 0.18 per 100 vassal-years), two thirds of breaks under a new king. **Warning sign:** one bloc takes the alluvium early and it never breaks up again (city-states first 0.42, consolidation 0, stasis up from 1.38 to 1.92). Two "loose" settings in the sweep aim at that. Prediction 3 turned out too easy: nearly every state is a vassal at some time, so every empire's founder was.

## The morning sweep

`npm run sweep:vassals` runs 20 settings (off, defaults, each parameter low and high, and two loose mixes) on seeds 13–36. It can be stopped and restarted, and writes `reports/sweep-vassals.md` after each.

## Pushback on "live fast, die hard"

It fits Akkad (~150 years), Ur III (~100) and Hammurabi's empire, which shrank under his son. It doesn't fit Old Kingdom Egypt (~500 years) or the Hittites (~400, with bad patches). The long-lived ones had a compact core of one people; the short-lived ones were spread over many. Culture-based loyalty should give both. (Dates from general knowledge, not checked against sources.)

## Not built

- Tribute as food: the levy moves power only, so an imperial capital doesn't grow on it yet.
- An overlord marching to a vassal's defence, or to punish a rebel. Protection is a flat bonus.
- Vassals of vassals, marriages, treaties between equals.
- Named kings (the tempers are there to hang names on).
- A long-run direction. This gives waves, not an arc; that needs trade and administration that build up.

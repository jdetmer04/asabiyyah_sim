# Parameter audit, slice B: culture, cities, shocks, pastoralists, timeline (61 params)

Method: every name grepped across sim/ ui/ scripts/ checks/ (config is never destructured; all reads are `config.x` / `cfg.x` / `sim.config.x`). "Sites" = read sites in non-test sim/ui code; T = test/check files that name it; S = scripts (batch.ts ABLATIONS rows, targets). Line numbers are current main (74aeecc). No parameter is entirely unused by the sim; the only one that is not a sim rule at all is `snapshotInterval` (timeline/UI infrastructure).

Classes: (a) core knob, (b) on/off switch, (c) derived/redundant, (d) scale/unit constant, (e) dead, (f) default at range edge / 0 / false / neutral.
Evidence tags: D = docs/decisions.md or design doc.

## Culture (9)

| name | default [range] | where used (sites) | does | class | matters? / evidence |
|---|---|---|---|---|---|
| culture | true | tick.ts:48, culture.ts:86 (4 sites; T 21, S 4) | contact/drift/assimilation on; off freezes year-0 map | (b) | HIGH-ish. ~75 lines behind it (culture() 175-250 + randomSeeds). Frozen map still read by frontier, war.ts, persistence.ts. D: "culture:false,cultureFrontier:false bit-identical to pre-culture sim"; "Egypt 4 to 16/24 when culture added"; ablation "given" row. |
| cultureFrontier | true | culture.ts:281 (1 site; T 2, S 3) | off: any different owner = full frontier | (b) | HIGH (Rule 5 hot path, called per cell per year via asabiyya.ts:30). Off path is one `return 1` line. Ablation hypothesis row. |
| cultureRandomStart | false | culture.ts:85 (1) | random seeds instead of map seeds, on Reset | (b)/(f) | LOW. Off by default, no test, no ablation row. Bool has no `onReset` flag although doc says "Reset to apply" (only NumDef can carry onReset; UI shows no arrow). |
| cultureSeedCount | 16 [2-60] onReset | culture.ts:114 (1) | number of random seeds | (e)-ish | DEAD on both shipped maps: only read when cultureRandomStart or a map with no `cultureSeeds` (both public/maps/*.chmap have them). No test, no doc evidence. |
| cultureContact (kappa) | 0.001 [0-0.01] | culture.ts:186 (1; T 1) | contact rate | (a) | MED. Never swept in decisions.md. |
| cultureDrift (sigma) | 0.006 [0-0.03] | culture.ts:212 (1; T 1) | capital drift; only user of Rng in culture | (a) | MED. D: per-cell drift tried and rejected (noise). |
| cultureAssimilation (gamma) | 0.002 [0-0.02] | culture.ts:221 (1; T 2) | state pulls land to capital culture | (a) | MED. Equilibrium spread depends on ratio of drift/assimilation/contact; three knobs, one outcome (cultural distance scale) |
| cultureFrontierDist | 0.6 [0.05-1.5] | culture.ts:285, war.ts:33, persistence.ts:36 (3; T 2) | cultural distance = full frontier | (a), overloaded | HIGH. Same constant is also the heartland-weight scale in war.ts and the foreign-capital scale in moveCapitals: three rules share one knob (no doc says that tuning it moves all three). Also `livelihoodDistance` is defined relative to it (see there). |
| cultureFrontierMin | 0.3 [0-1] | culture.ts:282 (1; T 2) | frontier floor for same-culture border | (a) | HIGH (Rule 5 decay). D: "f_min=0 shattered polities (~480 births/century)". |

## Cities (24)

| name | default [range] | where used | does | class | matters? / evidence |
|---|---|---|---|---|---|
| cities | true | tick.ts:46,47; allegiance.ts:57,75,108; power.ts:126; fission.ts:66; herders.ts:465 (9; T 22, S 9) | cities/tribute/urban people on | (b) | HIGH. Gate for ~400 lines (cities 111, tribute 109, walls 57, persistence 48, war 66, nucleation 17 + ~40 lines of gates). Off path is exercised by pin #3 in statehash.test.ts and milestone3.test.ts M3 config, so it is not removable. |
| urbanGrowth r_U | 0.05 [0-0.3] | cities.ts:74 (1; T 1) | urban relaxation to tribute/c | (a) | MED (speed only; equilibrium unaffected). Design Q, never swept. |
| cityFoundMin | 750 [0-10000] | cities.ts:63, persistence.ts:32 (2; T 2) | tribute-fed people needed to found a city; also min size for a capital-move candidate | (a) | HIGH. D: round-2 anti-spam (895 cities/207 polities); raised to 750 Oct 21. Range lets it go below cityAbandonMin (see cityAbandonMin). |
| cityAbandonMin | 500 [0-5000] | cities.ts:93, tribute.ts:61, persistence.ts:35 (3; T 4) | abandon threshold, AND gravity size floor, AND capital size floor in moves | (a), overloaded | HIGH. Three meanings in one slider. If foundMin < abandonMin a freshly founded city can be abandoned and refounded each pass; range allows it (foundMin min 0, abandonMin max 5000), no guard. Also hard-coded SACK_EVENT_MIN=500 (allegiance.ts) coincides with this default. |
| cityAttraction alpha | 1 [0-3] | tribute.ts:63 (1; S 1) | gravity of city size on tribute | (a) | HIGH. D: replaced nearest-city (alpha 0) in round 2, kept as "given" ablation row. |
| cityPersistence | true | fission.ts:66, allegiance.ts:108, power.ts:126, herders.ts:465, cities.ts:37 (5; T 1) | capital moves, revolts centre on cities, re-founding | (b) | HIGH. ~48 lines persistence.ts + 4 gate sites. Off path pinned by statehash pin #4. D: "no persistence" hypothesis row. |
| capitalMoveForeign M | 10 [1-50] | persistence.ts:37 (1) | size ratio a foreign city needs to take the capital | (a) | LOW-MED. No ablation, no sweep recorded, no test. Same-culture margin 1.25 is a hard-coded const (CAPITAL_MOVE_MARGIN). |
| cityRefoundRef U_ref | 1000 [100-20000] | power.ts:126 (1) | re-founding probability = foundingProbability * U / U_ref | (c) | LOW-MED. Appears only as `foundingProbability*urban/cityRefoundRef` so this term depends on p/U_ref; p (polities group) also drives surplus founding, so the pair is a redundant scale for the city term. No test, no evidence. |
| nucleation | true | tribute.ts:82 (1; T 2, S 2) | farmers near a city live in it | (b) | HIGH for city sizes, tiny code (1 gate + nucleation.ts 17 lines). Additionally requires `walls` and `cities` to have any effect (cities.ts:58 multiplies by `config.walls`), a hidden coupling documented only in decisions.md. Pinned off in statehash pin #4. |
| nucleationMax nu_max | 0.7 [0-1] | nucleation.ts:16 (1) | max share in town | (a) | MED. Used only as nu_max * min(1, I/I_ref); in the unsaturated regime only nu_max/I_ref matters. |
| nucleationInsecurity I_ref | 0.1 [0.01-1] | nucleation.ts:16 (1) | insecurity that saturates nucleation | (a)/(c) | MED. Tuned in the Oct 21 urban fix (history/2026-10-21-urban-fix.md). Partly redundant with nucleationMax (see above). |
| commuteKm | 30 [0-60] | tribute.ts:50 (1) | farmers within this travel distance may live in town | (a)/(d) | MED. A real distance but also fixed by hex scale (km, correct). |
| capitalShare kappa_cap | 0.15 [0-1] | tribute.ts:102 (1) | share of other cities' tribute sent on to capital | (a) | LOW-MED. No ablation, no sweep recorded; only matters for polities with 2+ cities. |
| walls | true | tick.ts:46; allegiance.ts:57,75; cities.ts:58,103 (6; T 15) | walls, conquest bar, sacks; also gates nucleation and insecurity tracking | (b) | HIGH. Switch carries three effects (walls, sacks, nucleation via cities.ts:58) and insecurity tracking (tick.ts:46: `(cities && walls) || devastation`). Pinned off in statehash pin #4. |
| wallStrength omega | 2 [0-10] | allegiance.ts:75 (+ explain/UI 4; T 3) | how much full wall raises conquest bar | (a) | HIGH; enters Rule 4, war cost and takeover bar (conquestBar). D: "that's why omega and c_war are set so consolidation-then-fragmentation works". |
| wallBuild g_W | 0.02 [0-0.1] | walls.ts:54 (1) | wall building speed | (a) | MED. Equilibrium W = a/(a+delta_W), a=g_W*I*min(1,T/T_wall): g_W and delta_W jointly set equilibrium; their sum sets speed. |
| wallTribute T_wall | 2000 [100-20000] | walls.ts:54 (1) | tribute at full building | (d)-ish/(a) | LOW. Absolute food, not scaled; only used as min(1, T/T_wall) |
| wallDecay delta_W | 0.002 [0-0.02] | walls.ts:55 (1) | wall decay | (a) | MED (see wallBuild). Design says half-life ~350 y; D has no sweep. |
| warCost | true | tick.ts:43; allegiance.ts:51 (2; T 4, S 1) | conquest costs the conqueror's heartland | (b) | HIGH. 66 lines war.ts + 5 lines in allegiance. Off pinned (pin #3) and used by milestone3. D: ablation hypothesis row. |
| warCostRate c_war | 0.5 [0-3] | allegiance.ts:52 (1; T 1) | war debt per unit defender strength | (a)/(c) | HIGH. Always `c_war*Pi*(1+wallTerm)/resistancePerPerson`, i.e. only ever the ratio c_war/rho of two params (rho also used in resistance, so not removable). |
| warLossMax q_max | 0.02 [0-0.5] | war.ts:52 (1; T 4) | max share of heartland cohesive people lost per pass | (a) | HIGH. D: cap lowered 0.05 to 0.02 in round 2 (0.05 held alluvium at 0.8 of K). Interacts with warCostRate (rate-limit regime vs debt regime). |
| sackLoss | 0.3 [0-1] | allegiance.ts:58 (1) | share of city people lost to a sack | (a) | LOW-MED. Only behind `cities && walls`. Not swept. |
| sackWallLoss | 0.2 [0-1] | allegiance.ts:62 (1) | walls lost to a sack | (a) | LOW. Same gate; |
| townLeaveYears | 0 [0-100] | cities.ts:76,77 (2) | townsfolk leave over N years (0 = at once) | (f) | LOW as shipped: the entire slow-leave branch (cities.ts:76-77, 99-101) is dormant at 0. D: variant tried (50 y), kept at 0 "revisit with Phase 4 trade". Default sits at range minimum. |

## Shocks (10)

| name | default [range] | where used | does | class | matters? / evidence |
|---|---|---|---|---|---|
| harvests | true | tick.ts:25,28,36; statics.ts:19; population.ts:46; production.ts:138; herders.ts:67,174 (8; T 16, S 1) | yearly rain/flood variability | (b) | HIGH. climate.ts is 529 lines (~all behind it) plus gates in 6 other files. Off path is the "static" world used by milestone2/3, population.test, herders.test STATIC, climate.test, pin #3. Not removable. |
| surplusMemory tau_S | 30 [1-100] | tick.ts:71 (1) | surplus moving-average length | (a) | HIGH (feeds power, tribute, founding, fission). D: 5 y tripled births; 30 chosen Oct 21. Only active with harvests on. |
| shockScaleKm | 400 [100-1500] | climate.ts:125 (1) | climate lattice spacing | (a)/(d) | MED. Statics-time (recomputed on setConfig). D: "Moran risk" with collapse-synchrony target. Never swept. |
| rainCv s_R | 0.25 [0-0.6] | climate.ts:287,478,490 (3) | log-sd of yearly rain | (a) | HIGH. Never swept; value from rainfall record. |
| shockDecadal | 0.3 [0-0.9] | climate.ts:311,452; validation.ts:263 (2; T 1) | variance share of 10-y component | (a)/(c) | MED. Coupled with shockCentennial: weights are variance shares, silently renormalised if sum > 1 (climate.ts:454-458) while each slider allows 0.9, so the joint range is partly meaningless. |
| shockCentennial | 0.1 [0-0.9] | climate.ts:311,453; validation.ts:264 (2; T 1) | variance share of 100-y component | (a)/(c) | MED (see above). Remaining share (1-d-c) is the white part, effectively a third derived parameter. |
| inflowCv s_F | 0.2 [0-0.6] | climate.ts:502 (1) | spread of off-map river inflows | (a) | LOW-MED (Egypt/Nile only in effect; no rule singles out the Nile, it applies to any off-map inflow). Not swept. |
| devastation | true | tick.ts:46; production.ts:139,147; herders.ts:174; population.ts:46; index.ts:232 (8; T 13, S 1) | insecurity cuts output | (b) | HIGH. Small code (~10 lines; shares `yieldFactor` path with harvests) but it keeps `updateInsecurity` running even when walls are off. Off path = static fast path (production.ts:139) needed by milestone tests. |
| devastationLoss epsilon | 0.5 [0-1] | production.ts:147, index.ts:232 (2) | output lost at insecurity 1 | (a) | HIGH. D: Oct 21, "epsilon 0.5 on ~50 y insecurity"; sweep of delta x kappa was for pressure, not eps. |
| floodResponse gamma | 1 [0-3] | climate.ts:506 (1) | irrigated access ~ F^gamma | (f)/(d) | LOW. Code special-cases gamma===1 (fast path); D explicitly rejects any other value ("wider not larger", Jack Oct 21). Candidate constant. |

## Pastoralists (17)

| name | default [range] | where used | does | class | matters? / evidence |
|---|---|---|---|---|---|
| pastoralists | true | statics.ts:24; tick.ts:27,31,32,41,45; walls.ts:34 (7; T 5, S 1) | herders (second population) on | (b) | HIGH. herders.ts 483 lines behind it; D: with raids/switching/takeovers run speed about halves. Off pinned (pin #3), population.test, herders.test, "no herders" row. |
| pastureYield | 0.04 [0-0.3] | herders.ts:48 (1) | pasture food as share of rain-fed farmland | (a) | HIGH for herder density. D: 0.04 gives 1/15 of farmer density (historical 1/10 to 1/30). |
| pastureRainMin | 100 [0-300] | herders.ts:46 (1; T 1) | no pasture below this rain | (a) | MED. Parallel to production `rainMin` (200). |
| pastureRainFull | 300 [100-600] | herders.ts:46 (1) | pasture proportional to rain up to this | (a) | MED. D: switched to proportional-to-rain Oct 22 after overlay check. |
| pastureFarmShare a | 0.9 [0-1] | herders.ts:69 (1) | share of pasture fields take | (a)/(f) | MED. D: 0.7 to 0.9 Oct 22. Sits near range top. |
| herderMigration | 4 [1-20] | herders.ts:120 (1; T 1) | herder migration multiple of farmers' | (c) | LOW-MED. Always the product `migrationRate*herderMigration`; if migrationRate is retuned this silently changes herders too. |
| switching | true | tick.ts:32; index.ts:233 (2; T 7, S 2) | farmers <-> herders | (b) | MED-HIGH (settles herders; supplies `outsiders` tracking, so takeovers' "inside" term is empty without it). ~55 lines. Off path only exercised by herders.test STATIC + ablation row. |
| switchRate s | 0.05 [0-0.3] | herders.ts:176 (1) | share switching per year | (a) | LOW. D: "rates 0.02-0.1 give the same picture". |
| switchMemory | 10 [1-50] | herders.ts:175 (1) | years of comparison | (a) | LOW-MED. |
| outerFrontier | true | culture.ts:273; asabiyya.ts:24 (3; T 5, S 1) | herder land counts as frontier + livelihood distance | (b) | MED. ~6 lines. Off path used only in culture.test, herders.test STATIC, ablation row. D: births -6 to -9%, longer lives. |
| livelihoodDistance | 0.6 [0-1.5] | culture.ts:284 (1; T 1) | distance added across herd/farm edge | (c) | MED. Doc: "at cultureFrontierDist it is a full frontier"; enters only as (d+LD)/cultureFrontierDist, so it is really a fraction of cultureFrontierDist (same 0.6 default). Any LD >= cultureFrontierDist makes the edge always a full frontier, so the upper 60% of its range (0.6-1.5) is wasted. |
| raids | true | walls.ts:34; tick.ts:27,45; index.ts:233; herders.ts:108 (5; T 5, S 2) | herders take surplus | (b) | HIGH. ~110 lines (raidShares, withinReach, raiderWeights, raidHarvest); ~19% of run time. D: "effect runs through insecurity". |
| herderReachKm lambda_h | 60 [10-200] | herders.ts:238,240,393,398 (4) | tribal reach | (a) | HIGH for raids and takeovers; hot (kernel size). D: cutoff factor TRIBAL_CUTOFF=2 is a code constant (3 costs 35% runtime). |
| raidMax | 0.3 [0-1] | walls.ts:35, herders.ts:248 (2; T 2) | max surplus share raided | (a) | MED. Surprising: insecurity hit = raid/raidMax = T/(T+Pi+R) is independent of raidMax, so raidMax only scales food taken, not the insecurity channel D says carries the effect. |
| takeovers | true | tick.ts:41; herders.ts:179,183 (3; T 4, S 4) | outsider takeovers | (b) | MED. ~120 lines. D: "built, not tuned" for 5th step; "still none at the core". |
| takeoverHardness | 10 [1-30] | herders.ts:406 (1) | tribal strength must exceed this x conquest bar | (a) | MED-HIGH for takeover count. D: chosen from 1/3/6/10 to land 2-8 takeovers per run. |
| outsiderYears | 100 [10-400] | herders.ts:205 (1) | fade of outsider identity | (a) | LOW-MED. Dead unless pastoralists && switching && takeovers all on. |

## Timeline (1)

| name | default [range] | where used | does | class | matters? / evidence |
|---|---|---|---|---|---|
| snapshotInterval | 50 [10-200] | timeline.ts:100,111 (2) | years between UI timeline snapshots | (d) | NO sim effect. Pure UI/memory infrastructure (timeline scrub), a code constant or Timeline constructor argument rather than a SimConfig slider. D: only docs/architecture.md mentions it (the memory budget 6,000 years x bytes/cell is tuned around 50). |

## Switch code-size and off-path dependency summary

| switch | code behind it | anything but ablation depends on off path? |
|---|---|---|
| culture | culture() ~75 lines + random seeding ~30 (file 289; frontierStrength/seedCulture are always live) | pin #3 (statehash), batch "given" row "no culture" |
| cultureFrontier | 1 line (culture.ts:281) | pin #3, culture.test |
| cities | ~400 lines (cities, tribute, walls, nucleation, persistence, war) + gates in allegiance/power/fission/herders | pin #3, milestone3 M3 config, cities.test |
| walls | walls.ts buildWalls ~10 lines + wallTerm + sack block ~8 + insecurity gate; also silently gates nucleation | pin #4, war.test, climate.test, cities.test |
| warCost | war.ts 66 + 5 lines allegiance | pin #3, milestone3, war.test |
| cityPersistence | persistence.ts 48 + ~25 lines in 4 sites (fission.ts:66 and herders.ts:465 duplicate the same "centre on largest-urban city" loop; moveCapitals uses citySize instead) | pin #4 |
| nucleation | 1 gate line + nucleation.ts 17 | pin #4 |
| harvests | climate.ts 529 + ~6 gates + averageSurplus | pin #3, milestone2, milestone3, population/herders/climate tests (STATIC world) |
| devastation | ~5 lines production.ts + insecurity gate | pin #3, milestone2/3, population/herders tests |
| pastoralists | herders.ts 483 | pin #3, population.test, herders.test |
| switching | ~55 lines (herders.ts:152-210) | herders.test STATIC only (ablation otherwise) |
| outerFrontier | ~6 lines | culture.test, herders.test only |
| raids | ~110 lines + 2 gates in walls/herders | herders.test only |
| takeovers | ~120 lines + `outsiders` tracking inside switching() | herders.test only |
| rule5 (outside slice) | asabiyya.ts 48 + fission.ts 86 | milestone3.test only; not in batch ablations |

## Lists

1. Merge candidates: livelihoodDistance -> fraction of cultureFrontierDist; cityRefoundRef -> a single "refoundRate"; shockDecadal/shockCentennial -> keep shares but clamp sliders so sum <= 1 (or express white share as the third value); herderMigration folded into a ratio to migrationRate (already is one); warCostRate / resistancePerPerson only appear as a ratio.
2. Constants: snapshotInterval, floodResponse (always 1), cultureSeedCount and cultureRandomStart (debug-only), wallTribute, capitalMoveForeign's margin, sackLoss/sackWallLoss (low sensitivity).
3. Dead: none truly unused; cultureSeedCount is dead on both shipped maps; outsiderYears dead unless three switches are on; townLeaveYears branch dormant at 0.
4. Off-path dead code: none of the 14 switches is dead, because statehash pins #3/#4 and milestone2/3 tests run off paths. Weakest: switching, outerFrontier, raids, takeovers (only herders.test and ablation use them off). cityPersistence/nucleation off only in pin #4.
5. Surprising: cityAbandonMin has three meanings; cityFoundMin<cityAbandonMin allowed by ranges; cultureFrontierDist reused in war.ts and persistence.ts; raidMax cancels out of the insecurity channel; `walls` secretly gates nucleation (and sacks) and insecurity tracking; shock shares can sum >1 and are silently renormalised; stale comment tick.ts:25 "(read by no rule yet)" for harvests; fission.ts and takeovers duplicate the largest-urban-city-centre loop; INSECURITY_YEARS=50 is a code constant whereas surplusMemory and switchMemory are sliders; no parameter in this slice has been ablated except via switches (most continuous knobs have no recorded sweep).

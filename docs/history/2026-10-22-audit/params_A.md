# Parameter audit A: production, population, movement, polities, asabiyya (52 params)

Method: every name grepped (word match) across sim/ ui/ scripts/ checks/. No destructuring of `config`/`cfg` exists anywhere (only `cfg[p.key]` in ui/params.ts, generic). "Sim sites" = non-test file:line. Every parameter in this slice is read by the sim; none is dead. Classes: a core knob, b switch, c redundant, d unit constant, e dead, f edge/off-by-default.
Hot path = runs every tick (production/growth/migration/asabiyya) or inside the Dijkstra every 5 yr. "Statics" = computed once at init (sim/statics.ts) and not re-read.

## Production (Rule 1) - all read by computeProductionStatics (once) unless noted

| name | default [min..max] | sim sites | does | class | matters? / evidence |
|---|---|---|---|---|---|
| irrigationBonus (β) | 3 [0..8] | production.ts:103; climate.ts:204,208 | yield multiplier for irrigated access, tops up missing rain | a | HIGH. Sets alluvium concentration. Only multiplies `access`, so interacts with irrigationFlowRef/Decay. |
| yieldPerKm2 | 12 [1..50] | production.ts:105; herders.ts:42 | food/km2 scale | a, partly c | HIGH. Rule 1 amplifies yield 2.4x into K (core-rules Sensitivities #1). Gauge-redundant with foodPerPerson (below). |
| rainMin | 200 [0..600] | production.ts:95,98; climate.ts:195,198,256 | rain at which rain-fed yield starts | a | HIGH for the dry Near East edge. Climate fOffset also reads it. |
| rainFull | 500 [100..1200] | production.ts:95; climate.ts:195 | rain at full yield | a | MED. Only enters as rainFull-rainMin span; could be one "span" knob. |
| slopeScale | 0.05 [0.005..0.3] | production.ts:99; climate.ts:197 | slope that halves yield | a | MED-LOW (flat alluvium; matters in Zagros/Anatolia). |
| irrigationFlowRef | 200 [10..2000] m3/s | production.ts:64 | flow giving full bank access (sqrt law) | a | MED. Same sqrt(flow/ref) shape as riverCrossFlowRef and riverNavFlowRef. |
| irrigationReachKm | 60 [0..150] | production.ts:68 | spread steps = round(reach/hexKm) | a, overlaps irrigationDecay | MED. Hard cutoff on a decaying tail: 0.6^6 = 4.7% access remains at the edge (x beta 3 = 14% of ideal yield), so it is a real cliff. On the 15 km map only multiples of 15 km matter (slider step 5 gives dead positions). |
| irrigationDecay | 0.6 [0..1] per 10 km | production.ts:71 | per-step access multiplier | a | MED-HIGH (width of alluvium). Docs: decisions "scale", per 10 km. |
| irrigationMaxSlope | 0.003 [0.0005..0.05] | production.ts:78 | cells steeper get no spread canals | c | MED. Default EQUALS irrigationSlopeScale (0.003); both say "canals need flat land" (hard gate + soft halving). Candidate merge. Only referenced in map-cleanup-notes. |
| irrigationSlopeScale | 0.003 [0.0005..0.05] | production.ts:92 | access/(1+(slope/s)^2) | a/c | MED. decisions: "Irrigation scaled by flatness: puts peak density on the southern alluvium". Note it also divides the bank cells' own access. |
| laborPerFood | 0.5 [0.1..0.9] | production.ts:106,164; herders.ts:49 | L = laborPerFood x Ymax; K = x* L | a, c | HIGH. Only meaningful through k = c*laborPerFood/(1-sigma) in capacityPerLabor (production.ts:164) and as L. Must keep k<1. |
| marshYield | 0.7 [0..3] | production.ts:105; climate.ts:204,209 | food of full marsh vs ideal rain-fed | a | LOW-MED (few marsh cells, but Hawizeh/Sealand/Nile delta). Jack Oct 18: "err on the side of historicity" (~40% of irrigated alluvium). |
| marsh | true | production.ts:104; climate.ts:199; movement.ts:36 | switch: marsh food + travel cost | b (given) | LOW as live knob; ablation row "no marsh". NOTE herders.ts:47 reads map.marsh ungated, so `marsh:false` still keeps herders off marsh. |
| oasis | true | production.ts:100; climate.ts:200 | switch: spring-fed irrigation | b (given) | LOW. Ablation row "no oases". |
| playa | true | production.ts:51,78 path; climate.ts:202; herders.ts:47 | switch: salt flats unfarmed | b (given) | LOW. Ablation row "no playas". Added Oct 22 (Jack approved). |

## Population (Rule 2) - hot path

| name | default [range] | sim sites | does | class | matters? / evidence |
|---|---|---|---|---|---|
| growthRate (r) | 0.02 [0..0.05] | population.ts:17; herders.ts:104 | logistic speed | a | MED. Only changes speed to K (fast vs 2,000 yr), and Rule 2 equilibrium independent of r; but affects recovery after devastation/harvests. |
| foodPerPerson (c) | 1 [0.5..2] | production.ts:137,164; population.ts:17,19,39; herders.ts:103; cities.ts:36 (+UI explain) | food unit per person | c/d | HIGH (7 sim sites). Pure unit choice: scaling c and yieldPerKm2 together leaves people unchanged and rescales every food-valued constant (theta, Theta_h, R0, rho, tau). Only yieldPerKm2/c and laborPerFood*c are dynamically distinct. Default 1 = the identity. Candidate to freeze at 1. |
| setAsideShare (sigma) | 0.2 [0..0.5] | production.ts:164; population.ts:18; herders.ts:105 | share of Y never feeding growth; equilibrium surplus = sigma Y | a | HIGH. Surplus is the thin margin (Sensitivities #2). decisions: user-approved spec change; sigma=0 starves Rules 3-5. |
| migrationRate (m) | 0.05 [0..0.5] | population.ts:40; herders.ts:120 | migration flux | a | MED. |
| maxOutflowFraction | 0.2 [0..0.5] | population.ts:63; herders.ts:135 | cap on yearly outflow | d/a | LOW-MED stability clamp ("u can blow up where Y~0"). More a numerical guard than a tuning knob. |
| initialPopFraction | 0.1 [0.01..1] onReset | index.ts:146; herders.ts:96 | start population as fraction of L | a (start cond.) | LOW after ~200 yr; shifts early founding timing. |

## Movement and rivers - mostly statics (edgeCostParts / buildMoveGraph, once), used by every Dijkstra afterwards

| name | default [range] | sim sites | does | class | matters? / evidence |
|---|---|---|---|---|---|
| crossSlopeCost | 20 [0..100] | movement.ts:44 | slope travel cost | a | MED-HIGH (feeds migration crossCost AND power projection). |
| riverCrossKm | 200 [0..400] | movement.ts:38 | cost to cross a full-size river | a | HIGH ("rivers as frontiers" target). |
| riverCrossFlowRef | 500 [10..2000] | movement.ts:47 | flow for full crossing cost | a/c | MED. Same default as riverNavFlowRef; same sqrt-saturation form as irrigationFlowRef. |
| marshCrossCost | 4 [0..12] | movement.ts:45 | marsh travel cost | a | MED. decisions: below ~4 marsh is not a refuge, at 6 alluvium almost never unified; 4 chosen. |
| ownedRiverFactor | 0.1 [0..1] | search.ts:46,69 | crossing multiplier if polity holds both banks | a | MED (in search hot loop). |
| riverNavMinFlow | 100 [0..1000] | movement.ts:117 | min flow to be on the river network | a | MED. |
| riverNavFlowRef | 500 [10..2000] | movement.ts:118 | flow for full navigability (cost floor 0.25 clamp) | a/c | LOW-MED. With nav clamped at 0.25, flows below ref/16 are all equal. |
| riverTravelCost | 0.2 [0.05..2] | movement.ts:120 | downstream cost per km | a | HIGH. Rejected: 0.15 + boarding 10 km unified the alluvium early (decisions). |
| riverUpstreamFactor | 4 [1..8] | movement.ts:217 | towing multiplier upstream | a | MED-HIGH (Egypt vs Mesopotamia split). |
| windAssistRef | 3 [0.5..10] | movement.ts:218,232 | wind (m/s) for free sailing upstream | a / f | MED. 0 = rule off ("no wind rule" ablation) but 0 is OUTSIDE the slider range (min 0.5): switch hidden in a number. Hand-set Nile discount rejected as railroading. |
| riverBoardKm | 20 [0..100] | movement.ts:197 | cost to board/leave river | a | MED. See surprise (5a). |

## Polities (Rules 3-4)

| name | default [range] | sim sites | does | class | matters? / evidence |
|---|---|---|---|---|---|
| adminReachKm (lambda) | 30 [5..100] | power.ts:46; tribute.ts:51; hinterland.ts:66 | decay scale of power, of tribute, AND the founding hinterland radius (3 lambda) | a | VERY HIGH: one knob drives three rules. decisions: bigger reach => empires that never break. |
| extractionRate (tau) | 1 [0.05..2] | power.ts:28 (index.ts:262 display only) | power = tau x sum(S+ A) | c | HIGH but a GAUGE: power is only ever compared to resistance (R0, rho, projectionFloor), the war price (proj/rho) and herder raid T/(T+pi+R) - all invariant if tau, rho, R0, projectionFloor scale together. Doc: "set to 1". Candidate to remove. |
| foundingThreshold (theta) | 150 /10km hex [10..1000] | fission.ts:71; herders.ts:434; power.ts:119; allegiance.ts:118 | breakaway bar in fission; since Oct 22 also the unit for the founding floor and microstate lapse | a | HIGH. Label says only "breakaway needs" - now has 4 jobs. |
| hinterlandThreshold (Theta_h) | 2500 [100..20000] | power.ts:118 (+ui/overlays.ts:328) | pooled-surplus bar for founding | a | HIGH (Egypt 22/24 vs 13 without hinterland; decisions). |
| foundingFloor | true | power.ts:119; allegiance.ts:118 | switch: floor + microstate lapse | b, c | MED. EXACTLY equivalent to foundingFloorShare=0 (floor 0 and lapse bar 0). Redundant switch. Live ablation row. |
| foundingFloorShare | 0.5 [0..2] | power.ts:119; allegiance.ts:118 | founder's own surplus must reach share x theta | a | MED. Enters the lapse bar only as the product lapseShare x floorShare x theta. |
| microstateLapseShare | 0.7 [0..1] | allegiance.ts:118 | hysteresis on lapse | a | LOW-MED. decisions: at 1.0 lapsed cells re-founded (+19% foundings). |
| microstateCells | 2 [0..10] | allegiance.ts:118,123 | max size that can lapse (0 = never) | a/b | LOW-MED. 0 also disables lapse (third way to disable it). |
| foundingProbability (p) | 0.01 [0..0.1] | power.ts:126,130 | yearly founding probability | a | MED. Also scales city re-founding (/cityRefoundRef). Per-area scaling via hexScale. |
| resistancePerPerson (rho) | 0.3 [0..1] | asabiyya.ts:47; allegiance.ts:52; herders.ts:236,344 | R = R0 + rho P A | a/c | HIGH (4 sites; resistance, war price, herder strength). Gauge-tied to tau. decisions: rho P A stays per cell (dividing by area made 15 km polities rarely split). |
| baseResistance (R0) | 10 /10km hex [0..200] | asabiyya.ts:47; herders.ts:237 | baseline resistance | a | MED. Our addition; sets how small a polity is "safe". |
| hysteresis (h) | 0.2 [0..1] | allegiance.ts:48,82 | border flicker guard | a | MED-HIGH (all ownership changes). |
| projectionFloor | 1 [0.1..20] | power.ts:47 | Dijkstra cutoff on projected power | d | LOW as intended (perf), but a correctness hazard: doc says it "must stay below the smallest local resistance (R0 x area)". Slider can break that (max 20 > R0 10). Should be derived (e.g. 0.1 x R0 x area). |
| fieldInterval (N) | 5 [1..20] | tick.ts:35; power.ts:131; cities.ts:74,77; walls.ts:32,56; culture.ts:185 | years between field passes | d | HIGH reach (7 sites in 5 files) but it is a discretisation step; founding prob, urban relax, wall decay, culture dt all compensate for it, others (allegiance churn, hysteresis) do not, so changing it changes results. |

## Asabiyya (Rule 5)

| name | default [range] | sim sites | does | class | matters? / evidence |
|---|---|---|---|---|---|
| rule5 | true | tick.ts:33,40 | switch: asabiyya update + fission | b | Off-path = two skipped calls; used ONLY by checks/milestone3.test.ts (not in ABLATIONS). With it off A stays at 0.5 forever (apart from war-loss/capital-loss tweaks), no fission. Retire candidate. |
| asabiyyaGrowth (r_A) | 0.1 [0..0.3] | asabiyya.ts:26 | frontier logistic growth | a | HIGH. |
| asabiyyaDecay (delta) | 0.0075 [0..0.05] | asabiyya.ts:27 | interior decay | a | VERY HIGH: "the churn lever" (Sensitivities #4). History: 0.015 -> 0.01 (Oct 20) -> 0.0075 (Oct 21, Jack). 0.005 fails consolidation. |
| asabiyyaMin | 0.01 [0.001..0.3] | allegiance.ts:150; asabiyya.ts:28; war.ts:64 | floor so growth can restart | a | MED. decisions: "lever for rise-and-fall". |
| centerLossPenalty | 0.2 [0..1] | allegiance.ts:148 | A lost when capital falls | a | LOW-MED (fires only on center moves). |
| initialAsabiyya | 0.5 [0..1] onReset | index.ts:147 | start value | a (start cond.) | LOW (dynamics wash it out within ~1/delta = 130 yr). |

## Summary lists

1. Merge:
 - irrigationMaxSlope + irrigationSlopeScale (both 0.003, same idea: hard gate + soft halving; keep one, or gate = k x scale).
 - tau (extractionRate) into rho/R0/projectionFloor: exact scale gauge. Freeze tau = 1.
 - foodPerPerson / yieldPerKm2 / laborPerFood: three knobs, two dynamical degrees (yield/c and laborPerFood*c); freeze c = 1.
 - foundingFloor switch == foundingFloorShare = 0 (also microstateCells = 0 or lapseShare = 0 disables just the lapse). Four params for two behaviours.
 - riverCrossFlowRef and riverNavFlowRef (both 500, same sqrt-saturation form as irrigationFlowRef).
 - rainMin/rainFull: only the span matters beyond rainMin.
2. Constants: foodPerPerson (=1), extractionRate (=1), projectionFloor (derive from R0 x area), maxOutflowFraction (stability clamp), fieldInterval (discretisation), initialPopFraction/initialAsabiyya (start conditions, low impact; keep if you want start-state experiments), riverNavFlowRef.
3. Dead: none in this slice (every param has >=1 sim read).
4. Off-paths that are test-only or settled: rule5 (milestone3 test only, no ablation row); marsh/oasis/playa/windAssistRef=0 (givens, ablation rows only, but marsh also ungated in herders so the off-path is already inconsistent); foundingFloor off (milestone3 + live row, equals share = 0).
5. Surprising:
 a. movement.ts comment/docs say "Boarding + alighting is at least a full river crossing, so the network never becomes a free way across a contested river", but the code uses boardCost = riverBoardKm/10 = 2 units each way (4 total) vs a crossing of up to 20 units; nothing enforces the comment. For rivers on the network (flow >= 100) a cell->vertex->cell hop across costs 40 km vs 89-200 km for the direct crossing. Check intent.
 b. adminReachKm silently also sets the founding hinterland radius and tribute decay.
 c. windAssistRef off-value 0 lies outside its slider range.
 d. herders.ts:47 ignores config.marsh (and oasis) but honours config.playa.
 e. projectionFloor slider max (20) exceeds R0 x area (10), violating its own documented safety condition.
 f. foundingThreshold label ("breakaway needs") is stale: it now defines the founding floor and microstate lapse bar too.
 g. irrigationReachKm slider step 5 is finer than hexKm (15 km map uses round(reach/15)).
 h. docs/decisions.md has little tuning evidence for most movement/production knobs (irrigationBonus, growthRate, migrationRate, crossSlopeCost, hysteresis, rho, R0, tau, p, rA, fieldInterval, initialAsabiyya have none).

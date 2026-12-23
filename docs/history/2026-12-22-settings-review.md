# Which settings matter (Dec 22, 2026)

Evidence for a shorter settings panel. **The panel and the score changes below were made the same evening** (the switch `towns` joined the shown ones later); no switch or mechanism was removed. Two knob screens (`npm run screen`) on the floodplain farmland, seeds 13–36, 2,750 years, 60 measures; an effect counts at |z| ≥ 4. First: all 96 live numeric settings, ÷1.2 to ×1.2, 512 runs. Second: the 30 that moved nothing, halved and doubled, 256 runs. Then every mechanism switched off in turn (seeds 13–20). Reports: `screen-knobs`, `screen-quiet`, `ablation-dec`.

Read with care: effects are averages around today's defaults, and "moves many measures" doesn't mean "worth playing with". What to show is a judgement.

## Show (27 sliders, 8 switches)

| Setting | Measures moved | Strongest effect, low → high |
| --- | --- | --- |
| `yieldPerKm2` (yield per km²) | 30 | Largest city +2e+04 |
| `irrigationBonus` (β irrigation bonus) | 20 | Herders % of people −1.9 |
| `rainCv` (s_R yearly rain spread) | 20 | Herders % of people +1.4 |
| `setAsideShare` (σ set-aside share) | 31 | Births per century −45 |
| `growthRate` (r growth rate) | 7 | Population swing % +6.9 |
| `riverTravelCost` (river travel cost (× flat km)) | 10 | Egypt united % of the time −12 |
| `crossSlopeCost` (cost per unit slope (× flat km)) | 5 | Urban % highlands −0.67 |
| `adminReachKm` (λ administrative reach (km)) | 31 | Urban % alluvium −6 |
| `memoryYears` (years for city memory to build) | 7 | People in vassal states % −1.3 |
| `foundingThreshold` (θ surplus a breakaway needs (per 10 km hex)) | 15 | Births per century −44 |
| `resistancePerPerson` (ρ resistance per cohesive person) | 19 | Annexations per century +5.9 |
| `hysteresis` (h border hysteresis) | 0 (28 at ½ and ×2) | Herders % of people −0.28 (½ → ×2) |
| `armyReach` (army reach (× administrative reach)) | 21 | People in vassal states % +4.8 |
| `submitRatio` (strength at which submission is even odds) | 15 | People in vassal states % −3.7 |
| `vassalLevy` (levy (share of a vassal's power)) | 8 | Breaks per 100 y under kin −0.064 |
| `rulerSpread` (spread of rulers' tempers) | 11 | Breaks under a new king % +3 |
| `asabiyyaGrowth` (r_A frontier growth) | 8 | significant −3.1 |
| `asabiyyaDecay` (δ interior decay) | 10 | of whole states +14 |
| `cultureDrift` (σ capital drift per √year) | 0 (18 at ½ and ×2) | Breaks per 100 y under foreigners +0.1 (½ → ×2) |
| `commuteKm` (farthest commute to fields (km)) | 5 | Largest city +2.9e+04 |
| `nucleationMax` (ν_max share living in town under constant war) | 4 | Urban % alluvium +8.1 |
| `haulKm` (h food haul (km)) | 13 | Urban % alluvium −4.4 |
| `sackMemoryLoss` (city memory lost in a sack) | 0 (4 at ½ and ×2) | Alluvium united % of the time −7.5 (½ → ×2) |
| `devastationLoss` (ε output lost at full insecurity) | 20 | Herders % of people +0.95 |
| `pastureYield` (pasture yield (× rain-fed farmland)) | 13 | Herders % of people +4 |
| `herderReachKm` (λ_h tribal reach (km)) | 19 | Raid load % +1.3 |
| `raidMax` (most surplus a raid takes) | 4 | Raid load % +0.84 |

Switches: `vassals`, `cities`, `walls`, `culture`, `harvests`, `devastation`, `pastoralists`, `raids`.

## Hide, but keep in the config (63)

Map inputs, start conditions, shapes of curves, and settings that overlap with a shown one (`laborPerFood`, the strongest of all, mostly does what `yieldPerKm2` does).

| Setting | Measures moved | Strongest effect, low → high |
| --- | --- | --- |
| `laborPerFood` (labor per food (L / Ymax)) | 44 | Urban % highlands −4.7 |
| `rainMin` (rain-fed minimum (mm)) | 26 | Dry margins % of people −2.8 |
| `rainFull` (rain-fed full yield (mm)) | 20 | Herders % of people +1.8 |
| `slopeScale` (slope halving yield) | 20 | Herders % of people −1.7 |
| `reachFloorKm` (λ₀ reach with no city memory (km)) | 20 | Stasis −0.29 |
| `hinterlandKm` (hinterland scale (km)) | 17 | Submissions per century +50 |
| `riverBoardKm` (board / leave river (km of flat land)) | 16 | Rivers as frontiers +0.79 |
| `gddFull` (degree days for full yield) | 11 | Herders % of people +0.81 |
| `hinterlandThreshold` (Θ_h hinterland surplus to found) | 11 | Submissions per century −28 |
| `surplusMemory` (τ_S years of surplus behind power) | 11 | Breaks per 100 y under kin −0.041 |
| `irrigationFlowRef` (flow for full irrigation (m³/s)) | 10 | Largest city −9e+03 |
| `irrigationDecay` (irrigation decay per 10 km) | 10 | Herders % of people −0.76 |
| `vassalLeave` (hold at which breaking free is even odds) | 8 | Breaks per 100 y under kin +0.11 |
| `shockScaleKm` (weather scale (km)) | 8 | Synchrony φ_P +0.079 |
| `pressureFull` (P/K at which all surplus can be taken) | 7 | First city of 1,000, Egypt (year) +29 |
| `rulerDoubt` (uncertainty of rulers' judgement) | 7 | Breaks per 100 y under kin +0.073 |
| `coldYieldFloor` (t₀ yield at the coldest (× warm)) | 6 | Herders % of people −0.57 |
| `baseResistance` (R₀ baseline resistance (per 10 km hex)) | 6 | Raid load % −0.23 |
| `annexYears` (years before annexation) | 6 | Annexations per century −3.2 |
| `cultureFrontierMin` (frontier strength, same-culture border) | 6 | significant −2.2 |
| `windAssistRef` (upstream wind for free sailing (m/s)) | 5 | Egypt united % of the time −14 |
| `foundingFloorShare` (founding floor (× θ)) | 5 | Annexations per century −2.7 |
| `cityFoundMin` (people a capital's tribute must feed to found a city) | 4 | Urban % highlands −0.38 |
| `nucleationInsecurity` (I_ref insecurity that counts as constant war) | 4 | Urban % Egypt −2.9 |
| `shockDecadal` (share of weather in decades) | 4 | Population swing +0.094 |
| `inflowCv` (s_F off-map inflow spread) | 4 | Stasis −0.1 |
| `pastureRainMin` (pasture rain min (mm)) | 4 | Herders % of people −1.2 |
| `pastureRainFull` (pasture rain full (mm)) | 4 | Herders % of people −1.9 |
| `cityAttraction` (α pull of city size on tribute (0 = nearest)) | 3 | Urban % alluvium −5.2 |
| `pastureFarmShare` (a pasture lost to fields) | 3 | Herders % of people −0.5 |
| `takeoverHardness` (takeover hardness (× conquest bar)) | 3 | significant −2.8 |
| `irrigationReachKm` (irrigation reach (km)) | 2 | Dry margins % of people −0.46 |
| `initialPopFraction` (starting population (× L)) | 2 | First city of 1,000, Egypt (year) −54 |
| `vassalCulture` (χ pride against foreigners) | 2 | People in vassal states % −1.2 |
| `vassalGuard` (overlord's protection) | 2 | Stasis % +1.3 |
| `reignYears` (mean reign (years)) | 2 | Breaks under a new king % −12 |
| `cultureFrontierDist` (distance for a full frontier) | 2 | People in vassal states % +1.6 |
| `wallStrength` (ω conquest bar per unit of wall) | 2 | Annexations per century −1.6 |
| `marshYield` (full-marsh food (× ideal rain-fed)) | 1 | Urban % Egypt −1.5 |
| `forestUncleared` (φ forest left standing) | 1 | Herders % of people +0.27 |
| `asabiyyaMin` (asabiyya floor) | 1 | Alluvial density +0.05 |
| `shockCentennial` (share of weather in centuries) | 1 | Margins cycle (corr.) −0.028 |
| `gddLow` (degree days for t₀ (°C·d > 5 °C)) | 0 (19 at ½ and ×2) | Herders % of people +1.1 (½ → ×2) |
| `fishYieldPerKm` (fish per km of coast) | 0 (2 at ½ and ×2) | Dry margins % of people +0.12 (½ → ×2) |
| `migrationRate` (m migration rate) | 0 (8 at ½ and ×2) | Settled outsiders % (alluvium) +0.045 (½ → ×2) |
| `riverCrossKm` (river crossing cost (km of flat land)) | 0 (3 at ½ and ×2) | Largest city −1e+04 (½ → ×2) |
| `riverNavFlowRef` (flow for full navigability) | 0 (2 at ½ and ×2) | Takeovers per run −6.2 (½ → ×2) |
| `riverUpstreamFactor` (upstream cost factor, no wind (towing)) | 0 (12 at ½ and ×2) | Rivers as frontiers +0.3 (½ → ×2) |
| `memorySpillKm` (city memory spillover (km)) | 0 (9 at ½ and ×2) | Urban % highlands +0.29 (½ → ×2) |
| `memoryFullPower` (state power for full memory) | 0 (15 at ½ and ×2) | Breaks per 100 y under kin +0.033 (½ → ×2) |
| `microstateLapseShare` (microstate lapse (× floor)) | 0 (9 at ½ and ×2) | Changes of side per century −25 (½ → ×2) |
| `foundingProbability` (p founding probability) | 0 (9 at ½ and ×2) | Births per century +15 (½ → ×2) |
| `armyReachFloor` (army reach with no city memory) | 0 (6 at ½ and ×2) | Breaks per 100 y under kin −0.034 (½ → ×2) |
| `initialAsabiyya` (starting asabiyya) | 0 (7 at ½ and ×2) | First city of 1,000, Turkmenistan (year) +1.1e+02 (½ → ×2) |
| `cultureContact` (κ contact rate) | 0 (3 at ½ and ×2) | People in vassal states % +1 (½ → ×2) |
| `cultureAssimilation` (γ assimilation by rulers) | 0 (8 at ½ and ×2) | Herders % of people +0.1 (½ → ×2) |
| `cityAbandonMin` (cities smaller than this are abandoned) | 0 (2 at ½ and ×2) | Urban % highlands −0.29 (½ → ×2) |
| `wallBuild` (g_W wall building per year) | 0 (14 at ½ and ×2) | People in vassal states % −2.6 (½ → ×2) |
| `wallTribute` (tribute for full building speed) | 0 (3 at ½ and ×2) | Sacks per century +2.7 (½ → ×2) |
| `wallDecay` (δ_W wall decay per year) | 0 (2 at ½ and ×2) | People in vassal states % +1.1 (½ → ×2) |
| `warCostRate` (c_war losses per unit of defender strength) | 0 (8 at ½ and ×2) | Herders % of people +0.28 (½ → ×2) |
| `warLossMax` (q_max most cohesive people lost per pass) | 0 (11 at ½ and ×2) | Herders % of people +0.42 (½ → ×2) |
| `offmapCohesion` (off-map herders' cohesion) | 0 (2 at ½ and ×2) | Dry margins % of people +0.062 (½ → ×2) |

## Turn into fixed values (7)

They move at most one measure even at half and double (`fieldInterval` is the time step and shouldn't be a setting).

| Setting | Measures moved | Strongest effect, low → high |
| --- | --- | --- |
| `sackLoss` (share of city people lost to a sack) | 0 (1 at ½ and ×2) | Sacks per century −3.3 (½ → ×2) |
| `riverNavMinFlow` (min navigable flow (m³/s)) | 0 (1 at ½ and ×2) | Rivers as frontiers +0.16 (½ → ×2) |
| `marshCrossCost` (marsh crossing cost (× flat km)) | 0 (1 at ½ and ×2) | People in vassal states % −0.59 (½ → ×2) |
| `memoryContactKm` (city memory contact scale (km)) | 0 (0 at ½ and ×2) |  |
| `riverCrossFlowRef` (flow for full crossing cost) | 0 (0 at ½ and ×2) |  |
| `sackWallLoss` (walls lost to a sack) | 0 (0 at ½ and ×2) |  |
| `fieldInterval` (years between field passes) | not tested |  |

## Switches

- **Decided or map data, so they needn't show** (switches that tests rely on would stay in the code): `marsh`, `oasis`, `playa`, `thermal`, `forest`, `fishing`, `landPressure`, `foodHaul`, `cityMemory`, `rule5`, `cultureFrontier`, `cityPersistence`, `nucleation`, `warCost`, `switching`, `offmapSteppe`.
- **Off and never adopted:** `raidWalls` (with `raidWallShield`): remove. `canals` (five settings): keep until the birth-of-cities and salt designs are settled.
- **No visible effect on any target when switched off** (8 seeds): `takeovers` (~8% of run time in October) and `outerFrontier`. Mend or cut.

## What the mechanism test says about the rest

- **Overlords make history stiller.** Without them the alluvium breaks up on 7 of 8 seeds more than with them, the median state lasts 289 years instead of 386, and stasis falls from 24.5 to 19.5%. But Egypt never passes its target.
- **City memory** is what gives city-states their time before big states (score 0 without it).
- **Big cities are mostly farmers living in town** (`nucleation`): without it the largest city is ~14,000 instead of ~55,000.
- **Weather** drives the population swings, and **devastation** and **herders' raids** hold back births (147 and 151 a century without them, against 117).

## Scores worth changing

Stasis should be a range, not a floor (stiller scores higher today). Consolidation's 25% bar was set for single states; `interregna` (sim/regional.ts) is the candidate. Egypt's target should judge Egypt, not a race with the alluvium. Alluvial concentration, density, population swing and rivers pass on every seed under nearly every change, so they guard but don't inform.

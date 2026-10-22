# Decisions

Why parameters and mechanisms are the way they are: tuned values, choices the spec left open, and things that were **tried and rejected** (so nobody re-tries them). Moved here from CLAUDE.md on 2026-10-21, grouped by rule. Dates are the date of the decision; "Jack" means Jack decided or approved.

How to use it: **before changing rule X, read section X here and the matching "Revised" notes in [core-rules.md](core-rules.md).** When you make a new decision, add it to its section (date, who, why, and what was rejected), and add a "Revised" note to core-rules.md if a rule's equation or meaning changed. Spec equations are changed only after asking Jack.

Contents: [Start and scale](#start-and-scale) · [Production (Rule 1)](#production-rule-1) · [Population (Rule 2)](#population-rule-2) · [Power and founding (Rule 3)](#power-and-founding-rule-3) · [Movement, rivers and wind](#movement-rivers-and-wind) · [Allegiance (Rule 4)](#allegiance-rule-4) · [Asabiyya and fission (Rule 5)](#asabiyya-and-fission-rule-5) · [Culture](#culture) · [Cities, walls and war](#cities-walls-and-war) · [Shocks and population (Phase 2)](#shocks-and-population-phase-2) · [Pastoralists (Phase 3)](#pastoralists-phase-3) · [Map data](#map-data) · [Mechanism switches and ablation](#mechanism-switches-and-ablation) · [Bookkeeping that no rule reads](#bookkeeping-that-no-rule-reads)

## Start and scale

- **Start condition (v0):** farming already everywhere suitable; every cell starts at `initialPopFraction` × L. A ~5000 BCE start is a later idea (ROADMAP Phase 7).
- **Polity ids** start at 1 and polity k is always `polities[k - 1]`.
- **Scale** (Revised Oct 18; core-rules.md "Scale"): no parameter is per hex.
  - Distances are in km: `adminReachKm`, `riverCrossKm`, `riverBoardKm`; slope, marsh and river travel are rates per km.
  - The sim counts costs in units of 10 km (`COST_UNIT_KM`), so the 10 km map is bit-identical to the old per-hex code (`scripts/statehash.ts` checks this).
  - Per 10 km hex, scaled by cell area: θ (and founding probability), R₀; `irrigationDecay` is per 10 km.
  - **ρPA stays per cell.** Dividing it by area made 15 km polities almost never split (the frontier band is one hex wide).
  - Slope is always sampled at 1.25 km (`SLOPE_RES_M`).

## Production (Rule 1)

- **Carrying capacity:** L = laborPerFood × Ymax, so K = x\* L with x\* from `capacityPerLabor()` (sim/rules/production.ts).
- **Irrigation scaled by flatness** (`irrigationSlopeScale`): canals need flat land, which is what puts peak density on the southern alluvium.
- **Irrigation tops up missing rain** instead of stacking on it (`irrigationTopUp`, Oct 20 variant; adopted and switch removed Oct 21). Keeps alluvial concentration at 24/24 on the Near East map (6 without it). Core-rules Rule 1, "Revised".
- **Marsh food** (Jack, Oct 18: "err on the side of historicity"; sources in core-rules.md): Ymax = (1 − m) × farm + m × `marshYield` (0.7, ~40% of a median irrigated alluvium cell; 1950s Ma'dan vs irrigated-farmer densities). It needs no rain or river, so the Hawizeh is inhabited.
- **Playas** (Oct 22, Jack approved): the salt-flat share of a cell grows nothing and canals don't spread onto a mostly-playa cell (core-rules Rule 1, "Added"). A given, like marsh and oases. Rejected for the Kavir: transmission losses along rivers (no loss law on mean flow ends a 48 m³/s desert river without also cutting the Euphrates, which is already low), and a higher runoff threshold everywhere (it removes the Kur and the Mand with it).
- **Oases** (Oct 20): a cell's `oasis` share is fully irrigated in Rule 1 (access = riverAccess + o(1 − riverAccess)); no new parameter, it uses β. Areas and sources are in `oases.json`; several are rough estimates.

## Population (Rule 2)

- **Set-aside share σ** (`setAsideShare`; user-approved change to the spec): dP = r (Y(1 − σ) − cP)/c, so equilibrium surplus is S = σY instead of 0. Without it Rules 3–5 have nothing to extract.
- **Migration** caps a cell's yearly outflow at `maxOutflowFraction` of its people (u can blow up where Y is ~0).

## Power and founding (Rule 3)

- **Power projects over 12 neighbors:** the 6 adjacent cells plus 6 second-ring "diagonals" at √3/2 of the cheaper 2-step path, so distance contours are near-circular (<6% anisotropy vs ~15%). Ownership-independent diagonal costs are precomputed in the move graph.
- **`projectionFloor` must stay below the smallest local resistance;** then the Dijkstra cutoff never changes an outcome.
- **τ (extraction) = 1:** power is the full cohesion-weighted surplus. With small τ a lone founder can never out-project its neighbors' resistance once population has settled.
- **Founding on pooled unclaimed surplus** within 3λ vs `hinterlandThreshold` (sim/rules/hinterland.ts); `foundingHinterland`, Oct 20 variant, adopted and switch removed Oct 21. θ is now only fission's bar. Egypt 22/24 vs 13 without it.
- `costSearch` (sim/rules/search.ts) is the one Dijkstra over the move graph; power projection and tribute both use it.

## Movement, rivers and wind

- **Movement graph** (sim/rules/movement.ts): boarding + leaving the river network costs at least a full river crossing, so the network is never a free way across a contested river. Holding both banks cuts the crossing cost to `ownedRiverFactor`.
- **Rivers** (Revised Oct 18; Jack: no rule may single out a river; let history emerge from general mechanisms, don't railroad):
  - Downstream costs `riverTravelCost` 0.2 of land per km. Upstream is towed at `riverUpstreamFactor` 4.
  - The upstream factor falls to 1 with a tailwind of `windAssistRef` (3 m/s) along the course over `COURSE_KM` (40 km).
  - This sails the Nile and tows the Tigris/Euphrates. A hand-set Nile discount passed 23/24 and was **rejected** (Jack: railroading). Making all rivers cheaper instead (0.15, boarding 10 km) passes Egypt 10/12 but unifies the alluvium early (city-states first 1/12, rivers as frontiers 0/12): also rejected.
  - The wind itself is data: the per-cell annual mean from NCEP/NCAR reanalysis (`wind.py`; `windX`/`windY`, m/s, grid frame, y down).
- **Marsh crossing** (Jack, "err on the side of historicity"): crossCost gains `marshCrossCost` × mean marsh fraction of the two cells (terrain part, so ownership never waives it). Default 4: "a strong refuge, not an impenetrable one" (the Sealand).
  - Below ~4, marsh cells changed rulers more often than dry land (no refuge); at 6 the alluvium almost never unified.
  - Seeds 13–36 at 4 (Oct 18 numbers): consolidation 19/24, rivers as frontiers 21/24, city-states first 22/24 (the misses unify at year 275, threshold 300).
- **Cataracts:** a marked vertex gets no downstream link in the move graph.
- **Egypt** (Oct 18, Jack): no Egypt-specific rule. The explanation has to come from general mechanisms (wind on the river, desert circumscription, one culture along one corridor, an outer frontier). The wind rule took Egypt 2 → 4/24, culture 4 → 16/24; since Phase 1, 22/24. Full account: core-rules.md "Validation targets", [history/2026-10-18-milestones-1-6-near-east.md](history/2026-10-18-milestones-1-6-near-east.md).

## Allegiance (Rule 4)

- **Resistance R = R₀ + ρPA** with a small baseline R₀ (our addition); ρPA (cohesive people) is the main term.
- **Unfarmed land (Ymax = 0) can't be claimed,** and doesn't count as "others" for the asabiyya frontier: borders stop where farming stops instead of at a fixed reach (which drew hexagons).
- **Tried and rejected:** requiring conquerors to beat local resistance R_j to take an owned cell (more churn, not less).
- Walls raise both Rule 4 bars by ω W (see Cities).

## Asabiyya and fission (Rule 5)

- **Decay δ = 0.0075** (Oct 21, Jack, with Phase 2; was 0.01): on the harvests + devastation base it cuts births 175 → 152 per century with every target holding; 0.005 fails consolidation and overshoots lifetimes. Sweep: [history/2026-10-21-phase2-step4-pressure.md](history/2026-10-21-phase2-step4-pressure.md). Earlier: **δ = 0.01** (Oct 20, Jack; was 0.015): cohesion with nothing on its borders falls to about a third in 1/δ = 100 years, closer to Ibn Khaldun's three-to-four generations, and churn falls ~30–45%. Halving to 0.0075 then cost Near East rivers as frontiers 24 → 19 and was rejected; with Phase 2 that cost no longer appears (rivers 1.40). Sweep tables: [history/2026-10-20-phase0-ablation.md](history/2026-10-20-phase0-ablation.md).
- **Floor `asabiyyaMin`** so logistic frontier growth can restart.
- The revolting group that contains its owner's center doesn't split off (otherwise a too-weak polity re-founds itself under a new id every pass). Losing the center costs `centerLossPenalty` of asabiyya on all the polity's cells.
- **`rule5: false`** turns off asabiyya dynamics and fission, reproducing milestone 3's rules; checks/milestone3.test.ts uses it.

## Culture

Design: [culture-design.md](culture-design.md); code: `sim/rules/culture.ts`. (Revised Oct 18.)

- 3 floats per cell in `DynamicState.culture` (and snapshots).
- Seeded at year 0 from `cultureSeeds` in the .chmap header (`tools/pipeline/corrections/cultures.json`; seeds off a map enter across its edge) or at random (`cultureRandomStart`).
- Every field pass: contact (weights = 1 / travel cost, river links by round trip), drift at capitals only, assimilation toward the capital. Per-cell drift was tried first and turned neighbouring cells into noise.
- **Rule 5 frontier strength** f = f_min + (1 − f_min) min(1, d / d_ref), f_min 0.3. With f_min = 0, polities shattered (~480 births per century).
- `culture: false, cultureFrontier: false` is bit-identical to the pre-culture sim; drift is culture's only use of the Rng.
- Egypt went 4 → 16/24 (17/24 from random seeds) when culture was added.
- **Culture seeds must sit on land** (test in checks/neareast.test.ts). The Urmia seed was in the lake until Oct 20, which split the basin between the Kura-Araxes and Zagros families (the "Urmia fiefdoms").

## Cities, walls and war

Design and results: [cities-design.md](cities-design.md) (see "As built"). Code: `sim/rules/cities.ts`, with parts in `tribute.ts` (gravity, capital's cut), `walls.ts` (insecurity, walls), `nucleation.ts` and `persistence.ts` (capital moves), `war.ts` (war losses).

- **Cities** (step 1, Oct 20): every living polity's capital is a city (`DynamicState.cities`, `cityAt`, `urban`, `catchment`; all snapshotted). Each field pass, owned cells send S⁺ exp(−d/λ) to their owner's nearest held city (`costSearch`, `ownedOnly`), other cities pass `capitalShare` on to the capital, and urban people relax toward tribute / c at `urbanGrowth`. In step 1 nothing else read them: `cities` on or off is bit-identical for P, A and owners.
- **Walls and sacks** (steps 2–3, Oct 20): walls (`walls`; built ∝ tribute × catchment `insecurity`) raise the Rule 4 bars by ω W; sacks emit a `sacked` event (cities ≥ 500 people).
- **War losses** (`warCost`): each conquest adds c_war Π_owner(1 + ωW)/ρ to the conqueror's `warDebt`, which `warLosses` collects from its culturally weighted heartland as lost cohesive people (≤ `warLossMax` per pass; cap 0.02 since round 2, because 0.05 held the alluvium at ~0.8 of capacity for centuries).
- **City people don't count in R** (it doubled churn; `cityResistance` switch removed Oct 21). **Walls are built only where insecure** (`wallThreat`, adopted; switch removed Oct 21): walls wherever there was tribute locked the alluvium into city-states.
- **Round 2** (Oct 20 evening, after Jack saw city spam: 895 cities for 207 polities): capitals found cities at `cityFoundMin`; cities below `cityAbandonMin` are abandoned (`City.abandonedYear`); gravity tribute (`cityAttraction`, head starts in `costSearch` via `sourceDist`); step 4 `cityPersistence` (capital moves on the cultural sliding scale, revolts center on cities, re-founding); step 5 `nucleation` (residents = `nucleationMax` × min(1, I / `nucleationInsecurity`) × farmers within `commuteKm` (30 km), I = the catchment's current insecurity; city size = urban + residents, `citySize`).
- **Oct 21 urban fix:** nucleation follows insecurity, not walls, and `cityFoundMin` is 750.
- **Insecurity is only updated with walls on,** so `walls: false` also stops nucleation. Intended (Jack, Oct 21): without walls, farmers don't move into town.
- **Nearest-city tribute** (`cityAttraction: 0`) was replaced by gravity tribute in round 2. In the round-2 ablation (before the urban fix) it gave an 18.8% urban share but a largest city of only ~8,700 (baseline 13,900). It stays as a settled ablation row.

## Shocks and population (Phase 2)

Design: [shocks-design.md](shocks-design.md). Jack approved every recommendation in its section 15 on Oct 21, before anything was built.

- **Why the plateau is flat** (measured Oct 21): after year 600 every 300 km tile holds 0.92–0.99 of K with ~1% variation (0.998–1.002 without `warCost`). Nothing but the conqueror's war losses removes people, so noise alone can't fix gap 4.
- **Measures before mechanisms:** population swing (median tile drawdown, bar 0.25) and collapse synchrony (far-apart collapses within 25 years, relative to chance, bar ≤ 1.5) are the targets; lifetimes (150–450 y), stasis (≥ 60%), speed (≥ 100 years/s) and the existing targets are guards. Bars are confirmed after step 0's baseline, then frozen.
- **Separate climate Rng**, seeded from the run seed: same weather whatever the politics. Amends the "single Rng" hard rule (CLAUDE.md reworded Oct 21, step 1).
- **Generator shocks are local and mostly independent,** never map-wide. Big climatic shocks are Phase 5's, modelled separately (Jack).
- **Flood-fed land gets wider, not larger, shocks** (γ = 1): the record (Nile flow varies ~20% a year, but river-wide and in runs of decades) outweighs the ROADMAP's one-line "larger" (Jack: follow the record when it's clear).
- **Field pass reads the interval's mean surplus** when harvests are on, so one year's weather can't decide five years of power.
- **Famine F1** (store eaten first; μ of the unfed die). F2 (relief only under a working state) is a later variant.
- **Devastation D1** (insecurity cuts output) first; canals as capital (D2) is the next candidate. A one-off loss on conquest (D3) only as a fallback.
- **Pressure from the surplus peak** P* = L ln(Ymax / cL), no new parameter; it speeds cohesion decay (option A). Rejected: a lower revolt bar (no lag, so no cycle) and a direct cut to power (double-counts S). Built last, with the δ × κ sweep.
- **Speed** (Jack): compute less often wherever quality doesn't suffer.
- **Adopted Oct 21 (Jack, step 5):** `harvests` and `devastation` on by default, δ 0.0075, `townLeaveYears` 0. **Pressure rejected; switch removed Oct 21** (code in commit 4acf556). Pins updated; milestone 2 and 3 checks run their original static rules (no harvests or devastation). Snapshot budget 80 → 88 bytes per cell (harvest and surplus average). New guard **alluvial density** (Jack): the alluvium's mean people over its carrying capacity from year 500 ≥ 0.6 (now 0.74). Mesopotamia's stasis (24%) fails as before Phase 2 (25%): expected there (Jack: Sumer turns over faster; the measure depends on hex size). [history/2026-10-21-phase2-step5-adopted.md](history/2026-10-21-phase2-step5-adopted.md).
- **Harvests are mean-preserving** (Jack, Oct 21): each farmed cell's harvest is divided by its long-run mean (rain-fed cells integrated exactly, irrigated ones sampled in antithetic pairs), so variability adds variance without moving any cell's average yield. Rejected: the raw ratio, under which the clamped rain ramp raised the 200–300 mm margin's average yield by 27% and cut wet land's and the alluvium's by 4–5%.
- **Power reads a ~30-year surplus average** (`surplusMemory`, Oct 21, my call; replaces the 5-year mean of question 4). With the 5-year mean, harvests alone tripled polity births (114 → 359) and halved stasis (73 → 38%), because surplus is a thin margin (a 15% short harvest cuts it by three quarters). 30 years: births 202, stasis 67%, Egypt 23/24. Migration was ruled out (no change when it ignores the harvest). [history/2026-10-21-phase2-step2-harvests.md](history/2026-10-21-phase2-step2-harvests.md).
- **Devastation (D1) built** (Oct 21): ε 0.5 on the ~50-year insecurity. On top of harvests it cuts births 202 → 175 per century, raises the swing to 34%, brings regional urban shares back near their pre-harvest levels, and costs alluvial concentration margin (1.21 → 1.09) and the bigger cities. Recommended for the Phase 2 base; final call at step 5. Insecurity is tracked whenever walls or devastation are on, and nucleation checks `walls` itself. [history/2026-10-21-phase2-step3-devastation.md](history/2026-10-21-phase2-step3-devastation.md).
- **Pressure (option A) recommended for rejection** (Oct 21): at every δ, a stronger κ raises births (172 → 242 at δ 0.01, κ 0 → 2), adds no swing and often costs alluvial concentration; only φ_A falls, and gap 2 is closed. **Decay δ 0.0075 recommended** on the Phase 2 base: births 175 → 152, median lifetime 338 → 379 y, every target holding on 24 seeds (the Oct 20 rivers cost doesn't recur: 1.40). 0.005 fails consolidation and overshoots lifetimes. Both await Jack (step 5). [history/2026-10-21-phase2-step4-pressure.md](history/2026-10-21-phase2-step4-pressure.md).
- **`townLeaveYears` variant, kept at 0** (Jack, Oct 21; **revisit with Phase 4 trade**, which gives cities a reason to persist besides war): cities emptying and refilling is 95% resident farmers leaving; letting them leave over 50 years brings fast halvings back to the pre-Phase 2 rate (7.8% → 4.6%) but makes every region more urban, highlands included.
- **Famine (F1) rejected for now; switch removed Oct 21** (Jack: overkill for now). The code is in commit d6253f5 if it's revisited (e.g. as F2, relief only under a working state). Harvests alone already pass the swing target (30%); famine at μ 0.2 doubles the swing (54%) but fails stasis (57%) and leaves alluvial concentration on its bar (1.02); μ 0.05 holds stasis at exactly 60%.
- **Step 0 measures as built** (Oct 21, my choices within the approved design): the four are targets after the existing six (so existing column order holds); a collapse counts once per polity (its first) and only once it has been significant; with no far pairs the synchrony ratio is 1 (no evidence of a shared clock); heavy tiles hold ≥ 2% of static K. Baseline: swing 2%, collapse synchrony 0.99× (passes already), lifetimes 352 y, stasis 73%. Bars confirmed by Jack; collapse synchrony is a guard, not a goal (gap 2 isn't seen since Phase 1; its job is to catch shared shocks synchronizing states). [history/2026-10-21-phase2-step0-measures.md](history/2026-10-21-phase2-step0-measures.md).
- **Step 1 as built** (Oct 21, my choices): off-map inflows are found from the map (flow not explained by local runoff and upstream flow, using the header's runoff constants), so no pipeline change; the yearly flood is summed only between irrigation sources, each cell's runoff going to its outlet corner, and unfarmed runoff cells take their nearest node's rain (0.38 ms a year, ~4%; normal flow within 0.7% of the pipeline's at the access-weighted median). `DynamicState.climate` exists only once harvests have run, so runs without them hash as before. No ablation row until a rule reads the harvest (step 2). [history/2026-10-21-phase2-step1-climate.md](history/2026-10-21-phase2-step1-climate.md).

## Pastoralists (Phase 3)

Design: [pastoralists-design.md](pastoralists-design.md).

- **Design approved** (Oct 22, Jack): herders are a second per-cell population with no polities of their own (option A). Rejected: pastoral polities holding pasture (B; fits later steppe empires, not the Bronze Age) and cells flipping whole between farming and herding (C; misses mixed zones like Mari's and the Zagros). The steppe–sown frontier uses a general livelihood term, not pastoral culture seeds (seeds would put the answer on the map). Takeovers reuse fission. Every rule change is a switchable variant until the last step.
- **Raids feeding insecurity** (Oct 22, Jack): build it, but test what it does to walls, nucleation and devastation. Jack: being flexible when the data shows something unintended matters more than getting the first design exactly right.
- **Step 0 measures** (Oct 22): hegemony uses 75% of a region's people held by one and the same polity ("Akkad moment"; 50% is already the unity bar). Dry margins are 100–300 mm of rain *without* river or oasis water: by rain alone they took in the alluvium (~100–150 mm) and read 27% of people. Reported only; no bars until herders exist.
- **Step 1 herders** (Oct 22): `pastureYield` 0.04 of ideal rain-fed farmland, so herders sit at ~1/15 of farmers' density (historically 1/10–1/30). Fields crowd out pasture in proportion to how full the farmland is *and* how much of the cell could be fields at all (Ymax over ideal flat land): with fullness alone, steep mountain farmland pushed herders off as hard as the plains did. No herder slope factor: herders use farmers' migration links at 4× the rate. They never migrate onto land without pasture: their faster migration otherwise leaked people into the desert every year. Speed cost ~15–20%, kept. **Revised the same day** after Jack's overlay check (the Syrian steppe was darker than Anatolian farmland): pasture is proportional to rain (q = rain / `pastureRainFull`, 0 below `pastureRainMin`), as the cited forage data says, instead of ramping from 100 mm; `pastureFarmShare` 0.7 → 0.9. **Rejected:** stepping herders every 2 years at twice the rate (fields within ~2%, but only ~5% faster: not worth a second rhythm for later rules). [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md).
- **Step 2 switching** (Oct 22): marginal products compared as a relative gap, averaged over 10 years, moving 0.05 × gap of a cell's farmers or herders a year. Rates 0.02–0.1 give the same picture (herders ~10% of people; rivers and swing up, stasis −1–2 points), so 0.05 stays. Margins cycle, a new reported measure: median per-tile correlation of herders' share on the margins with the slow rain anomaly (−0.33).
- **Step 3 outer frontier** (Oct 22): herder-peopled unfarmed land is a frontier; `livelihoodDistance` (0.6) is added only between a pastoral cell (most people herd) and a farming one. Rejected the design's scaled version (share difference × distance): it raised frontier strength slightly in most farmed cells (57% of Anatolia's), a disguised cut in δ (Sensitivities 4). Either way the batch shows only births −6–9% and longer lives.
- **Step 4 raids** (Oct 22): raid = raidMax T / (T + Π_owner + R), raidMax 0.3, with T the tribal strength ρ Σ H A e^(−d/λ_h) over pastoral cells within 2λ_h (λ_h 60 km); raided cells count raid/raidMax toward insecurity. Rejected: T over the six neighbours only (0.13% of surplus raided, no effect); cutoff 3λ_h (35% of run time; 2λ_h costs ~20% and keeps the direction of effects, with raids a quarter weaker). Food-only raids (`raidInsecurity: false`) are close to neutral: the effect runs through insecurity.
- **Step 5 takeovers** (Oct 22, built, not tuned): fallen cells are those where tribal strength passes `conquestBar` (walls count); groups become a new polity with the tribes' mean cohesion, the whole state if the capital falls; groups below θ stay. Dropped `takeoverSettle` (switching already settles herders). **Revised the same day** (Jack: ruling is harder than raiding; option a): `takeoverHardness` 10, picked from 1/3/6/10 to land significant takeovers in the 2–8 band (3.9); settled outsiders (`outsiderYears` 100) count from inside at full cohesion. Still none at the core.
- **Docs fixes** (Oct 22): the highland region is land above 700 m, farmed or not (highland resistance is population-weighted, so unfarmed land counts for nothing; the code was right and the docs said "farmed"), and empty cells take culture from peopled neighbours without giving any (the culture.ts comment said they did neither). No behavior change.

## Map data

Pipeline corrections (`tools/pipeline/corrections/`); how they work is in [worldgen.md](worldgen.md). Map cleanup, Oct 22, 2026: [history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md).

- **Rain corrected toward station normals** (Oct 22, my choice; Jack saw the evidence mid-session). WorldClim reads 0.2–0.6 of station normals in the southern Zagros (Yasuj 236 mm vs 817, Koohrang ~300 vs ~1,400, Izeh, Shiraz, Eqlid, Lordegan) and 1.3–2.2× in some dry basins (Semnan, Damghan, Garmsar, Qom, Yazd, Konya, Damascus); elsewhere it agrees within ~20%. That bias was why the Kur and Zayandeh Rud didn't exist, the Karun ran at a fifth of its flow and Anshan's plain was empty. `rain_stations.json` (83 stations) gives each station's ratio to WorldClim; ratios within 15% count as 1 and anchor the field; others spread with a Gaussian weight (σ 60 km) that the nearest station dominates, fading to no correction ~50 km from any station; capped at ×4 either way. Multiplicative, so WorldClim's pattern within a region stays. Rejected: swapping the whole dataset (CHELSA: a download and a change to every cell, not just the bad ones).
- **Runoff from a monthly water balance** (Oct 22, Jack: change map climate values that are plainly wrong without a long report). Rain alone can't say how much runs off: cold, snowy highlands lose little to evaporation and hot margins nearly everything. No linear setting fits both (threshold 250–300 mm removes the Kur and the Mand; a higher coefficient overfills the dry-land rivers), nor does a steeper rain-only curve (SCS: kills the small rivers, barely moves the Euphrates). Adopted: Thornthwaite–Mather per hex with WorldClim monthly temperature (a 443 MB download), snow, and a 100 mm soil bucket picked against ~20 gauges (median |log error| 0.30 vs 0.46 for the linear rule; 150 mm 0.58, 60 mm 0.36). The sim's yearly floods follow from per-cell normal runoff and its marginal rate (`runoffMm`, `runoffSlope`), and the sim now splits each cell's runoff over its six corners as the pipeline does, which makes its rebuild of the map's flow exact (the one-corner shortcut was 17% off on the Greater Zab). Rejected: PET from Hargreaves (needs two more temperature rasters) and channel transmission losses (see Playas, Production).
- **Upper Euphrates guides** (Oct 22): the routed Euphrates above Carchemish drained 67,000 km² of its ~120,000 and the Tigris above Mosul 103,000 of ~55,000; the Murat and Karasu slipped south across the Taurus. Guides for both and on to Carchemish, with a per-guide 300 m burn (60 m leaked), give 110,000 and 63,000 km². The Euphrates reads 1.1–1.3 of real flow since.
- **More catchment guides** (Oct 22, Jack: fix what's left if net positive). Routed basin areas against real ones, then guides where a river was captured: the Zamantı and Göksu (Seyhan; they ran to the Kızılırmak and the Ceyhan; 5,000 → 16,800 of ~20,000 km²), the Gamasiab, Seymareh and Kermanshah Qarasu (they ran to the Diyala), the Karkheh past Susa and the Dez to the Karun at Band-e Qir (Karun 61,000 of ~60,000, Karkheh 45,000 of ~43,000), the upper Great Zab through Hakkari (22,900 of ~20,500; Tigris above Mosul 53,800 of ~54,900) and the Ceyhan through the Taurus (it ran down the Karasu into the Orontes; 23,800 of ~21,000). Deep (300 m) burns only in mountains; in the Susiana plain the Karkheh's trench captured the Dez and then the Karun one hex away, so it keeps the normal burn, runs ~10 km west of the real course and stops south of Susa, and the Dez has its own trench. The Khabur's excess (3.8× its flow) is runoff on karst, not routing; left. Gauge score 0.28 (0.26–0.30 across today's builds). Batch vs the previous map: city-states first 1.66 → 1.53 (↓17 ↑7), alluvial concentration's median unchanged (↓15 ↑6), Mesopotamia rivers as frontiers 3.77 → 4.48 (↓7 ↑17); against the Phase 2 baseline nothing moves significantly. Kept: the geography is right, and the targets don't move overall. The milestone 6 check (4 non-held-out seeds) now asks 3 of 4 for city-states first, as for its other loose targets; the 24-seed batch passes 24/24.
- **Rejected: Hargreaves PET** (Oct 22). With a fixed daily range of 10–14 °C (no Tmin/Tmax data) it doubles evaporation and halves every river (gauge score ~1.0 vs 0.26).
- **Three more stations** (Farsan 494 mm, Aleshtar 459, Borujen 254; IRIMO). Climate-data.org values (Sisakht 271 mm, one of the wettest towns in Iran) are model output and were not used. The Zagros crest stays patchy between Koohrang and Yasuj for want of sourced crest stations; it affects only runoff (rain-fed yield saturates at 500 mm).
- **River ends** (`riverEnds` in lakes.json, Oct 22): a sink only works at a local low point, and desert rivers on a slope ran past it. The Tejen and Murghab (from beyond the east edge) and the Kopet Dag piedmont streams were routed ~600 km down the dry Uzboy to the Caspian, irrigating ~800,000 of Ymax in the Karakum; they now end at their inland deltas (Geoksyur, the Murghab at the map edge, the Namazga-culture piedmont), which stay farmed.
- **Kur guide** (Oct 22): terrain turned the Kur south into Maharloo; the guide runs it past Marvdasht and Persepolis to Bakhtegan, as the guides do for the Euphrates' and Tigris' 3000 BCE courses.
- **Three oases** (Oct 22, rough areas): Kashan (Fin spring, Tepe Sialk) and Damghan (Tepe Hissar) at 30 km², Jiroft (Halil Rud, below the river threshold like the Barada) at 60 km². The station correction made Damghan properly dry (116 mm), which left Hissar at Ymax 0.

## Mechanism switches and ablation

- **Hypotheses** (always ablated): `culture`, `cultureFrontier`, `cities`, `walls`, `warCost`, `cityPersistence`, `nucleation`, `harvests`, `devastation` (and `rule5`, used by checks/milestone3). Rows that change nothing on the base config are skipped.
- **Givens** (ablated only with `--givens`): `marsh`, `oasis`, `windAssistRef: 0` (wind rule), plus the settled rows "no culture" and "nearest-city tribute" (`cityAttraction: 0`).
- Every new mechanism gets a switch and a row in `ABLATIONS` (scripts/batch.ts). Once a variant is adopted, delete its switch and old code path and note "switch removed <date>" in core-rules.md.
- **Retired so far** (Oct 21): `irrigationTopUp`, `foundingHinterland`, `wallThreat` (adopted); `cityResistance`, `famine`, `pressure` (rejected).
- **Screening:** `--ablate --quick` uses 8 seeds (13–20), Near East, 2,000 years; drop `--quick` to confirm on 24 seeds (13–36). Held-out seeds matter: the spec warns against single-seed overfitting.
- **Targets are median scores** with paired sign tests for ablations (Jack, Oct 21; [history/2026-10-21-consolidation.md](history/2026-10-21-consolidation.md)).
- **Runs are 2,000 years:** year 0 = 3000 BCE, so this ends after the Late Bronze Age collapse at ~year 1,800. Batches and ablations default to the Near East.
- **Levers for rise-and-fall:** `asabiyyaMin` (floor) and `asabiyyaDecay`. A bigger `adminReach` makes empires that never break and weakens river frontiers.

## Bookkeeping that no rule reads

- **Explain panel:** `DynamicState.change` records why each cell last changed hands (kind, previous owner, the winning Π and what it beat). It's snapshotted but no rule reads it (state hashes unchanged). `ui/explain.ts` renders it with the polity's power split (surplus × cohesion × τ).

# Design: uneven urbanization

> **Built in part.** "As built" says what exists; "The plan from here" is what is still open; sections 1-12 are the Oct 29 proposal (code comments cite their numbers). The dated build log, sweeps, measures and Jack's answers: [history/2026-11-01-urbanization-log.md](history/2026-11-01-urbanization-log.md). Current numbers: [STATUS.md](STATUS.md); rules: [core-rules.md](core-rules.md) Rules 1-3 and "Sensitivities"; why: [decisions.md](decisions.md), "Urbanization and city memory".

## As built

Parameters and their current defaults are in `sim/paramTable.ts`.

**Map layers (step A, section 4): on** since Oct 29. `thermal` (cold lowers yield), `forest` (uncleared forest is not farmed), `fishing` (food per km of sea coast), `offmapSteppe` (virtual herders beyond the map edge: Thrace, Caucasus passes, Derbent). Pipeline `tools/pipeline/climate_layers.py` and `corrections/steppe_edges.json`; sim `sim/rules/production.ts`, `herders.ts`, `asabiyya.ts`; `given` rows in `ABLATIONS`; overlays "Growing season", "Forest", "Steppe beyond the map edge". The coasts and cold plateaus thinned as intended; the Kura lowland still urbanizes like the cores.

**Spin-up (step B, section 5): removed** (Nov 1). It ended the boom but gave a bust, and Egypt unified half as often.

**Canals as capital (step C, section 6): built, off** (`canals`, `sim/rules/canals.ts`). Staggers cities, but one early state takes a thinly peopled alluvium.

**Food haul: on** (`foodHaul`, `haulKm`; `sim/rules/tribute.ts`): tribute decays over its own short distance, so cities survive unification.

**Founding pool: its own scale** (`hinterlandKm`; `sim/rules/hinterland.ts`), no longer the administrative reach.

**Land pressure: on** (`landPressure`, `pressureFull`): founding and tribute read surplus only as far as land is short.

**City memory: on** (`cityMemory`; `sim/rules/cities.ts`, `hinterland.ts`): reach runs from `reachFloorKm` to `adminReachKm` with the capital's memory, which spills to nearby capitals (`memorySpillKm`) and spreads between cities (`memoryContactKm`). It replaced the reach ramp. A sack later cost cities part of it (`sackMemoryLoss`).

**Raid walls: built, off** (`raidWalls`). **Transhumance: shelved** ([history/2026-11-01-transhumance-design.md](history/2026-11-01-transhumance-design.md)). Held-land-only raids and a salinity layer: rejected.

**Towns before kings** (Dec 22) replaced the old founding: [birth-of-cities-design.md](birth-of-cities-design.md).

### Founding sweep

The Oct 31 sweep that led to land pressure: sparse settlers' surplus is large enough to found cities by year 10, and short reach gives many small peers. Tables: [log, "Founding sweep"](history/2026-11-01-urbanization-log.md#founding-sweep-oct-31).

## The plan from here (Jack approved, Nov 1)

One λ was doing three jobs. Separate them, then let reach grow from cities, not a clock:
1. Food haul: tribute on its own short distance. Done (log).
2. The founding pool on a fixed hinterland scale, apart from reach. Done (log).
3. City memory G (0..1, per city) replaces the reach ramp (adopted Nov 1): λ_k = λ₀ + (λ_max − λ₀) G of the capital. Not on the polity: cities outlive states. Not current size: range is already λ ln(Power / floor), so that would square the feedback. As built, G follows the state's power with a lag, not the city's people; see the log, "Built: city memory". Done.
4. Revisit canals (a high natural share; Pournelle 2003), then land pressure on power.
5. Compare with Reba et al.'s city counts.

Phase 6 can later spread G by contact.

## 1. Why

Jack, Oct 23: runs look more like the 2000s BCE than the 3000s. Cities appear on all good land at once, population grows ~5× in 300 years, western Anatolia rivals Mesopotamia, and the Kura–Araxes world urbanizes. Urbanization should come out unevenly from land quality and from investment in land.

This is not about the birth of farming (the Near East had farmed for millennia by 3000 BCE) and not a blank-map start. Farmers stay everywhere at year 0. What changes is what land is worth (temperature, forest), how many people are on it at year 0 (no boom), and how irrigated land comes to be worth more (canals built over centuries). Tributary diplomacy is next on the roadmap and out of scope here.

## 2. What the sim does today (measured)

Near East, seeds 13–20, 2,000 years, default config, medians over seeds. Regions are `cultureRegions` (`ui/chronicle.ts`: each land cell joins the nearest culture seed by terrain), used here as a display partition; the sim never names a place. Region notes: Transcaucasia holds the Kura lowland and Colchis, "Central Anatolia" the Pontic coast east of Sinop, "NE Iran" the Mazandaran–Gorgan coast, the Kopet Dag piedmont and the Murghab delta. Script: `scripts/urbanization.ts` (committed Oct 29; `--compare` gives paired medians).

**Population boom.** All people (farmers, herders, fed urban), millions:

| Year | 0 | 50 | 100 | 200 | 300 | 500 | 1000 | 2000 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| People | 0.58 | 1.10 | 1.60 | 2.71 | 3.60 | 4.40 | 5.15 | 5.31 |

6.2× in 300 years (0.6% a year). Everyone starts at `initialPopFraction` 0.1 of L, about a tenth of carrying capacity, and grows at ~1.2% a year until full; this is the fast part of the transient the Oct 24 check found ([history/2026-10-24-transient-check.md](history/2026-10-24-transient-check.md)). Estimates of Bronze Age growth (McEvedy and Jones 1978; HYDE 3.2) are ~0.05–0.1% a year, 1.2–1.35× per 300 years.

**Where and when.** K is carrying capacity (`capacityPerLabor` × L); urban share = (urban + residents) / (farmers + fed urban), as `computeStats`; "first city" is the first year a standing city in the region reaches the size (5-year samples).

| Region | Share of map's K | K per farmed cell (× alluvium) | Urban % y100 | y300 | y1000 | First city ≥ 1k | ≥ 3k | ≥ 10k | First polity ≥ 5 cells |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Alluvium (Sumer, N Babylonia) | 14.0% | 1.00 | 23.5 | 19.1 | 15.9 | 18 | 30 | 155 | 10 |
| Susiana | 5.1% | 0.54 | 11.3 | 16.4 | 17.0 | 25 | 68 | 248 | 13 |
| Egypt | 3.7% | 0.94 | 7.3 | 8.7 | 16.2 | 35 | 78 | 338 | 23 |
| North Mesopotamia (Jezira) | 8.9% | 0.62 | 3.6 | 15.8 | 16.4 | 63 | 88 | 260 | 48 |
| Western Syria | 5.2% | 0.52 | 0 | 8.4 | 11.1 | 140 | 178 | never | 130 |
| Anatolia (Hatti, Konya) | 18.4% | 0.50 | 0 | 9.1 | 9.5 | 125 | 165 | 870 | 115 |
| Troad and Aegean coast | 6.7% | 0.59 | 0 | 6.9 | 5.8 | 185 | 225 | never | 168 |
| Kura–Araxes (Transcaucasia, E Anatolia, Urmia) | 16.5% | 0.39 | 1.9 | 7.0 | 8.7 | 35 | 70 | 300 | 23 |
| NE Iran | 9.3% | 0.26 | 5.8 | 13.5 | 23.1 | 33 | 48 | 178 | 28 |

- The first ten cities on every seed are founded at year ~10, 54 of 80 in North Babylonia. The alluvium does lead, but by decades, not centuries: the Kura–Araxes world has towns of 1,000 by year 35 and of 10,000 by year 300, against 155 in the alluvium.
- Anatolia and the Kura–Araxes regions hold 35% of the map's carrying capacity, the alluvium 14%. Their urban shares are about half the alluvium's, so the urban ordering is roughly right; the trouble is their weight and their timing.
- NE Iran (the Murghab and Kopet Dag deltas, 65% of its K from canals) is the most urban region after year 1000 (23%).
- Irrigation's share of each region's K (an upper bound, slope ignored): alluvium 92%, Egypt 84%, NE Iran 65%, Susiana 47%, Jezira 25%, Transcaucasia 14%, Anatolia 0%. So anything that makes canals cost time hits the alluvium and Egypt first, and leaves Anatolia alone (section 10).

**Climate per region** (WorldClim monthly means at cell centres; K-weighted): growing degree days above 5 °C (GDD5), coldest month, moisture index MI = rain / Thornthwaite PET.

| Region | GDD5 | Coldest month | MI | Share of K where MI > 1 |
| --- | --- | --- | --- | --- |
| Alluvium | 6,790 | 10.5 °C | 0.12 | 0% |
| Jezira | 5,030 | 5.5 °C | 0.42 | 2% |
| Troad | 3,540 | 5.9 °C | 0.88 | 18% |
| Konya | 2,770 | 1.4 °C | 0.77 | 14% |
| Central Anatolia (Hatti) | 2,170 | −1.6 °C | 0.84 | 21% |
| Transcaucasia | 2,580 | −1.8 °C | 0.81 | 24% |
| E Anatolia and Urmia | 2,580 | −3.0 °C | 0.86 | 30% |

Points: the Kura lowland (Barda) is warm (GDD5 3,420, MI 0.42), Rasht 3,520 and 1.44, Colchis 3,200 and 2.8, Trabzon 3,200 and 1.3, Erzurum 1,720 and 0.72, Konya 2,460 and 0.50.

## 3. Hypotheses

Each gets its own switch and `ABLATIONS` row (section 8).

1. **Thermal limits on yield** (agronomy; FAO/IIASA GAEZ v4, Fischer et al. 2021, thermal regimes). Cereal yield falls with a shorter, colder growing season: one crop, winter kill, late sowing. Cold plateaus (Anatolia, Armenia) fed fewer people per hectare than the warm lowlands at the same rain.
2. **Forest as a limit on farmland** (pollen: Roberts et al. 2011, "The mid-Holocene climatic transition in the Mediterranean"; Zohary 1973; KK10 land cover, Kaplan et al. 2011). The Hyrcanian, Colchic and Pontic forests were closed; Bronze Age farmers with stone and copper tools cleared only part of them. The Caspian coast and Colchis came late to dense settlement.
3. **Steppe beyond the edge** (Anthony 2007, *The Horse, the Wheel, and Language*; Kohl 2007, *The Making of Bronze Age Eurasia*). The Pontic–Caspian and Turan steppes lie off the map behind the Caucasus, the Derbent corridor, Thrace and the Karakum. Their herders pressed on Transcaucasia and northern Anatolia as the Syrian steppe's do on Mesopotamia.
4. **Fish** (Beech 2004, *In the Land of the Ichthyophagi*). Coastal fishing fed people on the Gulf, Red Sea and Makran shores, where land feeds almost nobody.
5. **Intensification by investment** (Boserup 1965, *The Conditions of Agricultural Growth*): people turn pressure into capital (canals) that raises what land yields, slowly. **Canals grew with settlement and shrank with it** (Adams 1965, *Land Behind Baghdad*; Adams and Nissen 1972; Adams 1981, *Heartland of Cities*; Wilkinson 2003, *Archaeological Landscapes of the Near East*): most early irrigation was local, and states extended and kept it up. Explicitly not Wittfogel (1957): canals don't make despots here; states only build faster and keep canals in repair (Hunt 1988 on authority and canal size; Butzer 1976 on Egypt's local basin irrigation).
6. **Spin-up** (standard practice in ecology and climate models; [modelling-primer.md](modelling-primer.md)). Start the model at its own equilibrium for the slow-to-settle parts it can't know from data, so the run measures the mechanisms, not the fill-up.

## 4. Step A: map layers (givens)

Pipeline work in `tools/pipeline` ([worldgen.md](worldgen.md)); new arrays optional in `parseChmap` and `WorldMap`, as for marsh, oases and playas. The pipeline exports physical quantities; the sim turns them into food with parameters in `sim/paramTable.ts`, so they stay sliders.

### 4.1 Growing season

- **Data:** `gdd5` per cell (f32, °C-days above 5 °C), from the WorldClim monthly temperatures the runoff stage already samples (`monthly_hex_means` on `wc2.1_2.5m_tavg.zip`; no new download).
- **Rule 1:** farmland's yield, rain-fed and irrigated, times a thermal factor

  ```latex
  t_i = t_0 + (1 - t_0)\,\mathrm{ramp}(\text{gdd5}_i;\ \text{gddLow},\ \text{gddFull})
  ```

  with `coldYieldFloor` t₀ ≈ 0.5, `gddLow` ≈ 1,500 and `gddFull` ≈ 4,000–4,500 °C-days, to calibrate (section 4.5). Marsh food and pasture are not scaled (summer pasture is what high ground is for).
- **Why GDD and not a growing period of warm and moist months:** moisture already enters through f(rain); a second moisture term would count drought twice.
- **Sensitivity:** a static change to Ymax moves K one to one, because L = `laborPerFood` × Ymax (core-rules "Sensitivities" 1 is about yearly shocks with L fixed). Still gentle, hence the floor.

### 4.2 Forest

- **Data:** `forest` per cell (f32, potential closed-forest share 0–1 under the 3000 BCE climate), from MI and summer moisture (closed forest needs no long summer drought: Hyrcanian and Colchic yes, Mediterranean oak woodland mostly no), zero above a treeline. Calibrated by place, not tuned on targets. *As built:* ramp(MI; 0.6, 1.1) × ramp(summer MI; 0.10, 0.25), faded from 2,000 to 2,500 m; closed at Colchis, Rasht, Lankaran, Trabzon, Zonguldak and Samsun; open at Konya, Ankara, the Jezira, Yerevan, the Kura lowland, the Troad and the Zagros oak belt (open park woodland). Misses: the Mazandaran lowland east of Babol reads dry, the Erzurum plain wooded. KK10's 3000 BCE map is the cross-check still to do.
- **Rule 1:** the farmable share of a cell becomes (1 − m)(1 − p)(1 − φ F), with φ = `forestUncleared` ≈ 0.7 (the share of closed forest Bronze Age farmers did not clear). Forest still grazes (pasture unchanged) and doesn't change travel cost in this step.
- **Clearing as capital:** clearing is to forest what canals are to rivers. Section 6's law could later grow the cleared share by labour; static first (question 3).

### 4.3 Off-map steppe

- **Data:** a correction file `corrections/steppe_edges.json` (edge segments, each with the depth of steppe behind it in km, sourced), exported as `offmapPasture` per edge cell: pasture potential beyond the map, attached to the cell it borders. Candidate segments: Thrace and the Bosporus (toward the Pontic steppe), the Derbent corridor north of the Kura (North Caucasus steppe), and the Karakum edge north of the Kopet Dag (Turan). Like `inflows.json` (rivers from beyond the map): data about the world off the map, not a rule about a place.
- **Rules:** edge cells hold a virtual herder population at its pasture's carrying capacity, never stepped (no growth or migration cost). It counts in the tribal strength that raids and takeovers pool over λ_h, and as peopled, pastoral neighbours for the outer frontier. It never founds or is ruled.
- **Expected:** raids and insecurity on the Kura and the Thracian and Kopet Dag edges, so less surplus and more devastation there. Small elsewhere.

### 4.4 Coastal fishing

- **Rule 1:** a food term per km of sea coast, Y_fish = `fishYieldPerKm` × coastKm (coastKm from the grid: sea-facing edges × edge length, so it means the same at any hex size). Sea only; Van and Urmia are salt or soda lakes.
- **Expected:** a few thousand people along the Gulf, Red Sea and Makran coasts; a slight lift on the Caspian and Black Sea coasts, against this design's aim. The least important layer; it can wait (question 5).

### 4.5 What the layers should do (estimate)

From WorldClim at cell centres with t₀ 0.5, ramp 1,500–4,500, forest = ramp(MI, 0.8–1.6) below 2,400 m, φ 0.7 (MI only, so the Mazandaran forest is underestimated). K per farmed cell, × the alluvium core's:

| Area | K factor | Now | After |
| --- | --- | --- | --- |
| Alluvium core | 1.00 | 1 | 1 |
| Egypt | 1.00 | 0.62 | 0.62 |
| Upper Mesopotamia | 0.99 | 0.46 | 0.46 |
| Kura–Aras lowland < 300 m | 0.84 | 0.56 | 0.47 |
| Gilan–Mazandaran coast < 300 m | 0.69 | 0.59 | 0.41 |
| Pontic coast < 300 m | 0.49 | 0.44 | 0.22 |
| Anatolian plateau > 700 m | 0.62 | 0.34 | 0.21 |
| Armenian highland > 1,200 m | 0.45 | 0.23 | 0.10 |

The map's K falls ~18%. Anatolia, Armenia and the Pontic coast fall into the band of the Oct 22 sanity check ([history/2026-10-22-map-cleanup.md](history/2026-10-22-map-cleanup.md), "Sanity check": Anatolian plateau ~0.15–0.3 of the alluvium). **The Kura lowland barely moves:** it is warm, open and flat, with two big rivers. Only section 6 (or question 4) can reach it.

### 4.6 Bookkeeping

- Switches: `thermal`, `forest`, `offmapSteppe`, `fishing` (booleans, default on once adopted), each a `given` row in `ABLATIONS` ("no thermal limit", ...), judged with `--givens`.
- Overlays: "Growing season" (t), "Forest" (F), "Off-map steppe" (edge herders); the inspector's Ymax line gains "× 0.62 cold, × 0.79 forest, + 40 fish".
- Cost: `thermal`, `forest` and `fishing` are static (computed once with Ymax): zero per year. `offmapSteppe` adds a few hundred edge cells to the raid and takeover pools: ≲ 1%. The pipeline: one more pass over the monthly rasters, seconds.

## 5. Step B: demographic spin-up

Start at the demographic equilibrium of the year-0 land instead of at a tenth of it.

- **Farmers:** P = K = x\* L per cell. At K every cell has u = cP/Y = 1 − σ, so migration is zero and this is Rule 2's exact equilibrium without harvests: no simulation needed.
- **Herders:** the per-cell equilibrium of Rule 2 for herders on the pasture that fields leave at P = K (closed form, as for farmers).
- **Then a short run with no states:** ~200 years of Rules 1–2, herders and switching with founding off, harvests at 1 and no climate Rng draws, so Phase 5's dated climate inputs still line up with year 0. It settles migration around rivers and the herder–farmer margin. Year 0 is the first year states may form.
- **What it doesn't do:** spin up politics. The Oct 24 transient check's 2,000-year spin-up was about the slow variables (polity count, asabiyya); here those still start from nothing, because state formation is the history being modelled and *city-states first* is a claim about it. Absolute-year thresholds that skip the fill-up (`SYNCHRONY_FROM` 500, `after(300)`) can then drop to ~100 (question 7).
- **Switch:** `spinUp` (boolean); off keeps `initialPopFraction`. A `doubt` row in `ABLATIONS`. Inspector: none needed; the population plot shows it.
- **Cost:** the closed form is free; the 200 no-state years cost ~a third of a normal year each (production, growth, migration, herders; no field pass): ~70 run-years, ~1 s, ~3% of a 2,000-year run.
- **Expected:** people flat from year 0 (~0.82 × 5.9 M ≈ 4.9 M after step A), no 6× boom. **Risk:** with full surplus at year 0, founding starts at once on every qualifying plain. Today the first states come at year 10–25 in the alluvium, Susiana, Egypt and the Kura and at ~120 in Anatolia; spin-up would pull Anatolia's forward. Spin-up alone fixes the boom, not the simultaneity; section 6 is what spreads cities out in time.

## 6. Step C: irrigation as built capital

Today `riverAccess` is static: every canal that flat land beside a river could ever carry exists at year 0. Make it the ceiling of a stock.

- **State:** `canals` per cell (f32 in `DynamicState`, snapshotted), 0 ≤ a ≤ A, where A is today's `riverAccess` (after the flatness scaling). Rule 1 reads a where it reads `riverAccess` now (farm = f g + β a (1 − f)), and so do the harvest's flood term (`climate.ts`, `farmAccess`) and L.
- **Start:** a₀ = `canalStart` × A, with `canalStart` ≈ 0.3–0.5: natural flood and levee irrigation, the same share everywhere, so no place starts ahead (question 2).
- **Build and decay**, yearly or per field pass:

  ```latex
  \Delta a_i = \kappa\,(1 + \gamma\,\mathbb{1}[\text{owned}_i])\,\min\!\left(1, \frac{P_i}{K_i}\right)(A_i - a_i) \;-\; \left[\delta_0 \left(1 - \min\!\left(1, \frac{P_i}{K_i}\right)\right) + \delta_I\, I_i\right] a_i
  ```

  - κ (`canalBuild`): without a state a cell closes ~1/κ of its gap in that many years; aim ~500 years to build most of a river plain without states, ~150 with (γ = `canalStateBoost` ≈ 2–3).
  - P/K is labour on hand. At the year-0 equilibrium it is ~1, so every peopled river cell starts building, faster where held. K rises as canals do, so people and canals ratchet up together: the Boserup loop, and a second source of growth after the spin-up.
  - Decay: canals silt up when the people who dredge them leave (δ₀, `canalSilt`; Adams' surveys show canal systems shrinking with settlement) and are wrecked where land keeps changing hands (δ_I × insecurity I, the hub that walls, nucleation and devastation read; "Sensitivities" 3).
- **Variant to test, not the default:** build in proportion to the canals' marginal gain over current yield (Boserup's returns), which favours places where rain gives nothing. It adds a term; only if the plain version leaves the Kura level with Sumer.
- **Not modelled:** salinization (Jacobsen and Adams 1958; disputed by Powell 1985); big state canal works as projects (they come out of γ and λ, not a separate rule).
- **Switch:** `canals` (boolean; off keeps today's static access). A `doubt` row in `ABLATIONS`.
- **Overlay:** "Canals" (a / A, so unbuilt potential shows); inspector line "canals 0.42 of 0.95 possible; +0.003 a year".
- **Cost:** only cells with A > 0 (~4,000 of 26,000 land cells) change; updating a, Ymax and L for them per field pass is a cheap array pass, ≲ 1–2%. Ymax and L move from statics into derived state (rebuilt from `canals` on restore). Snapshots grow 4 bytes per cell (~130 KB on the Near East map).
- **Expected:** the alluvium and Egypt start at ~half their K and grow over centuries where states hold them; the first big cities come where states and canals reinforce each other, so a lag opens between the canal plains and the rest. The 2.4× amplification doesn't apply (L follows Ymax), but surplus does track the slow rise.

## 7. Validation targets

Three new measures, reported first, made targets only after Jack agrees the bars (question 6). Sources: **Reba, Reitsma and Seto 2016**, "Spatializing 6,000 years of global urbanization from 3700 BC to AD 2000" (*Scientific Data* 3, 160034), which georeferences Chandler (1987) and Modelski (2003) city sizes; Adams (1981) for the south's urban share. The dataset is presence and size of known cities, not urban shares, so the targets are orderings and lags, not absolute values. Step 0 (section 8) extracts the region counts from the dataset before any bar is set; what follows is the expected shape, to be confirmed there.

1. **No boom** (step B): all people grow ≤ 1.5× over years 0–300 and ≤ 2× over 0–1000. Today 6.2× and 8.9×.
2. **Density ordering** (step A): people per farmed km² over years 500–1500, × the alluvium's, inside the Oct 22 sanity bands: Anatolian plateau ≤ 0.3, Caspian and Pontic coasts ≤ 0.2, Kura lowland ≤ 0.3, while Upper Mesopotamia stays ≥ 0.4 and Egypt ≥ 0.6.
3. **Uneven urbanization** (step C), by region over years 0–1000:
   - urban share ordered alluvium > North Mesopotamia ≥ Egypt > Anatolia > Kura–Araxes (Egypt's low urbanism: Wilson 1960, "civilization without cities"; Kura–Araxes sites stay villages of a few hectares: Sagona 2018, *The Archaeology of the Caucasus*);
   - the first city of 10,000 (sim scale: the largest city here is about half the historical estimate) in Anatolia and the Kura–Araxes regions comes ≥ 500 years after the alluvium's, and North Mesopotamia's and Egypt's ≥ 100 years after (today: 870 and 300 against 155; 260 and 338);
   - the alluvium's urban share in the first 300 years stays the highest of any region (today 19–24%, held).

Existing targets to watch: alluvial concentration and density (they should rise), *city-states first* (spin-up may pull the first large polity earlier), Egypt (canals start it at half its K), stasis and births per century.

## 8. Order of work and how each step is judged

Each step is judged alone, paired, before the next: `npm run batch -- --compare <saved batch> --config '<change>'` on seeds 13–20, confirmed on 13–36; statehash pins move with each adopted step and the commit says why.

0. **Measure:** commit the region script as `scripts/urbanization.ts` (the measures of section 2, per region from `cultureRegions`; display partition only), add the three measures to the batch report, and extract region counts from Reba et al. Save a baseline batch.
1. **Map layers** (section 4): pipeline, rebuild both maps, then `--compare` with each layer as a `given` and all four together. Judged on measure 2 and the existing targets. Calibrate t₀, the GDD ramp and φ on place checks (section 4.2) and K ratios, not on targets.
2. **Spin-up** (section 5): judged on measure 1, and that no target falls (*city-states first* is the one at risk).
3. **Canals** (section 6): judged on measure 3, alluvial concentration and Egypt; then the gain variant only if the Kura still keeps pace.

Retire each switch once decided (decisions.md keeps the record).

## 9. Performance

Today 70 years/s on the Near East map (seed 13). Map layers: ~0 (static), off-map steppe ≲ 1%. Spin-up: ~1 s per run, ~3% of a 2,000-year run (batches ~3% longer). Canals: ≲ 1–2%. Together under 5%, inside the roadmap's ~10% rule. Possible gain: forest and cold land hold fewer people, and "skip near-empty cells in the yearly loops" ([history/2026-10-22-audit.md](history/2026-10-22-audit.md), section 10) becomes more worthwhile.

## 10. Risks and what this won't fix

- **Canals alone favour the rain-fed lands early.** Irrigation is 92% of the alluvium's K and 0% of Anatolia's, so starting canals below their ceiling makes Anatolia relatively stronger until they are built. That is why the map layers come first and `canalStart` stays well above zero.
- **The Kura lowland** keeps most of its K after step A, and under step C it builds canals at the same rate as Sumer. If it still keeps pace, candidates are the gain variant (it has 335 mm of rain, so canals add less there) and flood timing (question 4).
- **Spin-up makes founding simultaneous** (section 5). Step C should undo that, but if it doesn't, the founding probability's dependence on pooled surplus is the next place to look, not a delay rule.
- **Calibration by place, not by target:** the forest and thermal layers are map data, checked against pollen, KK10 and agronomy before any batch, so they can't be tuned toward the urban targets.
- **NE Iran's 23% urban share** comes from the Murghab and Kopet Dag deltas; canals will slow it at the start but not cap it. Namazga V towns (Altyn Depe, tens of hectares by 2500 BCE) make some of it real.

## 11. Rejected or not proposed

- **An earlier start or a farming-spread start** (ROADMAP's 4000–5000 BCE ideas): out of scope; it would add ≥ 50% run time and a new Rule 1. Spin-up plus canals gets the uneven start without them.
- **A fixed delay or bonus by region:** forbidden (ROADMAP, "Rules for adding a mechanism").
- **Wittfogel's hydraulic despotism:** canals don't make states stronger here, only easier to build and keep under one (section 3).
- **Salinization:** contested; it would add a slow decay of the alluvium's yield, a target-shaped effect without a clear source.
- **Forest as a travel cost:** plausible, but a second effect from one layer; later if the layers are adopted.

## 12. Open questions for Jack

All answered on Oct 29: [the log](history/2026-11-01-urbanization-log.md#open-questions-of-the-proposal-section-12-answered-oct-29).

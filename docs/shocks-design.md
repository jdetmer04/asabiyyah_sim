# Design: shocks and population dynamics (as built, then the original proposal)

> **Read "As built" first:** it says what changed from the proposal, what was rejected and what is still missing. The original proposal after it describes the mechanisms (code comments cite its section numbers), so read only the sections you need, applying the changes. Values and the order of events: [decisions.md](decisions.md); current numbers: [STATUS.md](STATUS.md).

## As built (Oct 21, 2026)

- **Adopted:** harvests (section 6.1) as designed, made **mean-preserving** (each cell's long-run average is its calibrated Ymax); devastation D1 at ε 0.5 (6.4); δ 0.0075 from the re-sweep.
- **Changed:** the field pass reads surplus averaged over ~30 years (`surplusMemory`), not the 5-year mean of 6.2, which tripled polity births.
- **Rejected:** famine F1 (6.3), which overshot the swing and failed the stasis guard; pressure option A (6.5), which raised churn at every δ and added no swing. Their code is in commits d6253f5 and 4acf556.
- **Found along the way:** off-map inflows come from the map's own flow (no pipeline change); collapse synchrony already passed at step 0, so it is a guard (gap 2 closed); Rule 1 amplifies yield ~2.4× into carrying capacity, which is where the swing comes from.
- **Result** (Near East, seeds 13–36): every target holds; population swing 34% (from 2%); births ~150 per century (from 114); alluvial concentration's margin is thin (median 1.09, 16/24 seeds). Numbers: [STATUS.md](STATUS.md).

---

# Original proposal

_Design: shocks and population dynamics (draft for review)_

> **Status: built and adopted Oct 21, 2026.** Sections 1–15 are the design as approved; "As built" at the end says what changed. Current behavior: [core-rules.md](core-rules.md) (Rules 1 and 3 "Revised", "Sensitivities"); decisions: [decisions.md](decisions.md), "Shocks and population (Phase 2)"; session logs: [history/](history/) (Phase 2 steps 0–5).

## 1. Why

Two of Jack's gaps:

- **Gap 4: population just reaches capacity and stays there** from about year 600.
- **Gap 2: states fall in step.** Polities rise and fall on nearly the same cycle across the map.

The ROADMAP lists three remedies: war losses, harvest variability and demographic pressure (Turchin and Nefedov's secular cycles; Goldstone). This doc first looks at why the plateau is flat (section 2), then at what the Bronze Age record says (section 3). It proposes measures with pass lines (section 4) and only then mechanisms (sections 5–6).

## 2. What makes the plateau a plateau

Measured for this doc: Near East, seeds 13 and 14, 2,000 years. The map is cut into the 300 km tiles the synchrony measure already uses, and each tile's population is compared with its carrying capacity K.

- The whole map reaches 0.93 K by year 600 and stays between 0.95 and 0.97 K until year 2,000.
- From year 600 on, every tile with ≥ 2% of the map's K sits at 0.92–0.99 K on average. Its population varies by 0.5–2.5% (coefficient of variation). The biggest range seen in any such tile is 0.88–0.97.
- With `warCost` off, every tile sits at 0.998–1.002 K (variation 0.4%).

So the only thing that moves population off K today is the conqueror's war losses, and they hold it about 5% below. The reasons are in the rules:

1. **K is static.** Rule 1 has no time in it: every year is the same harvest.
2. **Political collapse costs no people.** Fission and conquest change labels, not lives. That is the spec's own principle ("conquest changes who extracts surplus from a cell, not who lives there"). The only deaths are the conqueror's heartland losses (≤ 2% of a cell per pass) and sacks (urban people).
3. **Bad years can't kill.** Rule 2's growth is linear in the shortfall. A harvest 30% short at K gives ΔP = r (0.7 Y (1 − σ) − cP)/c = −0.3 r P = −0.6% of people in that year. A real famine on that scale kills several percent.
4. **Recovery is a century.** Near K, Rule 2 returns to K at a rate of 0.0086 per year (r ((1 − σ) (Ymax/L) e^(−P/L) − c)/c at P = K), a time scale of ~120 years. So a dip has to be large, or last decades, to show on the scale of centuries. This is close to the century-long "expansion phases" Turchin and Nefedov find, so r doesn't need changing.

Two consequences for the design:

- **Gaps 2 and 4 need different fixes.** The plateau is flat because nothing removes people (points 1–3). Noise added to K would make it wiggle, not cycle. Desynchrony needs each region's history to differ, which shocks can do only if they differ by place.
- **Yearly harvest noise alone won't do it.** Population averages yearly noise over ~120 years (point 4). Large swings come from three things: persistence (runs of bad decades), a nonlinear response (famine), and a feedback with memory (disorder that outlasts its cause). That last one is the core of demographic-structural theory.

## 3. What the Bronze Age record says

The patterns Phase 2 should be able to produce, as patterns rather than dates:

- **Regional boom and bust.** Adams' surveys of the Mesopotamian floodplain (Heartland of Cities, 1981) show settled area rising and falling by large fractions between periods. One example is the Old Babylonian peak followed by the sharp southern decline after c. 1740 BCE and the Kassite low. The southern Levant goes from Early Bronze III towns to the largely village and pastoral Early Bronze IV, then recovers in the Middle Bronze. Upper Mesopotamia's third-millennium cities thin out at the end of the millennium (the Tell Leilan hiatus; Weiss et al. 1993). Survey area exaggerates population change (people disperse or turn pastoral), but swings of tens of percent over a few centuries are the right order.
- **Cycles out of phase, with a few shared crises.** Middle Kingdom Egypt flourished while Isin and Larsa divided the south of Mesopotamia; the Hittite Old Kingdom rose while Babylon declined. But crises cluster around c. 2200 and c. 1200 BCE, plausibly from shared climate shocks (the 4.2 and 3.2 kiloyear events). So the target is *no shared clock*: regions fall in step only when something shared hits them. In ecology, correlated shocks synchronizing separate cycles is the Moran effect (Moran 1953). Generator noise should desynchronize, and Phase 5's climate events may resynchronize, at the right dates.
- **Different water, different risk.** Rain-fed farming at 200–300 mm (Wilkinson's "zone of uncertainty" in the Jezira) fails often and locally. The Nile's flood is steadier from year to year: its annual flow varies by about 20%. But it hits the whole valley at once and comes in runs of good and bad decades (Hurst 1951, the founding study of long memory, used Nile records). The Tigris and Euphrates floods come from Anatolian and Zagros rain and snow, so they vary with the north's weather. The Nile's flood comes from Ethiopia, off the map, and has nothing to do with Mesopotamia's.
- **Famine is political.** Ibbi-Sin's Ur III ended amid a grain crisis, with grain at many times its normal price. Ankhtifi of Mo'alla boasts of feeding his nome when "all of Upper Egypt was dying of hunger" (First Intermediate Period; Bell 1971 tied that period to low Niles, which is debated). Merneptah shipped grain to keep Hatti alive. States buffered bad years (granaries, rations; Halstead and O'Shea, *Bad Year Economics*, 1989), and when they broke down the buffer went with them.
- **Strife lowers carrying capacity.** Disorder abandons fields, breaks canals and kills, and it outlasts the war that caused it. Adams found empty buffer zones between Early Dynastic city-states. In Turchin and Korotayev's model (2006), internal warfare lowers K with a lag, and that lag is what turns a logistic plateau into secular cycles of two to three centuries.
- **Refuges.** Marshes (the Sealand dynasty held out in the southern marshes for centuries) and oases (springs don't fail with the rain).

## 4. Measures first (step 0)

The Phase 2 targets have no measure or pass line yet. These are proposed now and fixed **before** any mechanism is built: step 0 adds them, a 24-seed baseline batch reports them, and Jack sets the bars. After that, the bars don't move.

Tiles are the 300 km tiles of the existing synchrony measure. Only tiles holding ≥ 2% of the map's K count (about 20 on the Near East map). Series are the 25-year samples from year 500 to the end of the run, after the initial growth.

| Measure | Definition | Now | Proposed bar | Role |
| --- | --- | --- | --- | --- |
| **Population swing** (gap 4) | Per tile, the largest fall from a running peak, 1 − P(t) / max over s ≤ t of P(s). Score: median over tiles ÷ bar | ~0.05 (section 2) | ≥ 0.25 | target |
| **Collapse synchrony** (gap 2; a guard since Oct 21) | A *collapse* is a significant polity (ever ≥ 1% of people) dying or falling below half its peak people. Take pairs of collapses whose capitals are > 600 km apart. Measure the share of those pairs within 25 years (one sample) of each other, divided by the share expected if collapse dates were random on the sample grid (~0.05). 1 = no shared clock | unknown | ≤ 1.5 | target |
| Population synchrony φ_P | φ (Loreau–de Mazancourt, as now) on tile population series | meaningless now (no variance) | report; bar later | reported |
| Asabiyya synchrony φ_A | the existing measure | ≈ 0.4 | report | reported |
| State lifetimes | median lifetime of significant polities | ~300 y | 150–450 y | guard |
| Stasis | share of polity windows (25 y) with no border change | 78% (round 2, 3,000 y) | ≥ 60% | guard |
| Speed | Near East years/s, seed 13 (`scripts/speed.ts`) | ~110 (Oct 21; current numbers in [STATUS.md](STATUS.md)) | ≥ 100 (at the time; the milestone 3 floor is now 40) | guard |
| Existing targets | median score ≥ 1; Egypt seeds passing | all hold; 22/24 | hold; Egypt ≥ 20/24 | guard |

Why these:

- **Swing ≥ 25%:** "tens of percent over centuries", taken conservatively, because survey area exaggerates population change (section 3). It needs the fall itself, so wiggles around K don't count. A running-peak drawdown doesn't need a recovery; the guards and φ_P catch a population that just declines.
- **Collapse synchrony instead of φ alone:** Jack's impression is that *states* fall in step, and φ over tiles of asabiyya may miss that (ROADMAP open question). An empire spanning five tiles makes them co-move legitimately, while two unconnected polities 600 km apart collapsing together is the bad kind. A ratio near 1 means collapses are timed independently. Phase 5 should then raise it at c. 2200 and c. 1200 BCE.
- **Lifetimes 150–450:** Akkad ~180 years, Ur III ~110, the First Dynasty of Babylon ~300, Kassite Babylonia 400+, the Old Kingdom ~500, the Middle Kingdom ~250–400, the New Kingdom ~480, the Hittite state ~450, Mitanni ~250. The median is near 300, as now. It's a guard: shocks must not turn states into decade-long flickers, or freeze them.
- **Stasis ≥ 60%:** a guard against a return to permanent war (gap 1).

Reported, not scored, but each is a prediction to check: swings are larger on rain-fed margins than on irrigated land; Egypt's harvests are uncorrelated with the alluvium's; famine deaths concentrate on the margins; marsh and oases gain people in droughts; a big collapse is followed by a population low lasting about a century.

## 5. The idea

Three pieces, three jobs:

1. **Harvests are the trigger and the desynchronizer.** Yearly rain and floods vary, in space and in time, from a general climate input. This is the slot Phase 5's data will fill.
2. **Famine and devastation remove people.** Bad years kill when the store runs out, and disorder lowers output for decades. These are the plateau's missing exits.
3. **Demographic pressure supplies fragility with a lag.** Past the point where more people stop adding surplus, cohesion erodes faster, so crowded states break up sooner. Their breakup brings devastation, devastation lowers population, and lower population relieves the pressure. The lag is the cohesion time scale (1/δ = 100 years) plus insecurity's 50-year memory, which together give cycles of two to three centuries.

Each region's phase then depends on its own population history and its own weather. That is the desynchrony gap 2 asks for, and nothing in it names a place.

## 6. Mechanisms

### 6.1 Harvests: one general climate input

A yearly **rain multiplier** h_i(t) per cell and a **flood index** F_v(t) per river vertex, both 1 on average. Rule 1 reads them (section 6.2). Phase 5 multiplies its own data series into the same two fields, so nothing is rebuilt.

**Rain field.**
- A coarse lattice of nodes every `shockScaleKm` (proposed 400 km) in map km: about 50 nodes on the Near East map (~3,200 × 2,000 km) and ~15 on Mesopotamia.
- Each node draws an anomaly z_n(t), the sum of three parts with unit variance in total:
  - a fresh yearly draw;
  - a decadal part, an AR(1) with a 10-year memory, carrying `shockDecadal` (0.3) of the variance;
  - a centennial part, an AR(1) with a 100-year memory, carrying `shockCentennial` (0.1).
  The mix of time scales stands in for the long memory Hurst found, at the cost of two numbers per node.
- Cells interpolate z bilinearly from their four nodes (weights precomputed; the variance is renormalized so every cell has the same spread), and h = exp(s_R z − s_R²/2), with s_R = `rainCv` (0.25; observed yearly rainfall varies ~20% in the wet zones and 30–40% at the 200–300 mm margin).
- Neighbours share weather and cells 1,000 km apart don't: correlated over a few hundred km, as winter storm tracks are.

**Floods** follow from the rain, with no rule about any river:
- The flood at river vertex v is this year's runoff from everything upstream, plus any off-map inflow, relative to normal:

  F_v(t) = (Q_v(t) + Σ_k I_vk e_k(t)) / (Q̄_v + Σ_k I_vk)

  - Q_v(t) is runoff, max(0, R_c h_c(t) − R_off) × area, accumulated down `vertexDown` exactly as the pipeline built the flow. R_off is the pipeline's runoff threshold, 200 mm. Q̄_v is the same sum with h = 1.
  - I_vk is the discharge of off-map inflow k if v lies downstream of its entry point, and e_k(t) is that inflow's own anomaly: the same three-part series, with spread `inflowCv` (0.2, about the Nile's).
- So the Tigris and Euphrates floods follow Anatolian and Zagros rain over a huge catchment: smoother than local rain, and tied to the north's weather. Egypt's flood is the Nile inflow's series, independent of everything on the map. Both come from data the map already has (the drainage tree, and the inflows in `corrections/inflows.json`).
- **Revised Oct 22:** maps built with the water balance (tools/pipeline/runoff.py) carry per-cell normal runoff and its marginal rate (`runoffMm`, `runoffSlope`); Q_v(t) then uses max(0, R0_c + slope_c P_c (h_c − 1)), split over each cell's six corners. See decisions.md, "Map data".
- **Map change (optional layer):** the `.chmap` header gets the inflow entry points (vertex, m³/s) and the runoff threshold, like `cultureSeeds`. Older maps load without them and get floods from on-map rain only.

**Where shocks are big** comes out of Rule 1's response curves:
- The rain-fed factor f is a ramp from 200 to 500 mm. At 250 mm, a 25% rain anomaly moves f by about 0.2 against a mean of 0.17, so the yield more than doubles or fails. Above 500 mm it barely moves. The margin is volatile, the wet north and west stable: Wilkinson's zone of uncertainty, from the existing f.
- Irrigated land varies with its river's flood: less than the margin, but across the whole river at once.
- Marsh food and oasis springs don't vary, so they are refuges.

**(Q) "Larger for flood-fed land."** The ROADMAP says shocks are larger for flood-fed land. I recommend not wiring that in. The record says flood-fed harvests are *wider* (river-wide, in runs of decades) rather than larger year to year, and the design gives that already. If Jack wants larger anyway, `floodResponse` γ > 1 (section 6.2) does it by a general rule.

**(Q) A separate random stream for climate.** I recommend the climate draws come from their own `Rng`, seeded from the run seed with a fixed salt, with its state in `DynamicState`. Then a seed's weather is the same whatever the politics or parameters do: "same weather, different history". Paired comparisons between configs get much sharper, and Phase 5 can swap the generator for data without reshuffling founding draws. It's still deterministic and still in snapshots, but it changes the hard rule's wording ("the sim's single Rng") to "the sim's Rngs, one for politics and one for climate". The alternative, drawing from the one Rng at the start of each tick, also works.

**Cost.** No per-cell random draws: ~50 nodes × 3 draws a year, plus one interpolation per farmed cell (exp computed at nodes, not cells) and one pass of additions over the drainage tree. The per-cell work is about that of `production()` today.

### 6.2 Bad years in Rule 1, and the field pass (Rules 1 and 3)

Ymax becomes yearly. L stays static, since the labor scale is about the land, not the year:

Ymax_i(t) = a [(1 − m)(f_i(t) g + β acc_i(t)(1 − f_i(t))) + m Y_marsh] × (1 − ε I_i)

- f_i(t) = f(R_i h_i(t)).
- acc_i(t) = min(1, ra_i F_src(i)(t)^γ) + o_i (1 − …). Here ra_i is today's static river access, src(i) is the river vertex its access spreads from (recorded during the static spread), and γ = `floodResponse` (1). The oasis share is unchanged.
- (1 − ε I_i) is devastation (section 6.4); without it the factor is 1.
- With harvests off, Ymax is today's static value.

**The field pass uses the interval's mean surplus (Q).** Power, tribute, founding and fission run every 5 years and read that year's S. With harvests, one year's weather would decide five years of power. I recommend the field pass read S̄, the mean S over the years since the last pass: one accumulator per cell. A multi-year drought still weakens a state, as at the end of Ur III, but a single bad year doesn't flip borders. With harvests off, the field pass reads S as now, so results are bit-identical.

### 6.3 Famine (Rule 2) (Q)

Options:

- **F0, no new term:** shocks act only through Rule 2's linear growth. The cost of a bad year is tiny (section 2), so this is expected to change little.
- **F1, the store is eaten first, then people starve (recommended):**

  ΔP_famine = −μ max(0, c P − Y) / c

  - In a bad year everyone eats from the set-aside σY first: granaries, temple rations, seed grain. Only a shortfall beyond the whole harvest kills, and a share μ = `famineLethality` (0.2) of the unfed die. The rest eat less, borrow or leave; migration already moves people down the pressure gradient a bad year creates.
  - At K, Y = cP/(1 − σ), so famine starts when the harvest is 20% short. At the surplus peak (P = 0.675 K) it starts at 30% short. Crowded land is more fragile, as the theory says.
  - A 40% failure at K kills 0.2 × 25% = 5% of people.
- **F2, relief only where a state works:** as F1, but the set-aside is available only to the extent that a cell is held by an owner that isn't in disorder (b_i = 1 − I_i; unclaimed land gets none). It is closer to "Bad Year Economics" and the Ankhtifi texts, and adds a second link from politics to population. I'd test it after F1 as a variant switch, not first.

**A trade-off to know about.** Famine lowers mean density. A back-of-envelope estimate for F1, μ = 0.2 and a yearly 20% harvest spread on irrigated land puts the mean around 0.7–0.8 K instead of 0.95 K. That is near the surplus peak (S is highest at P = 0.675 K), so total surplus, power and tribute may *rise* while people fall. Section 3's Malthusian "positive checks" also predict populations below K most of the time. If cities or alluvial concentration then move, `yieldPerKm2` is the calibration knob. Re-calibrating absolute density counts as calibration, not as forcing an outcome.

### 6.4 Devastation: disorder lowers output (Rule 1) (Q)

Options for the plateau's other exit:

- **D1, insecurity cuts output (recommended).** The (1 − ε I_i) factor above, with ε = `devastationLoss` (0.5) and I the existing insecurity: the ~50-year moving average of the cell or a neighbour changing hands.
  - Measured (seed 13, years 800–1,600): the median owned farmed cell has I ≈ 0.03–0.06, P90 ≈ 0.25–0.3, P99 ≈ 0.5. So ε = 0.5 costs a typical cell 2–3%, a contested march 12–25%, and a region in a collapse wave 20% or more for decades.
  - It reuses a variable that is already in state, already has an overlay, and already drives walls and nucleation. Insecure land gets walls, farmers in town and poorer fields, from one cause.
  - It is Turchin and Korotayev's link (strife lowers K, with memory). It also makes Adams' empty buffer zones between city-states possible.
  - Housekeeping: insecurity is tracked today only with walls on. With devastation it must be tracked whenever either is on, and nucleation must then check `walls` itself, to keep "no walls, no nucleation" (Jack, Oct 21).
- **D2, canals as state-built capital.** The long-reach part of irrigation access would need a canal stock that polities build from surplus and that silts up without them. Old Babylonian year names are full of canal digging ("the year Hammurabi dug the canal Hammurabi-ḫegal"). It makes irrigated land structurally fragile, and it would explain why the alluvium swings more than rain-fed land. But it changes Rule 1 more deeply, and the starting condition needs care (village irrigation must exist before states do). It's the next candidate if D1's swings are too small on the alluvium.
- **D3, a one-off loss when a cell changes hands** (the ROADMAP's "cells that change hands lose people"). D1 covers it with memory: a conquered cell and its neighbours become insecure and lose output for decades. Sacks already cost cities people. A fallback only.

### 6.5 Demographic pressure (Rule 5) (Q)

**Pressure, from Rule 1 itself:**

π_i = clamp((P_i − P*_i) / (K_i − P*_i), 0, 1),  P*_i = L_i ln(Ymax_i / (c L_i))

- P* is where one more worker adds exactly c of food. Beyond it, extra people *lower* the surplus (diminishing returns). So π is 0 while growth still enriches the land and 1 at carrying capacity.
- It has no new parameter. With today's values P* = L ln 2 = 0.675 K.
- It uses the normal-year Ymax and static K: pressure is about numbers against land. Harvests act through famine.

Options for what pressure does:

- **A, pressure erodes cohesion (recommended):**

  ΔA_i = r_A A_i (1 − A_i) f_i − δ (1 + κ π_i) A_i (1 − f_i)

  - In a crowded interior, cohesion decays up to 1 + κ times faster (κ = `pressureDecay`, 1). The stand-in is elite overproduction and intra-elite competition (Turchin; Goldstone's fiscal and elite crisis), and Ibn Khaldun's softening interior.
  - It acts where fission already starts: a weak interior fails to overawe cohesive frontier provinces.
  - It carries the lag (cohesion takes decades to fall), which cycles need.
- **B, pressure lowers the revolt bar:** revolt when Π_owner < R (1 + κ π). It stands for peasant revolt from immiseration. It is immediate, so there is no lag, and it gives more fission at high density rather than a cycle.
- **C, pressure cuts power directly:** a fiscal crisis, Power ∝ Σ S A (1 − κ π). It partly double-counts, because S already falls past P* (dS/dP < 0 there).

**Order matters.** At today's plateau π ≈ 1 everywhere, all the time, so A alone would just be a larger δ, applied in step everywhere. Pressure only means something once famine and devastation move population off K. So it is built last (section 11).

**The decay re-sweep goes here.** Pressure and δ both act on cohesion, so the pending `asabiyyaDecay` sweep runs as a small grid with κ: δ ∈ {0.0075, 0.01, 0.015} × κ ∈ {0.5, 1, 2}, screened on 8 seeds and confirmed on 24.

### 6.6 How the pieces make a cycle

1. **Expansion.** Below P*, π = 0, surplus per person is high, famines are rare and cohesion holds.
2. **Crowding.** Population passes P*: surplus per person falls, the buffer thins (famine now starts at a smaller shortfall), and interior cohesion decays faster.
3. **Crisis.** Weak interiors fail to hold frontier provinces, so revolts and conquests follow. Insecurity rises and output falls. A bad decade now kills where it was absorbed before.
4. **Depression.** Population falls below P*, and pressure is gone. New polities form with fresh frontier cohesion, insecurity fades over ~50 years, and regrowth takes about a century.

From the time scales in section 2, a cycle runs two to three centuries. A delayed logistic with growth rate 0.0086 per year and a lag of ~150 years sits just below the threshold for self-sustained oscillation (r × lag ≈ 1.3 against π/2). So expect noise-driven quasi-cycles: irregular, of varying length, never quite repeating. That is what Turchin and Nefedov describe.

**Moran risk.** Shared shocks synchronize. If `shockScaleKm` is too large, the generator will *raise* collapse synchrony. That's why the lattice scale is a parameter and collapse synchrony is a target.

## 7. State and snapshots

New in `DynamicState` (all snapshotted generically):

- the climate `Rng` state (4 uint32, if Q2 is approved);
- the lattice: two AR states per node (decadal, centennial), and two per inflow;
- per cell, Float32:
  - `harvest`, this year's Ymax(t)/Ymax, for the overlay and explain panel;
  - `surplusSum`, the field-interval accumulator for S̄;
  - `famineLoss` (never built), the share of people lost to famine over the last 25 years, for the overlay.

That's 12 bytes per cell: +390 KB per Near East snapshot (2.7 → 3.1 MB). Statics (recomputed on config change): node weights per cell, `src` per irrigated cell, Q̄ and the inflow terms per vertex, and the topological order of the drainage tree.

## 8. Overlays, explain panel, events

Overlays (in `ui/overlays.ts`, built before anything reads the new state):

- **Harvest:** this year's yield ÷ normal, diverging around 1.
- **Pressure:** π.
- **Famine:** share of people lost in the last 25 years.
- **Insecurity** (exists): the explain panel adds what it costs in output.

Explain panel, per cell:
- harvest, split into its rain part and its flood part (and which river vertex feeds it);
- π;
- famine losses;
- the devastation factor.

Events: **`famine`**, when a polity loses ≥ 2% of its people to famine in one field interval (polity, year, people lost). It is the story layer's hook ("the great famine in the reign of …"). No event for the weather itself.

## 9. Parameters

All in `sim/paramTable.ts`, in a new group "Shocks and pressure". Values are proposals, to be set by the batches.

| Parameter | Proposed | Meaning |
| --- | --- | --- |
| `harvests` | switch | rain and flood vary by year and feed Rule 1; the field pass reads S̄ |
| `shockScaleKm` | 400 | climate lattice spacing, km (the correlation scale of weather) |
| `rainCv` s_R | 0.25 | spread of yearly rain (log standard deviation) |
| `shockDecadal` | 0.3 | share of weather variance in a ~10-year component |
| `shockCentennial` | 0.1 | share in a ~100-year component |
| `inflowCv` | 0.2 | spread of off-map inflows (the Nile's annual flow varies ~20%) |
| `floodResponse` γ (constant, sim/constants.ts) | 1 | irrigated access ∝ F^γ |
| `famine` (rejected; never merged, see As built) | switch | Rule 2 famine term (F1) |
| `famineLethality` μ (rejected; never merged, see As built) | 0.2 | share of the unfed who die |
| `devastation` | switch | insecurity cuts output (D1) |
| `devastationLoss` ε | 0.5 | output lost at insecurity 1 |
| `pressure` (rejected; never merged, see As built) | switch | Rule 5 decay grows with π (A) |
| `pressureDecay` κ (rejected; never merged, see As built) | 1 | extra cohesion decay at full pressure, × δ |

Scale: every one is per km or dimensionless, so the two maps share them.

## 10. Switches and ablation

Each switch gets an `ABLATIONS` row and a named hypothesis:

| Row | Config | Hypothesis | Tier |
| --- | --- | --- | --- |
| no harvest variability | `harvests: false` | climate variability as trigger and desynchronizer (Halstead and O'Shea; Hurst) | hypothesis |
| no famine (rejected; never merged, see As built) | `famine: false` | bad years kill once stores run out (Malthus's positive check) | hypothesis |
| no devastation | `devastation: false` | strife lowers carrying capacity, with memory (Turchin and Korotayev 2006) | hypothesis |
| no pressure (rejected; never merged, see As built) | `pressure: false` | population past the surplus peak erodes cohesion (Turchin and Nefedov 2009; Goldstone 1991) | hypothesis |

`famine` and `pressure` need something to move population off K. With harvests off, famine never triggers. The ablation table will show that directly rather than through a rule.

## 11. Determinism, hashes and speed

- **Bit-identical when off.** With all four switches off, no climate draws happen, Ymax and S follow today's code path, and `checks/statehash.test.ts` passes unchanged. That is checked at every step. When the defaults change, the pins are updated in that commit, with the reason.
- **Order of draws.** Nodes in row-major order, then inflows in header order, each year before production. With a separate climate stream (Q2), politics' draws are untouched by the weather, and the weather is untouched by politics.
- **Speed budget: ≥ 100 years/s on the Near East (from ~110; Oct 21 numbers, current speed in [STATUS.md](STATUS.md)).** An estimate, to be checked at step 1:
  - the lattice: nothing;
  - the per-cell harvest: about `production()`'s current work again, a few percent;
  - drainage accumulation: ~65,000 additions a year, ~1%;
  - famine, S̄ and pressure: a few operations per cell each.
  Expect 5–8% in all. If it's more: restrict harvests to farmed cells and the accumulation to vertices upstream of an irrigation source.
- **Compute less often where it's free (Jack, Oct 21).** Anything that only the field pass reads is computed once per pass, not yearly. If the budget is still missed, try drawing the weather in 5-year blocks, and keep it only if the batch shows no real change (famine reacts to single bad years, so check the swing measure).

## 12. Risks

- **Targets that sit near their bars.** Rivers as frontiers (P25 0.95) counts borders that last 200+ years, and more churn means fewer of them. City-states first may move if early shocks speed up or slow down the first unifications. Egypt: a run of low floods hits the whole valley, so a united Egypt may fragment more (a First Intermediate Period, which is historical, but the pass count may drop).
- **A lower equilibrium instead of cycles.** Famine with white noise mainly lowers mean density. Persistence (the decadal and centennial parts) and devastation's memory are what make swings. Watch the swing measure, not the mean.
- **Empty margins.** The 200–300 mm belt may empty out permanently instead of cycling (Early Bronze IV without the Middle Bronze recovery). Phase 3's pastoralists are the real occupants of that belt in a crisis; until then, check that margins refill.
- **Deserts of war.** Devastation lowers population, which lowers resistance, which invites more conquest. ε is the lever, with a cap on any one cell's loss as the fallback; watch stasis.
- **Moran synchrony** (section 6.6).
- **Pressure as a disguised δ** if built before anything moves population (section 6.5).
- **Snapshots** grow ~15%.

## 13. Build order

Each step ends with the batch (24 seeds) and, from step 2, the quick ablation. With all Phase 2 switches off the pinned hashes hold throughout.

0. **Measures only.** Swing, collapse synchrony and φ_P go into `sim/validation.ts` and the batch report. No behavior change, so the hashes are unchanged. Run the 24-seed baseline; Jack sets the bars. *Done Oct 21: swing 2%, collapse synchrony 0.99× (already passing), guards pass; see [history/2026-10-21-phase2-step0-measures.md](history/2026-10-21-phase2-step0-measures.md).*
1. **Climate input, read by nothing.** The generator, the flood index, the harvest overlay and explain lines, with `harvests` off by default. Check by eye (Jack): margins volatile, Egypt independent of the alluvium, the alluvium's flood following northern rain. Check speed. *Done Oct 21: all three hold in numbers (Egypt vs alluvium −0.03, alluvium flood vs northern rain 0.49), 0.38 ms a year; one finding for step 2, variability shifts mean yields; see [history/2026-10-21-phase2-step1-climate.md](history/2026-10-21-phase2-step1-climate.md).*
2. **Harvests feed Rule 1; S̄ in the field pass; famine (F1).** Batch and quick ablation. *Done Oct 21: harvests (mean-preserving) pass the swing target alone (30%); S̄ became a ~30-year average (a 5-year mean tripled births); famine overshoots and costs stasis: rejected for now, code removed (in commit d6253f5); see [history/2026-10-21-phase2-step2-harvests.md](history/2026-10-21-phase2-step2-harvests.md).*
3. **Devastation (D1).** Batch and quick ablation. *Done Oct 21: less churn, more swing, urbanization back near pre-harvest levels; costs alluvial concentration margin; see [history/2026-10-21-phase2-step3-devastation.md](history/2026-10-21-phase2-step3-devastation.md).*
4. **Pressure (A), plus the δ × κ sweep.** Full 24-seed ablation. *Done Oct 21: pressure raises churn and adds no swing (recommend rejecting); δ 0.0075 cuts churn with every target holding; see [history/2026-10-21-phase2-step4-pressure.md](history/2026-10-21-phase2-step4-pressure.md).*
5. **Decide with Jack.** Set the defaults, update the pins, retire decided switches, and write the "Revised" notes in core-rules.md and the entries in decisions.md.

## 14. Considered and deferred

- **Epidemics.** Mursili II's plague prayers (14th century BCE) describe a twenty-year epidemic, and Bronze Age *Yersinia pestis* is known from ancient DNA. They need connectivity to spread, so they belong after Phase 4 (trade).
- **Salinization and land fatigue** (Jacobsen and Adams 1958; disputed by Powell 1985). A slow, contested trend; later, if at all.
- **Canals as capital** (D2): the next candidate if D1 isn't enough.
- **Deportation.** The Hittites moved conquered people to their core by the thousands (NAM.RA). It moves people rather than killing them; Phase 3 or 4.
- **Grain relief and trade** (Merneptah's grain to Hatti, Ugarit's shipments): Phase 4.
- **Pastoral switching in drought** (Rowton's dimorphic society; the Amorites and Shu-Sin's wall against them): Phase 3, with this phase's harvest field as its input.
- **Climate events** (4.2 and 3.2 kiloyear): Phase 5. Data series per lattice node (by lat/lon) and per inflow, multiplied into h and e. Candidate records include speleothems (Soreq, Jeita, Gol-e Zard), Lake Van and Nile-flood proxies. No commitment now.
- **Elites as their own variable** (Turchin's full demographic-structural model). Too many new variables; pressure through cohesion is the cheap stand-in.
- **Gap 9** (states radiate evenly) isn't addressed here. The batches will show whether devastated marches change territory shapes.

## 15. Questions for Jack, and his answers

**Answered Oct 21: every recommendation accepted** (logged in [decisions.md](decisions.md), "Shocks and population (Phase 2)"). Jack's added notes:
- The generator's shocks are local and mostly independent, never map-wide. Large climatic shocks are Phase 5's, modelled separately (possibly reusing this input), and are paused for now.
- Where the historical record is clear, it outweighs a one-line note in the spec (question 3).
- Keep the sim fast: compute things less often wherever quality doesn't suffer (section 11).

The questions as asked:

1. **Measures and bars** (section 4): swing ≥ 25% and collapse synchrony ≤ 1.5 as Phase 2's targets, with the guards listed. Bars to be confirmed after step 0's baseline, then frozen. *Recommended: yes.*
2. **A separate climate random stream** (section 6.1), amending the "single Rng" hard rule. *Recommended: yes.*
3. **Flood-fed land: wider, not larger, shocks** (section 6.1): no amplitude bonus (γ = 1). *Recommended: yes.*
4. **The field pass reads the interval's mean surplus** when harvests are on (section 6.2). *Recommended: yes.*
5. **Famine form** (section 6.3): F0 none, F1 store first then starvation, or F2 relief only under a working state. *Recommended: F1, with F2 as a later variant.*
6. **Depopulation channel** (section 6.4): D1 insecurity cuts output, D2 canals as capital, or D3 one-off conquest losses. *Recommended: D1, with D2 as the next candidate.*
7. **Pressure** (section 6.5): defined from the surplus peak (no new parameter), acting by A (faster cohesion decay), B (revolt bar) or C (power). *Recommended: the surplus-peak definition with A.*
8. **Spec changes this implies** (all behind switches until adopted):
   - Rule 1: Ymax varies by year and with devastation;
   - Rule 2: a famine term;
   - Rule 3: the field pass reads S̄;
   - Rule 5: a pressure term in decay;
   - the principle "conquest changes who extracts, not who lives there" gets a qualifier: disorder now costs output.
   *Recommended: approve as switchable variants, decided at step 5.*

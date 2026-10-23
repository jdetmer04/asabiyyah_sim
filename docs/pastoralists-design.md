# Design: pastoralists and the outer frontier (as built, then the original proposal)

> **Read "As built" first:** it says what changed from the proposal, what was rejected and what is still missing. The original proposal after it describes the mechanisms (code comments cite its section numbers), so read only the sections you need, applying the changes. Values and the order of events: [decisions.md](decisions.md); current numbers: [STATUS.md](STATUS.md).

## As built (Oct 22, 2026)

- **Adopted, all on by default:** herders, switching, the outer frontier, raids and takeovers. Every target holds. Against Phase 3 off: alluvial concentration, population swing and alluvial density up (significant), Egypt 18 → 22/24, births 151 → 116. Cohesion synchrony φ_A rises 0.15 → 0.27 (a guard to watch). Speed about halves.
- **Changed from the design:**
  - Pasture is proportional to rain, and fields take 0.9 of it.
  - The livelihood term applies only on the pastoral–farming edge.
  - Raids and takeovers pool tribal strength over λ_h (60 km, out to 2λ_h), not the six neighbours.
  - Takeovers need 10 × the conquest bar, and settled outsiders count from inside.
  - There is no `takeoverSettle` and no herder slope factor.
- **Rejected:** herders stepped every 2 years; herders settling by migrating into farmland (`settleMigration`).
- **Not achieved:** outsider dynasties at the cores. No takeover ever holds the alluvium or Egypt: Egypt has no herders beside it (< 100 mm), and the alluvium's states are out of the thin tribes' reach. Egypt's weak unity looks like a reach (λ) limit instead (ROADMAP, open questions).

---

# Original proposal

_Design: pastoralists, the outer frontier (draft for review)_

> **Status: built and adopted Oct 22, 2026.** Current behavior is in [core-rules.md](core-rules.md) (Rule 2 "Pastoralists", Rule 4 and Rule 5 notes) and [decisions.md](decisions.md) ("Pastoralists (Phase 3)"); results are in [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md). The sections below are the original design, with step notes in section 12 and "As built" at the end.

## 1. Why

- **Gap 3 (Egypt united culturally but not politically) and the missing "Akkad moment".** Turchin's metaethnic frontier is between *peoples*. Today the deserts, steppe and high pastures are empty (Ymax = 0 there, and unfarmed land never makes a frontier), so a state that unifies its culture has nobody "other" left to face, and its cohesion decays everywhere at once (culture-design.md, "Risks").
- **The Bronze Age's defining pattern.** Outsiders from the margins repeatedly took over settled states: Gutians (c. 2150 BCE), Amorite dynasties at Isin, Larsa, Babylon, Mari and Assur (c. 2000–1800), Kassites (c. 1600–1155), Hyksos (c. 1650–1550), later Arameans. Ur III built a wall against the Martu (Shu-Sin's "Muriq-Tidnim", c. 2034). The sim has no way for this to happen.
- **Empty margins in a crisis.** Phase 2 lets the 200–300 mm belt lose its farmers in drought, but they can only die or move to other farmland. Historically they turned to herding and came back later (Rowton's "dimorphic society"; the southern Levant's Early Bronze IV, village and pastoral, between two urban ages). Phase 2 deferred this here (shocks-design.md, section 14).
- **Side effects to watch for, not goals:** gap 9 (states radiate evenly; a peopled steppe between states may break up round blobs on rain-fed plains) and highland towns (STATUS, Known issues).

## 2. Hypotheses (each named, sourced, switchable)

1. **Ibn Khaldun's cycle** (*Muqaddimah*, 1377): desert and mountain peoples keep strong group feeling (*asabiyya*, the word the sim already uses); settled, ruled people lose it; a cohesive outside group takes over a decayed dynasty, rules with fresh cohesion, settles, and decays within three or four generations. Turchin (2003, *Historical Dynamics*, ch. 3–4) makes the frontier between peoples, including the steppe–sown frontier, the place where cohesion is made, on both sides.
2. **The dimorphic society** (Rowton 1973–76; Khazanov 1984, *Nomads and the Outside World*): farmers and herders are one society with two livelihoods. People move between them as returns change: drought pushes marginal farmers into herding, and good years and open land pull herders into settling (the Amorites settling in Babylonia; Mari's Yaminites and Sim'alites, farming and herding within one tribe).
3. **Nomads need the sown** (Khazanov; Lattimore 1940 on the inner frontier): herders can't live from herds alone; they trade with and raid farmers, and where a state is strong they trade, where it's weak they raid and take over.

Each gets its own switch and ablation row (section 9).

## 3. What exists that this builds on

- **Rule 1:** Ymax = 0 below `rainMin` (rain-fed farming ramps from `rainMin` to `rainFull`) unless rivers, oases or marsh water the cell. Such cells hold no farmers, can't be claimed, and never count as a frontier.
- **Phase 2's harvest field:** this year's rain and flood per cell (`yieldScale`, own climate Rng), mean-preserving. Herders read its rain part.
- **Culture:** seeds already give every unfarmed cell the nearest seed's culture, unused until now (culture-design.md: "they don't matter until pastoralists exist").
- **Rule 5:** frontier strength f from the most different differently owned *farmed* neighbour.

**The map today** (Near East, seed 13, years 400–500; rainMin 200 mm, rainFull 500 mm):

| Rain (mm) | Land cells | Farmed | Farmers per farmed cell | Share of all people |
| --- | --- | --- | --- | --- |
| < 100 | 7,155 | 281 (rivers, oases) | 1,051 | 6% |
| 100–200 | 8,226 | 1,153 (rivers, oases) | 766 | 18% |
| 200–300 | 3,070 | 3,066 | 133 (63 off the rivers) | 8% |
| 300–400 | 1,777 | 1,776 | 362 | 13% |
| > 400 | 5,757 | 5,757 | 457 | 54% |

So 14,000 of the 15,400 cells under 200 mm are empty, and the 200–300 mm belt is farmed but very thin: 63 people per 195 km² cell off the rivers, and only 30% of it owned. That belt and the 100–200 mm band beside it are where herders go. Harvests there already swing hard (per-cell sd 0.85 in the belt, 0.17 above 400 mm), so Phase 2 already supplies the drought signal switching needs.

**Scale.** The sim's densities are about a tenth of the historical ones: rain-fed land above 400 mm holds ~2.7 people per km² here, against 20–60 for Upper Mesopotamian dry farming (Wilkinson 1994). Herders are calibrated by their *ratio* to farmers, not by absolute numbers (section 5.1).

## 4. State (one new per-cell variable)

- **`H` per cell: herders** (people), a typed array in `DynamicState`, so snapshots and replay capture it. Farmers stay `P`. A cell can hold both: the Zagros valley farmer and the herder on the slopes above it; Mari's villages and the tribes in the steppe around them.
- No pastoral polities and no tribe records (section 6 says why). Herders are stateless people with a culture and a cohesion.
- Cohesion: one `A` per cell, as now, shared by the cell's farmers and herders. A cell that is all herders has its own A, which Rule 5 now updates (section 6.1).
- Overlays (before any of it affects anything): herders per km², herders' share of the cell's people, and pasture potential. The explain panel gets a herders line.

## 5. Herders' economy

### 5.1 Pasture potential (Rule 1, a second product)

Pasture feeds herds on land too dry, steep or poor to farm, and the stubble and fallow of farmland:

```latex
G_{max,i} = \text{pastureYield}\cdot \text{area}_i \cdot q(\text{rain}_i)\,(1 - m_i)(1 - p_i)
```

- **q(rain)** = rain / `pastureRainFull` (300 mm), capped at 1, and 0 below `pastureRainMin` (100 mm): forage grows in proportion to rain (about 2 kg of edible dry matter per hectare per mm; Le Houérou and Hoste 1977). Above 300 mm more rain mostly makes farmland, not more pasture. *(As first designed it ramped from 0 at 100 mm; revised Oct 22.)*
- **Nothing below 100 mm.** Before the dromedary (in wide use only after c. 1000 BCE; Sapir-Hen and Ben-Yosef 2013) sheep, goats and donkeys must drink every one to three days in summer, so the deep desert was empty. That also means Egypt's Western and Eastern deserts hold almost no herders; Libyans lived on the wetter coast and the oases' edges. Egypt's outer frontier will be thin, which is a finding, not something to tune away.
- **No slope penalty.** Goats and sheep graze slopes farmers can't plough. That is what puts herders on mountains.
- **Not on marsh or playa** (m, p as in Rule 1). Marsh has its own people (the Ma'dan's buffalo are already in marshYield).
- **Shared with farmland:** on a farmed cell herders graze stubble and fallow, but fields come first. Pasture there is G_max (1 − a·farmedShare), where farmedShare = min(1, P / K). So herders are pushed off as farmers fill a cell, and come back when farmers leave it.
- **Density** is set by `pastureYield`. Historically Syrian steppe Bedouin lived at ~0.5–2 people per km² (Lewis 1987; Lancaster 1981), Zagros transhumants at ~1–5 averaged over their range (Barth 1961; Beck 1986), and dry-farming villages at 20–60: herders hold roughly 1/10 to 1/30 of the farmers' density at the same rain. Calibrate so that full pasture (300 mm) holds ~1/10 of the people that rain-fed farmland at 400–500 mm holds in the sim: ~0.25 per km², ~50 per Near East cell. In the 200–300 mm belt that is about as many herders as today's farmers there, which is what a "zone of uncertainty" (Wilkinson 2000) should look like.
- **Weather:** pasture follows this year's *rain* (`rainFactor` in climate.ts, which works on any land cell; the harvest itself stays 1 on unfarmed cells), not the flood. Drought hits herders too, but they can move.

### 5.2 Growth and movement (Rule 2 for herders)

- **Growth:** the same form as farmers, ΔH = r (Y_h (1 − σ) − c H) / c with Y_h = G (1 − e^(−H/L_h)). Herders produce little surplus, so they never found polities by Rule 3 (power is built from surplus).
- **Mobility:** herders migrate down the same pressure gradient as farmers, but at `herderMigration` (several times m) and over terrain only (slope counts less for flocks: `herderSlopeFactor`). Seasonal transhumance (winter lowland, summer mountain) is folded into one cell's yearly average; a two-zone model is deferred (section 10).

### 5.3 Switching livelihoods (Rowton; switch `switching`)

One rule moves people between the two in both directions, by comparing what a person gets from each:

```latex
\text{return}_{farm,i} = \frac{\partial Y_i}{\partial P_i} = \frac{Y_{max,i}\,h_i}{L_i}\,e^{-P_i/L_i} \qquad
\text{return}_{herd,i} = \frac{\partial Y_{h,i}}{\partial H_i}
```

```latex
\text{flux}_{farm \to herd} = s \cdot \max(0,\ \text{return}_{herd} - \text{return}_{farm}) / c \cdot P_i \quad\text{(and the reverse)}
```

- Read on a smoothed return (the ~10-year average of the harvest), not one season, because surplus is a thin margin (Sensitivities 2) and people don't give up their fields after one bad year.
- In a drought, marginal farmland's return falls below herding's and farmers become herders. In good years, or once farmland has emptied, herders settle. Nobody switches on the alluvium or in Egypt, where farming always pays far more.
- **(Q1)** Switching moves people within a cell only (recommended; migration already moves them between cells), or also to neighbours.

## 6. Herders in politics

### 6.1 Cohesion: the steppe–sown frontier (Rule 5; switch `outerFrontier`)

Two changes to frontier strength f:

- **"Peopled" replaces "farmed".** A neighbour counts if it has people (farmers or herders), not only if it is farmed. Empty desert still never makes a frontier; desert with herders does.
- **A livelihood term.** Between a herder cell and a farmer cell, cultural distance gets a fixed extra `livelihoodDistance` (the Sumerians' Martu "who know no grain", the Egyptians' "sand-dwellers"), so the steppe–sown edge is a full frontier even where both speak related languages. A cell is pastoral when most of its people herd. *(First built as the herders'-share difference times `livelihoodDistance`; that bumped every farmer border a little, so it was replaced, Oct 22.)*

Effects, with no new equation for A:

- A state's border cells facing herders breed cohesion (f up to 1). A unified Egypt or alluvium then has an outer frontier wherever its margins hold herders.
- Herder cells next to a state also face a different owner (0 vs k), so the tribes on a state's edge grow cohesive too: Turchin's frontier works both ways. Deep steppe, with only other herders around (all unclaimed), has no frontier, and its cohesion decays.
- Herders who settle become farmers and lose the livelihood difference: the Amorites became Babylonians.

**(Q2)** The livelihood term (recommended: general, no new map data) vs pastoral culture seeds in `cultures.json` (Martu in the Jebel Bishri, Suteans, Libyans, Medjay, Lullubi and Gutians in the Zagros). Seeds are data and allowed, but they would put the answer on the map; the livelihood term lets distinct outsiders emerge wherever herders do.

### 6.2 Raids (switch `raids`)

Where cohesive herders border farmland that their neighbours' state doesn't overawe, they take part of its surplus:

```latex
\text{raid}_i = \text{raidMax}\,\frac{T_i}{T_i + \Pi_{owner}(i) + R_i} \qquad T_i = \rho \sum_{j} H_j A_j\, e^{-d_{ij}/\lambda_h}
```

- *As built (Oct 22):* T sums pastoral cells (most people herd) not held by i's owner within 2λ_h, straight-line; over the six neighbours only, raids moved nothing.
- raid_i is the share of cell i's surplus taken that year, fed to the raiders' cells as food (Khazanov: herders need grain). A strong state (high Π) deters raids, which is what Shu-Sin's wall and Egypt's Middle Kingdom forts were for. Unclaimed farmland is raided freely.
- A raided cell counts as **insecure**, so walls, nucleation and devastation follow through the existing insecurity hub (Sensitivities 3).
- **(Q3)** Raids feed insecurity (recommended, but it touches the hub and may raise highland urbanization, the opposite of what STATUS hopes from this phase) or only take food.

### 6.3 Takeover: outsider dynasties (switch `takeovers`)

The step that makes Gutians, Amorites, Kassites and Hyksos possible. It reuses fission:

- In the field pass, after fission, tribal strength at each owned cell j is T_j = Σ H_k A_k e^(−d/λ_h) over herder cells k within reach, with λ_h = `herderReachKm` (mobile warriors reach further than λ, since riders and donkey caravans cover ground fast; no horses yet, see section 10).
- A state's cell **falls to outsiders** when T_j > (1 + h) Π_owner(j): the same bar a challenging polity must pass in Rule 4. Herders are thin (section 5.1), so they pass it only where a state's power has already collapsed. That is the historical regularity: the Gutians came after Akkad's crisis, the Amorite dynasties with Ur III's fall, the Kassites after the Hittite sack of Babylon, the Hyksos in the Second Intermediate Period. Outsiders filled vacuums; they rarely broke strong states.
- Connected groups of fallen cells become a **new polity** (parentId = the old owner, flagged `outsider`; an event "taken by the X"). Its cells' A is raised to the herders' mean A (fresh cohesion), and a share `takeoverSettle` (dropped; never built) of the nearby herders settle in its cells as farmers (the conquerors become the elite).
- If the group holds the old capital, the whole polity passes to the new dynasty: one polity ends, a new one with the same land and fresh cohesion begins (Ibn Khaldun). From there, normal rules apply: its fresh cohesion can carry it to unify the alluvium (a candidate "Akkad moment"), and it decays in the interior like anyone's.
- The new polity keeps the land's culture vector (the capital's cell keeps its own), so assimilation runs the way it did historically: the rulers are absorbed, not the ruled. The record fits: Amorite and Kassite rulers wrote Akkadian within one to three generations, though their names and clan houses lasted centuries. The Hyksos, who stayed distinct and were expelled, are the exception.

**(Q4)** Takeover through the fission machinery (recommended: small, reuses tested code, gives both partial conquests (the Gutians in Akkad's north) and whole-state takeovers (the Kassites)) vs pastoral polities that hold pasture as territory (section 7, option B).

### 6.4 Resistance and claims

- Herders in a farmed cell add to its resistance: R = R₀ + ρ (P + w_h H) A, with w_h = `herderResistance` (dropped; never built) (> 1: mobile and armed). **(Q5)** Default 1 (no change) or larger.
- Pasture without farming stays unclaimable (Rule 4 unchanged): states hold the sown; the steppe belongs to nobody. That matches the Bronze Age, when no state ruled the deep steppe for long (Mari's treaties with tribal sheikhs, not governors).

## 7. Options considered

| | A. Stateless herders (recommended) | B. Pastoral polities | C. One population that switches mode |
| --- | --- | --- | --- |
| What it is | Herders are a second population per cell; they make frontiers, raid and take over, but form no polities | Herder tribes are polities that claim pasture, with power from herders | Each cell is farm or herd; whole cells flip in drought |
| Fits the Bronze Age | Yes: tribal confederations, not nomad empires (those come with riding, after 900 BCE) | Later: Xiongnu, Turks (Barfield's "shadow empires") | Partly: misses the mixed zone (Mari, the Zagros) |
| Code | One array, one rule module, small changes to Rules 2, 4, 5 | Founding, power and allegiance for a second kind of land | Smallest, but coarse at 15 km hexes |
| Risk | Takeover adds churn (cohesion mechanisms do; Sensitivities 4) | Steppe blobs, harder to tune | Flicker at the margin |

## 8. Parameters (proposals, to be tuned on seeds 1–12)

| Parameter | Meaning | Proposal |
| --- | --- | --- |
| `pastureYield` | Pasture food per km² at full pasture rain, relative to rain-fed farmland | 0.04 (gives ~1/15 of farmers' density; built Oct 22) |
| `pastureRainMin`, `pastureRainFull` | No pasture below the first; in proportion to rain up to the second (mm) | 100, 300 |
| `pastureFarmShare` (a) | How much farmland crowds out grazing | 0.9 (0.7 first; revised Oct 22) |
| `herderMigration` (constant, sim/constants.ts) | Herders' migration rate, multiple of m | 4 |
| `switchRate` (s) (constant, sim/constants.ts) | Livelihood switching rate | 0.05 per year at a full gap (results barely move from 0.02 to 0.1) |
| `switchMemory` (constant, sim/constants.ts) | Years over which people compare livelihoods | 10 |
| `livelihoodDistance` (removed Oct 22: the steppe–sown edge is now a full frontier by `cultureFrontierDist`) | Extra cultural distance across the steppe–sown edge | d_ref (a full frontier) |
| `raidMax` | Most surplus a raid takes per year | 0.3 |
| `herderReachKm` (λ_h) | Tribal reach | 2 λ (60 km) |
| `takeoverSettle` (dropped; never built) | Share of nearby herders who settle with a takeover | 0.2 |
| `herderResistance` (w_h) (dropped; never built) | Herders' weight in resistance | 1 |

## 9. Measures and targets

New measures go into `sim/validation.ts` and the batch report first (step 0), with no behavior change:

| Measure | What | Bar (proposal) | Source |
| --- | --- | --- | --- |
| **Outsider takeovers** | Polities born by takeover that hold ≥ 1 city or ≥ 10% of a core region (alluvium, Egypt, Jezira, Levant) | 2–8 per 2,000 years per run. History: about one per core per 500–700 years (the alluvium: Gutians, Amorites, Kassites; Egypt: Hyksos), almost always right after someone else broke the state | Historical, coarse |
| **Herders' share** | Herders / all people, map-wide and in the 200–300 mm belt | map-wide 5–15% (judgment: thin, "enclosed" nomadism; Rowton) | none firm |
| **Margins cycle** | In the 200–300 mm belt, the correlation between herders' share and the 30-year rain anomaly | negative | Rowton, Wilkinson |
| **Egypt unity** | Egypt target, plus the longest unified spell | does not fall; spells lengthen | existing |
| **Akkad moment** | Seeds where one polity holds ≥ 75% of the alluvium for ≥ 100 years | reported only | ROADMAP open question |
| Guards | All current targets and guards, births per century | hold; births ≤ ~180 | existing |

Ablation rows: `switching`, `outerFrontier`, `raids`, `takeovers`; herders themselves (`pastoralists`) as the parent switch, with all four off when it is off. With `pastoralists: false` the sim is bit-identical to today (pinned hashes).

## 10. Deferred

- **Horses, chariots and camels.** Chariots c. 1700 BCE (Phase 6, technology), riding and the camel after c. 1000 BCE (beyond the horizon). They would raise λ_h and open the deep desert.
- **Transhumance as two zones.** Zagros tribes winter below ~1,000 m (Khuzistan) and summer at 2,000–3,500 m, 200–500 km apart (Barth 1961). One yearly average per cell for now; if the high Zagros fills with herders who couldn't winter there, the fix is to count high pasture only within ~300 km of lowland pasture.
- **Pastoral polities** (option B): if takeovers are too rare because tribes can't combine.
- **Trade between herders and farmers** (wool, animals for grain): Phase 4.
- **Deportation and settlement policy** (Ur III and Assyria settling nomads; NAM.RA): Phase 4.

## 11. Questions for Jack, and his answers

**Answered Oct 22** (logged in [decisions.md](decisions.md), "Pastoralists (Phase 3)"):
- Option A (stateless herders), the livelihood term, takeover through fission, and the spec changes as switchable variants: accepted.
- Raids feeding insecurity: reasonable, but test what it does, since insecurity touches a lot. Jack's general note: getting the first design exactly right matters less than being flexible when the data shows something unintended, good or bad.
- Not asked separately, so the recommendations stand until the data says otherwise: switching within the cell (Q1), herders' resistance weight 1 (Q5), bars set after step 1 (question 7).

The questions as asked:


1. **Option A** (stateless herders as a second population) over B and C? *Recommended: A.*
2. **Switching within the cell only** (Q1)? *Recommended: yes.*
3. **Livelihood term vs pastoral culture seeds** (Q2)? *Recommended: livelihood term.*
4. **Raids feed insecurity** (Q3)? *Recommended: yes, watched closely.*
5. **Takeover through fission** (Q4), with the new dynasty keeping the land's culture? *Recommended: yes.*
6. **Herders' weight in resistance** (Q5)? *Recommended: 1 to start.*
7. **Bars** for outsider takeovers (2–8 per run) and herders' share (5–15%), set after step 0's measures run on today's sim (they read 0 there) and step 1's herders exist. *Recommended: set them after step 1.*
8. **Spec changes this implies** (all behind switches until adopted): Rule 1 gains a second product (pasture); Rule 2 a second population and switching; Rule 4 herders in resistance and raids; Rule 5 "peopled" instead of "farmed" and the livelihood term; fission gains outsider takeovers. *Recommended: approve as switchable variants, decided at the last step.*

## 12. Build order

Each step ends with the 24-seed batch and, from step 2, the quick ablation. With `pastoralists` off the pinned hashes hold throughout.

0. **Measures only:** takeovers, herders' share, margins cycle, Akkad moment. No behavior change. *Done Oct 22: hegemony (≥ 75% of a region) and the dry margins' share and fall; takeovers and herders' share come with the steps that create them. Baseline: Egypt never held ≥ 75%, the alluvium 100+ y on 2/24 seeds, margins 3.4% of people with a 56% fall. [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md).*
1. **Herders, read by nothing:** pasture potential, H, growth, migration, overlays and explain lines. Check densities and where they live against the record (Syrian steppe, Jezira margins, Zagros, Negev and Sinai, Libyan coast, Red Sea hills). *Done Oct 22 (`pastoralists`, off by default): herders 7.3% of people, 60% of the dry margins; Egypt's desert edges nearly empty; ~15–20% slower. Changes from section 5: pastureYield 0.04, pasture proportional to rain (after Jack's overlay check), crowding 0.9 scaled by field room, no herder slope factor, no migration onto bare land. [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md).*
2. **Switching** (Rowton): check margins cycle with the harvest field. *Done Oct 22 (`switching`, off by default): margins cycle −0.33; herders 10% of people; rivers as frontiers +0.27 and swing up (significant), stasis −2 points (still passes), Egypt 18 → 20/24; robust over rates 0.02–0.1. [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md).*
3. **Outer frontier** (Rule 5). Egypt and the Akkad measure. *Done Oct 22 (`outerFrontier`, off by default): the livelihood term applies only between a pastoral cell (most people herd) and a farming one (a scaled share difference was a diffuse cohesion bonus); births −6%, lifetimes longer (significant), nothing else significant; no Egypt cell faces herders on this map, and no Akkad moment. [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md).*
4. **Raids.** Watch stasis, highland urbanization, walls. *Done Oct 22 (`raids`, `raidInsecurity`; off by default): tribal strength pooled over reach (λ_h 60 km, out to 2λ_h), not only the six neighbours (which moved nothing); paired vs step 3: alluvial concentration, alluvial density and stasis up (significant), births 136 → 117, Egypt 18 → 21/24, highland urban 7.7 → 7.3%; φ_A 0.17 → 0.28 to watch; ~20% slower. [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md).*
5. **Takeovers.** Watch births and lifetimes. *Built Oct 22 (`takeovers`, off by default): no target moves significantly; 208 takeovers a run, 14.5 significant, **none ever holds half the alluvium or Egypt**. Frequent small conquests on the margins, not outsider dynasties. Second round after Jack's answers: `takeoverHardness` 10 (ruling is harder than raiding) and settled outsiders (herders who settle keep an identity for ~100 years and count from inside): 38 takeovers a run, 3.9 significant, still none at the core; stasis −1 point. [history/2026-10-22-phase3-design-step0.md](history/2026-10-22-phase3-design-step0.md), "Step 5".*
6. **Decide with Jack.** Defaults, pins, retire switches, "Revised" notes and decisions.md. *Done Oct 22: all five adopted ("As built" below).*

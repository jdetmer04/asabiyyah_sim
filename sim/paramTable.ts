/**
 * The one table of sim parameters: name, label, doc, default, slider range and
 * group. Everything else is derived from it:
 *   - `SimConfig` (the type) and `defaultConfig` (sim/config.ts);
 *   - the slider panel and its tooltips (ui/params.ts).
 * To add a parameter, add one entry here; nothing else lists parameters.
 * Symbols follow docs/core-rules.md. Section comments name the rule module that
 * reads each group.
 *
 * Scale: nothing here is per hex, so maps of any hex size share one config.
 * Distances are in km. Amounts that grow with cell area (theta, R0) and the
 * irrigation decay are given for a REF_HEX_KM hex (10 km, 86.6 km^2, where
 * they were tuned) and scaled by area or distance on other maps.
 *
 * Pure data, no DOM, so it can live in sim/. Entry order is the order of the
 * sliders in the panel.
 */

export type GroupId = "production" | "population" | "movement" | "polities" | "asabiyya" | "culture" | "cities" | "shocks" | "pastoralists" | "timeline";

export interface ParamGroup {
  id: GroupId;
  /** Panel heading */
  title: string;
  /** Panel section starts expanded */
  open?: boolean;
}

/** Panel sections, in display order. */
export const PARAM_GROUPS: readonly ParamGroup[] = [
  { id: "production", title: "Rule 1 · Production", open: true },
  { id: "population", title: "Rule 2 · Population", open: true },
  { id: "movement", title: "Movement and rivers" },
  { id: "polities", title: "Rules 3–4 · Polities", open: true },
  { id: "asabiyya", title: "Rule 5 · Asabiyya", open: true },
  { id: "culture", title: "Culture" },
  { id: "cities", title: "Cities" },
  { id: "shocks", title: "Harvests and devastation" },
  { id: "pastoralists", title: "Pastoralists (Phase 3)" },
  { id: "timeline", title: "Timeline" },
];

interface DefBase {
  group: GroupId;
  /** Slider label (short, with the symbol from the spec where there is one) */
  label: string;
  /** What it means, in a sentence; shown as the slider's tooltip */
  doc: string;
}
export interface NumDef extends DefBase {
  kind: "number";
  /** Default value */
  def: number;
  min: number;
  max: number;
  step: number;
  /** Only read when a run starts: takes effect on Reset. */
  onReset?: boolean;
}
export interface BoolDef extends DefBase {
  kind: "boolean";
  def: boolean;
}
export type ParamDef = NumDef | BoolDef;

const num = (d: Omit<NumDef, "kind">): NumDef => ({ kind: "number", ...d });
const bool = (d: Omit<BoolDef, "kind">): BoolDef => ({ kind: "boolean", ...d });

export const PARAMS = {
  // ---- Rule 1 · Production (sim/rules/production.ts) ----
  irrigationBonus: num({
    group: "production",
    label: "β irrigation bonus",
    doc: "beta: irrigation bonus for river access (relative to ideal rain-fed yield)",
    def: 3, min: 0, max: 8, step: 0.1,
  }),
  yieldPerKm2: num({
    group: "production",
    label: "yield per km²",
    doc: "Food per km^2 per year from fully worked, well-watered flat land",
    def: 12, min: 1, max: 50, step: 0.5,
  }),
  rainMin: num({
    group: "production",
    label: "rain-fed minimum (mm)",
    doc: "Rainfall (mm/yr) below which rain-fed farming yields nothing",
    def: 200, min: 0, max: 600, step: 10,
  }),
  rainFull: num({
    group: "production",
    label: "rain-fed full yield (mm)",
    doc: "Rainfall (mm/yr) at which rain-fed farming reaches full yield",
    def: 500, min: 100, max: 1200, step: 10,
  }),
  slopeScale: num({
    group: "production",
    label: "slope halving yield",
    doc: "Slope at which yield halves (rise over run)",
    def: 0.05, min: 0.005, max: 0.3, step: 0.005,
  }),
  irrigationFlowRef: num({
    group: "production",
    label: "flow for full irrigation (m³/s)",
    doc: "River flow (m^3/s) that gives full irrigation access on its banks",
    def: 200, min: 10, max: 2000, step: 10,
  }),
  irrigationReachKm: num({
    group: "production",
    label: "irrigation reach (km)",
    doc: "How far irrigation spreads from a river across flat land, km",
    def: 60, min: 0, max: 150, step: 5,
  }),
  irrigationDecay: num({
    group: "production",
    label: "irrigation decay per 10 km",
    doc: "Irrigation access multiplier per 10 km away from the river (per hex on the 10 km map)",
    def: 0.6, min: 0, max: 1, step: 0.05,
  }),
  irrigationMaxSlope: num({
    group: "production",
    label: "max slope for canals",
    doc: "Cells steeper than this don't receive spread irrigation",
    def: 0.003, min: 0.0005, max: 0.05, step: 0.0005,
  }),
  irrigationSlopeScale: num({
    group: "production",
    label: "slope halving irrigation",
    doc: "Slope at which irrigation access halves (canals need flat land)",
    def: 0.003, min: 0.0005, max: 0.05, step: 0.0005,
  }),
  laborPerFood: num({
    group: "production",
    label: "labor per food (L / Ymax)",
    doc: "L / Ymax: people needed to work the land per unit of potential food",
    def: 0.5, min: 0.1, max: 0.9, step: 0.05,
  }),
  marshYield: num({
    group: "production",
    label: "full-marsh food (× ideal rain-fed)",
    doc: "Food potential of full marsh (fish, buffalo, rice), relative to ideal rain-fed farmland; needs no rain or river",
    def: 0.7, min: 0, max: 3, step: 0.05,
  }),
  marsh: bool({
    group: "production",
    label: "marsh on (food and travel cost)",
    doc: "Marsh on (Rule 1 food and the travel cost); off treats every cell as dry land",
    def: true,
  }),
  oasis: bool({
    group: "production",
    label: "oases on (spring-fed irrigation)",
    doc: "Oases on: the spring-fed share of a cell is fully irrigated (Rule 1); off leaves it to rain and rivers",
    def: true,
  }),
  playa: bool({
    group: "production",
    label: "playas on (salt flats unfarmed)",
    doc: "Playas on: the salt-flat share of a cell grows nothing and canals don't spread onto it (Rule 1); off farms it like any land",
    def: true,
  }),
  // ---- Rule 2 · Population ----
  growthRate: num({
    group: "population",
    label: "r growth rate",
    doc: "r: population growth rate per year",
    def: 0.02, min: 0, max: 0.05, step: 0.001,
  }),
  foodPerPerson: num({
    group: "population",
    label: "c food per person",
    doc: "c: food needed per person per year",
    def: 1, min: 0.5, max: 2, step: 0.05,
  }),
  setAsideShare: num({
    group: "population",
    label: "σ set-aside share",
    doc: "sigma: share of output that never feeds population growth; equilibrium surplus S = sigma Y",
    def: 0.2, min: 0, max: 0.5, step: 0.01,
  }),
  migrationRate: num({
    group: "population",
    label: "m migration rate",
    doc: "m: migration rate",
    def: 0.05, min: 0, max: 0.5, step: 0.01,
  }),
  maxOutflowFraction: num({
    group: "population",
    label: "max yearly outflow share",
    doc: "Cap on the share of a cell's people that can leave in one year",
    def: 0.2, min: 0, max: 0.5, step: 0.01,
  }),
  initialPopFraction: num({
    group: "population",
    label: "starting population (× L)",
    doc: "Starting population as a fraction of L, on cells that can produce food",
    def: 0.1, min: 0.01, max: 1, step: 0.01, onReset: true,
  }),
  // ---- Movement and rivers (sim/rules/movement.ts) ----
  crossSlopeCost: num({
    group: "movement",
    label: "cost per unit slope (× flat km)",
    doc: "Extra travel cost per unit of slope, as a multiple of flat-land cost per km",
    def: 20, min: 0, max: 100, step: 1,
  }),
  riverCrossKm: num({
    group: "movement",
    label: "river crossing cost (km of flat land)",
    doc: "Extra cost to cross a full-size river, in km of flat land",
    def: 200, min: 0, max: 400, step: 5,
  }),
  riverCrossFlowRef: num({
    group: "movement",
    label: "flow for full crossing cost",
    doc: "River flow (m^3/s) at which crossing costs the full riverCrossKm",
    def: 500, min: 10, max: 2000, step: 10,
  }),
  marshCrossCost: num({
    group: "movement",
    label: "marsh crossing cost (× flat km)",
    doc: "Extra travel cost through full marsh (scaled by the mean marsh fraction of the two cells), as a multiple of flat-land cost per km",
    def: 4, min: 0, max: 12, step: 0.5,
  }),
  ownedRiverFactor: num({
    group: "movement",
    label: "crossing factor, both banks held",
    doc: "River crossing cost multiplier when the searching polity holds both banks",
    def: 0.1, min: 0, max: 1, step: 0.05,
  }),
  riverNavMinFlow: num({
    group: "movement",
    label: "min navigable flow (m³/s)",
    doc: "Rivers with less flow (m^3/s) are not part of the travel network",
    def: 100, min: 0, max: 1000, step: 10,
  }),
  riverNavFlowRef: num({
    group: "movement",
    label: "flow for full navigability",
    doc: "Flow at which a river is fully navigable (cheapest to travel)",
    def: 500, min: 10, max: 2000, step: 10,
  }),
  riverTravelCost: num({
    group: "movement",
    label: "river travel cost (× flat km)",
    doc: "Cost per km of travel along a fully navigable river, downstream, as a multiple of flat land",
    def: 0.2, min: 0.05, max: 2, step: 0.05,
  }),
  riverUpstreamFactor: num({
    group: "movement",
    label: "upstream cost factor, no wind (towing)",
    doc: "Upstream travel without a following wind (towing, rowing) costs this many times downstream",
    def: 4, min: 1, max: 8, step: 0.1,
  }),
  windAssistRef: num({
    group: "movement",
    label: "upstream wind for free sailing (m/s)",
    doc: "Prevailing wind (m/s) blowing upstream at which sailing upstream costs the same as going downstream",
    def: 3, min: 0.5, max: 10, step: 0.1,
  }),
  riverBoardKm: num({
    group: "movement",
    label: "board / leave river (km of flat land)",
    doc: "Cost to board or leave the river network (each way), in km of flat land",
    def: 20, min: 0, max: 100, step: 2.5,
  }),
  // ---- Rules 3–4 · Polities ----
  adminReachKm: num({
    group: "polities",
    label: "λ administrative reach (km)",
    doc: "lambda: administrative reach, km of flat land (cost-distance scale of power decay)",
    def: 30, min: 5, max: 100, step: 1,
  }),
  extractionRate: num({
    group: "polities",
    label: "τ extraction rate",
    doc: "tau: extraction rate",
    def: 1, min: 0.05, max: 2, step: 0.05,
  }),
  foundingThreshold: num({
    group: "polities",
    label: "θ surplus a breakaway needs (per 10 km hex)",
    doc: "theta: surplus a breakaway group needs to stand as its own polity in fission, per 10 km hex (scaled by cell area)",
    def: 150, min: 10, max: 1000, step: 10,
  }),
  hinterlandThreshold: num({
    group: "polities",
    label: "Θ_h hinterland surplus to found",
    doc: "Theta_h: pooled surplus (food/yr) of unclaimed land within reach above which a cell can found a polity (hinterland.ts)",
    def: 2500, min: 100, max: 20000, step: 100,
  }),
  foundingFloor: bool({
    group: "polities",
    label: "founding floor",
    doc: "A new polity's own cells must carry surplus of at least foundingFloorShare of theta (the bar fission already sets); a polity of at most microstateCells cells with no city that falls below it lapses (microstates, docs/history/2026-10-22-microstates.md)",
    def: true,
  }),
  foundingFloorShare: num({
    group: "polities",
    label: "founding floor (× θ)",
    doc: "Share of theta (scaled by cell area) the founding cell's own surplus must reach: the founder's power is its own cell's, not the pool's",
    def: 0.5, min: 0, max: 2, step: 0.05,
  }),
  microstateLapseShare: num({
    group: "polities",
    label: "microstate lapse (× floor)",
    doc: "A microstate lapses only below this share of the founding floor (hysteresis, so a polity founded just above the floor doesn't lapse and re-found as its surplus average drifts)",
    def: 0.7, min: 0, max: 1, step: 0.05,
  }),
  microstateCells: num({
    group: "polities",
    label: "microstate size (cells)",
    doc: "A polity of at most this many cells, with no city, whose surplus is below the founding floor lapses to unclaimed (0: never)",
    def: 2, min: 0, max: 10, step: 1,
  }),
  foundingProbability: num({
    group: "polities",
    label: "p founding probability",
    doc: "p: base yearly probability of founding a polity",
    def: 0.01, min: 0, max: 0.1, step: 0.001,
  }),
  resistancePerPerson: num({
    group: "polities",
    label: "ρ resistance per cohesive person",
    doc: "rho: local resistance per cohesive person",
    def: 0.3, min: 0, max: 1, step: 0.01,
  }),
  baseResistance: num({
    group: "polities",
    label: "R₀ baseline resistance (per 10 km hex)",
    doc: "R0: baseline resistance of farmed land per 10 km hex, on top of rho P A (unfarmed land can't be claimed at all)",
    def: 10, min: 0, max: 200, step: 1,
  }),
  hysteresis: num({
    group: "polities",
    label: "h border hysteresis",
    doc: "h: border hysteresis",
    def: 0.2, min: 0, max: 1, step: 0.01,
  }),
  projectionFloor: num({
    group: "polities",
    label: "projection cutoff",
    doc: "Projected power below this is cut off, keeping each Dijkstra local. Keep it below the smallest local resistance, so the cutoff never changes an outcome.",
    def: 1, min: 0.1, max: 20, step: 0.1,
  }),
  fieldInterval: num({
    group: "polities",
    label: "years between field passes",
    doc: "N: years between power-field / allegiance passes",
    def: 5, min: 1, max: 20, step: 1,
  }),
  // ---- Rule 5 · Asabiyya ----
  rule5: bool({
    group: "asabiyya",
    label: "asabiyya dynamics and fission on",
    doc: "Rule 5 on/off (asabiyya dynamics and fission); off reproduces milestone 3's rules",
    def: true,
  }),
  asabiyyaGrowth: num({
    group: "asabiyya",
    label: "r_A frontier growth",
    doc: "r_A: asabiyya growth rate on frontiers",
    def: 0.1, min: 0, max: 0.3, step: 0.005,
  }),
  asabiyyaDecay: num({
    group: "asabiyya",
    label: "δ interior decay",
    doc: "delta: asabiyya decay rate in the interior",
    def: 0.0075, min: 0, max: 0.05, step: 0.001,
  }),
  asabiyyaMin: num({
    group: "asabiyya",
    label: "asabiyya floor",
    doc: "Floor for asabiyya, so frontier growth can restart from it",
    def: 0.01, min: 0.001, max: 0.3, step: 0.001,
  }),
  centerLossPenalty: num({
    group: "asabiyya",
    label: "capital-loss penalty",
    doc: "Share of asabiyya a polity loses on all its cells when its center falls",
    def: 0.2, min: 0, max: 1, step: 0.05,
  }),
  initialAsabiyya: num({
    group: "asabiyya",
    label: "starting asabiyya",
    doc: "Asabiyya everywhere at start",
    def: 0.5, min: 0, max: 1, step: 0.05, onReset: true,
  }),
  // ---- Culture (sim/rules/culture.ts, docs/culture-design.md) ----
  culture: bool({
    group: "culture",
    label: "culture dynamics on",
    doc: "Culture dynamics on (contact, drift, assimilation); off leaves the year-0 culture map as is",
    def: true,
  }),
  cultureFrontier: bool({
    group: "culture",
    label: "asabiyya keyed to cultural difference",
    doc: "Rule 5 frontier strength scales with cultural distance across the border; off = any different owner is a full frontier",
    def: true,
  }),
  cultureRandomStart: bool({
    group: "culture",
    label: "random culture seeds (Reset)",
    doc: "Start from random culture seeds instead of the map's historical ones (Reset to apply)",
    def: false,
  }),
  cultureSeedCount: num({
    group: "culture",
    label: "random seeds",
    doc: "Number of random culture seeds",
    def: 16, min: 2, max: 60, step: 1, onReset: true,
  }),
  cultureContact: num({
    group: "culture",
    label: "κ contact rate",
    doc: "kappa: contact rate per year per unit of contact weight (1 / travel cost between cells)",
    def: 0.001, min: 0, max: 0.01, step: 0.0001,
  }),
  cultureDrift: num({
    group: "culture",
    label: "σ capital drift per √year",
    doc: "sigma: random cultural drift of each polity's capital per sqrt(year); assimilation spreads it through the realm",
    def: 0.006, min: 0, max: 0.03, step: 0.001,
  }),
  cultureAssimilation: num({
    group: "culture",
    label: "γ assimilation by rulers",
    doc: "gamma: yearly rate at which a state pulls its lands toward its capital's culture",
    def: 0.002, min: 0, max: 0.02, step: 0.0005,
  }),
  cultureFrontierDist: num({
    group: "culture",
    label: "distance for a full frontier",
    doc: "Cultural distance at which a border is a full frontier",
    def: 0.6, min: 0.05, max: 1.5, step: 0.05,
  }),
  cultureFrontierMin: num({
    group: "culture",
    label: "frontier strength, same-culture border",
    doc: "Frontier strength of a border between rivals of the same culture (a border between peoples is 1)",
    def: 0.3, min: 0, max: 1, step: 0.05,
  }),
  // ---- Cities (sim/rules/cities.ts and its parts, docs/cities-design.md) ----
  cities: bool({
    group: "cities",
    label: "cities on (capitals fed by tribute)",
    doc: "Cities on: capitals become cities, fed by tribute",
    def: true,
  }),
  urbanGrowth: num({
    group: "cities",
    label: "r_U urban growth toward tribute",
    doc: "r_U: yearly rate at which a city's people approach what its tribute feeds (T / c)",
    def: 0.05, min: 0, max: 0.3, step: 0.005,
  }),
  cityFoundMin: num({
    group: "cities",
    label: "people a capital's tribute must feed to found a city",
    doc: "A capital becomes a city once its tribute could feed this many people",
    def: 750, min: 0, max: 10000, step: 100,
  }),
  cityAbandonMin: num({
    group: "cities",
    label: "cities smaller than this are abandoned",
    doc: "A city below this many people that its tribute can't bring back up is abandoned",
    def: 500, min: 0, max: 5000, step: 50,
  }),
  cityAttraction: num({
    group: "cities",
    label: "α pull of city size on tribute (0 = nearest)",
    doc: "alpha: gravity of city size in where tribute goes (cells pay the city maximizing size^alpha exp(-d / lambda)); 0 = nearest city",
    def: 1, min: 0, max: 3, step: 0.1,
  }),
  cityPersistence: bool({
    group: "cities",
    label: "cities outlive states (capital moves, revolts, re-founding)",
    doc: "Cities outlive states (step 4): capitals move to cities, revolts center on cities, unclaimed cities re-found states",
    def: true,
  }),
  capitalMoveForeign: num({
    group: "cities",
    label: "M: size a foreign city needs to become capital (× capital)",
    doc: "M: how many times bigger than the capital a fully foreign conquered city must be to become the capital (same culture: 1.25)",
    def: 10, min: 1, max: 50, step: 0.5,
  }),
  cityRefoundRef: num({
    group: "cities",
    label: "U_ref: city size for re-founding (p × U / U_ref per year)",
    doc: "U_ref: an unclaimed city of U people founds a polity with yearly probability p U / U_ref",
    def: 1000, min: 100, max: 20000, step: 100,
  }),
  nucleation: bool({
    group: "cities",
    label: "farmers live in town when insecure (nucleation)",
    doc: "Nucleation (step 5): farmers near a city live in it when its catchment is insecure",
    def: true,
  }),
  nucleationMax: num({
    group: "cities",
    label: "ν_max share living in town under constant war",
    doc: "nu_max: share of nearby farmers living in town under constant insecurity",
    def: 0.7, min: 0, max: 1, step: 0.05,
  }),
  nucleationInsecurity: num({
    group: "cities",
    label: "I_ref insecurity that counts as constant war",
    doc: "I_ref: catchment insecurity (share of passes with a loss nearby, ~50 y average) that counts as constant war for nucleation",
    def: 0.1, min: 0.01, max: 1, step: 0.01,
  }),
  commuteKm: num({
    group: "cities",
    label: "farthest commute to fields (km)",
    doc: "Farmers live in town only within this travel distance of it, km of flat land",
    def: 30, min: 0, max: 60, step: 5,
  }),
  capitalShare: num({
    group: "cities",
    label: "κ capital's cut of other cities' tribute",
    doc: "kappa_cap: share of every other city's tribute sent on to the capital (decayed by distance)",
    def: 0.15, min: 0, max: 1, step: 0.05,
  }),
  walls: bool({
    group: "cities",
    label: "walls on (conquest bar, sacks)",
    doc: "Walls on (step 2): cities build walls, walls raise the bar for conquest, conquest sacks",
    def: true,
  }),
  wallStrength: num({
    group: "cities",
    label: "ω conquest bar per unit of wall",
    doc: "omega: how much a full wall raises the conquest bar, (1 + h + omega W) Pi_owner, or (1 + omega W) R if unclaimed",
    def: 2, min: 0, max: 10, step: 0.1,
  }),
  wallBuild: num({
    group: "cities",
    label: "g_W wall building per year",
    doc: "g_W: yearly wall building rate at full tribute and full insecurity (how often the city's catchment changes hands)",
    def: 0.02, min: 0, max: 0.1, step: 0.001,
  }),
  wallTribute: num({
    group: "cities",
    label: "tribute for full building speed",
    doc: "T_wall: tribute (food/yr) at which a city builds walls at full speed",
    def: 2000, min: 100, max: 20000, step: 100,
  }),
  wallDecay: num({
    group: "cities",
    label: "δ_W wall decay per year",
    doc: "delta_W: yearly decay of walls",
    def: 0.002, min: 0, max: 0.02, step: 0.0005,
  }),
  warCost: bool({
    group: "cities",
    label: "war losses in the conqueror's heartland",
    doc: "War losses on (step 3): conquest costs the conqueror's heartland cohesive people (sim/rules/war.ts)",
    def: true,
  }),
  warCostRate: num({
    group: "cities",
    label: "c_war losses per unit of defender strength",
    doc: "c_war: cohesive people lost per unit of the defender's strength, Pi_owner (1 + omega W) / rho",
    def: 0.5, min: 0, max: 3, step: 0.05,
  }),
  warLossMax: num({
    group: "cities",
    label: "q_max most cohesive people lost per pass",
    doc: "q_max: most of a heartland cell's cohesive people lost per field pass; the rest of the debt waits",
    def: 0.02, min: 0, max: 0.5, step: 0.01,
  }),
  sackLoss: num({
    group: "cities",
    label: "share of city people lost to a sack",
    doc: "Share of a city's people lost when it is taken by conquest",
    def: 0.3, min: 0, max: 1, step: 0.05,
  }),
  sackWallLoss: num({
    group: "cities",
    label: "walls lost to a sack",
    doc: "Wall lost when a city is taken by conquest",
    def: 0.2, min: 0, max: 1, step: 0.05,
  }),
  townLeaveYears: num({
    group: "cities",
    label: "years for townsfolk to leave",
    doc: "Farmers who moved into town when war came leave over about this many years once it passes (0: at once); they move in at once",
    def: 0, min: 0, max: 100, step: 5,
  }),
  // ---- Harvests and devastation (sim/rules/climate.ts, production.ts; docs/shocks-design.md) ----
  harvests: bool({
    group: "shocks",
    label: "harvests vary (rain and floods)",
    doc: "Yearly rain and flood variability feeds Rule 1 (mean-preserving), and the field pass reads surplus averaged over surplusMemory years",
    def: true,
  }),
  surplusMemory: num({
    group: "shocks",
    label: "τ_S years of surplus behind power",
    doc: "tau_S: with harvests, power, tribute, founding and fission read each cell's surplus averaged over about this many years (stores, treasuries)",
    def: 30, min: 1, max: 100, step: 1,
  }),
  shockScaleKm: num({
    group: "shocks",
    label: "weather scale (km)",
    doc: "Spacing of the climate lattice, km: weather is shared within a few hundred km and independent beyond twice this",
    def: 400, min: 100, max: 1500, step: 50,
  }),
  rainCv: num({
    group: "shocks",
    label: "s_R yearly rain spread",
    doc: "s_R: spread of yearly rain (log standard deviation; about its coefficient of variation)",
    def: 0.25, min: 0, max: 0.6, step: 0.01,
  }),
  shockDecadal: num({
    group: "shocks",
    label: "share of weather in decades",
    doc: "Share of weather variance in a component with a ~10-year memory (runs of good and bad years)",
    def: 0.3, min: 0, max: 0.9, step: 0.05,
  }),
  shockCentennial: num({
    group: "shocks",
    label: "share of weather in centuries",
    doc: "Share of weather variance in a component with a ~100-year memory",
    def: 0.1, min: 0, max: 0.9, step: 0.05,
  }),
  inflowCv: num({
    group: "shocks",
    label: "s_F off-map inflow spread",
    doc: "s_F: spread of rivers entering from off the map (the Nile's yearly flow varies ~20%)",
    def: 0.2, min: 0, max: 0.6, step: 0.01,
  }),
  devastation: bool({
    group: "shocks",
    label: "devastation (insecurity cuts output)",
    doc: "Devastation: land that keeps changing hands produces less, Ymax x (1 - epsilon I) with I the cell's insecurity (~50-year average)",
    def: true,
  }),
  devastationLoss: num({
    group: "shocks",
    label: "ε output lost at full insecurity",
    doc: "epsilon: share of output lost where insecurity is 1 (a cell or neighbour lost every pass for ~50 years)",
    def: 0.5, min: 0, max: 1, step: 0.05,
  }),
  floodResponse: num({
    group: "shocks",
    label: "γ irrigation response to floods",
    doc: "gamma: irrigated access scales with the flood index F^gamma (1 = in proportion)",
    def: 1, min: 0, max: 3, step: 0.1,
  }),
  // ---- Pastoralists (sim/rules/herders.ts; docs/pastoralists-design.md) ----
  pastoralists: bool({
    group: "pastoralists",
    label: "herders",
    doc: "Herders: a second population per cell living on pasture (steppe, desert edges, mountains); on their own they affect nothing, switching ties them to farmers",
    def: true,
  }),
  pastureYield: num({
    group: "pastoralists",
    label: "pasture yield (× rain-fed farmland)",
    doc: "Food from full pasture per km^2, as a share of ideal rain-fed farmland: herders live at ~1/10–1/30 of farmers' density (Lewis 1987; Barth 1961)",
    def: 0.04, min: 0, max: 0.3, step: 0.005,
  }),
  pastureRainMin: num({
    group: "pastoralists",
    label: "pasture rain min (mm)",
    doc: "No pasture below this rain: before the camel, herds had to drink every one to three days",
    def: 100, min: 0, max: 300, step: 10,
  }),
  pastureRainFull: num({
    group: "pastoralists",
    label: "pasture rain full (mm)",
    doc: "Pasture grows in proportion to rain up to this much, then stays full (forage ~ rain; Le Houerou and Hoste 1977)",
    def: 300, min: 100, max: 600, step: 10,
  }),
  pastureFarmShare: num({
    group: "pastoralists",
    label: "a pasture lost to fields",
    doc: "a: share of a cell's pasture that full farmland takes (fields first; stubble and fallow are left), scaled by how much of the cell can be fields",
    def: 0.9, min: 0, max: 1, step: 0.05,
  }),
  herderMigration: num({
    group: "pastoralists",
    label: "herders' migration (× m)",
    doc: "Herders migrate this many times faster than farmers: flocks move",
    def: 4, min: 1, max: 20, step: 0.5,
  }),
  switching: bool({
    group: "pastoralists",
    label: "switching (farmers ⇄ herders)",
    doc: "Rowton's dimorphic society: people move between farming and herding toward whichever pays a worker more (needs herders on)",
    def: true,
  }),
  switchRate: num({
    group: "pastoralists",
    label: "s switching rate",
    doc: "s: share of a cell's farmers (or herders) who switch per year when the other livelihood pays fully better",
    def: 0.05, min: 0, max: 0.3, step: 0.01,
  }),
  switchMemory: num({
    group: "pastoralists",
    label: "switching memory (years)",
    doc: "People compare livelihoods over about this many years, not one season",
    def: 10, min: 1, max: 50, step: 1,
  }),
  outerFrontier: bool({
    group: "pastoralists",
    label: "outer frontier (herders are others)",
    doc: "Rule 5: unfarmed land with herders counts as a frontier, and a pastoral cell facing a farming one adds livelihoodDistance to cultural distance (the steppe-sown edge is a border between peoples; needs herders on)",
    def: true,
  }),
  livelihoodDistance: num({
    group: "pastoralists",
    label: "livelihood distance",
    doc: "Cultural distance added between a pastoral cell (most people herd) and a farming one; at cultureFrontierDist it is a full frontier",
    def: 0.6, min: 0, max: 1.5, step: 0.05,
  }),
  raids: bool({
    group: "pastoralists",
    label: "raids",
    doc: "Herders take part of the surplus of farmland their tribes outmatch: raid = raidMax T / (T + Pi_owner + R), T = rho sum H A exp(-d / lambda_h) over pastoral cells within reach (needs herders on)",
    def: true,
  }),
  herderReachKm: num({
    group: "pastoralists",
    label: "λ_h tribal reach (km)",
    doc: "lambda_h: herders within about this distance (straight line, out to 2x) join a raid or a takeover; wider than a state's reach, since flocks and donkeys move fast",
    def: 60, min: 10, max: 200, step: 5,
  }),
  raidMax: num({
    group: "pastoralists",
    label: "most surplus a raid takes",
    doc: "Share of a cell's surplus raids take each year when the raiders far outmatch its defence",
    def: 0.3, min: 0, max: 1, step: 0.05,
  }),
  takeovers: bool({
    group: "pastoralists",
    label: "outsider takeovers",
    doc: "Where tribal strength passes the conquest bar (1 + h + omega W) Pi_owner, the cells fall to a new polity with the tribes' cohesion; if they include the capital, the whole state passes to the new dynasty (needs herders on)",
    def: true,
  }),
  takeoverHardness: num({
    group: "pastoralists",
    label: "takeover hardness (× conquest bar)",
    doc: "Ruling is harder than raiding: a takeover needs tribal strength above this many times the bar a conquering polity must pass",
    def: 10, min: 1, max: 30, step: 0.5,
  }),
  outsiderYears: num({
    group: "pastoralists",
    label: "outsider identity (years)",
    doc: "Herders who settle keep an outsider identity, counted in tribal strength from inside, fading over about this many years (three or four generations)",
    def: 100, min: 10, max: 400, step: 10,
  }),
  // ---- Timeline ----
  snapshotInterval: num({
    group: "timeline",
    label: "years between snapshots",
    doc: "Years between full-state snapshots for timeline scrubbing",
    def: 50, min: 10, max: 200, step: 10,
  }),
} as const satisfies Record<string, ParamDef>;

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

export type GroupId = "production" | "population" | "movement" | "polities" | "asabiyya" | "culture" | "cities" | "shocks" | "pastoralists" | "vassals";

export interface ParamGroup {
  id: GroupId;
  /** Panel heading */
  title: string;
}

/** Panel sections, in display order. */
export const PARAM_GROUPS: readonly ParamGroup[] = [
  { id: "production", title: "Rule 1 · Production" },
  { id: "population", title: "Rule 2 · Population" },
  { id: "movement", title: "Movement and rivers" },
  { id: "polities", title: "Rules 3–4 · Polities" },
  { id: "vassals", title: "Overlords and vassals" },
  { id: "asabiyya", title: "Rule 5 · Asabiyya" },
  { id: "culture", title: "Culture" },
  { id: "cities", title: "Cities" },
  { id: "shocks", title: "Harvests and devastation" },
  { id: "pastoralists", title: "Pastoralists (Phase 3)" },
];

interface DefBase {
  group: GroupId;
  /** Worth playing with: always in the panel. The rest appear with "All settings" (docs/history/2026-12-22-settings-review.md). */
  panel?: true;
  /**
   * Not a tuning knob: it did next to nothing when swept (audits of Oct 22 and Dec 22, 2026), or it is a time step.
   * Never in the panel. Code and tests can still override it; leave the default alone.
   */
  fixed?: true;
  /** Slider label (short, with the symbol from the spec where there is one) */
  label: string;
  /** What it means, in a sentence; shown as the slider's tooltip */
  doc: string;
  /** Only read when a run starts: takes effect on Reset. */
  onReset?: boolean;
}
export interface NumDef extends DefBase {
  kind: "number";
  /** Default value */
  def: number;
  min: number;
  max: number;
  step: number;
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
    panel: true,
    label: "β irrigation bonus",
    doc: "beta: irrigation bonus for river access (relative to ideal rain-fed yield). 9 puts ~55 people on a km2 of watered farmland; Butzer (1976, table 4) has 75 in the Nile valley around 3000 BCE",
    def: 9, min: 0, max: 20, step: 0.1,
  }),
  yieldPerKm2: num({
    group: "production",
    panel: true,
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
    doc: "River flow (m^3/s) that gives full irrigation access on its banks; a bigger river has water left for ground farther off (access before the cap at 1 goes with the root of its flow)",
    def: 2000, min: 10, max: 10000, step: 10,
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
    def: 0.4, min: 0, max: 1, step: 0.05,
  }),
  irrigationSlopeScale: num({
    group: "production",
    label: "slope halving irrigation",
    doc: "Slope at which irrigation access halves; read only on maps without the floodplain layer (built before Dec 22, 2026)",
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
  // Map layers for uneven urbanization (docs/urbanization-design.md, section 4); adopted Oct 29.
  thermal: bool({
    group: "production",
    label: "growing season on (cold lowers yield)",
    doc: "Farmland yield times t = coldYieldFloor + (1 - coldYieldFloor) ramp(gdd5; gddLow, gddFull): a shorter, colder season means one crop, winter kill and late sowing (map layer gdd5)",
    def: true,
  }),
  coldYieldFloor: num({
    group: "production",
    label: "t₀ yield at the coldest (× warm)",
    doc: "Thermal factor at or below gddLow degree days; warm land (gddFull and above) gets 1",
    def: 0.5, min: 0, max: 1, step: 0.05,
  }),
  gddLow: num({
    group: "production",
    label: "degree days for t₀ (°C·d > 5 °C)",
    doc: "Growing degree days above 5 C at or below which farmland yields coldYieldFloor (Erzurum ~1,700, Hattusa ~2,000)",
    def: 1500, min: 0, max: 4000, step: 100,
  }),
  gddFull: num({
    group: "production",
    label: "degree days for full yield",
    doc: "Growing degree days above 5 C from which cold costs nothing (the Troad ~3,500, the Jezira ~5,000, the alluvium ~6,800)",
    def: 4500, min: 1000, max: 8000, step: 100,
  }),
  forest: bool({
    group: "production",
    label: "forest on (uncleared share unfarmed)",
    doc: "The uncleared share of potential closed forest (map layer forest: Hyrcanian, Colchic, Pontic) is not farmed: farmable share (1 - m)(1 - p)(1 - forestUncleared F)",
    def: true,
  }),
  forestUncleared: num({
    group: "production",
    label: "φ forest left standing",
    doc: "phi: share of closed forest Bronze Age farmers with stone and copper tools had not cleared",
    def: 0.7, min: 0, max: 1, step: 0.05,
  }),
  fishing: bool({
    group: "production",
    label: "coastal fishing on",
    doc: "Sea-coast cells get fishYieldPerKm food per km of coast, whatever the rain (the Gulf, Red Sea and Makran Ichthyophagi; Beech 2004)",
    def: true,
  }),
  fishYieldPerKm: num({
    group: "production",
    label: "fish per km of coast",
    doc: "Food per year per km of sea coast (people eat 1 each): 3 feeds ~25 people on a 15 km hex's two sea-facing sides, a few % of good farmland",
    def: 3, min: 0, max: 30, step: 0.5,
  }),
  // Canals as built capital (docs/urbanization-design.md, section 6); under test, off by default.
  canals: bool({
    group: "production",
    label: "canals built over time",
    doc: "River access is the ceiling of a canal stock that starts at canalStart of it and grows with labour on hand (faster under a state), silting where people leave and wrecked by insecurity (sim/rules/canals.ts)",
    def: false, onReset: true,
  }),
  canalStart: num({
    group: "production",
    label: "a₀ natural irrigation (× canal ceiling)",
    doc: "Share of the river access every cell has at year 0 and never loses: flood and levee irrigation, the same everywhere",
    def: 0.4, min: 0, max: 1, step: 0.05, onReset: true,
  }),
  canalBuild: num({
    group: "production",
    label: "κ canal building (per year)",
    doc: "kappa: yearly share of the gap to the ceiling a fully peopled cell closes without a state (0.004: ~85% in 500 years)",
    def: 0.004, min: 0, max: 0.05, step: 0.001,
  }),
  canalStateBoost: num({
    group: "production",
    label: "γ state boost to canal building",
    doc: "gamma: held cells build 1 + gamma times as fast (2.5: ~85% in 140 years)",
    def: 2.5, min: 0, max: 10, step: 0.5,
  }),
  canalSilt: num({
    group: "production",
    label: "δ₀ silting where people leave (per year)",
    doc: "delta0: yearly share of built canals (above a0) lost at an empty cell, in proportion to the missing labour",
    def: 0.01, min: 0, max: 0.1, step: 0.005,
  }),
  canalWreck: num({
    group: "production",
    label: "δ_I canals wrecked by insecurity (per year)",
    doc: "deltaI: yearly share of built canals (above a0) lost at insecurity 1 (land changing hands)",
    def: 0.015, min: 0, max: 0.2, step: 0.005,
  }),
  // ---- Rule 2 · Population ----
  growthRate: num({
    group: "population",
    panel: true,
    label: "r growth rate",
    doc: "r: population growth rate per year",
    def: 0.007, min: 0, max: 0.05, step: 0.001,
  }),
  setAsideShare: num({
    group: "population",
    panel: true,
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
  initialPopFraction: num({
    group: "population",
    label: "starting population (× L)",
    doc: "Starting population as a fraction of L, on cells that can produce food",
    def: 0.4, min: 0.01, max: 1, step: 0.01, onReset: true,
  }),
  // ---- Movement and rivers (sim/rules/movement.ts) ----
  crossSlopeCost: num({
    group: "movement",
    panel: true,
    label: "cost per unit slope (× flat km)",
    doc: "Extra travel cost per unit of slope, as a multiple of flat-land cost per km",
    def: 20, min: 0, max: 100, step: 1,
  }),
  riverCrossKm: num({
    group: "movement",
    label: "river crossing cost (km of flat land)",
    doc: "Extra cost to cross a full-size river, in km of flat land. Above twice riverBoardKm, boarding a boat and landing on the far bank is the cheaper way across",
    def: 40, min: 0, max: 400, step: 5,
  }),
  riverCrossFlowRef: num({
    group: "movement",
    fixed: true,
    label: "flow for full crossing cost",
    doc: "River flow (m^3/s) at which crossing costs the full riverCrossKm",
    def: 500, min: 10, max: 2000, step: 10,
  }),
  marshCrossCost: num({
    group: "movement",
    fixed: true,
    label: "marsh crossing cost (× flat km)",
    doc: "Extra travel cost through full marsh (scaled by the mean marsh fraction of the two cells), as a multiple of flat-land cost per km",
    def: 4, min: 0, max: 12, step: 0.5,
  }),
  riverNavMinFlow: num({
    group: "movement",
    fixed: true,
    label: "min navigable flow (m³/s)",
    doc: "Rivers with less flow (m^3/s) are not part of the travel network",
    def: 100, min: 0, max: 1000, step: 10,
  }),
  riverNavFlowRef: num({
    group: "movement",
    fixed: true,
    label: "flow for full navigability",
    doc: "Flow at which a river is fully navigable (cheapest to travel)",
    def: 500, min: 10, max: 2000, step: 10,
  }),
  riverTravelCost: num({
    group: "movement",
    panel: true,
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
    panel: true,
    label: "λ administrative reach (km)",
    doc: "lambda: full administrative reach, km of flat land (cost-distance scale of power decay); a capital with no memory has reachFloorKm",
    def: 35, min: 5, max: 100, step: 1,
  }),
  hinterlandKm: num({
    group: "polities",
    label: "hinterland scale (km)",
    doc: "Distance scale of the surplus a would-be capital pools (hinterland.ts): land and people around it, not how far orders reach",
    def: 30, min: 5, max: 100, step: 1,
  }),
  foundingThreshold: num({
    group: "polities",
    panel: true,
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
  foundingFloorShare: num({
    group: "polities",
    label: "founding floor (× θ)",
    doc: "Share of theta (scaled by cell area) the founding cell's own surplus must reach: the founder's power is its own cell's, not the pool's",
    def: 0.5, min: 0, max: 2, step: 0.05,
  }),
  // The birth of cities (docs/urbanization-design.md, "Founding sweep").
  landPressure: bool({
    group: "polities",
    label: "land pressure (surplus can be taken only where land is short)",
    doc: "Founding and tribute read surplus times min(1, (P / K) / pressureFull): while free land lies next door, nobody can be made to pay (Carneiro 1970)",
    def: true,
  }),
  pressureFull: num({
    group: "polities",
    label: "P/K at which all surplus can be taken",
    doc: "Share of carrying capacity from which land pressure no longer limits what can be taken",
    def: 0.8, min: 0.1, max: 1, step: 0.05,
  }),
  foodHaul: bool({
    group: "polities",
    label: "food haul (tribute on its own short distance)",
    doc: "Tribute decays over haulKm, grain's hauling distance, instead of the administrative reach: a kingdom can rule far while each city eats from nearby (Wilkinson 1994)",
    def: true,
  }),
  haulKm: num({
    group: "polities",
    panel: true,
    label: "h food haul (km)",
    doc: "Cost-distance scale of tribute with the food haul on; rivers are cheaper, so river land hauls further",
    def: 20, min: 5, max: 60, step: 1,
  }),
  cityMemory: bool({
    group: "polities",
    label: "city memory sets reach",
    doc: "A polity's reach runs from reachFloorKm to adminReachKm with its capital's memory G, which rises toward min(1, power / memoryFullPower) over ~memoryYears and never falls while the city stands: institutions lag the state that feeds them and outlive its dynasty (Ur 2014)",
    def: true,
  }),
  memoryYears: num({
    group: "polities",
    panel: true,
    label: "years for city memory to build",
    doc: "T: city memory closes 1 - 1/e of its gap to the target in this many years; it only rises",
    def: 400, min: 50, max: 2000, step: 50,
  }),
  memorySpillKm: num({
    group: "polities",
    label: "city memory spillover (km)",
    doc: "A capital also draws on standing cities' memory, G exp(-km / this), the strongest one counting: a state whose capital isn't yet a city borrows know-how from nearby. 0 = off",
    def: 500, min: 0, max: 500, step: 10,
  }),
  memoryContactKm: num({
    group: "polities",
    fixed: true,
    label: "city memory contact scale (km)",
    doc: "Every standing city closes its gap to the strongest pull (G' - G) exp(-km / this) over ~memoryYears: a city this far from a stronger one takes e times as long to learn from it (Phase 6, early)",
    def: 250, min: 20, max: 500, step: 10,
  }),
  sackMemoryLoss: num({
    group: "polities",
    panel: true,
    label: "city memory lost in a sack",
    doc: "Share of its memory a city loses when it is sacked: scribes and stores burn, and the know-how takes centuries to rebuild (0 = memory never falls while the city stands)",
    def: 0.5, min: 0, max: 1, step: 0.05,
  }),
  memoryFullPower: num({
    group: "polities",
    label: "state power for full memory",
    doc: "A capital builds toward full memory under a state of this much power or more",
    def: 3000, min: 500, max: 100000, step: 500,
  }),
  reachFloorKm: num({
    group: "polities",
    label: "λ₀ reach with no city memory (km)",
    doc: "A polity's reach while its capital has no memory, the floor of city memory's range",
    def: 20, min: 5, max: 100, step: 1,
  }),
  microstateLapseShare: num({
    group: "polities",
    label: "microstate lapse (× floor)",
    doc: "A microstate lapses only below this share of the founding floor (hysteresis, so a polity founded just above the floor doesn't lapse and re-found as its surplus average drifts)",
    def: 0.7, min: 0, max: 1, step: 0.05,
  }),
  foundingProbability: num({
    group: "polities",
    label: "p founding probability",
    doc: "p: base yearly probability of founding a polity",
    def: 0.01, min: 0, max: 0.1, step: 0.001,
  }),
  resistancePerPerson: num({
    group: "polities",
    panel: true,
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
    panel: true,
    label: "h border hysteresis",
    doc: "h: border hysteresis",
    def: 0.2, min: 0, max: 1, step: 0.01,
  }),
  fieldInterval: num({
    group: "polities",
    fixed: true,
    label: "years between field passes",
    doc: "N: years between power-field / allegiance passes",
    def: 5, min: 1, max: 20, step: 1,
  }),
  // ---- Overlords and vassals (sim/rules/vassals.ts; docs/vassals-design.md) ----
  vassals: bool({
    group: "vassals",
    panel: true,
    label: "overlords and vassals",
    doc: "A state outmatched at its own capital submits to an overlord instead of being eaten hex by hex, keeps its king, pays a levy, and breaks free when his hold weakens",
    def: true,
  }),
  armyReach: num({
    group: "vassals",
    panel: true,
    label: "army reach (× administrative reach)",
    doc: "How much further a king can threaten than he can govern: the decay distance of his army's strength over that of his administration, for a capital with full city memory",
    def: 6, min: 1, max: 10, step: 0.25,
  }),
  armyReachFloor: num({
    group: "vassals",
    label: "army reach with no city memory",
    doc: "The same for a capital with no memory: army reach grows from this to armyReach as institutions build up (at armyReach or above: no growth)",
    def: 1, min: 1, max: 10, step: 0.25,
  }),
  submitRatio: num({
    group: "vassals",
    panel: true,
    label: "strength at which submission is even odds",
    doc: "How many times a state's own strength (with its walls) an overlord's army must have at its capital for an average king to be of two minds about submitting, for an overlord of his own culture",
    def: 1, min: 0.2, max: 5, step: 0.05,
  }),
  vassalCulture: num({
    group: "vassals",
    label: "χ pride against foreigners",
    doc: "chi: how much more strength a fully foreign overlord (cultural distance of cultureFrontierDist or more) needs to win or keep a vassal: x (1 + chi)",
    def: 1, min: 0, max: 5, step: 0.1,
  }),
  vassalLeave: num({
    group: "vassals",
    label: "hold at which breaking free is even odds",
    doc: "An average vassal of his overlord's own culture is of two minds about breaking free when the hold on him is this share of the one that wins a submission; for a fully foreign overlord, 1",
    def: 0.6, min: 0.1, max: 1, step: 0.05,
  }),
  vassalLevy: num({
    group: "vassals",
    panel: true,
    label: "levy (share of a vassal's power)",
    doc: "Share of its power a vassal hands its overlord, in troops and tribute",
    def: 0.3, min: 0, max: 0.9, step: 0.05,
  }),
  vassalGuard: num({
    group: "vassals",
    label: "overlord's protection",
    doc: "Added to the bar outsiders must beat to take a vassal's land, like walls (0 = no protection)",
    def: 0.5, min: 0, max: 3, step: 0.1,
  }),
  governors: bool({
    group: "vassals",
    panel: true,
    label: "governors take know-how",
    doc: "A state rules directly only as many cities as its capital's know-how can govern; a city it beats beyond that keeps a king of its own, as a vassal (docs/birth-of-cities-design.md; needs overlords and vassals on). (under test)",
    def: false,
  }),
  vassalFeuds: bool({
    group: "vassals",
    panel: true,
    label: "vassals of one overlord may fight",
    doc: "On: two vassals of the same overlord can take each other's land, as Umma and Lagash did under Kish. Off: peace within a bloc.",
    def: true,
  }),
  peaceDulls: bool({
    group: "vassals",
    panel: true,
    label: "vassals go soft",
    doc: "On: a vassal's border with its overlord or with his other vassals is no frontier in Rule 5, so a protected people loses cohesion over generations (after Ibn Khaldun). Off: any border between states breeds it.",
    def: true,
  }),
  annexCap: bool({
    group: "vassals",
    panel: true,
    label: "annexing takes governors",
    doc: "On: an overlord annexes a vassal only if his capital's know-how can govern its cities on top of his own (1 + governCities x G^2 in all); conquest is not capped. Off: any vassal in reach is annexed in time.",
    def: true,
  }),
  governCities: num({
    group: "vassals",
    label: "cities governed at full know-how",
    doc: "A state rules 1 + this x G^2 cities directly, its capital included, G its capital's memory",
    def: 8, min: 0, max: 40, step: 1,
  }),
  rulerSpread: num({
    group: "vassals",
    panel: true,
    label: "spread of rulers' tempers",
    doc: "Standard deviation of a ruler's temper, in ln strength: a forceful king (+) gives in later as a vassal and is feared more as an overlord. Drawn anew at each accession (0 = all kings alike)",
    def: 0.4, min: 0, max: 1.5, step: 0.05,
  }),
  reignYears: num({
    group: "vassals",
    label: "mean reign (years)",
    doc: "Mean reign of a ruler; his heir's temper is drawn afresh",
    def: 20, min: 5, max: 100, step: 1,
  }),
  rulerDoubt: num({
    group: "vassals",
    label: "uncertainty of rulers' judgement",
    doc: "How gradually the odds of submitting or breaking free change with strength, in ln strength: near 0 every king knows exactly when he is beaten",
    def: 0.25, min: 0.02, max: 1, step: 0.01,
  }),
  annexYears: num({
    group: "vassals",
    label: "years before annexation",
    doc: "How long a state is a vassal before an overlord who could govern it directly does so; each past rebellion shortens it, to annexYears / (1 + rebellions)",
    def: 60, min: 5, max: 500, step: 5,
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
    panel: true,
    label: "r_A frontier growth",
    doc: "r_A: asabiyya growth rate on frontiers",
    def: 0.1, min: 0, max: 0.3, step: 0.005,
  }),
  asabiyyaDecay: num({
    group: "asabiyya",
    panel: true,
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
  initialAsabiyya: num({
    group: "asabiyya",
    label: "starting asabiyya",
    doc: "Asabiyya everywhere at start",
    def: 0.5, min: 0, max: 1, step: 0.05, onReset: true,
  }),
  // ---- Culture (sim/rules/culture.ts, docs/culture-design.md) ----
  culture: bool({
    group: "culture",
    panel: true,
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
  cultureContact: num({
    group: "culture",
    fixed: true,
    label: "κ contact rate",
    doc: "kappa: contact rate per year per unit of contact weight (1 / travel cost between cells)",
    def: 0.001, min: 0, max: 0.01, step: 0.0001,
  }),
  cultureDrift: num({
    group: "culture",
    panel: true,
    label: "σ capital drift per √year",
    doc: "sigma: random cultural drift of each polity's capital per sqrt(year); assimilation spreads it through the realm",
    def: 0.006, min: 0, max: 0.03, step: 0.001,
  }),
  cultureAssimilation: num({
    group: "culture",
    fixed: true,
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
    panel: true,
    label: "cities on (capitals fed by tribute)",
    doc: "Cities on: capitals become cities, fed by tribute",
    def: true,
  }),
  towns: bool({
    group: "cities",
    panel: true,
    label: "towns before kings",
    def: true,
    doc: "On: villages gather around shrines and markets nobody rules, and kings arise from towns under pressure (docs/birth-of-cities-design.md). Off: a king founds a state wherever enough surplus is in reach, and his seat becomes a city.",
  }),
  tolls: bool({
    group: "cities",
    panel: true,
    label: "trade tolls",
    doc: "Cities buy metal and timber out of their tribute; every town the goods pass keeps a cut, and mines and forests earn the rest (docs/trade-design.md). Off: trade is only shown. (under test)",
    def: false,
  }),
  tradeShare: num({
    group: "cities",
    label: "share of tribute spent on goods",
    doc: "What a city spends on metal and timber a year, as a share of its tribute, half on each",
    def: 0.1, min: 0, max: 0.5, step: 0.01,
  }),
  tollShare: num({
    group: "cities",
    label: "toll per town passed",
    doc: "Share of the value of passing goods each town on the way keeps. Kanesh took about 3% on entry, and the road from Assur 6-10% in all (Fluckiger et al. 2024)",
    def: 0.03, min: 0, max: 0.3, step: 0.01,
  }),
  townShare: num({
    group: "cities",
    label: "share villages give a town",
    def: 0.5,
    min: 0.05,
    max: 1,
    step: 0.05,
    doc: "Share of surplus villages give freely to a town with full know-how; half of it with none. Surplus is a fifth of output, so 0.5 is a tithe. A king takes all of it.",
  }),
  townLimit: num({
    group: "cities",
    label: "people a town holds together",
    def: 1500,
    min: 250,
    max: 6000,
    step: 250,
    doc: "Above this size a town without institutions risks splitting; ten times as many with full know-how.",
  }),
  townRate: num({
    group: "cities",
    label: "new towns (per year)",
    def: 0.002,
    min: 0.0005,
    max: 0.02,
    step: 0.0005,
    doc: "Yearly chance that a 10 km hex whose villages could feed twice the smallest city gathers a town.",
  }),
  kingRate: num({
    group: "cities",
    label: "kings (per year)",
    def: 0.0002,
    min: 0.0001,
    max: 0.005,
    step: 0.0001,
    doc: "Yearly chance that a town under full pressure (crowded land with nowhere to go, war, institutions a king can take over) gets its first king. States taking its villages add much more.",
  }),
  cityFoundMin: num({
    group: "cities",
    label: "people a capital's tribute must feed to found a city",
    doc: "A capital becomes a city once its tribute could feed this many people",
    def: 750, min: 0, max: 10000, step: 100,
  }),
  cityAbandonMin: num({
    group: "cities",
    fixed: true,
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
  nucleation: bool({
    group: "cities",
    label: "farmers live in town when insecure (nucleation)",
    doc: "Nucleation (step 5): farmers near a city live in it when its catchment is insecure",
    def: true,
  }),
  nucleationMax: num({
    group: "cities",
    panel: true,
    label: "ν_max share living in town under constant war",
    doc: "nu_max: share of nearby farmers living in town under constant insecurity",
    def: 0.7, min: 0, max: 1, step: 0.05,
  }),
  nucleationInsecurity: num({
    group: "cities",
    label: "I_ref insecurity that counts as constant war",
    doc: "I_ref: catchment insecurity (share of passes with a loss nearby, ~50 y average) that counts as constant war for nucleation",
    def: 0.13, min: 0.01, max: 1, step: 0.01,
  }),
  commuteKm: num({
    group: "cities",
    panel: true,
    label: "farthest commute to fields (km)",
    doc: "Farmers live in town only within this travel distance of it, km of flat land",
    def: 30, min: 0, max: 60, step: 5,
  }),
  walls: bool({
    group: "cities",
    panel: true,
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
    def: 0.015, min: 0, max: 0.1, step: 0.001,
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
    fixed: true,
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
    fixed: true,
    label: "share of city people lost to a sack",
    doc: "Share of a city's people lost when it is taken by conquest",
    def: 0.3, min: 0, max: 1, step: 0.05,
  }),
  sackWallLoss: num({
    group: "cities",
    fixed: true,
    label: "walls lost to a sack",
    doc: "Wall lost when a city is taken by conquest",
    def: 0.2, min: 0, max: 1, step: 0.05,
  }),
  // ---- Harvests and devastation (sim/rules/climate.ts, production.ts; docs/shocks-design.md) ----
  harvests: bool({
    group: "shocks",
    panel: true,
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
    panel: true,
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
    panel: true,
    label: "devastation (insecurity cuts output)",
    doc: "Devastation: land that keeps changing hands produces less, Ymax x (1 - epsilon I) with I the cell's insecurity (~50-year average)",
    def: true,
  }),
  devastationLoss: num({
    group: "shocks",
    panel: true,
    label: "ε output lost at full insecurity",
    doc: "epsilon: share of output lost where insecurity is 1 (a cell or neighbour lost every pass for ~50 years)",
    def: 0.375, min: 0, max: 1, step: 0.025,
  }),
  // ---- Pastoralists (sim/rules/herders.ts; docs/pastoralists-design.md) ----
  pastoralists: bool({
    group: "pastoralists",
    panel: true,
    label: "herders",
    doc: "Herders: a second population per cell living on pasture (steppe, desert edges, mountains); on their own they affect nothing, switching ties them to farmers",
    def: true,
  }),
  pastureYield: num({
    group: "pastoralists",
    panel: true,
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
  switching: bool({
    group: "pastoralists",
    label: "switching (farmers ⇄ herders)",
    doc: "Rowton's dimorphic society: people move between farming and herding toward whichever pays a worker more (needs herders on)",
    def: true,
  }),
  outerFrontier: bool({
    group: "pastoralists",
    label: "outer frontier (herders are others)",
    doc: "Rule 5: unfarmed land with herders counts as a frontier, and a pastoral cell facing a farming one is a full frontier at any cultural distance (the steppe-sown edge is a border between peoples; needs herders on)",
    def: true,
  }),
  raids: bool({
    group: "pastoralists",
    panel: true,
    label: "raids",
    doc: "Herders take part of the surplus of farmland their tribes outmatch: raid = raidMax T / (T + Pi_owner + R), T = rho sum H A exp(-d / lambda_h) over pastoral cells within reach (needs herders on)",
    def: true,
  }),
  offmapSteppe: bool({
    group: "pastoralists",
    label: "steppe beyond the map edge",
    doc: "Edge cells backed by steppe (map layer offmapSteppe, from corrections/steppe_edges.json) hold virtual herders who join raids and takeovers and face farmers as an outer frontier; they never move, grow or found (needs herders on)",
    def: true,
  }),
  offmapCohesion: num({
    group: "pastoralists",
    label: "off-map herders' cohesion",
    doc: "Asabiyya of the virtual herders beyond the map edge (on-map frontier tribes run ~0.3-0.6)",
    def: 0.5, min: 0, max: 1, step: 0.05,
  }),
  herderReachKm: num({
    group: "pastoralists",
    panel: true,
    label: "λ_h tribal reach (km)",
    doc: "lambda_h: herders within about this distance (straight line, out to 2x) join a raid or a takeover; wider than a state's reach, since flocks and donkeys move fast",
    def: 60, min: 10, max: 200, step: 5,
  }),
  raidWalls: bool({
    group: "pastoralists",
    label: "walls shield farmland from raids",
    doc: "A city's walls raise the defence of its catchment against raids, (pi + R)(1 + raidWallShield W): farmers can shelter behind them, so raiding deters open settlement until walled cities stand. Under test",
    def: false,
  }),
  raidWallShield: num({
    group: "pastoralists",
    label: "raid defence per unit of wall",
    doc: "How much a full wall multiplies its catchment's defence against raids, on top of 1",
    def: 10, min: 0, max: 50, step: 1,
  }),
  raidMax: num({
    group: "pastoralists",
    panel: true,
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
} as const satisfies Record<string, ParamDef>;

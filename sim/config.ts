/**
 * All sim parameters in one object, exposed as live sliders in the UI.
 * Symbols follow docs/core-rules.md. Values are placeholders until tuned.
 *
 * Scale: nothing here is per hex, so maps of any hex size share one config.
 * Distances are in km. Amounts that grow with cell area (theta, R0) and the
 * irrigation decay are given for a REF_HEX_KM hex (10 km, 86.6 km^2, where
 * they were tuned) and scaled by area or distance on other maps.
 */
export interface SimConfig {
  // ---- Rule 1: production (see sim/rules/production.ts) ----
  /** Food per km^2 per year from fully worked, well-watered flat land */
  yieldPerKm2: number;
  /** Rainfall (mm/yr) below which rain-fed farming yields nothing */
  rainMin: number;
  /** Rainfall (mm/yr) at which rain-fed farming reaches full yield */
  rainFull: number;
  /** Slope at which yield halves (rise over run) */
  slopeScale: number;
  /** River flow (m^3/s) that gives full irrigation access on its banks */
  irrigationFlowRef: number;
  /** Irrigation access multiplier per 10 km away from the river (per hex on the 10 km map) */
  irrigationDecay: number;
  /** How far irrigation spreads from a river across flat land, km */
  irrigationReachKm: number;
  /** Cells steeper than this don't receive spread irrigation */
  irrigationMaxSlope: number;
  /** Slope at which irrigation access halves (canals need flat land) */
  irrigationSlopeScale: number;
  /** L / Ymax: people needed to work the land per unit of potential food */
  laborPerFood: number;
  /** Irrigation tops up missing rain instead of stacking on it: farm = f g + beta access (1 - f) (variant; off = f g + beta access) */
  irrigationTopUp: boolean;
  /** Food potential of full marsh (fish, buffalo, rice), relative to ideal rain-fed farmland; needs no rain or river */
  marshYield: number;
  /** Marsh on (Rule 1 food and the travel cost); off treats every cell as dry land */
  marsh: boolean;
  /** Oases on: the spring-fed share of a cell is fully irrigated (Rule 1); off leaves it to rain and rivers */
  oasis: boolean;

  // ---- Movement (see sim/rules/movement.ts) ----
  /** Extra travel cost per unit of slope, as a multiple of flat-land cost per km */
  crossSlopeCost: number;
  /** Extra cost to cross a full-size river, in km of flat land */
  riverCrossKm: number;
  /** River flow (m^3/s) at which crossing costs the full riverCrossKm */
  riverCrossFlowRef: number;
  /** Extra travel cost through full marsh (scaled by the mean marsh fraction of the two cells), as a multiple of flat-land cost per km */
  marshCrossCost: number;

  /** River crossing cost multiplier when the searching polity holds both banks */
  ownedRiverFactor: number;
  /** Rivers with less flow (m^3/s) are not part of the travel network */
  riverNavMinFlow: number;
  /** Flow at which a river is fully navigable (cheapest to travel) */
  riverNavFlowRef: number;
  /** Cost per km of travel along a fully navigable river, downstream, as a multiple of flat land */
  riverTravelCost: number;
  /** Upstream travel without a following wind (towing, rowing) costs this many times downstream */
  riverUpstreamFactor: number;
  /** Prevailing wind (m/s) blowing upstream at which sailing upstream costs the same as going downstream */
  windAssistRef: number;
  /** Cost to board or leave the river network (each way), in km of flat land */
  riverBoardKm: number;

  // ---- Rule 2: population ----
  /** Starting population as a fraction of L, on cells that can produce food */
  initialPopFraction: number;
  /** Cap on the share of a cell's people that can leave in one year */
  maxOutflowFraction: number;
  /** sigma: share of output that never feeds population growth; equilibrium surplus S = sigma Y */
  setAsideShare: number;
  /** r: population growth rate per year */
  growthRate: number;
  /** c: food needed per person per year */
  foodPerPerson: number;
  /** beta: irrigation bonus for river access (relative to ideal rain-fed yield) */
  irrigationBonus: number;
  /** m: migration rate */
  migrationRate: number;
  /** theta: surplus threshold for founding a polity, per 10 km hex (scaled by cell area) */
  foundingThreshold: number;
  /** Found polities on the pooled surplus of unclaimed land within reach (hinterland.ts) instead of one cell's surplus (variant) */
  foundingHinterland: boolean;
  /** Theta_h: pooled hinterland surplus (food/yr) above which a cell can found a polity (with foundingHinterland) */
  hinterlandThreshold: number;
  /** p: base yearly probability of founding a polity */
  foundingProbability: number;
  /** tau: extraction rate */
  extractionRate: number;
  /** lambda: administrative reach, km of flat land (cost-distance scale of power decay) */
  adminReachKm: number;
  /** Projected power below this is cut off, keeping each Dijkstra local. Keep it below the smallest local resistance, so the cutoff never changes an outcome. */
  projectionFloor: number;
  /** Asabiyya everywhere at start (Rule 5 dynamics arrive in milestone 4) */
  initialAsabiyya: number;
  /** R0: baseline resistance of farmed land per 10 km hex, on top of rho P A (unfarmed land can't be claimed at all) */
  baseResistance: number;
  /** rho: local resistance per cohesive person */
  resistancePerPerson: number;
  /** h: border hysteresis */
  hysteresis: number;
  /** r_A: asabiyya growth rate on frontiers */
  asabiyyaGrowth: number;
  /** delta: asabiyya decay rate in the interior */
  asabiyyaDecay: number;
  /** Floor for asabiyya, so frontier growth can restart from it */
  asabiyyaMin: number;
  /** Share of asabiyya a polity loses on all its cells when its center falls */
  centerLossPenalty: number;
  /** Rule 5 on/off (asabiyya dynamics and fission); off reproduces milestone 3's rules */
  rule5: boolean;

  // ---- Culture (sim/rules/culture.ts, docs/culture-design.md) ----
  /** Culture dynamics on (contact, drift, assimilation); off leaves the year-0 culture map as is */
  culture: boolean;
  /** Rule 5 frontier strength scales with cultural distance across the border; off = any different owner is a full frontier */
  cultureFrontier: boolean;
  /** Start from random culture seeds instead of the map's historical ones (Reset to apply) */
  cultureRandomStart: boolean;
  /** Number of random culture seeds */
  cultureSeedCount: number;
  /** kappa: contact rate per year per unit of contact weight (1 / travel cost between cells) */
  cultureContact: number;
  /** sigma: random cultural drift of each polity's capital per sqrt(year); assimilation spreads it through the realm */
  cultureDrift: number;
  /** gamma: yearly rate at which a state pulls its lands toward its capital's culture */
  cultureAssimilation: number;
  /** Cultural distance at which a border is a full frontier */
  cultureFrontierDist: number;
  /** Frontier strength of a border between rivals of the same culture (a border between peoples is 1) */
  cultureFrontierMin: number;
  // ---- Cities (sim/rules/cities.ts, docs/cities-design.md) ----
  /** Cities on: capitals become cities, fed by tribute */
  cities: boolean;
  /** r_U: yearly rate at which a city's people approach what its tribute feeds (T / c) */
  urbanGrowth: number;
  /** A capital becomes a city once its tribute could feed this many people */
  cityFoundMin: number;
  /** A city below this many people that its tribute can't bring back up is abandoned */
  cityAbandonMin: number;
  /** alpha: gravity of city size in where tribute goes (cells pay the city maximizing size^alpha exp(-d / lambda)); 0 = nearest city */
  cityAttraction: number;
  /** Cities outlive states (step 4): capitals move to cities, revolts center on cities, unclaimed cities re-found states */
  cityPersistence: boolean;
  /** M: how many times bigger than the capital a fully foreign conquered city must be to become the capital (same culture: 1.25) */
  capitalMoveForeign: number;
  /** U_ref: an unclaimed city of U people founds a polity with yearly probability p U / U_ref */
  cityRefoundRef: number;
  /** Nucleation (step 5): farmers near a city live in it when its catchment is insecure */
  nucleation: boolean;
  /** nu_max: share of nearby farmers living in town under constant insecurity */
  nucleationMax: number;
  /** I_ref: catchment insecurity (share of passes with a loss nearby, ~50 y average) that counts as constant war for nucleation */
  nucleationInsecurity: number;
  /** Farmers live in town only within this travel distance of it, km of flat land */
  commuteKm: number;
  /** kappa_cap: share of every other city's tribute sent on to the capital (decayed by distance) */
  capitalShare: number;
  /** Walls on (step 2): cities build walls, walls raise the bar for conquest, conquest sacks, city people resist */
  walls: boolean;
  /** City people count in their cell's resistance (rho (P + U) A), with walls on */
  cityResistance: boolean;
  /** Walls are built in proportion to insecurity (how often the city's catchment changes hands); off: wherever there is tribute */
  wallThreat: boolean;
  /** g_W: yearly wall building rate at full tribute (and, with wallThreat, full insecurity) */
  wallBuild: number;
  /** T_wall: tribute (food/yr) at which a city builds walls at full speed */
  wallTribute: number;
  /** delta_W: yearly decay of walls */
  wallDecay: number;
  /** omega: how much a full wall raises the conquest bar, (1 + h + omega W) Pi_owner, or (1 + omega W) R if unclaimed */
  wallStrength: number;
  /** War losses on (step 3): conquest costs the conqueror's heartland cohesive people (sim/rules/war.ts) */
  warCost: boolean;
  /** c_war: cohesive people lost per unit of the defender's strength, Pi_owner (1 + omega W) / rho */
  warCostRate: number;
  /** q_max: most of a heartland cell's cohesive people lost per field pass; the rest of the debt waits */
  warLossMax: number;
  /** Share of a city's people lost when it is taken by conquest */
  sackLoss: number;
  /** Wall lost when a city is taken by conquest */
  sackWallLoss: number;
  /** N: years between power-field / allegiance passes */
  fieldInterval: number;
  /** Years between full-state snapshots for timeline scrubbing */
  snapshotInterval: number;
}

/** Hex size (km) that the area-dependent parameters are given for. */
export const REF_HEX_KM = 10;

/** Linear and area scale of a map's hexes relative to REF_HEX_KM (exactly 1 on the 10 km map). */
export function hexScale(hexKm: number): { s: number; area: number } {
  const s = hexKm / REF_HEX_KM;
  return { s, area: s * s };
}

export const defaultConfig: Readonly<SimConfig> = {
  yieldPerKm2: 12,
  rainMin: 200,
  rainFull: 500,
  slopeScale: 0.05,
  irrigationFlowRef: 200,
  irrigationDecay: 0.6,
  irrigationReachKm: 60,
  irrigationMaxSlope: 0.003,
  irrigationSlopeScale: 0.003,
  laborPerFood: 0.5,
  irrigationTopUp: true,
  marshYield: 0.7,
  marsh: true,
  oasis: true,

  crossSlopeCost: 20,
  riverCrossKm: 200,
  riverCrossFlowRef: 500,
  marshCrossCost: 4,
  ownedRiverFactor: 0.1,
  riverNavMinFlow: 100,
  riverNavFlowRef: 500,
  riverTravelCost: 0.2,
  riverUpstreamFactor: 4,
  windAssistRef: 3,
  riverBoardKm: 20,

  initialPopFraction: 0.1,
  maxOutflowFraction: 0.2,
  setAsideShare: 0.2,
  growthRate: 0.02,
  foodPerPerson: 1,
  irrigationBonus: 3,
  migrationRate: 0.05,
  foundingThreshold: 150,
  foundingProbability: 0.01,
  foundingHinterland: true,
  hinterlandThreshold: 2500,
  extractionRate: 1,
  adminReachKm: 30,
  projectionFloor: 1,
  initialAsabiyya: 0.5,
  baseResistance: 10,
  resistancePerPerson: 0.3,
  hysteresis: 0.2,
  asabiyyaGrowth: 0.1,
  asabiyyaDecay: 0.01,
  asabiyyaMin: 0.01,
  centerLossPenalty: 0.2,
  rule5: true,
  culture: true,
  cultureFrontier: true,
  cultureRandomStart: false,
  cultureSeedCount: 16,
  cultureContact: 0.001,
  cultureDrift: 0.006,
  cultureAssimilation: 0.002,
  cultureFrontierDist: 0.6,
  cultureFrontierMin: 0.3,
  cities: true,
  urbanGrowth: 0.05,
  cityFoundMin: 750,
  cityAbandonMin: 500,
  cityAttraction: 1,
  capitalShare: 0.15,
  cityPersistence: true,
  nucleation: true,
  nucleationMax: 0.7,
  nucleationInsecurity: 0.1,
  commuteKm: 30,
  capitalMoveForeign: 10,
  cityRefoundRef: 1000,
  walls: true,
  cityResistance: false,
  wallThreat: true,
  wallBuild: 0.02,
  wallTribute: 2000,
  wallDecay: 0.002,
  wallStrength: 2,
  warCost: true,
  warCostRate: 0.5,
  warLossMax: 0.02,
  sackLoss: 0.3,
  sackWallLoss: 0.2,
  fieldInterval: 5,
  snapshotInterval: 50,
};

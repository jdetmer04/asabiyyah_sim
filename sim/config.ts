/**
 * All sim parameters in one object, exposed as live sliders in the UI.
 * Symbols follow docs/core-rules.md. Values are placeholders until tuned.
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
  /** Irrigation access multiplier per hex away from the river */
  irrigationDecay: number;
  /** How far irrigation spreads from a river across flat land, km */
  irrigationReachKm: number;
  /** Cells steeper than this don't receive spread irrigation */
  irrigationMaxSlope: number;
  /** Slope at which irrigation access halves (canals need flat land) */
  irrigationSlopeScale: number;
  /** L / Ymax: people needed to work the land per unit of potential food */
  laborPerFood: number;
  /** Food potential of full marsh (fish, buffalo, rice), relative to ideal rain-fed farmland; needs no rain or river */
  marshYield: number;

  // ---- Movement (see sim/rules/movement.ts) ----
  /** Extra crossing cost per unit of slope */
  crossSlopeCost: number;
  /** Extra cost to cross a full-size river */
  riverCrossCost: number;
  /** River flow (m^3/s) at which crossing costs the full riverCrossCost */
  riverCrossFlowRef: number;
  /** Extra cost to cross an edge between two fully marsh cells (scaled by their mean marsh fraction) */
  marshCrossCost: number;

  /** River crossing cost multiplier when the searching polity holds both banks */
  ownedRiverFactor: number;
  /** Rivers with less flow (m^3/s) are not part of the travel network */
  riverNavMinFlow: number;
  /** Flow at which a river is fully navigable (cheapest to travel) */
  riverNavFlowRef: number;
  /** Cost per hex-width of travel along a fully navigable river, downstream (land is >= 1) */
  riverTravelCost: number;
  /** Upstream travel costs this many times downstream */
  riverUpstreamFactor: number;
  /** Cost to board or leave the river network (each way) */
  riverBoardCost: number;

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
  /** theta: surplus threshold for founding a polity */
  foundingThreshold: number;
  /** p: base yearly probability of founding a polity */
  foundingProbability: number;
  /** tau: extraction rate */
  extractionRate: number;
  /** lambda: administrative reach (cost-distance scale of power decay) */
  adminReach: number;
  /** Projected power below this is cut off, keeping each Dijkstra local. Keep it below the smallest local resistance, so the cutoff never changes an outcome. */
  projectionFloor: number;
  /** Asabiyya everywhere at start (Rule 5 dynamics arrive in milestone 4) */
  initialAsabiyya: number;
  /** R0: baseline resistance of any farmed cell, on top of rho P A (unfarmed land can't be claimed at all) */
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
  /** N: years between power-field / allegiance passes */
  fieldInterval: number;
  /** Years between full-state snapshots for timeline scrubbing */
  snapshotInterval: number;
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
  marshYield: 0.7,

  crossSlopeCost: 20,
  riverCrossCost: 20,
  riverCrossFlowRef: 500,
  marshCrossCost: 4,
  ownedRiverFactor: 0.1,
  riverNavMinFlow: 100,
  riverNavFlowRef: 500,
  riverTravelCost: 0.3,
  riverUpstreamFactor: 2,
  riverBoardCost: 2,

  initialPopFraction: 0.1,
  maxOutflowFraction: 0.2,
  setAsideShare: 0.2,
  growthRate: 0.02,
  foodPerPerson: 1,
  irrigationBonus: 3,
  migrationRate: 0.05,
  foundingThreshold: 150,
  foundingProbability: 0.01,
  extractionRate: 1,
  adminReach: 3,
  projectionFloor: 1,
  initialAsabiyya: 0.5,
  baseResistance: 10,
  resistancePerPerson: 0.3,
  hysteresis: 0.2,
  asabiyyaGrowth: 0.1,
  asabiyyaDecay: 0.015,
  asabiyyaMin: 0.01,
  centerLossPenalty: 0.2,
  rule5: true,
  fieldInterval: 5,
  snapshotInterval: 50,
};

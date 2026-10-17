/**
 * All sim parameters in one object, exposed as live sliders in the UI.
 * Symbols follow docs/core-rules.md. Values are placeholders until tuned.
 */
export interface SimConfig {
  /** r: population growth rate per year */
  growthRate: number;
  /** c: food needed per person per year */
  foodPerPerson: number;
  /** beta: irrigation bonus for river access */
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
  /** Projected power below this is cut off, keeping each Dijkstra local. */
  projectionFloor: number;
  /** rho: local resistance per cohesive person */
  resistancePerPerson: number;
  /** h: border hysteresis */
  hysteresis: number;
  /** r_A: asabiyya growth rate on frontiers */
  asabiyyaGrowth: number;
  /** delta: asabiyya decay rate in the interior */
  asabiyyaDecay: number;
  /** N: years between power-field / allegiance passes */
  fieldInterval: number;
  /** Years between full-state snapshots for timeline scrubbing */
  snapshotInterval: number;
}

export const defaultConfig: Readonly<SimConfig> = {
  growthRate: 0.02,
  foodPerPerson: 1,
  irrigationBonus: 1,
  migrationRate: 0.05,
  foundingThreshold: 100,
  foundingProbability: 0.01,
  extractionRate: 0.1,
  adminReach: 5,
  projectionFloor: 0.01,
  resistancePerPerson: 0.01,
  hysteresis: 0.2,
  asabiyyaGrowth: 0.05,
  asabiyyaDecay: 0.02,
  fieldInterval: 5,
  snapshotInterval: 50,
};

/**
 * Fixed model constants: values that used to be sliders in SimConfig and are
 * not tuning knobs. Each is either a unit/gauge choice (changing it only
 * rescales other values) or was inert when swept over 1/4x to 4x on 8 seeds
 * (docs/history/2026-10-22-audit.md, section 2). Demoting them kept every
 * state hash. To tune one again, move it back into sim/paramTable.ts.
 */

/** The calendar: year 0 of a run is this year BCE. Nothing in the rules reads it; only the display and docs do. */
export const START_BCE = 3750;

/** Year 3000 BCE: most targets are scored from here (scripts/batch.ts); City-states first and Egypt from the run's start (scoreRun). */
export const SCORE_FROM = 750;

/** c: food a person eats per year. The unit of food: yield per km2 and the food-valued constants (theta, R0, ...) are chosen in it. */
export const FOOD_PER_PERSON = 1;

/** tau: Power = tau sum(S+ A). A gauge: only ever compared with resistance (rho, R0), the war price and the raid share, which scale with it. */
export const EXTRACTION_RATE = 1;

/** Projected power below this is cut off, keeping each Dijkstra local. Keep it below the smallest local resistance (R0 x area, 10 at 10 km) so the cutoff never changes an outcome. */
export const PROJECTION_FLOOR = 1;

/** U_ref: an unclaimed city of U people founds a polity with yearly probability p U / U_ref. */
export const CITY_REFOUND_REF = 1000;

/** r_U: yearly rate at which a city's people approach what its tribute feeds (T / c). Speed only; the equilibrium is unchanged. */
export const URBAN_GROWTH = 0.05;

/** kappa_cap: share of every other city's tribute sent on to the capital (decayed by distance). */
export const CAPITAL_SHARE = 0.15;

/** M: how many times bigger than the capital a fully foreign conquered city must be to become the capital (same culture: 1.25, CAPITAL_MOVE_MARGIN). */
export const CAPITAL_MOVE_FOREIGN = 10;

/** River crossing cost multiplier when the searching polity holds both banks. */
export const OWNED_RIVER_FACTOR = 0.1;

/** Cap on the share of a cell's people (or herders) that can leave in one year: a stability clamp where u blows up as Y goes to 0. */
export const MAX_OUTFLOW_FRACTION = 0.2;

/** A polity of at most this many cells, with no city, whose surplus is below the founding floor lapses to unclaimed. */
export const MICROSTATE_CELLS = 2;

/** Share of asabiyya a polity loses on all its cells when its center falls. */
export const CENTER_LOSS_PENALTY = 0.2;

/** Years of Rules 1-2 (farmers, herders, switching; no states, no weather) the spin-up runs before year 0 (docs/urbanization-design.md, section 5). Migration and switching settle within ~100. */
export const SPIN_UP_YEARS = 200;

/** Herders migrate this many times faster than farmers: flocks move. */
export const HERDER_MIGRATION = 4;

/** s: share of a cell's farmers (or herders) who switch per year when the other livelihood pays fully better. */
export const SWITCH_RATE = 0.05;

/** People compare livelihoods over about this many years, not one season. */
export const SWITCH_MEMORY = 10;

/** Herders who settle keep an outsider identity, counted in tribal strength from inside, fading over about this many years (three or four generations). */
export const OUTSIDER_YEARS = 100;

/** Random culture seeds, for a map with no historical ones. */
export const CULTURE_SEED_COUNT = 16;

/** Years between full-state snapshots for timeline scrubbing (UI memory only; no sim effect). */
export const SNAPSHOT_INTERVAL = 50;

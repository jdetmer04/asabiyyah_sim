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

/** Towns (towns.ts): villages this many haulKm of travel away (5% of their offering would arrive) give to nobody. */
export const TOWN_REACH = 3;

/** Towns standing at the start were founded over about this many years before it. */
export const OPENING_YEARS = 1000;

/** A gathering place founds a town once its villages' offerings could feed this many people, and is abandoned below TOWN_ABANDON_MIN: early centres could be a few hectares. */
export const TOWN_FOUND_MIN = 300;
export const TOWN_ABANDON_MIN = 200;

/** Yearly chance that a town losing its land to a state gets a king of its own: a war leader is chosen in an emergency, within a decade or so. */
export const KING_NEXT_DOOR = 0.1;

/** Share of its villages' surplus a town must have lost to states for the full KING_NEXT_DOOR; less loss, less alarm, in proportion. */
export const KING_ALARM = 1 / 3;

/** Most know-how a town learns by itself: running a town isn't running a country. The rest takes a state, or contact with one. */
export const TOWN_MEMORY_MAX = 0.3;

/** Cities a state can govern grow with its know-how to this power: the first governor is hard, the tenth comes with an office for governors. */
export const GOVERNOR_SHAPE = 2;

/** A state with more cities than it can govern loses one about this often (years). */
export const GOVERNOR_LOSS_YEARS = 10;

/** Yearly chance that a town at twice the size its institutions can hold together splits. */
export const SPLIT_RATE = 0.02;

/** Share of its know-how a town loses when it splits. */
export const SPLIT_MEMORY_LOSS = 0.5;

/** River crossing cost multiplier when the searching polity holds both banks. */
export const OWNED_RIVER_FACTOR = 0.1;

/** Cap on the share of a cell's people (or herders) that can leave in one year: a stability clamp where u blows up as Y goes to 0. */
export const MAX_OUTFLOW_FRACTION = 0.2;

/** A polity of at most this many cells, with no city, whose surplus is below the founding floor lapses to unclaimed. */
export const MICROSTATE_CELLS = 2;

/** Share of asabiyya a polity loses on all its cells when its center falls. */
export const CENTER_LOSS_PENALTY = 0.2;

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

// Trade routes (sim/rules/trade.ts; docs/trade-design.md).

/** How fast trade falls with distance: value ~ cost^-1.9 (Barjamovic et al. 2019, from Assyrian merchants' tablets: 1.91, s.e. 0.19). */
export const TRADE_DISTANCE_POWER = 1.9;

/** Travel by sea within sight of land, against flat land = 1 per km (Flückiger et al. 2024, fitted to Bronze Age finds: sea 1, river 2, land 6). */
export const TRADE_SEA = 1 / 6;

/** ... beyond sight of land. They allow none; as dear as land here, so islands can be reached but nobody saves by leaving the coast. */
export const TRADE_OPEN_SEA = 1;

/** Boats' costs in movement.ts times this: a towed river then costs a third of land there and back (0.2 down, 0.8 up, so 0.5 on average). */
export const TRADE_RIVER = 2 / 3;

/** Land is in sight from about this far out (km). */
export const TRADE_SIGHT_KM = 30;

/** Mines and forests are grouped into blocks this wide (km), one way out each. */
export const TRADE_BLOCK_KM = 200;

/** Added to every distance: the haul to the block's middle, so a city beside a mine doesn't count as at no distance (km of flat land). */
export const TRADE_LOCAL_KM = 50;

/** Years between updates of the tolls (trade.ts); routes change slowly, and it costs ~20 ms. */
export const TRADE_YEARS = 25;

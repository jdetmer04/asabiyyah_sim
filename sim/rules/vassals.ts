import type { SimConfig } from "../config";
import type { EventLog } from "../events";
import { ChangeKind, recordChange, type DynamicState, type Polity, type SimContext } from "../state";
import { cultureDistance } from "./culture";
import { citiesHeld, governed, governLimit } from "./governors";
import { polityMemory, polityReachKm } from "./hinterland";
import { COST_UNIT_KM } from "./movement";
import { costSearch } from "./search";

/** How long a king takes to make up his mind, on average, when he is sure of the answer. */
const DECISION_YEARS = 10;
/** An overlord this new to the throne is an heir his vassals are still testing (told in the "freed" event). */
const NEW_KING_YEARS = 10;
/** Kings decide every this many field passes (levies are paid on every one). */
const DECIDE_EVERY = 2;
/** No army campaigns further than this many times its reach, where it has 5% of its strength left (this also bounds the search). */
const CAMPAIGN_CUTOFF = 3;
/** Odds below exp(-ODDS_CUTOFF), ~2%, count as none: the search can stop there. */
const ODDS_CUTOFF = 4;

/**
 * Overlords and vassals (docs/vassals-design.md; `vassals`).
 *
 * Armies reach further than tax collectors: between the land a king can
 * govern (reach lambda) and the land he can only threaten (m lambda, m from
 * armyReachFloor to armyReach with his capital's memory) lie states that keep
 * their own king and pay for peace.
 *
 * Each field pass (levies) and every DECIDE_EVERY-th (the rest), right after computePower() and before the power fields:
 *   levies   every vassal hands `vassalLevy` of its power to its overlord
 *   threat   T_k(v) = Power_k exp(-d_k(c_v) / (m_k lambda_k)), k's army at v's capital c_v;
 *            0 beyond CAMPAIGN_CUTOFF m_k lambda_k
 *   pride    B_k(v) = submitRatio Power_v (1 + omega W) (1 + vassalCulture D_kv), v's own strength
 *            there (levy added back), more where the overlord is foreign:
 *            D = min(1, cultural distance of the capitals / cultureFrontierDist)
 *   hold     H = T exp(temper_k - temper_v) / B: what the two kings make of it
 * Kings are not calculators. Each ruler has a temper, drawn from a normal
 * distribution (`rulerSpread`) when he takes the throne (reigns end at random,
 * `reignYears` on average): a proud vassal fights on in a hopeless spot, a
 * timid one gives in early, and a feared overlord's heir may not be feared.
 * Every decision is a chance, not a cutoff; per DECISION_YEARS or so:
 * - A free state submits to the overlord with the greatest hold with
 *   probability 1 / (1 + H^(-1/s)), s = `rulerDoubt`: even odds at H = 1.
 * - A vassal breaks free with probability 1 / (1 + (H / E)^(1/s)), even odds
 *   at E = vassalLeave + (1 - vassalLeave) D: kin stand by a weakening overlord,
 *   foreigners go as soon as his hold slips below what won them. Each one that
 *   goes takes its levy along.
 * - It may change sides (with a free state's odds) to a rival whose hold beats
 *   its overlord's by the border hysteresis (1 + h).
 * - Only free states are overlords: a king who submits releases his vassals.
 * - A vassal is annexed (ruled directly from then on) after annexYears /
 *   (1 + rebellions) years, if (with `annexCap` or `governors`) he has governors for its cities, it borders its overlord's own land and he could
 *   govern it, Power_k exp(-d / lambda_k) >= B_k(v): the reach of any province.
 * An overlord and his vassals don't take each other's land (projectFields). Nor do
 * two vassals of one overlord, unless `vassalFeuds` is on: Umma and Lagash fought for
 * generations over a border that Mesilim of Kish, their hegemon, had drawn. Outsiders must beat a vassal by
 * `vassalGuard` more (allegiance).
 *
 * All holds are read on one snapshot; then states choose in order of falling
 * power (ties by id), so an overlord's own fate is settled before his vassals'.
 */
export function vassals(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const s = ctx.state;
  const { polities, owner, culture, walls } = s;
  if (!config.vassals) {
    // Switched off during a run: everyone is free.
    for (const p of polities) if (p.overlord) clearOverlord(p);
    return;
  }
  const year = s.year;
  const living = polities.filter((p) => p.deathYear === null);

  const peopleOf = farmersPer(ctx);

  // Levies.
  const own = new Float64Array(polities.length + 1);
  for (const p of living) own[p.id] = p.power;
  for (const p of living) {
    if (!p.overlord) continue;
    const levy = config.vassalLevy * own[p.id];
    p.power -= levy;
    polities[p.overlord - 1].power += levy;
  }

  if (Math.round(year / config.fieldInterval) % DECIDE_EVERY !== 0) return;
  const dt = DECIDE_EVERY * config.fieldInterval;

  // Accessions: every ruler has the same yearly chance of dying.
  const death = 1 - Math.exp(-dt / config.reignYears);
  for (const p of living) {
    const died = ctx.rng.next() < death;
    if (p.temper !== undefined && !died) continue;
    p.temper = normal(ctx) * config.rulerSpread;
    p.crowned = year;
  }

  // Each free king's hold on the states his army reaches.
  const seatOf = new Int32Array(owner.length);
  for (const p of living) seatOf[p.center] = p.id;
  const floor = Math.exp(-ODDS_CUTOFF * config.rulerDoubt) * Math.min(1, config.vassalLeave);
  /** Per polity: the strongest claimant's hold and id, and its present overlord's hold and administrative strength over pride */
  const best = new Float64Array(polities.length + 1);
  const bestId = new Int32Array(polities.length + 1);
  const hold = new Float64Array(polities.length + 1);
  const govern = new Float64Array(polities.length + 1);
  const pride = new Float64Array(polities.length + 1);
  /** The hold at which a vassal's leaving is even odds */
  const leaveAt = (v: Polity): number => config.vassalLeave + (1 - config.vassalLeave) * v.foreign!;
  for (const k of living) {
    if (k.overlord || k.power <= 0) continue;
    // Whom he could hold if they were next door; the search needs to go no further than the weakest of them.
    let left = 0;
    let most = 0;
    for (const v of living) {
      pride[v.id] = 0;
      if (v.id === k.id || own[v.id] <= 0) continue;
      const wall = config.cities && config.walls ? config.wallStrength * walls[v.center] : 0;
      const foreign = Math.min(1, cultureDistance(culture, k.center, v.center) / config.cultureFrontierDist);
      if (v.overlord === k.id) v.foreign = foreign;
      const b = config.submitRatio * own[v.id] * (1 + wall) * (1 + config.vassalCulture * foreign);
      const reach = (k.power * Math.exp(k.temper! - v.temper!)) / (b * floor);
      if (reach < 1) continue;
      pride[v.id] = b;
      left++;
      most = Math.max(most, reach);
    }
    if (!left) continue;
    const lambda = polityReachKm(ctx, config, k) / COST_UNIT_KM;
    const army = lambda * armyReachOf(ctx, config, k);
    costSearch(ctx, k.id, [k.center], army * Math.min(CAMPAIGN_CUTOFF, Math.log(most)), (u, d) => {
      const v = seatOf[u];
      if (!v || !(pride[v] > 0)) return;
      const h = (k.power * Math.exp(k.temper! - polities[v - 1].temper! - d / army)) / pride[v];
      if (polities[v - 1].overlord === k.id) {
        hold[v] = h;
        govern[v] = (k.power * Math.exp(-d / lambda)) / pride[v];
      } else if (h > best[v]) {
        best[v] = h;
        bestId[v] = k.id;
      }
      return --left === 0;
    });
  }

  // Annexing takes a governor for each of the vassal's cities.
  const held = (config.annexCap && config.cities) || governed(config) ? citiesHeld(ctx) : null;
  const order = living.slice().sort((a, b) => b.power - a.power || a.id - b.id);
  const decide = 1 - Math.exp(-dt / DECISION_YEARS);
  /** The chance this pass of the choice that hold `h` over the even-odds point speaks for. */
  const chance = (h: number): number => (h <= 0 ? 0 : decide / (1 + h ** (-1 / config.rulerDoubt)));
  for (const v of order) {
    const roll = ctx.rng.next(); // one per state and pass, whatever it decides
    if (v.overlord && polities[v.overlord - 1].overlord) free(ctx, v, "fell", log, peopleOf); // its overlord submitted this pass
    // A claimant who submitted this pass can't be an overlord.
    const k = bestId[v.id] && !polities[bestId[v.id] - 1].overlord ? bestId[v.id] : 0;
    if (!v.overlord) {
      if (k && roll < chance(best[v.id])) submit(v, k, 0, best[v.id]);
      continue;
    }
    const h = (v.hold = hold[v.id]);
    const change = k && best[v.id] > (1 + config.hysteresis) * h ? chance(best[v.id]) : 0;
    const leave = h > 0 ? chance(leaveAt(v) / h) : decide;
    if (roll < change) submit(v, k, v.overlord, best[v.id]);
    else if (roll < change + (1 - change) * leave) { // the rest of the roll: a suitor doesn't make a vassal less likely to break free
      v.rebellions = (v.rebellions ?? 0) + 1;
      free(ctx, v, "broke", log, peopleOf);
    } else if (govern[v.id] >= 1 && year - v.vassalSince! >= config.annexYears / (1 + (v.rebellions ?? 0))) annex(v, polities[v.overlord - 1], govern[v.id]);
  }
  // A weaker overlord with a feared king may have submitted after his vassals chose: no vassals of vassals.
  for (const v of living) if (v.overlord && polities[v.overlord - 1].overlord) free(ctx, v, "fell", log, peopleOf);

  function submit(v: Polity, to: number, from: number, h: number): void {
    const foreign = Math.min(1, cultureDistance(culture, polities[to - 1].center, v.center) / config.cultureFrontierDist);
    log.emit({ year, type: "submitted", polity: v.id, to, from, center: v.center, people: peopleOf(v.id), foreign });
    v.overlord = to;
    v.vassalSince = year;
    v.hold = h;
    v.foreign = foreign;
  }

  /** v becomes provinces of k, if they border. Not a loss: no sack, no insecurity (this runs before ownerAtField is set). */
  function annex(v: Polity, k: Polity, g: number): void {
    const { neighbors } = ctx.grid;
    const cells: number[] = [];
    let borders = false;
    for (let i = 0; i < owner.length; i++) {
      if (owner[i] !== v.id) continue;
      cells.push(i);
      for (let d = 0; d < 6 && !borders; d++) {
        const j = neighbors[i * 6 + d];
        if (j >= 0 && owner[j] === k.id) borders = true;
      }
    }
    if (!borders) return;
    if (held) {
      if (held[k.id] + held[v.id] > governLimit(ctx, config, k)) return;
      held[k.id] += held[v.id];
    }
    for (const i of cells) {
      owner[i] = k.id;
      recordChange(s.change, i, year, ChangeKind.Annexed, v.id, g, 1);
    }
    k.power += v.power;
    v.power = 0;
    v.deathYear = year;
    clearOverlord(v);
    log.emit({ year, type: "absorbed", polity: v.id, by: k.id, center: v.center, annexed: true });
  }
}

/** After deaths are settled in a field pass (settlePolities): the dead owe nobody, and the vassals of a dead overlord, or of one who submitted this pass (governors.ts), are free. */
export function settleVassals(ctx: SimContext, config: SimConfig, log: EventLog): void {
  if (!config.vassals) return;
  const { polities } = ctx.state;
  const peopleOf = farmersPer(ctx);
  for (const p of polities) {
    if (!p.overlord) continue;
    if (p.deathYear !== null) clearOverlord(p);
    else if (polities[p.overlord - 1].deathYear !== null || polities[p.overlord - 1].overlord) free(ctx, p, "fell", log, peopleOf);
  }
}

/** v is its own master again: it broke free, or its overlord fell or submitted to another. */
function free(ctx: SimContext, v: Polity, cause: "broke" | "fell", log: EventLog, peopleOf: (id: number) => number): void {
  const { year, polities } = ctx.state;
  const heir = cause === "broke" && year - polities[v.overlord! - 1].crowned! <= NEW_KING_YEARS;
  log.emit({ year, type: "freed", polity: v.id, from: v.overlord!, center: v.center, cause, people: peopleOf(v.id), since: v.vassalSince!, foreign: v.foreign!, ...(heir ? { heir: true as const } : {}) });
  clearOverlord(v);
}

/** Farmers per polity, for the events; counted when first asked for. */
function farmersPer(ctx: SimContext): (id: number) => number {
  let people: Float64Array | null = null;
  return (id) => {
    if (!people) {
      const { owner, P, polities } = ctx.state;
      people = new Float64Array(polities.length + 1);
      for (let i = 0; i < owner.length; i++) people[owner[i]] += P[i];
    }
    return people[id];
  };
}

function clearOverlord(p: Polity): void {
  delete p.overlord;
  delete p.vassalSince;
  delete p.hold;
  delete p.foreign;
}

/**
 * How many times its administrative reach k's army campaigns: from
 * armyReachFloor, with no city memory, to armyReach with full memory. A
 * march beyond home needs stores, records and officers, which only an old,
 * strong capital has built up.
 */
export function armyReachOf(ctx: SimContext, config: SimConfig, k: Polity): number {
  const floor = Math.min(config.armyReachFloor, config.armyReach);
  return floor + (config.armyReach - floor) * polityMemory(ctx, config, k);
}

/** The bloc polity k belongs to: its overlord's id, or its own if it is free. */
export function blocOf(polities: readonly Polity[], k: number): number {
  return k ? (polities[k - 1].overlord ?? k) : 0;
}

/** Per cell: the overlord's id, or the owner's own if it has none; 0 = nobody's. Undefined with peaceDulls off. */
export function blocCells(config: SimConfig, s: Pick<DynamicState, "owner" | "polities">): Int32Array | undefined {
  if (!config.peaceDulls || !config.vassals) return undefined;
  const top = Int32Array.from([0, ...s.polities.map((p) => p.overlord || p.id)]);
  return s.owner.map((k) => top[k]);
}

/** Whether k may not take o's land (0 = nobody's): peace within a bloc, except, with `feuds`, between two vassals of one overlord. */
export function atPeace(polities: readonly Polity[], k: number, o: number, feuds: boolean): boolean {
  if (!o || blocOf(polities, k) !== blocOf(polities, o)) return false;
  return !(feuds && k !== o && polities[k - 1].overlord && polities[o - 1].overlord);
}

/** A standard normal draw (Box-Muller, two numbers from the sim's Rng). */
function normal(ctx: SimContext): number {
  const u = 1 - ctx.rng.next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * ctx.rng.next());
}

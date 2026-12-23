import { describe, expect, it } from "vitest";
import { defaultConfig, type SimConfig } from "../config";
import { EventLog } from "../events";
import { createContext, init } from "../index";
import type { Polity } from "../state";
import { makeTestMap } from "../testMap";
import { asabiyya } from "./asabiyya";
import { cultureDistance } from "./culture";
import { armyReachOf, settleVassals, vassals } from "./vassals";

/** Two states 6 cells apart in one row, k (id 1) with `power` against v (id 2) with 10; `foreign` = how foreign they are to each other. */
function pair(power: number, foreign: number, change: Partial<SimConfig> = {}, seed = 1) {
  // Every king alike and sure of his judgement, unless a test says otherwise.
  const config: SimConfig = { ...defaultConfig, vassals: true, cities: false, cityMemory: false, rulerSpread: 0, rulerDoubt: 0.02, ...change };
  const ctx = createContext(makeTestMap(32, 24), config, seed);
  const s = ctx.state;
  const row = 12 * 32;
  const [a, b] = [row + 10, row + 16];
  s.owner[a] = 1;
  s.owner[b] = 2;
  for (const c of s.culture) c.fill(0);
  s.culture[0][b] = foreign * config.cultureFrontierDist;
  const log = new EventLog();
  const polity = (id: number, center: number): Polity => ({ id, center, birthYear: 0, parentId: 0, deathYear: null, power: 0 });
  s.polities.push(polity(1, a), polity(2, b));
  s.nextPolityId = 3;
  /** `n` rounds of decisions with these powers; long enough (20) for anyone who has made up his mind to act. */
  const rounds = (n: number, p = power) => {
    for (let i = 0; i < n; i++) {
      s.year += 2 * config.fieldInterval;
      s.polities[0].power = p;
      s.polities[1].power = 10;
      vassals(ctx, config, log);
    }
  };
  return { ctx, s, log, rounds, config, k: s.polities[0], v: s.polities[1] };
}

describe("overlords and vassals", () => {
  /** k's power at which its army is as strong as v at v's gates: found, not assumed, so map costs can change. */
  const even = (() => {
    const { rounds, v } = pair(1e6, 0, { armyReach: 10 });
    rounds(20);
    return 1e6 / v.hold!;
  })();
  const near = { armyReach: 10 };

  it("an outmatched king submits, one who can hold his own does not", () => {
    const strong = pair(1.5 * even, 0, near);
    strong.rounds(20);
    expect(strong.v.overlord).toBe(1);
    expect(strong.log.events.map((e) => e.type)).toEqual(["submitted"]);
    const weak = pair(0.7 * even, 0, near);
    weak.rounds(20);
    expect(weak.v.overlord).toBeUndefined();
  });

  it("the same strength wins kin but not foreigners", () => {
    const foreign = pair(1.5 * even, 1, near);
    foreign.rounds(20);
    expect(foreign.v.overlord).toBeUndefined();
    const stronger = pair(2.5 * even, 1, near);
    stronger.rounds(20);
    expect(stronger.v.overlord).toBe(1);
  });

  it("in a downturn foreigners go first and kin hold on", () => {
    for (const [foreign, stays] of [[0, true], [1, false]] as const) {
      const w = pair(3 * even * (1 + foreign), foreign, near);
      w.rounds(20);
      expect(w.v.overlord).toBe(1);
      w.rounds(20, 0.8 * even * (1 + foreign)); // the same fall for both: to 0.8 of what wins a submission
      expect(w.v.overlord === 1).toBe(stays);
    }
  });

  it("tempers and doubt make it a matter of the man: some give in and some don't", () => {
    let submitted = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const w = pair(0.9 * even, 0, { ...near, rulerSpread: 0.4, rulerDoubt: 0.25 }, seed);
      w.rounds(2);
      if (w.v.overlord) submitted++;
    }
    expect(submitted).toBeGreaterThan(5);
    expect(submitted).toBeLessThan(35);
  });

  it("the levy moves power, it doesn't make any", () => {
    const w = pair(3 * even, 0, near);
    w.rounds(20);
    expect(w.v.power).toBeCloseTo(10 * (1 - w.config.vassalLevy), 6);
    expect(w.k.power + w.v.power).toBeCloseTo(3 * even + 10, 6);
  });

  it("a fallen overlord's vassals are free", () => {
    const w = pair(3 * even, 0, near);
    w.rounds(20);
    w.k.deathYear = w.s.year;
    settleVassals(w.ctx, w.config, w.log);
    expect(w.v.overlord).toBeUndefined();
    expect(w.log.events.at(-1)).toMatchObject({ type: "freed", polity: 2, from: 1, cause: "fell" });
  });

  it("army reach grows from its floor to its full value with the capital's memory", () => {
    const w = pair(100, 0, { cities: true, cityMemory: true, armyReach: 6, armyReachFloor: 1, memorySpillKm: 0 });
    const at = (memory: number, change: Partial<SimConfig> = {}) => {
      w.s.cities[0].memory = memory;
      return armyReachOf(w.ctx, { ...w.config, ...change }, w.k);
    };
    w.s.cities.push({ id: 1, cell: w.k.center, foundedYear: 0, abandonedYear: null } as (typeof w.s.cities)[number]);
    w.s.cityAt[w.k.center] = 1;
    expect(at(0)).toBe(1);
    expect(at(0.5)).toBe(3.5);
    expect(at(1)).toBe(6);
    expect(at(0, { armyReachFloor: 6 })).toBe(6);
    expect(at(0, { armyReachFloor: 9 })).toBe(6); // a floor above the full reach is no growth, not a shrinking reach
    expect(at(0, { cityMemory: false })).toBe(6);
  });

  describe("in a running sim", () => {
    const map = makeTestMap(48, 36, 7);
    const run = (change: Partial<SimConfig> = {}) => init(map, { vassals: true, ...change }, 5);

    it.each([false, true])("no vassals of vassals or of the dead, and no war within a bloc but between vassals who may feud (%s)", (vassalFeuds) => {
      const sim = run({ vassalFeuds });
      let seen = 0;
      for (let y = 0; y < 600; y += 5) {
        const before = sim.state.owner.slice();
        const lord = new Map(sim.state.polities.map((p) => [p.id, p.overlord ?? p.id]));
        sim.step(5);
        const { polities, change, owner } = sim.state;
        for (const p of polities) {
          if (!p.overlord) continue;
          seen++;
          expect(p.deathYear).toBeNull();
          expect(polities[p.overlord - 1].overlord).toBeUndefined();
        }
        const now = new Map(polities.map((p) => [p.id, p.overlord ?? p.id]));
        for (let i = 0; i < owner.length; i++) {
          if (change.year[i] !== sim.year || change.kind[i] !== 2) continue; // conquered in this pass
          const [from, to] = [before[i], owner[i]];
          const both = lord.get(from) !== from && lord.get(to) !== to; // two vassals
          if (vassalFeuds && both) continue;
          if (lord.get(from) === lord.get(to)) expect(now.get(from)).not.toBe(now.get(to));
        }
      }
      expect(seen).toBeGreaterThan(0);
    });

    it("replays exactly from a snapshot, and everyone is free once it is switched off", () => {
      const sim = run();
      sim.step(300);
      const snap = sim.snapshot();
      sim.step(100);
      const end = sim.snapshot();
      sim.restore(snap);
      sim.step(100);
      expect(sim.snapshot()).toEqual(end);
      sim.setConfig({ vassals: false });
      sim.step(5);
      expect(sim.state.polities.some((p) => p.overlord)).toBe(false);
    });
  });
});

describe("vassals go soft (peaceDulls)", () => {
  /** Cohesion of k's (id 1) and v's (id 2) border cells after a century side by side, of different peoples, v under `overlord`. */
  const century = (overlord: number, peaceDulls: boolean) => {
    const { ctx, s, config } = pair(10, 1, { peaceDulls, pastoralists: false, offmapSteppe: false, cultureFrontier: true });
    const at = s.owner.indexOf(1);
    // k's one cell lies inside v's land, so the border between them is the only one.
    s.owner.fill(2);
    s.owner[at] = 1;
    for (const c of s.culture) c.fill(0);
    s.culture[0].fill(config.cultureFrontierDist);
    s.culture[0][at] = 0;
    expect(cultureDistance(s.culture, at, at + 1)).toBeGreaterThan(0);
    s.polities[1].overlord = overlord || undefined;
    s.A.fill(0.3);
    for (let y = 0; y < 100; y++) asabiyya(ctx, config);
    return [s.A[at], s.A[at + 1]];
  };

  it("a vassal's cohesion fades beside its overlord; the overlord's doesn't", () => {
    const [k, v] = century(1, true);
    expect(v).toBeLessThan(0.3);
    expect(k).toBeGreaterThan(0.3);
  });

  it("changes nothing between free states, nor when off", () => {
    expect(century(0, true)).toEqual(century(0, false));
    expect(century(1, false)).toEqual(century(0, false));
    expect(century(0, true)[1]).toBeGreaterThan(0.3);
  });
});

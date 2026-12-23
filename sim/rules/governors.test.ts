import { describe, expect, it } from "vitest";
import { defaultConfig, type SimConfig } from "../config";
import { EventLog } from "../events";
import { createContext, init } from "../index";
import type { Polity } from "../state";
import { makeTestMap } from "../testMap";
import { allegiance } from "./allegiance";
import { citiesHeld, governLimit, overstretched } from "./governors";
import { atPeace, settleVassals, vassals } from "./vassals";

const W = 32;
const at = (row: number, col: number) => row * W + col;

/** State 1 with a capital of know-how G and `towns` more cities, next to state 2 (capital, one more city) and a free town. */
function world(G: number, change: Partial<SimConfig> = {}) {
  const config: SimConfig = { ...defaultConfig, governors: true, governCities: 20, memorySpillKm: 0, ...change };
  const ctx = createContext(makeTestMap(W, 24), config, 1);
  const s = ctx.state;
  const log = new EventLog();
  const polity = (id: number, center: number): Polity => ({ id, center, birthYear: 0, parentId: 0, deathYear: null, power: 10 });
  const city = (cell: number, holder: number, memory = 0) => {
    s.cities.push({ id: s.cities.length + 1, cell, foundedYear: 0, foundedBy: holder, holder, tribute: 0, abandonedYear: null, memory });
    s.cityAt[cell] = s.cities.length;
    s.owner[cell] = holder;
    s.urban[cell] = 2000;
  };
  const [cap, prov, rival, other, free] = [at(12, 8), at(12, 10), at(12, 16), at(12, 18), at(16, 12)];
  s.polities.push(polity(1, cap), polity(2, rival));
  s.nextPolityId = 3;
  city(cap, 1, G);
  city(prov, 1);
  city(rival, 2);
  city(other, 2);
  city(free, 0);
  // Each city has a village next door.
  for (const c of s.cities) {
    s.owner[c.cell + 1] = c.holder;
    s.catchment[c.cell] = s.catchment[c.cell + 1] = c.id;
  }
  s.year = 100;
  s.proj.fill(5);
  /** State 1 beats whoever holds `cell`. */
  const beat = (cell: number) => {
    ctx.scratch.bestK[cell] = 1;
    ctx.scratch.bestPi[cell] = 1e9;
    allegiance(ctx, config, log);
    ctx.scratch.bestK.fill(0);
    ctx.scratch.bestPi.fill(0);
  };
  return { ctx, s, log, config, beat, cap, prov, rival, other, free };
}

describe("governors take know-how (docs/birth-of-cities-design.md)", () => {
  it("the cities a state can govern grow with its capital's know-how", () => {
    const limit = (G: number) => {
      const w = world(G);
      return governLimit(w.ctx, w.config, w.s.polities[0]);
    };
    expect([0, 0.3, 0.5, 1].map(limit)).toEqual([1, 2, 6, 21]);
  });

  it("with room a beaten city is taken; without, it keeps a king and pays tribute", () => {
    const able = world(1);
    able.beat(able.other);
    expect(able.s.owner[able.other]).toBe(1);
    expect(able.log.events.some((e) => e.type === "sacked")).toBe(true);

    const w = world(0.2); // governs one city and has two already
    w.beat(w.other);
    const k = w.s.owner[w.other];
    expect(k).toBe(3);
    expect(w.s.polities[2]).toMatchObject({ center: w.other, overlord: 1, parentId: 2 });
    expect(w.s.owner[w.other + 1]).toBe(3); // with its village
    expect(w.s.owner[w.rival]).toBe(2);
    expect(w.log.events.map((e) => e.type)).toEqual(["split", "submitted"]); // and no sack
    expect(w.s.urban[w.other]).toBe(2000);
  });

  it("the annexing cap never holds back conquest", () => {
    const w = world(0.2, { governors: false, annexCap: true });
    w.beat(w.other);
    expect(w.s.owner[w.other]).toBe(1);
  });

  it("land goes with its city: no governor, no villages, and a free town bows only when beaten at its gates", () => {
    const w = world(0.2);
    w.beat(w.other + 1); // a village of the rival's city
    expect(w.s.owner[w.other + 1]).toBe(2);
    expect(w.log.events).toEqual([]);
    // The town's own power at the village is a hundredth of that at home, so 1e9 there is 1e7 at the gates.
    w.s.townHold = new Float32Array(w.s.owner.length);
    w.s.townHold[w.free] = 1e8;
    w.s.townHold[w.free + 1] = 1e6;
    w.config.towns = true;
    w.beat(w.free + 1);
    expect(w.s.owner[w.free + 1]).toBe(0);
    w.s.townHold[w.free] = 1e4;
    w.s.townHold[w.free + 1] = 1e2;
    w.beat(w.free + 1);
    expect(w.s.owner[w.free + 1]).toBe(3);
    expect(w.s.polities[2]).toMatchObject({ center: w.free, overlord: 1 });
    const able = world(1);
    able.beat(able.other + 1);
    expect(able.s.owner[able.other + 1]).toBe(1);
  });

  it("a beaten capital bows with its whole state, and its own vassals go free", () => {
    const w = world(0.2);
    w.beat(w.free); // a town nobody rules gets its first king that way
    expect(w.s.polities[2]).toMatchObject({ center: w.free, overlord: 1, parentId: 0 });
    w.s.polities[2].overlord = 2;
    w.beat(w.rival);
    expect(w.s.owner[w.rival]).toBe(2);
    expect(w.s.owner[w.other]).toBe(2);
    expect(w.s.polities[1].overlord).toBe(1);
    settleVassals(w.ctx, w.config, w.log);
    expect(w.s.polities[2].overlord).toBeUndefined();
  });

  it("a vassal's victim goes to his overlord: no vassals of vassals", () => {
    const w = world(0.2);
    w.s.polities[0].overlord = 2;
    w.s.polities[0].vassalSince = 0;
    w.beat(w.free);
    expect(w.s.polities[2].overlord).toBe(2);
  });

  it("a state that can't govern all its cities loses the weakest held, never the capital; one that can keeps them", () => {
    const w = world(0);
    w.s.proj[w.cap] = 0;
    for (let i = 0; i < 100; i++) overstretched(w.ctx, w.config, w.log);
    expect(citiesHeld(w.ctx)[1]).toBe(1);
    expect(w.s.owner[w.cap]).toBe(1);
    const king = w.s.polities[w.s.owner[w.prov] - 1];
    expect(king).toMatchObject({ center: w.prov, overlord: 1 });
    const able = world(1);
    for (let i = 0; i < 100; i++) overstretched(able.ctx, able.config, able.log);
    expect(citiesHeld(able.ctx)[1]).toBe(2);
  });

  it("a vassal is annexed only when there is room for its cities", () => {
    const cap = { governors: false, annexCap: true };
    const neither = { governors: false, annexCap: false };
    for (const [G, dies, change] of [[0.2, false, {}], [1, true, {}], [0.2, false, cap], [1, true, cap], [0.2, true, neither]] as const) {
      const w = world(G, { rulerSpread: 0, rulerDoubt: 0.02, annexYears: 5, ...change });
      const v = w.s.polities[1];
      Object.assign(v, { overlord: 1, vassalSince: 0, foreign: 0 });
      for (const c of w.s.culture) c.fill(0);
      for (let col = 8; col < 18; col++) if (!w.s.owner[at(12, col)]) w.s.owner[at(12, col)] = 1; // they border
      w.s.polities[0].power = 1e12;
      w.s.polities[1].power = 10;
      vassals(w.ctx, w.config, w.log);
      expect(v.deathYear !== null).toBe(dies);
    }
  });

  it("fellow vassals may feud; an overlord and his vassal never fight", () => {
    const p = (id: number, overlord?: number): Polity => ({ id, center: 0, birthYear: 0, parentId: 0, deathYear: null, power: 0, ...(overlord ? { overlord } : {}) });
    const all = [p(1), p(2, 1), p(3, 1), p(4)];
    const peace = (k: number, o: number) => [atPeace(all, k, o, false), atPeace(all, k, o, true)];
    expect(peace(2, 3)).toEqual([true, false]);
    expect(peace(1, 2)).toEqual([true, true]);
    expect(peace(2, 1)).toEqual([true, true]);
    expect(peace(2, 2)).toEqual([true, true]);
    expect(peace(4, 2)).toEqual([false, false]);
    expect(peace(1, 0)).toEqual([false, false]);
  });

  it("replays from a snapshot, and needs vassals", () => {
    const run = (c: Partial<SimConfig>) => init(makeTestMap(W, 24), { governors: true, towns: true, initialPopFraction: 0.5, townShare: 1, townRate: 0.01, townLimit: 100, kingRate: 0.005, foundingThreshold: 10, ...c }, 5);
    const sim = run({});
    sim.step(150);
    const plain = run({ governors: false });
    plain.step(300);
    const snap = sim.snapshot();
    sim.step(150);
    const end = sim.snapshot();
    sim.restore(snap);
    sim.step(150);
    expect(sim.snapshot()).toEqual(end);
    expect(sim.snapshot()).not.toEqual(plain.snapshot()); // the rule was at work
    const [a, b] = [run({ vassals: false }), run({ vassals: false, governors: false })];
    a.step(200);
    b.step(200);
    expect(a.snapshot()).toEqual(b.snapshot());
  });
});

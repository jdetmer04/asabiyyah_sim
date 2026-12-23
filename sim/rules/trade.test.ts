import { describe, expect, it } from "vitest";
import { TRADE_DISTANCE_POWER, TRADE_LOCAL_KM, TRADE_OPEN_SEA, TRADE_SEA } from "../constants";
import { defaultConfig, type SimConfig } from "../config";
import { createContext, init } from "../index";
import type { WorldMap } from "../map";
import type { SimContext } from "../state";
import { FOUNDED_BY_KINGS, makeTestMap } from "../testMap";
import { addEarnings, buildTradeNet, collectTolls, inSight, sourceBlocks, trade } from "./trade";

const W = 60;
const H = 30;
const at = (x: number, y: number) => y * W + x;

/** Flat dry land without rivers; `sea` cells are water. */
function flat(sea: (x: number, y: number) => boolean = () => false): WorldMap {
  const map = makeTestMap(W, H);
  map.slope.fill(0);
  map.riverFlow.fill(0);
  map.vertexFlow.fill(0);
  map.vertexDown.fill(-1);
  for (let i = 0; i < map.land.length; i++) map.land[i] = sea(i % W, Math.floor(i / W)) ? 0 : 1;
  map.ore = new Float32Array(map.land.length);
  map.forest = new Float32Array(map.land.length);
  return map;
}

function world(map: WorldMap, cities: [cell: number, tribute: number][]): SimContext {
  const ctx = createContext(map, { ...defaultConfig }, 1);
  cities.forEach(([cell, tribute], k) => {
    ctx.state.cities.push({ id: k + 1, cell, foundedYear: 0, foundedBy: 0, holder: 0, tribute, abandonedYear: null });
    ctx.state.cityAt[cell] = k + 1;
  });
  return ctx;
}

const run = (ctx: SimContext, change: Partial<SimConfig> = {}) => trade(ctx, { ...defaultConfig, tolls: false, ...change });

describe("trade routes (docs/trade-design.md, step 1)", () => {
  it("needs something to buy", () => {
    const t = run(world(flat(), [[at(10, 10), 1000]]));
    expect(t.lines.length).toBe(0);
    expect(t.cities[0]).toEqual({ city: 1, buys: [], passing: 0, toll: 0 });
  });

  it("each city spends its share, half on each good, and all of it arrives", () => {
    const map = flat();
    map.ore![at(5, 15)] = 1;
    map.forest![at(55, 15)] = 1;
    const t = run(world(map, [[at(20, 15), 1000], [at(40, 15), 3000]]));
    for (const [k, tribute] of [[0, 1000], [1, 3000]]) {
      expect(t.cities[k].buys.map((b) => b.good)).toEqual(["metal", "timber"]);
      for (const b of t.cities[k].buys) expect(b.value).toBeCloseTo((defaultConfig.tradeShare * tribute) / 2);
    }
    // All metal leaves the one mine; the far city's passes the near one, and the near one's timber passes the far one.
    expect(t.flow[at(5, 15)]).toBeCloseTo((defaultConfig.tradeShare * 4000) / 2);
    expect(t.cities[0].passing).toBeCloseTo((defaultConfig.tradeShare * 3000) / 2);
    expect(t.cities[1].passing).toBeCloseTo((defaultConfig.tradeShare * 1000) / 2);
  });

  it("splits purchases by distance to the measured power", () => {
    const map = flat();
    map.ore![at(5, 15)] = map.ore![at(55, 15)] = 1;
    const ctx = world(map, [[at(20, 15), 1000]]);
    const t = run(ctx);
    const km = (x: number) => Math.abs(x - 20) * map.hexKm + TRADE_LOCAL_KM;
    expect(t.flow[at(5, 15)] / t.flow[at(55, 15)]).toBeCloseTo((km(55) / km(5)) ** TRADE_DISTANCE_POWER, 3);
  });

  it("goes by sea where it can, within sight of land", () => {
    // Land above, sea below: far along the shore, the ship beats the donkey, and hugs the coast.
    const map = flat((_, y) => y >= 8);
    map.ore![at(3, 7)] = 1;
    const ctx = world(map, [[at(57, 7), 1000]]);
    const near = inSight(ctx);
    expect(near[at(30, 8)]).toBe(1);
    expect(near[at(30, 20)]).toBe(0);
    const t = run(ctx);
    let sea = 0;
    for (let i = 0; i < t.flow.length; i++) {
      if (map.land[i] || !t.flow[i]) continue;
      sea++;
      expect(near[i]).toBe(1);
    }
    expect(sea).toBeGreaterThan(40);
    expect(t.cities[0].buys[0].km).toBeLessThan(54 * map.hexKm * 0.5);
    expect(TRADE_SEA).toBeLessThan(TRADE_OPEN_SEA);
  });

  it("reaches islands", () => {
    const map = flat((x) => x > 15 && x < 45);
    map.ore![at(5, 15)] = 1;
    expect(run(world(map, [[at(50, 15), 1000]])).cities[0].buys[0].km).toBeGreaterThan(0);
  });

  it("groups sources into blocks that keep their weight", () => {
    const map = flat();
    for (const x of [2, 4, 6, 40, 41]) map.ore![at(x, 5)] = 1;
    const ctx = world(map, []);
    const b = sourceBlocks(ctx, map.ore);
    expect(b.map((x) => x.weight).sort()).toEqual([2, 3]);
    for (const x of b) expect(map.ore![x.cell]).toBe(1);
    expect(buildTradeNet(ctx).sources.length).toBe(2);
  });

  it("changes nothing in the history", () => {
    const play = (look: boolean) => {
      const map = makeTestMap(32, 24);
      map.ore = Float32Array.from(map.land, (l, i) => (l && i % 97 === 0 ? 1 : 0));
      const sim = init(map, { tolls: false }, 3);
      for (let k = 0; k < 20; k++) {
        sim.step(10);
        if (look) sim.trade();
      }
      return sim.snapshot();
    };
    expect(play(true)).toEqual(play(false));
  });
});

describe("tolls (docs/trade-design.md, step 2)", () => {
  const TOLL = { tolls: true, tollShare: 0.1 };
  /** A mine far west, a buyer far east, and a poor town on the road between them. */
  const road = () => {
    const map = flat();
    map.ore![at(5, 15)] = 1;
    return world(map, [[at(55, 15), 10_000], [at(30, 15), 1e-6]]);
  };

  it("the town on the way keeps its cut, the mine earns the rest, and no food is made", () => {
    const t = run(road(), TOLL);
    const spent = (defaultConfig.tradeShare * 10_000) / 2; // no forest: only metal is bought
    expect(t.cities[1].toll).toBeCloseTo(0.1 * spent, 3);
    expect(t.toll[at(30, 15)]).toBeCloseTo(0.1 * spent, 3);
    expect(t.cities[0].toll).toBe(0); // nobody pays at his own gate
    const earned = t.earned.reduce((a, b) => a + b, 0);
    expect(earned + t.cities[1].toll).toBeCloseTo(spent, 2);
    expect(t.earned[at(5, 15)]).toBeCloseTo(earned, 2);
  });

  it("shows what a new town beside the road would take, but not in another's gates or off the road", () => {
    const t = run(road(), TOLL);
    expect(t.toll[at(18, 15)]).toBeGreaterThan(0);
    expect(t.toll[at(31, 15)]).toBe(0);
    expect(t.toll[at(18, 25)]).toBe(0);
  });

  it("a gate on the shore tolls the ships that pass", () => {
    const map = flat((_, y) => y >= 8);
    map.ore![at(3, 7)] = 1;
    const t = run(world(map, [[at(57, 7), 10_000], [at(30, 7), 1e-6]]), TOLL);
    expect(t.cities[1].toll).toBeGreaterThan(0);
  });

  it("reach a ruled city through its surplus, and a free town whole", () => {
    const ctx = road();
    const s = ctx.state;
    collectTolls(ctx, { ...defaultConfig, ...TOLL });
    const town = at(30, 15);
    s.S.fill(0);
    addEarnings(ctx);
    expect(s.S[town]).toBe(0); // free: towns.ts gives it the toll
    s.owner[town] = 1;
    addEarnings(ctx);
    expect(s.S[town]).toBeCloseTo(s.toll![town]);
  });

  it("replays exactly from a snapshot, between two updates", () => {
    const map = makeTestMap(48, 36);
    map.ore = Float32Array.from(map.land, (l, i) => (l && i % 131 === 0 ? 1 : 0));
    const start = () => init(map, { ...FOUNDED_BY_KINGS, ...TOLL }, 3);
    const a = start();
    a.step(410);
    const mid = a.snapshot();
    a.step(120);
    expect(mid.earned!.some((v) => v > 0)).toBe(true);
    const b = start();
    b.step(450);
    b.restore(mid);
    b.step(120);
    expect(b.snapshot()).toEqual(a.snapshot());
  });
});

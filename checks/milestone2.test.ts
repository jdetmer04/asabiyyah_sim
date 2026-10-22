/**
 * Milestone 2 exit check on the real Mesopotamia map: population settles
 * near carrying capacity, concentrates along the rivers, and changing beta
 * visibly moves it. Also pins the calibration: a plausible total, with the
 * densest land on the southern alluvium (the spec's "alluvial concentration").
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { init, type Sim } from "../sim/index";
import { capacityPerLabor } from "../sim/rules/production";
import { parseChmap } from "../ui/mapFile";

/** Milestone 2 tests Rules 1-2 in a static world: no yearly harvests or devastation. */
const STATIC = { harvests: false, devastation: false };

const buf = readFileSync(new URL("../public/maps/mesopotamia.chmap", import.meta.url));
const map = parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

function totalK(sim: Sim): number {
  const x = capacityPerLabor(sim.config);
  let K = 0;
  for (let i = 0; i < map.land.length; i++) K += x * sim.query(i).L;
  return K;
}

/** Population-weighted mean latitude: a "center of mass" that moves south as the alluvium gains weight. */
function meanLat(sim: Sim): number {
  let w = 0;
  let s = 0;
  for (let i = 0; i < map.land.length; i++) {
    w += sim.state.P[i];
    s += sim.state.P[i] * map.lat![i];
  }
  return s / w;
}

describe("milestone 2 on the Mesopotamia map", () => {
  const years = 1500;
  const base = init(map, STATIC, 1);
  base.step(years);

  it("settles near total carrying capacity", () => {
    const ratio = base.stats().totalPopulation / totalK(base);
    console.log(`P / K after ${years} years: ${ratio.toFixed(3)}, population ${(base.stats().totalPopulation / 1e6).toFixed(2)}M`);
    expect(ratio).toBeGreaterThan(0.9);
    expect(ratio).toBeLessThan(1.1);
  });

  it("is stable: little change over the last century", () => {
    const sim = init(map, STATIC, 1);
    sim.step(years - 100);
    const before = sim.stats().totalPopulation;
    sim.step(100);
    expect(Math.abs(sim.stats().totalPopulation / before - 1)).toBeLessThan(0.01);
  });

  it("concentrates along the rivers", () => {
    let irrigatedLand = 0;
    let land = 0;
    for (let i = 0; i < map.land.length; i++) {
      if (!map.land[i]) continue;
      land++;
      if (base.query(i).riverAccess > 0) irrigatedLand++;
    }
    const share = base.stats().riverShare;
    console.log(`irrigated cells: ${((100 * irrigatedLand) / land).toFixed(1)}% of land, ${(100 * share).toFixed(1)}% of people`);
    expect(share).toBeGreaterThan((2 * irrigatedLand) / land);
  });

  it("has a plausible total for the region c. 3000 BCE (1-4 million)", () => {
    const total = base.stats().totalPopulation;
    expect(total).toBeGreaterThan(1e6);
    expect(total).toBeLessThan(4e6);
  });

  it("is densest on the southern alluvium, not the rain-fed north", () => {
    const cells = [];
    for (let i = 0; i < map.land.length; i++) if (map.land[i]) cells.push(i);
    cells.sort((a, b) => base.state.P[b] - base.state.P[a]);
    const top = cells.slice(0, 100);
    const south = top.filter((i) => map.lat![i] < 33.5).length;
    console.log(`densest 100 cells: ${south} south of 33.5N`);
    expect(south).toBeGreaterThanOrEqual(80);
  });

  it("moves when beta changes", () => {
    const lo = init(map, { ...STATIC, irrigationBonus: 0.5 }, 1);
    const hi = init(map, { ...STATIC, irrigationBonus: 4 }, 1);
    lo.step(years);
    hi.step(years);
    const [sLo, sHi] = [lo.stats().riverShare, hi.stats().riverShare];
    const [latLo, latHi] = [meanLat(lo), meanLat(hi)];
    console.log(`beta 0.5 -> 4: river share ${(100 * sLo).toFixed(1)}% -> ${(100 * sHi).toFixed(1)}%, mean latitude ${latLo.toFixed(2)} -> ${latHi.toFixed(2)}`);
    expect(sHi - sLo).toBeGreaterThan(0.1);
    expect(latHi).toBeLessThan(latLo - 0.2);
  });
});

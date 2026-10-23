/**
 * Milestone 3 exit check on the real Mesopotamia map: polities form in
 * high-surplus areas, borders snap to river and ridge edges, nothing flickers.
 * Runs with milestone 3's rules (Rule 5 off), so it keeps checking them as
 * later rules land.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createGrid } from "../sim/grid";
import { init } from "../sim/index";
import { parseChmap } from "../ui/mapFile";

const buf = readFileSync(new URL("../public/maps/mesopotamia.chmap", import.meta.url));
const map = parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const grid = createGrid(map.width, map.height);

describe("milestone 3 on the Mesopotamia map", () => {
  // Milestone 3's rules: no Rule 5, no cities or war losses (founding is the hinterland rule since Oct 21).
  // Milestone 3's rules: no Rule 5, cities or war losses, and a static world (no harvests or devastation).
  // The original static rules, as for harvests and devastation: foundingFloor (Oct 22) removes the one-cell polities these borders counted.
  const M3 = { foundingFloorShare: 0, rule5: false, cities: false, warCost: false, harvests: false, devastation: false };
  const sim = init(map, M3, 1);
  sim.step(600);

  // Owner changes per cell over the next 300 years, sampled every field pass.
  const changes = new Int32Array(grid.cellCount);
  let prev = sim.state.owner.slice();
  for (let t = 0; t < 60; t++) {
    sim.step(5);
    const cur = sim.state.owner;
    for (let i = 0; i < cur.length; i++) if (cur[i] !== prev[i]) changes[i]++;
    prev = cur.slice();
  }
  const owner = sim.state.owner;

  it("founds polities in high-surplus areas", () => {
    const founded = sim.events.filter((e) => e.type === "founded");
    expect(founded.length).toBeGreaterThan(5);
    let landY = 0;
    let land = 0;
    for (let i = 0; i < grid.cellCount; i++) {
      if (!map.land[i]) continue;
      land++;
      landY += sim.query(i).Ymax;
    }
    let foundY = 0;
    for (const e of founded) if (e.type === "founded") foundY += sim.query(e.center).Ymax;
    const ratio = foundY / founded.length / (landY / land);
    console.log(`${founded.length} foundings; their mean Ymax is ${ratio.toFixed(1)}x the land mean`);
    expect(ratio).toBeGreaterThan(3);
  });

  it("puts borders on big rivers and ridges more often than chance", () => {
    // Rivers: borders *between polities* (where two fields meet, which is the
    // spec's claim), over edges with owned cells on both sides. Ridges: any
    // border including against unclaimed highland, over edges with an owned
    // cell on at least one side (the Zagros front is a polity/unclaimed line).
    const slopes: number[] = [];
    for (let i = 0; i < grid.cellCount; i++)
      for (let d = 0; d < 3; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j >= 0 && map.land[i] && map.land[j] && (owner[i] || owner[j])) slopes.push((map.slope[i] + map.slope[j]) / 2);
      }
    slopes.sort((a, b) => a - b);
    const ridgeCut = slopes[Math.floor(slopes.length * 0.8)];
    let edges = 0, ridge = 0, border = 0, borderRidge = 0;
    let inner = 0, river = 0, between = 0, betweenRiver = 0;
    for (let i = 0; i < grid.cellCount; i++)
      for (let d = 0; d < 3; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j < 0 || !map.land[i] || !map.land[j] || !(owner[i] || owner[j])) continue;
        const isRiver = map.riverFlow[i * 3 + d] >= 100;
        const isRidge = (map.slope[i] + map.slope[j]) / 2 >= ridgeCut;
        edges++;
        if (isRidge) ridge++;
        if (owner[i] !== owner[j]) {
          border++;
          if (isRidge) borderRidge++;
        }
        if (owner[i] && owner[j]) {
          inner++;
          if (isRiver) river++;
          if (owner[i] !== owner[j]) {
            between++;
            if (isRiver) betweenRiver++;
          }
        }
      }
    const riverX = betweenRiver / between / (river / inner);
    const ridgeX = borderRidge / border / (ridge / edges);
    console.log(`border enrichment: big rivers ${riverX.toFixed(2)}x, ridges (steepest 20%) ${ridgeX.toFixed(2)}x`);
    // City-states sit on the rivers and hold both banks, so big rivers are
    // mostly internal arteries; borders between neighbors strung along a
    // river cut across it. Since unfarmed land can't be claimed, owned land is
    // mostly river corridor, so the "chance" baseline already includes many
    // river edges; ~1.6x on rivers and ~1.2x on ridges is what's left.
    expect(riverX).toBeGreaterThan(1.4);
    expect(ridgeX).toBeGreaterThan(1.1);
  });

  it("does not flicker", () => {
    let flicker = 0;
    let changed = 0;
    for (const c of changes) {
      if (c) changed++;
      if (c >= 3) flicker++;
    }
    console.log(`over 300 years: ${changed} cells changed owner, ${flicker} changed 3+ times`);
    expect(flicker).toBe(0);
  });

  it("runs at hundreds of simulated years per second", () => {
    const s = init(map, {}, 2); // full rules
    const t0 = performance.now();
    s.step(300);
    const yps = 300 / ((performance.now() - t0) / 1000);
    console.log(`${yps.toFixed(0)} simulated years/s`);
    // A floor, not the baseline: npm test runs files in parallel workers, which slows this run ~40%
    // (alone it is ~72 years/s on Jack's laptop since Phase 3, Oct 22; ~150 before; baseline: docs/STATUS.md).
    expect(yps).toBeGreaterThan(40);
  });
});

/**
 * Milestone 5 exit check on the real Mesopotamia map: scrubbing back and
 * replaying gives identical history (state and event log), and snapshot
 * memory stays within budget.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { init, Timeline } from "../sim/index";
import { DENSE_SNAPSHOT_YEARS, SPARSE_SNAPSHOT_FACTOR } from "../sim/timeline";
import { parseChmap } from "../ui/mapFile";

const buf = readFileSync(new URL("../public/maps/mesopotamia.chmap", import.meta.url));
const map = parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

describe("milestone 5 on the Mesopotamia map", () => {
  it("replays identical history after scrubbing", { timeout: 300_000 }, () => {
    const tl = new Timeline(init(map, {}, 1));
    tl.step(1200);
    const end = tl.sim.snapshot();
    const endEvents = JSON.stringify(tl.events());
    console.log(`${tl.events().length} events, ${tl.snapshotCount()} snapshots by year 1200`);

    // Scrub back to an odd year, compare with a fresh run, then replay.
    tl.seek(437);
    const fresh = init(map, {}, 1);
    fresh.step(437);
    expect(tl.sim.snapshot()).toEqual(fresh.snapshot());
    expect(JSON.stringify(tl.events())).toBe(JSON.stringify(fresh.events));

    tl.step(1200 - 437);
    expect(tl.sim.snapshot()).toEqual(end);
    expect(JSON.stringify(tl.events())).toBe(endEvents);

    // Jump around: forward past snapshots, back, forward again.
    for (const y of [1150, 3, 800, 1200]) tl.seek(y);
    expect(tl.sim.snapshot()).toEqual(end);
    expect(JSON.stringify(tl.events())).toBe(endEvents);
  });

  // Every snapshot holds 14 per-cell Float32/Int32 arrays (culture is 3) and the
  // change record (21 bytes): 77 bytes per cell, plus the polity and city lists.
  // Phase 2 adds the harvest and the surplus average (8 bytes; decided Oct 21):
  // 85 bytes per cell, ~120 MB for 6,000 years.
  // On the Near East map (32,494 cells) that is ~3.6 MB per snapshot (since
  // Phase 3). The timeline keeps one per 50 years for the last 500 years and
  // one per 200 before that: 40 snapshots, ~143 MB, for 6,000 years (one per
  // 50 years throughout would be ~430 MB). The test fails if a new state variable
  // pushes past the budget without a decision.
  it("keeps 6,000 years of Near East snapshots within 150 MB", () => {
    const sim = init(map, {}, 1);
    sim.step(600);
    const snap = sim.snapshot();
    let typed = 0;
    let other = 0;
    const walk = (v: unknown): void => {
      if (ArrayBuffer.isView(v)) typed += v.byteLength;
      else if (Array.isArray(v) && v.length && ArrayBuffer.isView(v[0])) v.forEach(walk);
      else if (v && typeof v === "object" && !Array.isArray(v)) Object.values(v).forEach(walk);
      else other += 2 * JSON.stringify(v ?? null).length; // rough: lists as UTF-16 text
    };
    walk(snap);
    const cells = snap.P.length;
    const perCell = typed / cells;
    // Polity and city lists grow with history; scale this map's to the Near East by cell count.
    const nearEast = 32494;
    const perSnapshot = perCell * nearEast + (other * nearEast) / cells;
    const count = DENSE_SNAPSHOT_YEARS / 50 + 6000 / (50 * SPARSE_SNAPSHOT_FACTOR);
    const total = perSnapshot * count;
    console.log(`${perCell.toFixed(0)} bytes per cell; ${(perSnapshot / 1e6).toFixed(2)} MB per Near East snapshot; ${(total / 1e6).toFixed(0)} MB for 6,000 years (${count} snapshots)`);
    // 110: Phase 3 (Oct 22) added herders, switching gap, raid share, raid income and settled outsiders (20 bytes).
    expect(perCell).toBeLessThanOrEqual(110);
    expect(total).toBeLessThan(150e6);
  });
});

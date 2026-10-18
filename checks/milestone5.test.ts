/**
 * Milestone 5 exit check on the real Mesopotamia map: scrubbing back and
 * replaying gives identical history (state and event log), and snapshot
 * memory stays within budget.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { init, Timeline } from "../sim/index";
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

  it("keeps 6,000 years of snapshots within ~30 MB", () => {
    const snap = init(map, {}, 1).snapshot();
    const bytes = snap.P.byteLength + snap.S.byteLength + snap.A.byteLength + snap.owner.byteLength + snap.proj.byteLength;
    const total = (bytes * 6000) / 50;
    console.log(`${(bytes / 1024).toFixed(0)} KB per snapshot; ${(total / 1e6).toFixed(1)} MB for 6,000 years`);
    expect(total).toBeLessThan(30e6);
  });
});

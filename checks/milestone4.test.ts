/**
 * Milestone 4 exit check on the real Mesopotamia map: at least some runs show
 * expansion followed by fragmentation. Per polity: its share of the
 * population peaks at >= 10%, then within 300 years it falls to half its peak
 * or less (or dies) while at least two successor polities split off from it.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { init } from "../sim/index";
import { parseChmap } from "../ui/mapFile";

const buf = readFileSync(new URL("../public/maps/mesopotamia.chmap", import.meta.url));
const map = parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const YEARS = 2000;

function riseAndFall(seed: number): string[] {
  const sim = init(map, {}, seed);
  const hist = new Map<number, { year: number; share: number }[]>();
  while (sim.year < YEARS) {
    sim.step(25);
    const pop = new Map<number, number>();
    let total = 0;
    for (let i = 0; i < sim.state.P.length; i++) {
      total += sim.state.P[i];
      const o = sim.state.owner[i];
      if (o) pop.set(o, (pop.get(o) ?? 0) + sim.state.P[i]);
    }
    for (const [id, p] of pop) {
      if (!hist.has(id)) hist.set(id, []);
      hist.get(id)!.push({ year: sim.year, share: p / total });
    }
  }
  const splitYears = new Map<number, number[]>();
  for (const e of sim.events) if (e.type === "split") splitYears.set(e.parent, [...(splitYears.get(e.parent) ?? []), e.year]);

  const cases: string[] = [];
  for (const [id, h] of hist) {
    const peak = h.reduce((a, b) => (b.share > a.share ? b : a));
    if (peak.share < 0.1) continue;
    const window = h.filter((pt) => pt.year > peak.year && pt.year <= peak.year + 300);
    const last = h[h.length - 1];
    const died = last.year < Math.min(peak.year + 300, YEARS);
    const fell = died || window.some((pt) => pt.share <= peak.share / 2);
    const splits = (splitYears.get(id) ?? []).filter((y) => y > peak.year && y <= peak.year + 300).length;
    if (fell && splits >= 2) cases.push(`#${id}: ${(100 * peak.share).toFixed(0)}% in year ${peak.year}, then ${splits} splits`);
  }
  return cases;
}

describe("milestone 4 on the Mesopotamia map", () => {
  it("shows expansion followed by fragmentation in most runs", { timeout: 300_000 }, () => {
    const seeds = [1, 2, 3];
    let runsWithCycle = 0;
    for (const seed of seeds) {
      const cases = riseAndFall(seed);
      console.log(`seed ${seed}: ${cases.length} rise-and-fall polities${cases.length ? ` (e.g. ${cases[0]})` : ""}`);
      if (cases.length) runsWithCycle++;
    }
    expect(runsWithCycle).toBeGreaterThanOrEqual(2);
  });
});

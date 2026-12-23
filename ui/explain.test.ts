import { describe, expect, it } from "vitest";
import { ChangeKind, init } from "../sim/index";
import { FOUNDED_BY_KINGS, makeTestMap } from "../sim/testMap";
import { explainHtml } from "./explain";

const opts = (year: number) => ({ year, hysteresis: 0.2, foodPerPerson: 1, wallStrength: 2, fmt: (v: number) => v.toFixed(1), fmtBig: (v: number) => v.toFixed(0) });

describe("explain panel", () => {
  const sim = init(makeTestMap(), FOUNDED_BY_KINGS, 3);
  sim.step(400);
  const n = sim.state.owner.length;
  const infos = Array.from({ length: n }, (_, i) => sim.query(i));

  it("records every way a cell changes hands, consistently with the rules", () => {
    const kinds = new Set(infos.filter((c) => c.change).map((c) => c.change!.kind));
    expect(kinds.has(ChangeKind.Founded)).toBe(true);
    expect(kinds.has(ChangeKind.Claimed)).toBe(true);
    for (const c of infos) {
      const ch = c.change;
      if (!ch) continue;
      expect(ch.year).toBeGreaterThan(0);
      expect(ch.year).toBeLessThanOrEqual(sim.year);
      if (ch.kind === ChangeKind.Claimed || ch.kind === ChangeKind.Founded) expect(ch.pi).toBeGreaterThan(ch.vs);
      if (ch.kind === ChangeKind.Conquered) expect(ch.pi).toBeGreaterThan(1.2 * ch.vs * (1 - 1e-6));
      // A takeover (herders.ts) also records Split, with vs = 0.
      if ((ch.kind === ChangeKind.Split && ch.vs > 0) || ch.kind === ChangeKind.Lapsed) expect(ch.pi).toBeLessThan(ch.vs);
      if (ch.kind === ChangeKind.Lapsed) expect(ch.to).toBe(0);
    }
  });

  it("splits power into surplus x cohesion x tau", () => {
    const owned = infos.find((c) => c.polity && c.polity.cells > 3)!;
    const b = owned.polity!.breakdown;
    expect(b.cohesion).toBeGreaterThan(0);
    expect(b.cohesion).toBeLessThanOrEqual(1);
    expect(b.surplus).toBeGreaterThan(0);
    const html = explainHtml(owned, opts(sim.year));
    expect(html).toContain("Power");
    expect(html).toContain("cohesion");
  });

  it("explains each kind of change in words", () => {
    for (const c of infos.filter((x) => x.land && x.change)) {
      const html = explainHtml(c, opts(sim.year));
      expect(html).toMatch(/claimed|took it|revolted|founded/);
    }
  });
});

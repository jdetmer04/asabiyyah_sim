/**
 * Headless UI smoke test: the app's overlays and explain panel on a real
 * short run. The browser pane has no WebGL, so this is what checks that every
 * overlay's values()/style() and explainHtml() run on real state and give
 * finite numbers.
 */
import { describe, expect, it } from "vitest";
import { createGrid } from "../sim/grid";
import { init } from "../sim/index";
import { computeStatics } from "../sim/statics";
import { explainHtml } from "../ui/explain";
import { fieldsOf } from "../ui/fields";
import { OVERLAY_GROUPS, overlays } from "../ui/overlays";
import { loadMap } from "../scripts/hash";
import { FOOD_PER_PERSON } from "../sim/constants";

describe("UI overlays and explain panel on the Near East map", () => {
  const map = loadMap("near_east");
  const grid = createGrid(map.width, map.height);
  const sim = init(map, {}, 3);
  sim.step(300);
  const config = sim.config;
  const statics = computeStatics(map, grid, config);
  const fields = fieldsOf(sim);
  const land = Array.from({ length: grid.cellCount }, (_, i) => i).filter((i) => map.land[i]);
  const reference = land[land.length >> 1];

  it("lists every map mode once in the picker", () => {
    const listed = OVERLAY_GROUPS.flatMap((g) => g.ids);
    expect([...listed].sort()).toEqual(overlays.map((o) => o.id).sort());
  });

  for (const o of overlays) {
    it(`overlay "${o.label}"`, () => {
      for (const f of [fields, null]) {
        const v = o.values({ map, grid, statics, fields: f, config, reference });
        expect(v.length).toBe(grid.cellCount);
        const bad = land.filter((i) => !Number.isFinite(v[i]));
        expect(bad.length, `non-finite values on land cells, e.g. ${bad[0]}`).toBe(0);
        const st = o.style(v, map);
        expect(Number.isFinite(st.min) && Number.isFinite(st.max)).toBe(true);
        expect(st.max).toBeGreaterThanOrEqual(st.min);
      }
    });
  }

  it("explains sea, unclaimed, owned, conquered and city cells", () => {
    const s = sim.state;
    const pick = (f: (i: number) => boolean) => land.find(f);
    const cells = [
      map.land.indexOf(0),
      pick((i) => s.owner[i] === 0 && statics.Ymax[i] > 0),
      pick((i) => statics.Ymax[i] === 0),
      pick((i) => s.owner[i] !== 0),
      ...[1, 2, 3, 4, 5].map((k) => pick((i) => s.change.kind[i] === k)),
      ...s.cities.slice(0, 5).map((c) => c.cell),
      ...s.polities.filter((p) => p.deathYear === null).slice(0, 5).map((p) => p.center),
    ].filter((i): i is number => i !== undefined && i >= 0);
    expect(cells.length).toBeGreaterThan(10);
    const fmt = (v: number) => v.toFixed(1);
    for (const cell of cells) {
      const html = explainHtml(sim.query(cell), { year: sim.year, hysteresis: config.hysteresis, foodPerPerson: FOOD_PER_PERSON, wallStrength: config.wallStrength, fmt, fmtBig: fmt });
      expect(html.length).toBeGreaterThan(0);
      expect(html, `cell ${cell}`).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});

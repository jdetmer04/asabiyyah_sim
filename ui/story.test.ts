import { describe, expect, it } from "vitest";
import { init } from "../sim/index";
import { loadMap } from "../scripts/hash";
import { cellNames } from "./names";
import { storyHtml, type StoryContext } from "./story";

describe("place panel on a Mesopotamia run", () => {
  const map = loadMap("mesopotamia");
  const sim = init(map, {}, 7);
  const cells = cellNames(map.land, sim.state.culture, 7);
  sim.step(400);
  const o: StoryContext = {
    year: sim.year,
    hexKm: map.hexKm,
    place: (c) => cells[c],
    region: () => "Testa",
    polity: (id) => `P${id}`,
    origin: (id) => `founded by P${id}`,
    title: () => "a kingdom",
    namesake: () => -1,
    kingships: () => [],
    unities: () => [],
    insecurity: 0,
    fmtBig: (v) => v.toFixed(0),
  };
  const land = Array.from({ length: map.land.length }, (_, i) => i).filter((i) => map.land[i]);

  it("reads every land cell in plain words, with no missing values", () => {
    let ruled = 0;
    for (const i of land.filter((_, k) => k % 5 === 0)) {
      const c = sim.query(i);
      const html = storyHtml(c, { ...o, insecurity: sim.state.insecurity[i] });
      expect(html, `cell ${i}`).not.toMatch(/undefined|NaN|null|Infinity/);
      expect(html).toContain(cells[i]);
      if (c.polity) {
        ruled++;
        expect(html).toContain(`Ruled by P${c.owner}`);
      }
    }
    expect(ruled).toBeGreaterThan(50);
  });

  it("names the city, its tribute and the harvest", () => {
    const city = sim.state.cities.find((c) => c.abandonedYear === null)!;
    const html = storyHtml(sim.query(city.cell), o);
    expect(html).toMatch(/city of \d+ people/);
    expect(html).toMatch(/harvest/);
    const feeder = land.find((i) => sim.state.catchment[i] === city.id && i !== city.cell)!;
    expect(storyHtml(sim.query(feeder), o)).toContain(`tribute to the city of ${cells[city.cell]}`);
  });

  it("groups regions: the lands of X and Y", () => {
    const c = sim.query(sim.state.polities.find((p) => p.deathYear === null)!.center);
    const html = storyHtml(c, { ...o, kingships: () => ["Baha", "Saam", "Mokan"], unities: () => ["Saam", "Baha"] });
    expect(html).toContain("united the lands of Saam and Baha");
    expect(html).toContain("kingship of the lands of Baha, Saam and Mokan");
    expect(html).toContain("in the land of Testa");
  });

  it("calls open water open water", () => {
    const sea = map.land.findIndex((l) => !l);
    expect(storyHtml(sim.query(sea), o)).toContain("Open water");
  });
});

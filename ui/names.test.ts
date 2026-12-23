import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createGrid } from "../sim/grid";
import { init } from "../sim/index";
import { FOUNDED_BY_KINGS, makeTestMap } from "../sim/testMap";
import { loadMap } from "../scripts/hash";
import { cellNames, phonologyWeights, PolityNames, polityOrigin, polityTitle, roman, type CityRecord } from "./names";

const argmax = (w: number[]) => w.indexOf(Math.max(...w));

describe("place names on the Near East map", () => {
  const map = loadMap("near_east");
  const grid = createGrid(map.width, map.height);
  const culture = init(map, {}, 13).state.culture.map((c) => c.slice());
  const names = cellNames(map.land, culture, 13);
  const land = Array.from({ length: grid.cellCount }, (_, i) => i).filter((i) => map.land[i]);

  it("names every land cell, uniquely, in a plain form", () => {
    const seen = new Set<string>();
    for (const i of land) {
      expect(names[i]).toMatch(/^([A-Z][a-z]+ )?[A-Z][a-z]{2,15}$/);
      seen.add(names[i]);
    }
    expect(seen.size).toBe(land.length);
    expect(names.filter((n, i) => !map.land[i] && n !== "").length).toBe(0);
    // Prefixed fallbacks ("Upper X") stay rare.
    expect(land.filter((i) => names[i].includes(" ")).length).toBeLessThan(land.length * 0.01);
  });

  it("is a pure function of seed, cell and culture", () => {
    expect(cellNames(map.land, culture, 13)).toEqual(names);
    const other = cellNames(map.land, culture, 14);
    expect(land.filter((i) => other[i] === names[i]).length).toBeLessThan(land.length * 0.01);
  });

  it("gives neighbours the same sound far more often than distant cells", () => {
    const dominant = (i: number) => argmax(phonologyWeights(culture.map((c) => c[i])));
    let same = 0;
    let pairs = 0;
    for (const i of land)
      for (let d = 0; d < 3; d++) {
        const j = grid.neighbors[i * 6 + d];
        if (j < 0 || !map.land[j]) continue;
        pairs++;
        if (dominant(i) === dominant(j)) same++;
      }
    let far = 0;
    for (let k = 0; k < land.length; k++) if (dominant(land[k]) === dominant(land[(k * 7919 + land.length / 2) % land.length | 0])) far++;
    expect(same / pairs).toBeGreaterThan(0.9);
    expect(far / land.length).toBeLessThan(0.5);
    // Every phonology is spoken somewhere.
    expect(new Set(land.map(dominant)).size).toBe(6);
  });
});

describe("polity names on a run", () => {
  const map = makeTestMap();
  const grid = createGrid(map.width, map.height);
  const sim = init(map, FOUNDED_BY_KINGS, 3);
  const cells = cellNames(map.land, sim.state.culture, 3);
  // Each polity's capital right after the year it was born (the truth the event log must reproduce).
  const centerAtBirth = new Map<number, number>();
  for (let y = 0; y < 600; y++) {
    sim.step(1);
    for (const p of sim.state.polities) if (!centerAtBirth.has(p.id)) centerAtBirth.set(p.id, p.center);
  }
  const events = sim.events;
  const cities: CityRecord[] = sim.state.cities.map((c) => ({ cell: c.cell, foundedYear: c.foundedYear }));
  const capitalOf = (id: number) => {
    const p = sim.state.polities[id - 1];
    return p && p.deathYear === null ? p.center : -1;
  };
  const names = new PolityNames(grid, cells);
  names.sync(events, cities, capitalOf);

  it("names every polity, seated where it was born", () => {
    expect(sim.state.polities.length).toBeGreaterThan(20);
    const movedAtBirth = new Set(events.filter((e) => e.type === "centerMoved" && e.year === sim.state.polities[e.polity - 1].birthYear).map((e) => (e as { polity: number }).polity));
    for (const p of sim.state.polities) {
      const n = names.get(p.id)!;
      expect(n, `polity ${p.id}`).toBeDefined();
      expect(n.birthYear).toBe(p.birthYear);
      if (!movedAtBirth.has(p.id)) expect(n.seat).toBe(centerAtBirth.get(p.id));
      expect(names.name(p.id)).not.toMatch(/#/);
      if (n.ordinal > 1) expect(polityOrigin(names, p.id)).toContain(cells[n.place]);
      expect(polityOrigin(names, p.id)).toContain(`year ${p.birthYear}`);
    }
  });

  it("counts states seated at a place in birth order", () => {
    const byPlace = new Map<number, number[]>();
    for (const p of sim.state.polities) {
      const n = names.get(p.id)!;
      byPlace.set(n.place, [...(byPlace.get(n.place) ?? []), n.ordinal]);
    }
    for (const ords of byPlace.values()) expect(ords).toEqual(ords.map((_, k) => k + 1));
    expect([...byPlace.values()].some((o) => o.length > 1)).toBe(true);
  });

  it("names a polity after a city near its seat when there is one", () => {
    const cityCells = new Set(cities.map((c) => c.cell));
    // A place other than the seat is always a city that stood (or lay in ruins) at the polity's birth.
    const borrowed = sim.state.polities.map((p) => names.get(p.id)!).filter((n) => n.place !== n.seat);
    expect(borrowed.length).toBeGreaterThan(0);
    for (const n of borrowed) {
      expect(cityCells.has(n.place)).toBe(true);
      expect(cities.find((c) => c.cell === n.place)!.foundedYear).toBeLessThanOrEqual(n.birthYear);
    }
  });

  it("gives the same names when the log is replayed in pieces (as after a seek)", () => {
    const again = new PolityNames(grid, cells);
    // At each cut a living polity's capital is the one it had then, not today's: its seat if it hasn't moved yet.
    const then = (id: number) => names.get(id)?.seat ?? -1;
    for (let k = 0; k <= events.length; k += 37) again.sync(events.slice(0, k), cities, then);
    again.sync(events, cities, then);
    for (const p of sim.state.polities) expect(again.name(p.id)).toBe(names.name(p.id));
  });
});

describe("titles and numerals", () => {
  it("titles by area", () => {
    expect(polityTitle(1, 15, false)).toBe("a chiefdom");
    expect(polityTitle(1, 15, true)).toBe("a city-state");
    expect(polityTitle(20, 15, true)).toBe("a city-state");
    expect(polityTitle(120, 15, true)).toBe("a kingdom"); // ~23,000 km²
    expect(polityTitle(300, 15, true)).toBe("an empire"); // ~58,000 km²
  });
  it("writes Roman numerals", () => {
    expect([1, 2, 4, 9, 14, 40, 1999].map(roman)).toEqual(["I", "II", "IV", "IX", "XIV", "XL", "MCMXCIX"]);
  });
});

describe("the sim never sees names", () => {
  it("no file in sim/ imports from ui/", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : d.name.endsWith(".ts") ? [join(dir, d.name)] : []));
    for (const f of files("sim")) expect(readFileSync(f, "utf8"), f).not.toMatch(/from\s+["'][^"']*\bui\//);
  });
});

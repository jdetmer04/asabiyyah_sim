import { describe, expect, it } from "vitest";
import { init, Timeline } from "../sim/index";
import { FOUNDED_BY_KINGS, makeTestMap } from "../sim/testMap";
import { board, LEADERS, RECORD_EVERY, RecordBook, topCities, topPolities, type Records } from "./leaderboard";

/** Steps the way the worker does: one year at a time, sampling records after each. */
function run(t: Timeline, book: RecordBook, years: number): void {
  for (let k = 0; k < years; k++) {
    t.step(1);
    book.sample(t.sim.state);
  }
}

describe("leaderboard and records", () => {
  const t = new Timeline(init(makeTestMap(), FOUNDED_BY_KINGS, 3));
  const book = new RecordBook();
  book.sample(t.sim.state);
  const history: Records[] = [];
  for (let y = 0; y < 400; y += RECORD_EVERY) {
    run(t, book, RECORD_EVERY);
    history.push(book.at(t.year));
  }

  it("ranks living polities and standing cities, biggest first", () => {
    const s = t.sim.state;
    const ps = topPolities(s);
    expect(ps.length).toBeGreaterThan(0);
    expect(ps.length).toBeLessThanOrEqual(LEADERS);
    for (let k = 1; k < ps.length; k++) expect(ps[k - 1].people).toBeGreaterThanOrEqual(ps[k].people);
    for (const p of ps) expect(s.polities[p.id - 1].deathYear).toBeNull();
    const cs = topCities(s);
    expect(cs.length).toBeGreaterThan(0);
    for (let k = 1; k < cs.length; k++) expect(cs[k - 1].people).toBeGreaterThanOrEqual(cs[k].people);
    expect(cs[0].people).toBeCloseTo(t.sim.stats().largestCity, 3);
  });

  it("keeps records that never fall and never trail the current leader", () => {
    for (let k = 1; k < history.length; k++) {
      // Null (no polity or city yet) counts as 0.
      expect(history[k].polityPeople?.value ?? 0).toBeGreaterThanOrEqual(history[k - 1].polityPeople?.value ?? 0);
      expect(history[k].polityCells?.value ?? 0).toBeGreaterThanOrEqual(history[k - 1].polityCells?.value ?? 0);
      expect(history[k].city?.value ?? 0).toBeGreaterThanOrEqual(history[k - 1].city?.value ?? 0);
    }
    const b = board(t.sim.state, book);
    expect(b.records.polityPeople!.value).toBeGreaterThanOrEqual(b.polities[0].people);
    expect(b.records.city!.value).toBeGreaterThanOrEqual(b.cities[0].people);
    expect(b.longestLived!.years).toBeGreaterThan(0);
  });

  it("forgets the future on a seek back and gets it back on replay", () => {
    const end = book.at(400);
    t.seek(200);
    expect(book.at(t.year)).toEqual(history[200 / RECORD_EVERY - 1]);
    run(t, book, 200);
    expect(book.at(t.year)).toEqual(end);
  });

  it("drops records after a config change rewrites the future", () => {
    t.seek(200);
    t.setConfig({ hysteresis: 0.5 });
    book.truncateAfter(t.year);
    expect(book.at(400)).toEqual(history[200 / RECORD_EVERY - 1]);
  });
});

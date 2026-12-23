import { createGrid } from "../sim/grid";
import { init, Timeline, type SimConfig, type WorldMap } from "../sim/index";
import { fieldBuffers, fieldsOf } from "./fields";
import { board, RecordBook } from "./leaderboard";
import { CHRONICLE_EVERY, Chronicler, cultureRegions, takeSample, type Regions } from "./chronicle";
import type { FromWorker, ToWorker } from "./protocol";

// Typed minimally so the UI tsconfig doesn't need the WebWorker lib (which clashes with DOM).
const ctx = self as unknown as {
  postMessage(msg: FromWorker, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
};

type StateMessage = Extract<FromWorker, { type: "state" }>;

let timeline: Timeline | null = null;
let map: WorldMap | null = null;
let config: Partial<SimConfig> = {};
/** How many events and cities the UI already has. */
let sentEvents = 0;
let sentCities = 0;
/** Records sampled every few years of this run (ui/leaderboard.ts) */
let records = new RecordBook();
let regions: Regions | null = null;
let chronicle: Chronicler | null = null;
let sentChronicle = 0;

/** Samples records and, on a new chronicle year, the chronicle (after each year computed). */
function sample(): void {
  const s = timeline!.sim.state;
  records.sample(s);
  if (s.year % CHRONICLE_EVERY === 0 && s.year > chronicle!.lastYear) chronicle!.add(takeSample(s, regions!), timeline!.events());
}

/** A new run: a fresh timeline and record book, sampled at year 0. */
function start(seed: number, to: "init" | "reset"): void {
  timeline = new Timeline(init(map!, config, seed));
  records = new RecordBook();
  const sim = timeline.sim;
  regions = cultureRegions(map!, createGrid(map!.width, map!.height), sim.statics.moveGraph);
  chronicle = new Chronicler(regions.cultures.length, map!.hexKm, (id) => sim.state.polities[id - 1].birthYear);
  sample();
  postWorld(seed);
  postState(to, true);
}

/** Posts the run's year-0 culture, which place names are built from, and its culture regions (call right after init or reset). */
function postWorld(seed: number): void {
  if (!timeline) return;
  ctx.postMessage({ type: "world", seed, culture: timeline.sim.state.culture.map((c) => c.slice()), regions: regions! });
}

/** Posts the current state, in answer to `to`; `replace` resends full events and stats history (after reset or seek). */
function postState(to: StateMessage["to"], replace: boolean): void {
  if (!timeline) return;
  const { sim } = timeline;
  const events = timeline.events();
  const items = replace ? events : events.slice(sentEvents);
  sentEvents = events.length;
  const cities = sim.state.cities;
  const newCities = (replace ? cities : cities.slice(sentCities)).map((c) => ({ cell: c.cell, foundedYear: c.foundedYear }));
  sentCities = cities.length;
  const entries = chronicle!.upTo(sim.year);
  const newEntries = replace ? entries : entries.slice(sentChronicle);
  sentChronicle = entries.length;
  const fields = fieldsOf(sim);
  ctx.postMessage(
    {
      type: "state",
      to,
      stats: sim.stats(),
      fields,
      maxYear: timeline.maxYear,
      events: { replace, items },
      history: replace ? timeline.statsHistory() : undefined,
      cities: { replace, items: newCities },
      board: board(sim.state, records),
      chronicle: { replace, items: newEntries },
    },
    fieldBuffers(fields),
  );
}

ctx.onmessage = (e) => {
  try {
    handle(e.data);
  } catch (err) {
    console.error(err);
    ctx.postMessage({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};

function handle(msg: ToWorker): void {
  switch (msg.type) {
    case "init":
      map = msg.map;
      config = { ...msg.config };
      start(msg.seed, "init");
      break;
    case "reset":
      if (!map) return;
      start(msg.seed, "reset");
      break;
    case "step":
      if (!timeline) return;
      // One year at a time, so records are sampled on fixed years whatever the playback speed.
      for (let k = 0; k < msg.years; k++) {
        timeline.step(1);
        sample();
      }
      postState("step", false);
      break;
    case "seek":
      if (!timeline) return;
      timeline.seek(msg.year);
      postState("seek", true);
      break;
    case "setConfig":
      if (!timeline) return;
      Object.assign(config, msg.changes);
      timeline.setConfig(msg.changes);
      // What is left of the future: all of it if nothing really changed, else none.
      records.truncateAfter(timeline.maxYear);
      if (chronicle!.lastYear > timeline.maxYear) chronicle!.truncateAfter(timeline.maxYear, timeline.events());
      postState("setConfig", true);
      break;
    case "query":
      if (!timeline) return;
      ctx.postMessage({ type: "cell", info: timeline.sim.query(msg.cell) });
      break;
    case "trade": {
      if (!timeline) return;
      const lines = timeline.sim.trade().lines.slice();
      ctx.postMessage({ type: "trade", lines }, [lines.buffer]);
      break;
    }
  }
}

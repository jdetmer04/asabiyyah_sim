import { init, Timeline, type SimConfig, type WorldMap } from "../sim/index";
import { fieldBuffers, fieldsOf } from "./fields";
import { board, RecordBook } from "./leaderboard";
import type { FromWorker, ToWorker } from "./protocol";

// Typed minimally so the UI tsconfig doesn't need the WebWorker lib (which clashes with DOM).
const ctx = self as unknown as {
  postMessage(msg: FromWorker, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
};

let timeline: Timeline | null = null;
let map: WorldMap | null = null;
let config: Partial<SimConfig> = {};
/** How many events and cities the UI already has. */
let sentEvents = 0;
let sentCities = 0;
/** Records sampled every few years of this run (ui/leaderboard.ts) */
let records = new RecordBook();

/** A new run: a fresh timeline and record book, sampled at year 0. */
function start(seed: number): void {
  timeline = new Timeline(init(map!, config, seed));
  records = new RecordBook();
  records.sample(timeline.sim.state);
  postWorld(seed);
  postState(true);
}

/** Posts the run's year-0 culture, which place names are built from (call right after init or reset). */
function postWorld(seed: number): void {
  if (!timeline) return;
  ctx.postMessage({ type: "world", seed, culture: timeline.sim.state.culture.map((c) => c.slice()) });
}

/** Posts the current state; `replace` resends full events and stats history (after reset or seek). */
function postState(replace: boolean): void {
  if (!timeline) return;
  const { sim } = timeline;
  const events = timeline.events();
  const items = replace ? events : events.slice(sentEvents);
  sentEvents = events.length;
  const cities = sim.state.cities;
  const newCities = (replace ? cities : cities.slice(sentCities)).map((c) => ({ cell: c.cell, foundedYear: c.foundedYear }));
  sentCities = cities.length;
  const fields = fieldsOf(sim);
  ctx.postMessage(
    {
      type: "state",
      stats: sim.stats(),
      fields,
      maxYear: timeline.maxYear,
      events: { replace, items },
      history: replace ? timeline.statsHistory() : undefined,
      cities: { replace, items: newCities },
      board: board(sim.state, records),
    },
    fieldBuffers(fields),
  );
}

ctx.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case "init":
      map = msg.map;
      config = { ...msg.config };
      start(msg.seed);
      break;
    case "reset":
      if (!map) return;
      start(msg.seed);
      break;
    case "step":
      if (!timeline) return;
      // One year at a time, so records are sampled on fixed years whatever the playback speed.
      for (let k = 0; k < msg.years; k++) {
        timeline.step(1);
        records.sample(timeline.sim.state);
      }
      postState(false);
      break;
    case "seek":
      if (!timeline) return;
      timeline.seek(msg.year);
      postState(true);
      break;
    case "setConfig":
      if (!timeline) return;
      Object.assign(config, msg.changes);
      timeline.setConfig(msg.changes);
      records.truncateAfter(timeline.year);
      postState(true);
      break;
    case "query":
      if (!timeline) return;
      ctx.postMessage({ type: "cell", info: timeline.sim.query(msg.cell) });
      break;
  }
};

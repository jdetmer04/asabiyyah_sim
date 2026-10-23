import { init, Timeline, type SimConfig, type WorldMap } from "../sim/index";
import { fieldBuffers, fieldsOf } from "./fields";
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
      timeline = new Timeline(init(map, config, msg.seed));
      postWorld(msg.seed);
      postState(true);
      break;
    case "reset":
      if (!map) return;
      timeline = new Timeline(init(map, config, msg.seed));
      postWorld(msg.seed);
      postState(true);
      break;
    case "step":
      if (!timeline) return;
      timeline.step(msg.years);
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
      postState(true);
      break;
    case "query":
      if (!timeline) return;
      ctx.postMessage({ type: "cell", info: timeline.sim.query(msg.cell) });
      break;
  }
};

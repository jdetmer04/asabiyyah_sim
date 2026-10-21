import { init, Timeline, type SimConfig, type WorldMap } from "../sim/index";
import type { FromWorker, ToWorker } from "./protocol";

// Typed minimally so the UI tsconfig doesn't need the WebWorker lib (which clashes with DOM).
const ctx = self as unknown as {
  postMessage(msg: FromWorker, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
};

let timeline: Timeline | null = null;
let map: WorldMap | null = null;
let config: Partial<SimConfig> = {};
/** How many events the UI already has. */
let sentEvents = 0;

/** Posts the current state; `replace` resends full events and stats history (after reset or seek). */
function postState(replace: boolean): void {
  if (!timeline) return;
  const { sim } = timeline;
  const events = timeline.events();
  const items = replace ? events : events.slice(sentEvents);
  sentEvents = events.length;
  const P = sim.state.P.slice();
  const S = sim.state.S.slice();
  const owner = sim.state.owner.slice();
  const proj = sim.state.proj.slice();
  const A = sim.state.A.slice();
  const culture = sim.state.culture.map((c) => c.slice());
  const changeYear = sim.state.change.year.slice();
  const urban = sim.state.urban.slice();
  const cityAt = sim.state.cityAt.slice();
  const catchment = sim.state.catchment.slice();
  const walls = sim.state.walls.slice();
  const residents = sim.state.residents.slice();
  const insecurity = sim.state.insecurity.slice();
  const capitals = Int32Array.from(sim.state.polities.filter((p) => p.deathYear === null).map((p) => p.center));
  ctx.postMessage(
    {
      type: "state",
      stats: sim.stats(),
      fields: { P, S, owner, proj, A, culture, changeYear, urban, cityAt, catchment, walls, residents, insecurity, capitals, year: sim.year },
      maxYear: timeline.maxYear,
      events: { replace, items },
      history: replace ? timeline.statsHistory() : undefined,
    },
    [P.buffer, S.buffer, owner.buffer, proj.buffer, A.buffer, ...culture.map((c) => c.buffer), changeYear.buffer, urban.buffer, cityAt.buffer, catchment.buffer, walls.buffer, residents.buffer, insecurity.buffer, capitals.buffer],
  );
}

ctx.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case "init":
      map = msg.map;
      config = { ...msg.config };
      timeline = new Timeline(init(map, config, msg.seed));
      postState(true);
      break;
    case "reset":
      if (!map) return;
      timeline = new Timeline(init(map, config, msg.seed));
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

import { init, type Sim, type SimConfig, type WorldMap } from "../sim/index";
import type { FromWorker, ToWorker } from "./protocol";

// Typed minimally so the UI tsconfig doesn't need the WebWorker lib (which clashes with DOM).
const ctx = self as unknown as {
  postMessage(msg: FromWorker, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
};

let sim: Sim | null = null;
let map: WorldMap | null = null;
let config: Partial<SimConfig> = {};

function postState(reset: boolean): void {
  if (!sim) return;
  const P = sim.state.P.slice();
  const S = sim.state.S.slice();
  const owner = sim.state.owner.slice();
  const proj = sim.state.proj.slice();
  const A = sim.state.A.slice();
  ctx.postMessage({ type: "state", stats: sim.stats(), fields: { P, S, owner, proj, A }, reset }, [
    P.buffer,
    S.buffer,
    owner.buffer,
    proj.buffer,
    A.buffer,
  ]);
}

ctx.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case "init":
      map = msg.map;
      config = { ...msg.config };
      sim = init(map, config, msg.seed);
      postState(true);
      break;
    case "reset":
      if (!map) return;
      sim = init(map, config, msg.seed);
      postState(true);
      break;
    case "step":
      if (!sim) return;
      sim.step(msg.years);
      postState(false);
      break;
    case "setConfig":
      if (!sim) return;
      Object.assign(config, msg.changes);
      sim.setConfig(msg.changes);
      break;
    case "query":
      if (!sim) return;
      ctx.postMessage({ type: "cell", info: sim.query(msg.cell) });
      break;
  }
};

import { init, type Sim } from "../sim/index";
import type { FromWorker, ToWorker } from "./protocol";

// Typed minimally so the UI tsconfig doesn't need the WebWorker lib (which clashes with DOM).
const ctx = self as unknown as {
  postMessage(msg: FromWorker): void;
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
};

let sim: Sim | null = null;

ctx.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case "init":
      sim = init(msg.map, msg.config, msg.seed);
      ctx.postMessage({ type: "ready", year: sim.year });
      break;
    case "step":
      if (!sim) return;
      sim.step(msg.years);
      ctx.postMessage({ type: "stepped", year: sim.year });
      break;
    case "query":
      if (!sim) return;
      ctx.postMessage({ type: "cell", info: sim.query(msg.cell) });
      break;
  }
};

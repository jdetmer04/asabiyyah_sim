import { cellCenter, createGrid } from "../sim/grid";
import { makeTestMap } from "../sim/testMap";
import type { FromWorker, ToWorker } from "./protocol";

// Placeholder viewer: Canvas 2D terrain on the synthetic test map, to prove the
// grid and the worker boundary. Milestone 1 replaces this with the WebGL renderer.

const map = makeTestMap();
const grid = createGrid(map.width, map.height);
const HEX = 12; // px per hex width

const canvas = document.querySelector<HTMLCanvasElement>("#map")!;
const yearEl = document.querySelector<HTMLSpanElement>("#year")!;
const cellEl = document.querySelector<HTMLSpanElement>("#cell")!;
const playBtn = document.querySelector<HTMLButtonElement>("#play")!;

canvas.width = (map.width + 0.5) * HEX;
canvas.height = (map.height * (Math.sqrt(3) / 2) + 0.5) * HEX;
const g = canvas.getContext("2d")!;

function drawTerrain(): void {
  const r = HEX / Math.sqrt(3);
  for (let i = 0; i < grid.cellCount; i++) {
    const [x, y] = cellCenter(grid, i);
    const cx = (x + 0.5) * HEX;
    const cy = (y + 0.5) * HEX;
    const e = Math.min(1, map.elevation[i] / 1500);
    g.fillStyle = map.land[i] ? `hsl(${100 - e * 70}, 35%, ${30 + e * 35}%)` : "#1d3550";
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
    g.fill();
  }
  // Rivers on E edges (the test map only uses direction 0).
  g.strokeStyle = "#4aa3ff";
  g.lineWidth = 2;
  for (let i = 0; i < grid.cellCount; i++) {
    const flow = map.riverFlow[i * 3];
    if (!flow) continue;
    const [x, y] = cellCenter(grid, i);
    const cx = (x + 0.5) * HEX + HEX / 2;
    const cy = (y + 0.5) * HEX;
    g.beginPath();
    g.moveTo(cx, cy - r / 2);
    g.lineTo(cx, cy + r / 2);
    g.stroke();
  }
}

const worker = new Worker(new URL("./simWorker.ts", import.meta.url), { type: "module" });
const send = (msg: ToWorker) => worker.postMessage(msg);
let playing = false;

worker.onmessage = (e: MessageEvent<FromWorker>) => {
  const msg = e.data;
  if (msg.type === "ready" || msg.type === "stepped") {
    yearEl.textContent = `Year ${msg.year}`;
    if (playing) requestAnimationFrame(() => send({ type: "step", years: 1 }));
  } else if (msg.type === "cell") {
    const c = msg.info;
    cellEl.textContent = `cell ${c.cell}: elev ${c.elevation.toFixed(0)} m, rain ${c.rainfall.toFixed(0)} mm`;
  }
};

playBtn.onclick = () => {
  playing = !playing;
  playBtn.textContent = playing ? "Pause" : "Play";
  if (playing) send({ type: "step", years: 1 });
};

canvas.onclick = (e) => {
  // Approximate pick: nearest cell center.
  const px = e.offsetX / HEX - 0.5;
  const py = e.offsetY / HEX - 0.5;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < grid.cellCount; i++) {
    const [x, y] = cellCenter(grid, i);
    const d = (x - px) ** 2 + (y - py) ** 2;
    if (d < bestD) [best, bestD] = [i, d];
  }
  send({ type: "query", cell: best });
};

drawTerrain();
send({ type: "init", map, config: {}, seed: 1 });

import { defaultConfig } from "../sim/config";
import { createGrid, cellAt } from "../sim/grid";
import { computeStatics } from "../sim/rules/production";
import type { WorldMap } from "../sim/map";
import { makeTestMap } from "../sim/testMap";
import { loadMap } from "./mapFile";
import { overlays, type Overlay } from "./overlays";
import type { FromWorker, ToWorker } from "./protocol";
import { Palette, type HexStyle } from "./render/hexLayer";
import { Renderer } from "./render/renderer";

// ?map=<name> loads public/maps/<name>.chmap; ?map=test uses the synthetic map.
const mapName = new URLSearchParams(location.search).get("map") ?? "mesopotamia";
const map: WorldMap = mapName === "test" ? makeTestMap() : await loadMap(`${import.meta.env.BASE_URL}maps/${mapName}.chmap`);
const grid = createGrid(map.width, map.height);
// Static Rule 1 fields for overlays (the worker computes the same from the same config).
const statics = computeStatics(map, grid, defaultConfig);

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const canvas = $<HTMLCanvasElement>("#map");
const yearEl = $<HTMLSpanElement>("#year");
const playBtn = $<HTMLButtonElement>("#play");
const overlaySel = $<HTMLSelectElement>("#overlay");
const riversBox = $<HTMLInputElement>("#rivers");
const legendEl = $<HTMLDivElement>("#legend");
const inspectEl = $<HTMLDListElement>("#inspect");
const labelsBox = $<HTMLInputElement>("#labels");
const labelsLayer = $<HTMLDivElement>("#labels-layer");

const renderer = new Renderer(canvas, grid, map);

// ---- Site labels (HTML over the canvas) ----

const siteEls = (map.landmarks ?? []).map((lm) => {
  const el = document.createElement("div");
  el.className = "site";
  el.textContent = lm.name;
  labelsLayer.append(el);
  return { lm, el };
});
renderer.onDraw = () => {
  const cam = renderer.camera;
  for (const { lm, el } of siteEls) {
    const sx = (lm.x - cam.cx) * cam.zoom + cam.width / 2;
    const sy = (lm.y - cam.cy) * cam.zoom + cam.height / 2;
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
  }
};
labelsBox.onchange = () => {
  labelsLayer.style.display = labelsBox.checked ? "" : "none";
};

// ---- Overlays and legend ----

const LEGEND_STOPS: Record<HexStyle["palette"], string> = {
  [Palette.Terrain]: "#5c854d, #c2b37a 25%, #8c6b4d 60%, #ebe8e3",
  [Palette.Sequential]: "#440154, #3b528b 25%, #21918c 50%, #5ec962 75%, #fde725",
  [Palette.Diverging]: "#b3332b, #edebe0 50%, #296ba6",
};

const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toPrecision(3));

function showOverlay(o: Overlay): void {
  const values = o.values(map, statics);
  const style = o.style(values, map);
  renderer.setOverlay(values, style);
  legendEl.innerHTML = `
    <div class="bar" style="background: linear-gradient(to right, ${LEGEND_STOPS[style.palette]})"></div>
    <div class="ends"><span>${fmt(style.min)}</span><span>${o.unit}${style.log ? " (log)" : ""}</span><span>${fmt(style.max)}</span></div>`;
}

for (const o of overlays) overlaySel.add(new Option(o.label, o.id));
overlaySel.onchange = () => showOverlay(overlays.find((o) => o.id === overlaySel.value)!);
showOverlay(overlays[0]);

riversBox.onchange = () => renderer.setShowRivers(riversBox.checked);
$<HTMLButtonElement>("#fit").onclick = () => renderer.fitMap();

// ---- Pan, zoom, click to inspect ----

let drag: { x: number; y: number; moved: boolean } | null = null;

canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, moved: false };
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true;
  canvas.classList.add("dragging");
  renderer.camera.panBy(dx, dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  renderer.requestDraw();
});
canvas.addEventListener("pointerup", (e) => {
  if (drag && !drag.moved) {
    const [wx, wy] = renderer.camera.screenToWorld(e.offsetX, e.offsetY);
    const cell = cellAt(grid, wx, wy);
    if (cell >= 0) send({ type: "query", cell });
  }
  drag = null;
  canvas.classList.remove("dragging");
});
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    renderer.camera.zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015));
    renderer.requestDraw();
  },
  { passive: false },
);

// ---- Sim worker ----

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
    const row = Math.floor(c.cell / grid.width);
    const rows: [string, string][] = [
      ["cell", `${c.cell} (${c.cell - row * grid.width}, ${row})`],
      ...(map.lat && map.lon
        ? ([["lat, lon", `${map.lat[c.cell].toFixed(2)}, ${map.lon[c.cell].toFixed(2)}`]] as [string, string][])
        : []),
      ["land", c.land ? "yes" : "sea"],
      ["elevation", `${c.elevation.toFixed(0)} m`],
      ["rainfall", `${c.rainfall.toFixed(0)} mm`],
      ["slope", c.slope.toFixed(4)],
      ["Ymax", fmt(c.Ymax)],
      ["river access", c.riverAccess.toFixed(2)],
      ["L", fmt(c.L)],
      ["P", fmt(c.P)],
      ["S", fmt(c.S)],
      ["A", c.A.toFixed(3)],
      ["owner", String(c.owner)],
    ];
    inspectEl.innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
  }
};

playBtn.onclick = () => {
  playing = !playing;
  playBtn.textContent = playing ? "Pause" : "Play";
  if (playing) send({ type: "step", years: 1 });
};

send({ type: "init", map, config: {}, seed: 1 });

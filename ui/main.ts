import { START_BCE } from "../sim/constants";
import { defaultConfig, type SimConfig } from "../sim/config";
import { cellAt, cellCenter, createGrid, vertexPosition } from "../sim/grid";
import type { WorldMap } from "../sim/map";
import { computeStatics } from "../sim/statics";
import type { DerivedStatics } from "../sim/state";
import { makeTestMap } from "../sim/testMap";
import { nextFrame } from "./frame";
import { loadMap } from "./mapFile";
import { OVERLAY_GROUPS, overlays, type Overlay } from "./overlays";
import { PaintTool } from "./paint";
import type { PaintFile } from "./paintEdits";
import { buildParamPanel, settingsFrom } from "./params";
import { TimePlot } from "./plot";
import type { SimEvent, SimStats } from "../sim/index";
import { explainHtml, overlordsOf, setLabels, setOverlords, swatch } from "./explain";
import { RECORD_EVERY, type Board } from "./leaderboard";
import { cellNames, PolityNames, polityOrigin, polityTitle, regionName, type CityRecord } from "./names";
import type { ChronicleEntry, Regions } from "./chronicle";
import { storyHtml } from "./story";
import type { Fields, FromWorker, ToWorker } from "./protocol";
import { borderLines } from "./render/edgeLayer";
import { Palette, type HexStyle } from "./render/hexLayer";
import { Renderer } from "./render/renderer";
import { FOOD_PER_PERSON } from "../sim/constants";

// ?map=<name> loads public/maps/<name>.chmap (default near_east); ?map=test uses the synthetic map.
// ?seed=<n> picks the seed, ?set=<json> the settings, as "Copy JSON" gives them.
const params = new URLSearchParams(location.search);
const mapName = params.get("map") ?? "near_east";
let seed = Number(params.get("seed") ?? 1);
const loaded = mapName === "test" ? null : await loadMap(`${import.meta.env.BASE_URL}maps/${mapName}.chmap`);
const paintEdits: PaintFile | null = loaded?.paintEdits ?? null;
// The map as loaded; `map` is what's displayed, which the paint tool can edit.
const baseMap: WorldMap = loaded ?? makeTestMap();
let map: WorldMap = baseMap;
const grid = createGrid(map.width, map.height);

// Map switcher: lists public/maps/index.json (written by the pipeline); switching reloads with ?map=.
{
  const sel = document.querySelector<HTMLSelectElement>("#map-select")!;
  let maps: { name: string; label: string }[] = [];
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}maps/index.json`);
    if (res.ok) maps = (await res.json()).maps;
  } catch {
    // No index: show only the current map.
  }
  if (!maps.some((m) => m.name === mapName)) maps.push({ name: mapName, label: mapName });
  for (const m of maps) sel.add(new Option(m.label, m.name, false, m.name === mapName));
  sel.onchange = () => {
    params.set("map", sel.value);
    location.search = params.toString();
  };
}

// The UI keeps its own copy of config and statics for the overlays that need them (a few
// map modes); the worker recomputes the same from the same config. Statics are computed
// on first use after each config or map change, not on every slider event or paint stroke.
const config: SimConfig = { ...defaultConfig, ...settingsFrom(params.get("set")) };
let staticsCache: DerivedStatics | null = null;
const getStatics = (): DerivedStatics => (staticsCache ??= computeStatics(map, grid, config));
let fields: Fields | null = null;
let tradeAsked = false;
/** Inspected cell, or -1. */
let selected = -1;

// Run state from the worker. Declared up here because code that runs at load (showOverlay, the labels) reads it.
let events: SimEvent[] = [];
let cities: CityRecord[] = [];
let chronicle: ChronicleEntry[] = [];
/** Culture regions (ui/chronicle.ts) and their names, from the run's year-0 culture */
let regions: Regions | null = null;
let regionNames: string[] = [];
/** Per region, the current king and the state that has united it (from the chronicle so far) */
const kings = new Map<number, number>();
const united = new Map<number, number>();
function updateKings(): void {
  kings.clear();
  united.clear();
  for (const e of chronicle) {
    if (e.kind === "kingship") kings.set(e.region, e.polity);
    else if (e.kind === "unite") united.set(e.region, e.polity);
    else if (e.kind === "disunite") united.delete(e.region);
  }
}
/** Place and polity names for this run (ui/names.ts); empty until the worker sends the run's year-0 culture. */
const names = new PolityNames(grid, []);
setLabels((id) => names.name(id), (cell) => names.cell(cell));
const place = (cell: number) => names.cell(cell) || `cell ${cell}`;


/** A run's year on the calendar (sim/constants.ts). */
const calendarYear = (year: number) => (year < START_BCE ? `${START_BCE - year} BCE` : `${year - START_BCE + 1} CE`);

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const canvas = $<HTMLCanvasElement>("#map");
const yearEl = $<HTMLSpanElement>("#year");
const playBtn = $<HTMLButtonElement>("#play");
const speedSel = $<HTMLSelectElement>("#speed");
const overlaySel = $<HTMLSelectElement>("#overlay");
const riversBox = $<HTMLInputElement>("#rivers");
const bordersBox = $<HTMLInputElement>("#borders");
const labelsBox = $<HTMLInputElement>("#labels");
const labelsLayer = $<HTMLDivElement>("#labels-layer");
const citiesLayer = $<HTMLDivElement>("#cities-layer");
const citiesBox = $<HTMLInputElement>("#cities-box");
const legendEl = $<HTMLDivElement>("#legend");
const statsEl = $<HTMLDListElement>("#stats");
const inspectEl = $<HTMLDListElement>("#inspect");
const explainEl = $<HTMLDivElement>("#explain");
const storyEl = $<HTMLDivElement>("#story");
/**
 * Sets a panel's HTML, which every state message rebuilds. Unchanged HTML is left alone, and while the
 * mouse is down on the panel the update waits: replacing the row under a press would swallow the click.
 */
const htmlOf = new WeakMap<HTMLElement, string>();
const held = new Map<HTMLElement, string | null>();
function setHtml(el: HTMLElement, html: string): void {
  if (held.has(el)) held.set(el, html);
  else if (htmlOf.get(el) !== html) {
    htmlOf.set(el, html);
    el.innerHTML = html;
  }
}
/** Holds a clickable panel's updates between mouse down and the click. */
function holdWhilePressed(el: HTMLElement): void {
  el.addEventListener("pointerdown", () => held.set(el, null));
}
for (const type of ["pointerup", "pointercancel"]) {
  window.addEventListener(type, () =>
    // After the click event, which follows pointerup.
    setTimeout(() => {
      const waiting = [...held];
      held.clear();
      for (const [el, html] of waiting) if (html !== null) setHtml(el, html);
    }),
  );
}
holdWhilePressed(storyEl);
storyEl.addEventListener("click", (ev) => {
  const b = (ev.target as HTMLElement).closest("#history-btn") as HTMLButtonElement | null;
  if (b) showHistory(Number(b.dataset.id));
});

const renderer = new Renderer(canvas, grid, map);

const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toPrecision(3));
const fmtBig = (v: number) =>
  v >= 1e6 ? `${(v / 1e6).toFixed(v >= 1e7 ? 1 : 2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1)}k` : v.toFixed(0);

// ---- Site labels (HTML over the canvas) ----

// Only sites that fall on the map (the pipeline's list covers a wider area).
const onMap = (lm: { x: number; y: number }) => cellAt(grid, lm.x, lm.y) >= 0;
const siteEls = (map.landmarks ?? []).filter(onMap).map((lm) => {
  const el = document.createElement("div");
  el.className = "site";
  el.textContent = lm.name;
  labelsLayer.append(el);
  return { lm, el };
});
renderer.onDraw = () => {
  const cam = renderer.camera;
  const place = (el: HTMLElement, x: number, y: number) => {
    el.style.left = `${(x - cam.cx) * cam.zoom + cam.width / 2}px`;
    el.style.top = `${(y - cam.cy) * cam.zoom + cam.height / 2}px`;
  };
  for (const { lm, el } of siteEls) place(el, lm.x, lm.y);
  for (const { x, y, el } of cataractEls) place(el, x, y);
  for (const { x, y, el } of windEls) place(el, x, y);
  for (const { x, y, el } of regionLabelEls) place(el, x, y);
  // City names, biggest first; a name that would overlap a bigger city's is skipped. Smaller ones appear as you zoom in.
  const taken: [number, number, number, number][] = [];
  const byPeople = [...cityEls.values()].sort((a, b) => b.people - a.people);
  for (const m of byPeople) {
    place(m.el, m.x, m.y);
    let shown = m.people * cam.zoom * cam.zoom >= CITY_LABEL_SCALE;
    if (shown) {
      const x0 = (m.x - cam.cx) * cam.zoom + cam.width / 2 + m.size / 2 + 3;
      const y0 = (m.y - cam.cy) * cam.zoom + cam.height / 2 - CITY_LABEL_HEIGHT / 2;
      const r: [number, number, number, number] = [x0, y0, x0 + m.label.textContent!.length * CITY_LABEL_CHAR_WIDTH, y0 + CITY_LABEL_HEIGHT];
      shown = !taken.some((t) => r[0] < t[2] && t[0] < r[2] && r[1] < t[3] && t[1] < r[3]);
      if (shown) taken.push(r);
    }
    m.label.style.display = shown ? "" : "none";
    if (shown) place(m.label, m.x, m.y);
  }
};
citiesBox.onchange = () => {
  citiesLayer.style.display = citiesBox.checked ? "" : "none";
};

// City markers: a dot per standing city, area proportional to its people; capitals in gold; named (ui/names.ts).
const cityEls = new Map<number, { x: number; y: number; el: HTMLDivElement; label: HTMLDivElement; people: number; size: number }>();
/** A city's name shows when people × zoom² reaches this (zoom in screen px per hex): ~2,500 people at the fitted Near East view, ~400 at zoom 10. */
const CITY_LABEL_SCALE = 40_000;
/** Estimated label box for the overlap test (11px italic; measuring each label would force a layout on every draw) */
const CITY_LABEL_CHAR_WIDTH = 6.5;
const CITY_LABEL_HEIGHT = 14;
function showCities(f: Fields): void {
  const capitals = new Set(f.capitals);
  const seen = new Set<number>();
  for (let c = 0; c < f.urban.length; c++) {
    if (!f.cityAt[c]) continue;
    const u = f.urban[c] + f.residents[c];
    seen.add(c);
    let m = cityEls.get(c);
    if (!m) {
      const [x, y] = cellCenter(grid, c);
      const el = document.createElement("div");
      el.className = "city";
      const label = document.createElement("div");
      label.className = "city-label";
      citiesLayer.append(el, label);
      m = { x, y, el, label, people: 0, size: 0 };
      cityEls.set(c, m);
    }
    const size = Math.max(4, Math.min(30, 3 * Math.sqrt(u / 300)));
    m.el.style.width = m.el.style.height = `${size.toFixed(1)}px`;
    m.el.classList.toggle("capital", capitals.has(c));
    // A town nobody rules: an open ring (ruled cities are filled).
    const free = f.owner[c] === 0;
    m.el.classList.toggle("free", free);
    m.el.title = free ? "A town nobody rules" : "";
    m.people = u;
    m.size = size;
    m.label.textContent = names.cell(c);
    m.label.style.marginLeft = `${(size / 2 + 3).toFixed(1)}px`; // just right of the dot
    m.label.classList.toggle("capital", capitals.has(c));
    // Walls as a dark ring, thicker with stronger walls.
    const w = f.walls[c];
    m.el.style.boxShadow = w > 0.05 ? `0 0 0 ${(1.5 + 2.5 * w).toFixed(1)}px #3a2a1a, 0 0 0 ${(2.5 + 2.5 * w).toFixed(1)}px #000` : "";
  }
  for (const [c, m] of cityEls) {
    if (seen.has(c)) continue;
    m.el.remove();
    m.label.remove();
    cityEls.delete(c);
  }
  renderer.requestDraw();
}
// The Sites box hides only the site names (cataracts and wind arrows share the layer).
const showSites = () => {
  for (const { el } of siteEls) el.style.display = labelsBox.checked ? "" : "none";
};
labelsBox.onchange = showSites;
showSites();

// Cataract marks (per vertex) are drawn as markers on the labels layer.
let cataractEls: { x: number; y: number; el: HTMLDivElement }[] = [];
function showCataracts(): void {
  for (const c of cataractEls) c.el.remove();
  cataractEls = [];
  const marks = map.cataract;
  if (!marks) return;
  for (let v = 0; v < marks.length; v++) {
    if (!marks[v]) continue;
    const [x, y] = vertexPosition(grid, v);
    const el = document.createElement("div");
    el.className = "cataract";
    el.title = "Cataract: river travel stops here";
    labelsLayer.append(el);
    cataractEls.push({ x, y, el });
  }
  renderer.requestDraw();
}
showCataracts();

// Wind arrows (every WIND_STEP cells), shown with the "Prevailing wind" map mode.
const WIND_STEP = 6;
let windEls: { x: number; y: number; el: HTMLDivElement }[] = [];
function showWindArrows(on: boolean): void {
  for (const w of windEls) w.el.remove();
  windEls = [];
  if (!on || !map.windX || !map.windY) return renderer.requestDraw();
  for (let row = WIND_STEP >> 1; row < map.height; row += WIND_STEP) {
    for (let col = WIND_STEP >> 1; col < map.width; col += WIND_STEP) {
      const c = row * map.width + col;
      const speed = Math.hypot(map.windX[c], map.windY[c]);
      if (speed < 0.2) continue;
      const [x, y] = cellCenter(grid, c);
      const el = document.createElement("div");
      el.className = "wind-arrow";
      el.textContent = "➜";
      el.style.rotate = `${Math.atan2(map.windY[c], map.windX[c])}rad`;
      el.style.opacity = `${Math.min(1, 0.35 + speed / 4)}`;
      labelsLayer.append(el);
      windEls.push({ x, y, el });
    }
  }
  renderer.requestDraw();
}

// ---- Overlays and legend ----

const LEGEND_STOPS: Record<HexStyle["palette"], string> = {
  [Palette.Terrain]: "#5c854d, #c2b37a 25%, #8c6b4d 60%, #ebe8e3",
  [Palette.Sequential]: "#440154, #3b528b 25%, #21918c 50%, #5ec962 75%, #fde725",
  [Palette.Diverging]: "#b3332b, #edebe0 50%, #296ba6",
  [Palette.Political]: "",
  [Palette.TerrainPolitical]: "",
};

// The picker's first entry, which it shows at the start.
let current: Overlay = overlays.find((o) => o.id === OVERLAY_GROUPS[0].ids[0])!;

function showOverlay(): void {
  const cam = renderer.camera;
  const reference = selected >= 0 ? selected : cellAt(grid, cam.cx, cam.cy);
  const values = current.values({ map, grid, get statics() { return getStatics(); }, fields, config, reference, regions: regions?.of });
  const style = current.style(values, map);
  renderer.setOverlay(values, style);
  if (current.id === "trade") {
    legendEl.innerHTML = `<div class="muted">Where metal and timber would travel to the cities, by land, river and sea: the wider, the more. Ships keep to the coast where they can. ${config.tolls ? "Towns on the way take tolls." : "Shown only: tolls are off."}</div>`;
    return;
  }
  if (style.palette === Palette.Political || style.palette === Palette.TerrainPolitical) {
    const unclaimed = style.palette === Palette.Political ? "Gray" : "Bare terrain";
    legendEl.innerHTML =
      current.id === "catchment"
        ? `<div class="muted">One color per city: where each cell sends its tribute. Gray = none.</div>`
        : current.id === "cultureRegion"
          ? `<div class="muted">One color per culture region, with its name; the chronicle keeps a king list for each. Each cell joins the culture seed nearest it by terrain at year 0. Borders show regions here.</div>`
          : `<div class="muted">One color per polity; vassals take paler shades of their overlord's. Borders on edges. ${unclaimed} = unclaimed.</div>`;
    return;
  }
  legendEl.innerHTML = `
    <div class="bar" style="background: linear-gradient(to right, ${LEGEND_STOPS[style.palette]})"></div>
    <div class="ends"><span>${fmt(style.min)}</span><span>${current.unit}${style.log ? " (log)" : ""}</span><span>${fmt(style.max)}</span></div>`;
}

for (const g of OVERLAY_GROUPS) {
  const group = document.createElement("optgroup");
  group.label = g.title;
  for (const id of g.ids) {
    const o = overlays.find((x) => x.id === id)!;
    group.append(new Option(o.label, o.id));
  }
  overlaySel.append(group);
}
function selectOverlay(id: string): void {
  overlaySel.value = id;
  current = overlays.find((o) => o.id === id)!;
  showOverlay();
  showWindArrows(id === "wind");
  if (id === "trade") askTrade();
  else renderer.setRoutes(null);
  updateBorders();
}

/** Borders between polities, or between culture regions in that map mode. */
function updateBorders(): void {
  const rg = current.id === "cultureRegion" ? regions : null;
  for (const el of regionLabelEls) el.el.style.display = rg ? "" : "none";
  if (rg) renderer.setBorders(borderLines(grid, map.land, Int32Array.from(rg.of, (r) => r + 1)));
  else if (fields) renderer.setBorders(borderLines(grid, map.land, fields.owner));
  renderer.requestDraw();
}

// Region names, shown in the culture-region map mode: at the region's cell nearest its centroid.
let regionLabelEls: { x: number; y: number; el: HTMLDivElement }[] = [];
function showRegionLabels(): void {
  for (const r of regionLabelEls) r.el.remove();
  regionLabelEls = [];
  if (!regions) return;
  const R = regions.cultures.length;
  const sx = new Float64Array(R), sy = new Float64Array(R), n = new Float64Array(R);
  for (let i = 0; i < regions.of.length; i++) {
    const r = regions.of[i];
    if (r < 0) continue;
    const [x, y] = cellCenter(grid, i);
    sx[r] += x;
    sy[r] += y;
    n[r]++;
  }
  const best = new Int32Array(R).fill(-1);
  const bd = new Float64Array(R).fill(Infinity);
  for (let i = 0; i < regions.of.length; i++) {
    const r = regions.of[i];
    if (r < 0) continue;
    const [x, y] = cellCenter(grid, i);
    const d = (x - sx[r] / n[r]) ** 2 + (y - sy[r] / n[r]) ** 2;
    if (d < bd[r]) {
      bd[r] = d;
      best[r] = i;
    }
  }
  for (let r = 0; r < R; r++) {
    if (best[r] < 0) continue;
    const [x, y] = cellCenter(grid, best[r]);
    const el = document.createElement("div");
    el.className = "region-label";
    el.textContent = regionNames[r];
    labelsLayer.append(el);
    regionLabelEls.push({ x, y, el });
  }
}
overlaySel.onchange = () => selectOverlay(overlaySel.value);
showOverlay();

riversBox.onchange = () => renderer.setShowRivers(riversBox.checked);
bordersBox.onchange = () => renderer.setShowBorders(bordersBox.checked);
$<HTMLButtonElement>("#fit").onclick = () => renderer.fitMap();

// ---- Plot and parameters ----

const plot = new TimePlot($("#pop-plot"), fmtBig);
const polityPlot = new TimePlot($("#polity-plot"), (v) => v.toFixed(0));
const largestPlot = new TimePlot($("#largest-plot"), (v) => `${(v * 100).toFixed(0)}%`);
const asabiyyaPlot = new TimePlot($("#asabiyya-plot"), (v) => v.toFixed(2));
const urbanPlot = new TimePlot($("#urban-plot"), (v) => `${(v * 100).toFixed(1)}%`);

function applyConfig(changes: Partial<SimConfig>): void {
  Object.assign(config, changes);
  staticsCache = null;
  send({ type: "setConfig", changes });
  showOverlay();
}
const setParamControls = buildParamPanel($("#params"), config, applyConfig);
$<HTMLButtonElement>("#params-defaults").onclick = () => {
  applyConfig({ ...defaultConfig });
  setParamControls(config);
};
$<HTMLInputElement>("#params-all").onchange = (e) => $("#params").classList.toggle("all", (e.target as HTMLInputElement).checked);
$<HTMLButtonElement>("#params-copy").onclick = async () => {
  // Only the values that differ from the defaults, for pasting into a batch run.
  const diff: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(config)) if (v !== (defaultConfig as Record<string, unknown>)[k]) diff[k] = v;
  const text = JSON.stringify(diff);
  try {
    await navigator.clipboard.writeText(text);
    $<HTMLButtonElement>("#params-copy").textContent = "Copied";
  } catch {
    prompt("Config (differences from defaults):", text);
  }
  setTimeout(() => ($<HTMLButtonElement>("#params-copy").textContent = "Copy JSON"), 1500);
};

// ---- Paint tool ----

const paint = new PaintTool(
  {
    grid,
    baseMap,
    mapName,
    renderer,
    mapChanged(m) {
      map = m;
      staticsCache = null;
      showOverlay();
      showCataracts();
    },
    applyToRun(m) {
      send({ type: "init", map: m, config, seed });
    },
    showOverlay: selectOverlay,
  },
  paintEdits,
);

// ---- Pan, zoom, click to inspect (in paint mode: left button paints, right button pans) ----

let drag: { x: number; y: number; moved: boolean } | null = null;
let painting = false;

canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  if (paint.active && e.button === 0) {
    painting = true;
    paint.pointerDown(...renderer.camera.screenToWorld(e.offsetX, e.offsetY));
    return;
  }
  drag = { x: e.clientX, y: e.clientY, moved: false };
});
canvas.addEventListener("pointerleave", () => paint.active && paint.pointerLeave());
canvas.addEventListener("pointermove", (e) => {
  if (paint.active) paint.pointerMove(...renderer.camera.screenToWorld(e.offsetX, e.offsetY), e.buttons);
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
  if (painting) {
    painting = false;
    paint.pointerUp();
    return;
  }
  if (drag && !drag.moved) {
    const [wx, wy] = renderer.camera.screenToWorld(e.offsetX, e.offsetY);
    const cell = cellAt(grid, wx, wy);
    if (cell >= 0) {
      selected = cell;
      renderer.setHighlight(cell);
      send({ type: "query", cell });
      if (current.id === "culture") showOverlay();
    }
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
/** One request for the routes at a time, so fast play doesn't queue them up. */
function askTrade(): void {
  if (tradeAsked || !fields) return;
  tradeAsked = true;
  send({ type: "trade" });
}
let playing = false;
let lastStepAt = 0;
let cancelPending = () => {}; // cancels the scheduled next step, so play/pause can't double up
/** A step was sent and not answered yet: the next waits for it, so steps never pile up in the worker. */
let stepInFlight = false;

/** Asks the worker for the next step at the selected pace. */
function scheduleStep(): void {
  cancelPending();
  if (stepInFlight) return; // its answer schedules the next
  const [years, ms] = speedSel.value.split("@").map(Number);
  const go = () => {
    if (!playing) return;
    lastStepAt = performance.now();
    stepInFlight = true;
    send({ type: "step", years });
  };
  if (ms === 0) {
    cancelPending = nextFrame(go);
  } else {
    const timer = setTimeout(go, Math.max(0, ms - (performance.now() - lastStepAt)));
    cancelPending = () => clearTimeout(timer);
  }
}

// ---- Timeline scrubber ----

const scrub = $<HTMLInputElement>("#scrub");
const scrubLabel = $<HTMLSpanElement>("#scrub-label");
let seekInFlight = false;
let seekTarget: number | null = null;

/** Seeks to `year`, sending at most one seek at a time and coalescing the rest. */
function seek(year: number): void {
  if (seekInFlight) {
    seekTarget = year;
    return;
  }
  seekInFlight = true;
  send({ type: "seek", year });
}

scrub.addEventListener("input", () => {
  if (playing) playBtn.click(); // scrubbing pauses
  seek(Number(scrub.value));
});

// ---- Event log ----

const EVENT_TYPES: { type: SimEvent["type"]; label: string; on: boolean }[] = [
  { type: "founded", label: "founded", on: true },
  { type: "split", label: "split", on: true },
  { type: "absorbed", label: "absorbed", on: true },
  { type: "died", label: "died", on: true },
  { type: "centerMoved", label: "capital moved", on: false },
  { type: "sacked", label: "city sacked", on: true },
  { type: "takeover", label: "taken by outsiders", on: true },
  { type: "submitted", label: "submitted", on: true },
  { type: "freed", label: "vassal freed", on: true },
];
const eventsEl = $<HTMLOListElement>("#events");
const MAX_SHOWN = 300;
// Chronicle (headlines, the default) or every event with per-type filters.
let chronicleMode = true;
const modeSel = document.createElement("select");
modeSel.add(new Option("Chronicle", "chronicle"));
modeSel.add(new Option("All events", "all"));
modeSel.title = "Chronicle: kingships, unifications, titles, obituaries, big sacks, revolts and takeovers. All events: everything, filtered by type.";
const typeBoxes = document.createElement("span");
typeBoxes.className = "event-types";
typeBoxes.hidden = true;
modeSel.onchange = () => {
  chronicleMode = modeSel.value === "chronicle";
  typeBoxes.hidden = chronicleMode;
  renderEvents();
};
for (const t of EVENT_TYPES) {
  const label = document.createElement("label");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.checked = t.on;
  box.onchange = () => {
    t.on = box.checked;
    renderEvents();
  };
  label.append(box, ` ${t.label}`);
  typeBoxes.append(label);
}
$("#event-filters").append(modeSel, typeBoxes);

/** Sacks, revolts and takeovers this big make the chronicle */
const BIG_SACK_LOST = 1_500;
const BIG_KM2 = 5_000;
/** A vassal won or lost makes the chronicle if it has this many people (farmers) */
const BIG_VASSAL = 40_000;
const km2 = (cells: number) => cells * map.hexKm * map.hexKm * (Math.sqrt(3) / 2);
/** Whether an event is a headline (the chronicle's share of the event log). */
function headline(e: SimEvent): boolean {
  switch (e.type) {
    case "sacked":
      return e.lost >= BIG_SACK_LOST;
    case "split":
      return km2(e.cells.length) >= BIG_KM2;
    case "takeover":
      return km2(e.cells) >= BIG_KM2;
    case "submitted":
    case "freed":
      return e.people >= BIG_VASSAL;
    case "townSplit":
      return e.left >= BIG_SACK_LOST;
    default:
      return false; // births and deaths of big states come as titles and obituaries
  }
}

const land = (r: number) => `the land of ${regionNames[r] ?? `#${r}`}`;
function chronicleText(c: ChronicleEntry): string {
  switch (c.kind) {
    case "title": {
      const what = c.first ? `the first ${c.rank === 2 ? "empire" : "kingdom"}` : c.rank === 2 ? "an empire" : "a kingdom";
      const line = c.rising ? `${swatch(c.polity)} becomes ${what}` : `${swatch(c.polity)} shrinks to a kingdom`;
      return c.first ? `<b>${line}</b>` : line;
    }
    case "city":
      return `<b>${place(c.cell)} becomes the first city of ${fmtBig(c.mark)} people</b>${c.polity ? ` (held by ${swatch(c.polity)})` : ""}`;
    case "kingship":
      return c.from ? `Kingship of ${land(c.region)} passes from ${swatch(c.from)} to ${swatch(c.polity)}` : `${swatch(c.polity)} takes the kingship of ${land(c.region)}`;
    case "unite":
      return `<b>${swatch(c.polity)} unites ${land(c.region)}${c.first ? " for the first time" : ""}</b>`;
    case "disunite":
      return `The unity of ${land(c.region)} under ${swatch(c.polity)} ends`;
    case "obit": {
      const end = c.ending.cause === "absorbed" ? `Absorbed by ${swatch(c.ending.by)}.` : c.ending.cause === "outsiders" ? `Overthrown by outsiders, ${swatch(c.ending.by)}.` : "Collapsed.";
      const ks = [...new Set(c.kingships)].map((r) => regionNames[r] ?? `#${r}`);
      const kings = ks.length ? ` Held the kingship of the land${ks.length > 1 ? "s" : ""} of ${ks.length > 1 ? `${ks.slice(0, -1).join(", ")} and ${ks[ks.length - 1]}` : ks[0]}.` : "";
      return (
        `<b>Fall of ${swatch(c.polity)}</b> (years ${c.born}–${c.year}): at its height ${c.peakRank === 2 ? "an empire" : "a kingdom"} of ` +
        `${fmtBig(c.peakPeople)} people and ${fmtBig(km2(c.peakCells))} km².${kings} ${end}`
      );
    }
  }
}

function eventText(e: SimEvent): string {
  switch (e.type) {
    case "founded":
      return `${swatch(e.polity)} founded at ${place(e.center)}`;
    case "split":
      if (e.cause === "governor") return `A governor of ${swatch(e.parent)} made himself king: ${swatch(e.polity)}`;
      if (e.cause === "spared") return `${swatch(e.parent)} lost ${swatch(e.polity)}, which kept a king of its own`;
      return `${swatch(e.polity)} revolted from ${swatch(e.parent)} (${e.cells.length} cells)`;
    case "absorbed":
      return e.annexed ? `${swatch(e.by)} annexed its vassal ${swatch(e.polity)}` : `${swatch(e.polity)} absorbed by ${swatch(e.by)}`;
    case "submitted":
      return e.from ? `${swatch(e.polity)} changed sides, from ${swatch(e.from)} to ${swatch(e.to)}` : `${swatch(e.polity)} submitted to ${swatch(e.to)}`;
    case "freed":
      return e.cause === "broke"
        ? `${swatch(e.polity)} threw off ${swatch(e.from)}${e.heir ? "'s new king" : ""} after ${e.year - e.since} years`
        : `${swatch(e.polity)} is free: its overlord ${swatch(e.from)} fell`;
    case "died":
      return `${swatch(e.polity)} collapsed`;
    case "centerMoved":
      return `${swatch(e.polity)} moved its capital from ${place(e.from)} to ${place(e.to)}`;
    case "sacked":
      // "of X" is left out when the city is the one its holder is named after.
      return `${swatch(e.polity)} sacked ${place(e.center)}${names.get(e.from)?.place === e.center ? "" : `, a city of ${swatch(e.from)}`} (${fmtBig(e.lost)} people lost)`;
    case "takeover":
      return e.whole
        ? `Outsiders took over ${swatch(e.parent)}: a new dynasty, ${swatch(e.polity)}`
        : `Outsiders took ${e.cells} cells of ${swatch(e.parent)} and founded ${swatch(e.polity)}`;
    case "townSplit":
      return `The town of ${place(e.center)} quarrelled and split: ${fmtBig(e.left)} people ${e.daughter >= 0 ? `left for ${place(e.daughter)}` : "went back to their villages"}`;
  }
}

function eventCell(e: SimEvent): number {
  switch (e.type) {
    case "founded":
      return e.center;
    case "split":
      return e.cells[Math.floor(e.cells.length / 2)];
    case "centerMoved":
      return e.to;
    default:
      return e.center;
  }
}

/** Newest first, filtered, capped; each item jumps the map to its place. */
/** A state whose history the event log shows instead (0 = none): every event and chronicle line it is part of. */
let historyPolity = 0;
function eventInvolves(e: SimEvent, id: number): boolean {
  switch (e.type) {
    case "split":
    case "takeover":
      return e.polity === id || e.parent === id;
    case "absorbed":
      return e.polity === id || e.by === id;
    case "submitted":
      return e.polity === id || e.to === id || e.from === id;
    case "freed":
      return e.polity === id || e.from === id;
    case "sacked":
      return e.polity === id || e.from === id;
    default:
      return e.polity === id;
  }
}
function entryInvolves(c: ChronicleEntry, id: number): boolean {
  if (c.kind === "city") return false;
  if (c.polity === id) return true;
  if (c.kind === "kingship") return c.from === id;
  if (c.kind === "obit") return c.ending.cause !== "collapsed" && c.ending.by === id;
  return false;
}
/** Shows a state's history in the event log and scrolls to it. */
function showHistory(id: number): void {
  historyPolity = id;
  renderEvents();
  eventsEl.closest("section")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Newest first, capped; each item jumps the map to its place. The chronicle merges its entries with headline events by year. */
function renderEvents(): void {
  const shown = new Set(EVENT_TYPES.filter((t) => t.on).map((t) => t.type));
  const items: string[] = [];
  const push = (year: number, html: string, cell: number) => {
    items.push(`<li data-cell="${cell}"><span class="yr" title="${calendarYear(year)}">${year}</span>${html}</li>`);
  };
  const h = historyPolity;
  if (h) items.push(`<li class="history-head">History of ${swatch(h)}: ${polityOrigin(names, h)}. <button id="history-clear">Show all</button></li>`);
  let i = events.length - 1;
  let j = chronicleMode || h ? chronicle.length - 1 : -1;
  while ((i >= 0 || j >= 0) && items.length < MAX_SHOWN) {
    // Newest first; in a tie the chronicle entry (settled at the sample) goes above the events of that year.
    if (j >= 0 && (i < 0 || chronicle[j].year >= events[i].year)) {
      const c = chronicle[j--];
      if (!h || entryInvolves(c, h)) push(c.year, chronicleText(c), c.cell);
    } else {
      const e = events[i--];
      if (h ? eventInvolves(e, h) : chronicleMode ? headline(e) : shown.has(e.type)) push(e.year, eventText(e), eventCell(e));
    }
  }
  setHtml(eventsEl, items.join("") || `<li class="muted">No events yet.</li>`);
}

holdWhilePressed(eventsEl);

eventsEl.addEventListener("click", (ev) => {
  if ((ev.target as HTMLElement).id === "history-clear") {
    historyPolity = 0;
    renderEvents();
    return;
  }
  const li = (ev.target as HTMLElement).closest("li[data-cell]") as HTMLLIElement | null;
  if (!li) return;
  const cell = Number(li.dataset.cell);
  if (cell < 0) return;
  selected = cell;
  renderer.setHighlight(cell);
  renderer.focusCell(cell);
  send({ type: "query", cell });
});

// ---- Leaders (ui/leaderboard.ts) ----

const boardEl = $<HTMLTableElement>("#board");
holdWhilePressed(boardEl);
const kingRegionSel = $<HTMLSelectElement>("#king-region");
/** The region whose king list shows; -1 follows the clicked cell (or the region with the most kings) */
let kingRegion = -1;
kingRegionSel.onchange = () => {
  kingRegion = Number(kingRegionSel.value);
  renderBoard();
};
/** Fills the region picker (after the worker sends the regions). */
function fillKingRegions(): void {
  kingRegionSel.innerHTML = "";
  kingRegionSel.add(new Option("Region of the clicked cell", "-1"));
  regionNames.map((n, r) => [n, r] as const).sort((a, b) => a[0].localeCompare(b[0])).forEach(([n, r]) => kingRegionSel.add(new Option(`The land of ${n}`, `${r}`)));
  kingRegion = -1;
}
let boardTab = "polities";
let lastBoard: Board | null = null;
for (const b of document.querySelectorAll<HTMLButtonElement>("#board-tabs button")) {
  b.onclick = () => {
    boardTab = b.dataset.tab!;
    kingRegionSel.hidden = boardTab !== "kings";
    for (const o of document.querySelectorAll("#board-tabs button")) o.classList.toggle("on", o === b);
    renderBoard();
  };
}

/** One clickable row (jumps to `cell`); cells are HTML. */
const boardRow = (cell: number, tds: string[]) => `<tr data-cell="${cell}">${tds.join("")}</tr>`;
const td = (html: string, cls = "") => `<td${cls ? ` class="${cls}"` : ""}>${html}</td>`;

function renderBoard(): void {
  const b = lastBoard;
  if (!b) return;
  const rows: string[] = [];
  if (boardTab === "polities") {
    b.polities.forEach((p, k) =>
      rows.push(boardRow(p.center, [td(`${k + 1}`, "muted"), td(swatch(p.id)), td(fmtBig(p.people), "num"), td(polityTitle(p.cells, map.hexKm, (fields?.cityAt[p.center] ?? 0) > 0).replace(/^an? /, ""), "muted")])),
    );
  } else if (boardTab === "cities") {
    b.cities.forEach((c, k) =>
      rows.push(boardRow(c.cell, [td(`${k + 1}`, "muted"), td(place(c.cell)), td(fmtBig(c.people), "num"), td(c.holder ? swatch(c.holder) : "unclaimed", "muted")])),
    );
  } else if (boardTab === "kings") {
    // The king list of one region: each king's reign, from taking the kingship to the next king, or to its state's end.
    let r = kingRegion;
    if (r < 0 && regions && selected >= 0) r = regions.of[selected];
    if (r < 0) {
      const count = new Map<number, number>();
      for (const e of chronicle) if (e.kind === "kingship") count.set(e.region, (count.get(e.region) ?? 0) + 1);
      r = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? -1;
    }
    const reigns = chronicle.filter((e): e is ChronicleEntry & { kind: "kingship" } => e.kind === "kingship" && e.region === r);
    const unifiers = new Set(chronicle.filter((e) => e.kind === "unite" && e.region === r).map((e) => (e as { polity: number }).polity));
    if (r >= 0) rows.push(`<tr><td colspan="3" class="muted wrap">Kings of ${land(r)}${reigns.length ? "" : ": none yet"}</td></tr>`);
    reigns.forEach((k, i) => {
      const ended = events.find((e) => (e.type === "absorbed" || e.type === "died") && e.polity === k.polity)?.year;
      const next = reigns[i + 1]?.year;
      const end = next === undefined ? (ended ?? "now") : Math.min(next, Math.max(k.year, ended ?? next));
      rows.push(boardRow(k.cell, [td(`${k.year}–${end}`, "muted"), td(swatch(k.polity), "wrap"), td(unifiers.has(k.polity) ? "united it" : "", "muted")]));
    });
  } else {
    const r = b.records;
    // Two columns, with the value and year on a second line, so the panel never scrolls sideways.
    const rec = (label: string, cell: number, what: string, value: string, year: number | null) =>
      rows.push(boardRow(cell, [td(label, "muted"), td(`${what}<br><span class="muted">${value}${year === null ? "" : `, year ${year}`}</span>`, "wrap")]));
    if (r.polityPeople) rec("most people", r.polityPeople.cell, swatch(r.polityPeople.polity), fmtBig(r.polityPeople.value), r.polityPeople.year);
    if (r.polityCells) rec("most land", r.polityCells.cell, swatch(r.polityCells.polity), `${r.polityCells.value} cells`, r.polityCells.year);
    if (r.city) rec("biggest city", r.city.cell, place(r.city.cell), fmtBig(r.city.value), r.city.year);
    if (b.longestLived) {
      const p = b.longestLived;
      rec("longest-lived", names.get(p.polity)?.seat ?? -1, swatch(p.polity), `${p.years} years`, null);
    }
    let sack: (SimEvent & { type: "sacked" }) | null = null;
    for (const e of events) if (e.type === "sacked" && (!sack || e.lost > sack.lost)) sack = e;
    if (sack) rec("worst sack", sack.center, `${place(sack.center)} by ${swatch(sack.polity)}`, `${fmtBig(sack.lost)} lost`, sack.year);
    const seat = names.mostSeated();
    if (seat && seat.count > 1) rec("most states", seat.place, place(seat.place), `${seat.count}`, null);
    rows.push(`<tr><td colspan="2" class="muted wrap">Records are sampled every ${RECORD_EVERY} years.</td></tr>`);
  }
  setHtml(boardEl, rows.join("") || `<tr><td class="muted">Nothing yet.</td></tr>`);
}

boardEl.addEventListener("click", (ev) => {
  const tr = (ev.target as HTMLElement).closest("tr[data-cell]") as HTMLTableRowElement | null;
  const cell = tr ? Number(tr.dataset.cell) : -1;
  if (cell < 0) return;
  selected = cell;
  renderer.setHighlight(cell);
  renderer.focusCell(cell);
  send({ type: "query", cell });
});

// ---- Worker messages ----

const plots = [
  { plot, value: (s: SimStats) => s.totalPopulation },
  { plot: polityPlot, value: (s: SimStats) => s.polityCount },
  { plot: largestPlot, value: (s: SimStats) => s.largestShare },
  { plot: asabiyyaPlot, value: (s: SimStats) => s.meanAsabiyya },
  { plot: urbanPlot, value: (s: SimStats) => s.urbanShare },
];

/** Stops the run and says why, where the year shows. */
function showError(message: string): void {
  playing = false;
  playBtn.textContent = "Play";
  stepInFlight = seekInFlight = false;
  seekTarget = null;
  yearEl.textContent = `The simulation stopped: ${message}. Reset to start again.`;
}
worker.onerror = (e) => showError(e.message || "the worker failed to load");

worker.onmessage = (e: MessageEvent<FromWorker>) => {
  const msg = e.data;
  if (msg.type === "state") {
    const { stats } = msg;
    fields = msg.fields;
    setOverlords(overlordsOf(fields));
    playBtn.disabled = false; // enabled once the worker has a sim

    if (msg.history) {
      const xs = msg.history.map((s) => s.year);
      for (const p of plots) p.plot.setData(xs, msg.history.map(p.value));
    } else {
      for (const p of plots) p.plot.push(stats.year, p.value(stats));
    }
    events = msg.events.replace ? msg.events.items : events.concat(msg.events.items);
    cities = msg.cities.replace ? msg.cities.items : cities.concat(msg.cities.items);
    chronicle = msg.chronicle.replace ? msg.chronicle.items : chronicle.concat(msg.chronicle.items);
    updateKings();
    if (msg.events.replace) names.reset();
    // A new run (or a rewritten future) may not have this state at all.
    if (historyPolity && msg.events.replace && !msg.events.items.some((e) => e.polity === historyPolity)) historyPolity = 0;
    const capitalOf = new Map<number, number>();
    for (let k = 0; k < fields.capitals.length; k++) capitalOf.set(fields.capitalIds[k], fields.capitals[k]);
    names.sync(events, cities, (id) => capitalOf.get(id) ?? -1);
    renderEvents();
    lastBoard = msg.board;
    renderBoard();

    scrub.max = String(msg.maxYear);
    if (!seekInFlight || msg.to === "seek") scrub.value = String(stats.year); // a late step must not pull the thumb from under the mouse
    scrubLabel.textContent = `Year ${stats.year} of ${msg.maxYear}`;
    if (current.id !== "cultureRegion") renderer.setBorders(borderLines(grid, map.land, fields.owner));
    showCities(fields);
    yearEl.textContent = `${calendarYear(stats.year)} (year ${stats.year})`;
    statsEl.innerHTML = `
      <dt>population</dt><dd>${fmtBig(stats.totalPopulation)}</dd>
      <dt>in irrigated cells</dt><dd>${(stats.riverShare * 100).toFixed(1)}%</dd>
      <dt>in cities</dt><dd>${fmtBig(stats.urbanPopulation)}</dd>
      <dt>largest city</dt><dd>${fmtBig(stats.largestCity)}</dd>`;
    if (current.dynamic) showOverlay();
    if (current.id === "trade") askTrade();
    if (selected >= 0) send({ type: "query", cell: selected });

    if (msg.to === "seek") {
      seekInFlight = false;
      if (seekTarget !== null) {
        const next = seekTarget;
        seekTarget = null;
        seek(next);
      }
    }
    if (msg.to === "step") stepInFlight = false;
    if (playing) scheduleStep();
  } else if (msg.type === "trade") {
    tradeAsked = false;
    if (current.id === "trade") renderer.setRoutes(msg.lines);
  } else if (msg.type === "error") {
    showError(msg.message);
  } else if (msg.type === "world") {
    names.reset(cellNames(map.land, msg.culture, msg.seed));
    regions = msg.regions;
    regionNames = regions.cultures.map((c, r) => regionName(c, msg.seed, r));
    showRegionLabels();
    fillKingRegions();
    if (current.id === "cultureRegion") showOverlay();
    updateBorders();
  } else if (msg.type === "cell") {
    const c = msg.info;
    const row = Math.floor(c.cell / grid.width);
    const rows: [string, string][] = [
      ["place", c.land ? names.cell(c.cell) : "—"],
      ["region", regions && regions.of[c.cell] >= 0 ? land(regions.of[c.cell]) : "—"],
      ["cell", `${c.cell} (${c.cell - row * grid.width}, ${row})`],
      ...(map.lat && map.lon
        ? ([["lat, lon", `${map.lat[c.cell].toFixed(2)}, ${map.lon[c.cell].toFixed(2)}`]] as [string, string][])
        : []),
      ["land", c.land ? "yes" : "sea"],
      ["elevation", `${c.elevation.toFixed(0)} m`],
      ["rainfall", `${c.rainfall.toFixed(0)} mm`],
      ["slope", c.slope.toFixed(4)],
      ["marsh", c.marsh.toFixed(2)],
      ["oasis", c.oasis.toFixed(2)],
      ["playa", c.playa.toFixed(2)],
      ["Ymax", fmt(c.Ymax)],
      ["river access", c.riverAccess.toFixed(2)],
      ["L", fmt(c.L)],
      ["P", fmt(c.P)],
      ["S", fmt(c.S)],
      ["A", c.A.toFixed(3)],
      ["culture", c.culture.map((x) => x.toFixed(2)).join(", ")],
      ["frontier strength", c.frontier.toFixed(2)],
      ["culture vs capital", c.owner ? c.cultureToCapital.toFixed(2) : "—"],
      ["owner", c.owner ? swatch(c.owner) : "unclaimed"],
      ["owner's Π here", fmt(c.proj)],
    ];
    if (c.polity) {
      const p = c.polity;
      rows.push(
        ["polity", `${polityTitle(p.cells, map.hexKm, fields?.cityAt[p.center] ? true : false)}: ${polityOrigin(names, p.id)}`],
        ["capital", `${place(p.center)} (cell ${p.center})`],
        ["polity power", fmt(p.power)],
        ["polity cells", `${p.cells}`],
        ["polity people", fmtBig(p.population)],
      );
    }
    inspectEl.innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
    const story = storyHtml(c, {
      year: fields?.year ?? 0,
      hexKm: map.hexKm,
      place: (cell) => names.cell(cell),
      region: (cell) => (regions && regions.of[cell] >= 0 ? regionNames[regions.of[cell]] : ""),
      polity: swatch,
      origin: (id) => polityOrigin(names, id),
      title: (cells, center) => polityTitle(cells, map.hexKm, (fields?.cityAt[center] ?? 0) > 0),
      namesake: (id) => names.get(id)?.place ?? -1,
      kingships: (id) => [...kings.entries()].filter(([, k]) => k === id).map(([r]) => regionNames[r]),
      unities: (id) => [...united.entries()].filter(([, k]) => k === id).map(([r]) => regionNames[r]),
      insecurity: fields?.insecurity[c.cell] ?? 0,
      fmtBig,
    });
    setHtml(storyEl, story + (c.polity ? `<p><button id="history-btn" data-id="${c.polity.id}">History of ${names.name(c.polity.id)}</button></p>` : ""));
    if (boardTab === "kings") renderBoard();
    explainEl.innerHTML = explainHtml(c, { year: fields?.year ?? 0, hysteresis: config.hysteresis, foodPerPerson: FOOD_PER_PERSON, wallStrength: config.walls && config.cities ? config.wallStrength : 0, tolls: config.tolls && config.cities, fmt, fmtBig });
  }
};


// Space plays and pauses (as in grand strategy games), unless typing in a field.
window.addEventListener("keydown", (e) => {
  if (e.code !== "Space" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target as HTMLElement;
  if (t.isContentEditable || (t instanceof HTMLInputElement && t.type !== "checkbox" && t.type !== "range") || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
  e.preventDefault(); // no page scroll, and no second toggle from a focused button
  playBtn.click();
});

playBtn.onclick = () => {
  playing = !playing;
  playBtn.textContent = playing ? "Pause" : "Play";
  if (playing) {
    lastStepAt = 0;
    scheduleStep();
  }
};
const seedBox = $<HTMLInputElement>("#seed");
seedBox.value = `${seed}`;
/** Uses the seed in the box (and puts it in the URL, so the page can be reloaded or shared), then restarts. */
function resetWithSeed(next: number): void {
  seed = Number.isFinite(next) && next >= 0 ? Math.floor(next) : seed;
  seedBox.value = `${seed}`;
  const url = new URL(location.href);
  url.searchParams.set("seed", `${seed}`);
  history.replaceState(null, "", url);
  send({ type: "reset", seed });
}
$<HTMLButtonElement>("#reset").onclick = () => resetWithSeed(Number(seedBox.value));
$<HTMLButtonElement>("#new-seed").onclick = () => resetWithSeed(Math.floor(Math.random() * 1_000_000)); // UI only: the sim's randomness is seeded

send({ type: "init", map, config, seed });

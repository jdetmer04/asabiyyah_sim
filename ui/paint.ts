import { cellAt, type HexGrid } from "../sim/grid";
import type { WorldMap } from "../sim/map";
import {
  applyEdits,
  brushCells,
  editsFromFile,
  editsToFile,
  joinSections,
  nearestEdge,
  nearestVertex,
  PaintEdits,
  vertexExportable,
  type PaintFile,
  type PaintSections,
  type PaintLayer,
} from "./paintEdits";
import type { EdgeLine } from "./render/edgeLayer";
import type { Renderer } from "./render/renderer";

/** What the paint tool needs from the app. */
export interface PaintHost {
  readonly grid: HexGrid;
  /** The map as loaded; it already contains the edits in its header. */
  readonly baseMap: WorldMap;
  readonly mapName: string;
  readonly renderer: Renderer;
  /** The displayed map changed (edits applied): recompute statics, redraw overlays and markers. */
  mapChanged(map: WorldMap): void;
  /** Restart the run on this map. */
  applyToRun(map: WorldMap): void;
  /** Switch the map mode to the overlay with this id. */
  showOverlay(id: string): void;
}

/** Map mode shown while painting each layer. */
const LAYER_OVERLAY: Record<PaintLayer, string> = {
  land: "terrain",
  marsh: "marsh",
  river: "terrain",
  cataract: "terrain",
  rain: "rainfall",
};
const MARK: Record<string, [number, number, number, number]> = {
  edit: [1, 0.42, 0.08, 1],
  off: [1, 0.2, 0.75, 1],
  hover: [1, 1, 1, 0.85],
};
const MAX_UNDO = 100;

/**
 * The in-app paint tool (docs/core-rules.md, "Paint tool"): brushes for
 * land/sea, marsh, river edges, cataracts and rainfall over the pipeline's
 * map. Edits show live; "Apply to run" restarts the run on the painted map;
 * "Export" downloads the paint.json that tools/pipeline reads, which keeps
 * the pipeline the source of truth.
 */
export class PaintTool {
  active = false;
  private readonly edits: PaintEdits;
  private readonly undoStack: PaintEdits[] = [];
  private map: WorldMap;
  /** Loaded edits that don't fit this map (the two maps share one paint.json): exported again as they came. */
  private elsewhere: PaintSections = {};
  /** Edit set (as JSON) that was last exported or loaded, and the one the run uses. */
  private savedJson: string;
  private runJson: string;
  private stroke: { base: WorldMap; before: PaintEdits; touched: Set<number>; last: [number, number] | null } | null = null;
  private hover: EdgeLine[] = [];
  private refreshPending = false;
  private message = "";

  private readonly $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  private readonly panel = this.$<HTMLElement>("paint-panel");
  private readonly toggleBtn = this.$<HTMLButtonElement>("paint-toggle");
  private readonly statusEl = this.$<HTMLParagraphElement>("paint-status");

  constructor(
    private readonly host: PaintHost,
    initial: PaintFile | null,
  ) {
    const loaded = initial ? editsFromFile(initial, host.baseMap, host.grid) : null;
    this.edits = loaded?.edits ?? new PaintEdits();
    if (loaded) this.elsewhere = loaded.elsewhere;
    this.map = host.baseMap; // the header edits are already in it
    this.savedJson = this.runJson = this.editsJson();
    if (loaded?.skipped) this.message = `${loaded.skipped} edits from the map file don't fit this map; exports keep them.`;

    this.toggleBtn.onclick = () => this.setActive(!this.active);
    for (const el of document.querySelectorAll<HTMLInputElement>('input[name="paint-layer"]')) {
      el.onchange = () => this.layerChanged();
    }
    const marshOut = this.$<HTMLOutputElement>("paint-marsh-out");
    const rainOut = this.$<HTMLOutputElement>("paint-rain-out");
    this.$<HTMLInputElement>("paint-marsh").oninput = (e) => (marshOut.value = Number((e.target as HTMLInputElement).value).toFixed(1));
    this.$<HTMLInputElement>("paint-rain").oninput = (e) => {
      const v = Number((e.target as HTMLInputElement).value);
      rainOut.value = `${v > 0 ? "+" : ""}${v}`;
    };
    this.$<HTMLButtonElement>("paint-undo").onclick = () => this.undo();
    this.$<HTMLButtonElement>("paint-clear").onclick = () => {
      if (!this.edits.size) return;
      this.pushUndo(this.edits.clone());
      for (const l of ["land", "marsh", "rain", "river", "cataract"] as const) this.edits.layer(l).clear();
      this.refresh();
    };
    this.$<HTMLButtonElement>("paint-apply").onclick = () => {
      this.runJson = this.editsJson();
      host.applyToRun(this.map);
      this.updateStatus();
    };
    this.$<HTMLButtonElement>("paint-export").onclick = () => this.export();
    const fileInput = this.$<HTMLInputElement>("paint-file");
    this.$<HTMLButtonElement>("paint-import").onclick = () => fileInput.click();
    fileInput.onchange = async () => {
      const f = fileInput.files?.[0];
      fileInput.value = "";
      if (f) this.import(await f.text());
    };
    window.addEventListener("keydown", (e) => {
      if (this.active && (e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        this.undo();
      }
    });
    window.addEventListener("beforeunload", (e) => {
      if (this.editsJson() !== this.savedJson) e.preventDefault();
    });
    this.updateStatus();
  }

  /** The displayed map: the loaded map with the current edits. */
  get currentMap(): WorldMap {
    return this.map;
  }

  setActive(on: boolean): void {
    this.active = on;
    this.panel.hidden = !on;
    this.toggleBtn.classList.toggle("on", on);
    document.body.classList.toggle("painting", on);
    if (on) this.host.showOverlay(LAYER_OVERLAY[this.layer]);
    this.hover = [];
    this.updateMarks();
  }

  // ---- Pointer (world coordinates) ----

  pointerDown(x: number, y: number): void {
    this.stroke = { base: this.map, before: this.edits.clone(), touched: new Set(), last: null };
    this.paintTo(x, y);
  }

  pointerMove(x: number, y: number, buttons: number): void {
    if (this.stroke && buttons & 1) this.paintTo(x, y);
    this.setHover(x, y);
  }

  pointerUp(): void {
    if (!this.stroke) return;
    if (this.editsJsonOf(this.stroke.before) !== this.editsJson()) this.pushUndo(this.stroke.before);
    this.stroke = null;
    this.updateStatus();
  }

  pointerLeave(): void {
    this.hover = [];
    this.updateMarks();
  }

  // ---- Painting ----

  private get layer(): PaintLayer {
    return (document.querySelector<HTMLInputElement>('input[name="paint-layer"]:checked')?.value ?? "land") as PaintLayer;
  }

  private radio(name: string): string {
    return document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value;
  }

  private get erasing(): boolean {
    return this.$<HTMLInputElement>("paint-erase").checked;
  }

  private get radius(): number {
    return Number(this.$<HTMLSelectElement>("paint-brush").value);
  }

  private layerChanged(): void {
    for (const el of document.querySelectorAll<HTMLElement>(".paint-opt")) el.hidden = el.dataset.layer !== this.layer;
    this.$<HTMLElement>("paint-brush-row").hidden = this.layer === "river" || this.layer === "cataract";
    this.host.showOverlay(LAYER_OVERLAY[this.layer]);
    this.updateMarks();
  }

  /** Paints along the segment from the last pointer position, so fast drags leave no gaps. */
  private paintTo(x: number, y: number): void {
    const s = this.stroke!;
    if (this.layer === "cataract") {
      if (!s.last) this.paintAt(x, y);
    } else {
      const [x0, y0] = s.last ?? [x, y];
      const steps = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / 0.25));
      for (let i = s.last ? 1 : 0; i <= steps; i++) this.paintAt(x0 + ((x - x0) * i) / steps, y0 + ((y - y0) * i) / steps);
    }
    s.last = [x, y];
    this.scheduleRefresh();
  }

  private paintAt(x: number, y: number): void {
    const { grid } = this.host;
    const s = this.stroke!;
    const cell = cellAt(grid, x, y);
    if (cell < 0) return;
    const base = this.host.baseMap;
    const layer = this.layer;
    switch (layer) {
      case "land": {
        const v = Number(this.radio("paint-land"));
        for (const c of brushCells(grid, cell, this.radius)) this.set("land", c, v, base.land[c]);
        break;
      }
      case "marsh": {
        const v = Number(this.$<HTMLInputElement>("paint-marsh").value);
        for (const c of brushCells(grid, cell, this.radius)) {
          if (s.base.land[c]) this.set("marsh", c, v, base.marsh?.[c] ?? 0);
        }
        break;
      }
      case "rain": {
        // Each cell changes once per stroke, by the slider's amount.
        const dv = Number(this.$<HTMLInputElement>("paint-rain").value);
        for (const c of brushCells(grid, cell, this.radius)) {
          if (!s.base.land[c] || s.touched.has(c)) continue;
          s.touched.add(c);
          this.set("rain", c, Math.max(0, Math.round(s.base.rainfall[c] + dv)), base.rainfall[c]);
        }
        break;
      }
      case "river": {
        const e = nearestEdge(grid, cell, x, y);
        if (e < 0) break;
        const other = grid.neighbors[Math.floor(e / 3) * 6 + (e % 3)];
        if (!s.base.land[Math.floor(e / 3)] || !s.base.land[other]) break;
        const flow = this.radio("paint-river") === "on" ? Math.max(1, Number(this.$<HTMLInputElement>("paint-flow").value)) : 0;
        // On over an existing river (or off where there is none) changes nothing.
        if (!this.erasing && !this.edits.river.has(e) && (flow > 0) === base.riverFlow[e] > 0) break;
        this.set("river", e, flow, base.riverFlow[e]);
        break;
      }
      case "cataract": {
        const v = nearestVertex(grid, cell, x, y);
        if (!vertexExportable(base, grid, v)) {
          this.message = "Cataracts can't sit on the map edge.";
          break;
        }
        this.set("cataract", v, Number(this.radio("paint-cataract")), base.cataract?.[v] ?? 0);
        break;
      }
    }
  }

  /**
   * Sets an edit, or removes it in erase mode. Painting the loaded map's own
   * value where there is no edit adds nothing; existing edits are kept
   * explicit, because the map's header edits match its values too.
   */
  private set(layer: PaintLayer, key: number, value: number, baseValue: number): void {
    const m = this.edits.layer(layer);
    if (this.erasing) m.delete(key);
    else if (m.has(key) || Math.abs(value - baseValue) > 1e-6) m.set(key, value);
  }

  // ---- Undo, import, export ----

  private pushUndo(state: PaintEdits): void {
    this.undoStack.push(state);
    if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
  }

  private undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.edits.copyFrom(prev);
    this.refresh();
  }

  private import(text: string): void {
    try {
      const { edits, skipped, elsewhere } = editsFromFile(JSON.parse(text) as PaintFile, this.host.baseMap, this.host.grid);
      this.elsewhere = joinSections(this.elsewhere, elsewhere);
      this.pushUndo(this.edits.clone());
      for (const l of ["land", "marsh", "rain", "river", "cataract"] as const) {
        for (const [k, v] of edits.layer(l)) this.edits.layer(l).set(k, v);
      }
      this.message = `Imported ${edits.size} edits${skipped ? `; ${skipped} don't fit this map (exports keep them)` : ""}.`;
      this.refresh();
    } catch (err) {
      this.message = `Import failed: ${(err as Error).message}`;
      this.updateStatus();
    }
  }

  private export(): void {
    try {
      const file = editsToFile(this.host.baseMap, this.host.grid, this.edits, this.host.mapName, this.elsewhere);
      const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1) + "\n"], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "paint.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.savedJson = this.editsJson();
      this.message = "Exported. Save it as tools/pipeline/corrections/paint.json and rerun build_map.";
    } catch (err) {
      this.message = `Export failed: ${(err as Error).message}`;
    }
    this.updateStatus();
  }

  // ---- Display ----

  private scheduleRefresh(): void {
    if (this.refreshPending) return;
    this.refreshPending = true;
    requestAnimationFrame(() => {
      this.refreshPending = false;
      this.refresh();
    });
  }

  private refresh(): void {
    const prev = this.map;
    this.map = applyEdits(this.host.baseMap, this.host.grid, this.edits);
    const { renderer } = this.host;
    if (this.map.land !== prev.land) renderer.setLand(this.map.land);
    if (this.map.riverFlow !== prev.riverFlow) renderer.setRivers(this.map.riverFlow);
    this.host.mapChanged(this.map);
    this.updateMarks();
    this.updateStatus();
  }

  private setHover(x: number, y: number): void {
    const { grid } = this.host;
    const cell = cellAt(grid, x, y);
    this.hover = [];
    if (cell >= 0) {
      if (this.layer === "river") {
        const e = nearestEdge(grid, cell, x, y);
        if (e >= 0) this.hover.push({ cell: Math.floor(e / 3), dir: e % 3, width: 0.1, color: MARK.hover });
      } else if (this.layer !== "cataract") {
        for (const c of brushCells(grid, cell, this.radius)) this.hover.push(...outline(c, 0.07, MARK.hover));
      }
    }
    this.updateMarks();
  }

  /** Outlines the current layer's edits, plus the brush under the pointer. */
  private updateMarks(): void {
    if (!this.active) {
      this.host.renderer.setPaintMarks([]);
      return;
    }
    const lines: EdgeLine[] = [];
    const layer = this.layer;
    if (layer === "river") {
      for (const [e, flow] of this.edits.river) {
        lines.push({ cell: Math.floor(e / 3), dir: e % 3, width: flow > 0 ? 0.06 : 0.1, color: flow > 0 ? MARK.edit : MARK.off });
      }
    } else if (layer !== "cataract") {
      // (Cataracts are drawn as markers by the host.)
      for (const [c] of this.edits.layer(layer)) lines.push(...outline(c, 0.1, MARK.edit));
    }
    this.host.renderer.setPaintMarks(lines.concat(this.hover));
  }

  private updateStatus(): void {
    const e = this.edits;
    const parts = [
      [e.land.size, "land/sea"],
      [e.marsh.size, "marsh"],
      [e.river.size, "river"],
      [e.cataract.size, "cataract"],
      [e.rain.size, "rain"],
    ]
      .filter(([n]) => n)
      .map(([n, l]) => `${n} ${l}`);
    const now = this.editsJson();
    const lines = [
      `${e.size} edits${parts.length ? ` (${parts.join(", ")})` : ""}.`,
      now === this.runJson ? "The run uses them." : "Not in the run yet: Apply to run.",
      now === this.savedJson ? "" : "Not exported.",
      this.message,
    ];
    this.statusEl.textContent = lines.filter(Boolean).join(" ");
    this.message = "";
  }

  private editsJson(): string {
    return this.editsJsonOf(this.edits);
  }

  private editsJsonOf(edits: PaintEdits): string {
    return JSON.stringify(["land", "marsh", "rain", "river", "cataract"].map((l) => [...edits.layer(l as PaintLayer)].sort((a, b) => a[0] - b[0])));
  }
}

function outline(cell: number, width: number, color: EdgeLine["color"]): EdgeLine[] {
  return [0, 1, 2, 3, 4, 5].map((dir) => ({ cell, dir, width, color }));
}

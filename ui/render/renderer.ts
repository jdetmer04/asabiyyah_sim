import { cellCenter, HEX_RADIUS, type HexGrid } from "../../sim/grid";
import type { WorldMap } from "../../sim/map";
import { nextFrame } from "../frame";
import { Camera } from "./camera";
import { EdgeLayer, riverLines, type EdgeLine } from "./edgeLayer";
import { HexLayer, Palette, type HexStyle } from "./hexLayer";

/** Owns the WebGL2 context and draws the map on demand. */
export class Renderer {
  readonly camera = new Camera();
  private readonly gl: WebGL2RenderingContext;
  private readonly hexes: HexLayer;
  private readonly rivers: EdgeLayer;
  private readonly borders: EdgeLayer;
  private readonly highlight: EdgeLayer;
  private readonly paintMarks: EdgeLayer;
  private style: HexStyle = { palette: Palette.Terrain, min: 0, max: 1, log: false };
  private showRivers = true;
  private showBorders = true;
  private pending = false;
  /** False until the view has been fitted to a canvas with a real size (a hidden tab starts at 0 x 0). */
  private fitted = false;
  /** Called after each draw, e.g. to reposition HTML labels. */
  onDraw: (() => void) | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly grid: HexGrid,
    map: WorldMap,
  ) {
    const gl = canvas.getContext("webgl2", { antialias: true });
    if (!gl) throw new Error("WebGL2 is not available in this browser.");
    this.gl = gl;
    this.hexes = new HexLayer(gl, grid.width, grid.height, map.land, map.elevation);
    this.rivers = new EdgeLayer(gl, grid);
    this.rivers.setLines(riverLines(grid, map.riverFlow));
    this.borders = new EdgeLayer(gl, grid, 1.5);
    this.highlight = new EdgeLayer(gl, grid, 2.5);
    this.paintMarks = new EdgeLayer(gl, grid, 1.5);
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    this.fitMap();
  }

  fitMap(): void {
    this.fitted = this.canvas.clientWidth > 1 && this.canvas.clientHeight > 1;
    const [x1, y1] = cellCenter(this.grid, this.grid.cellCount - 1);
    this.camera.fit(-0.5, -HEX_RADIUS, x1 + 1, y1 + HEX_RADIUS);
    this.requestDraw();
  }

  setOverlay(values: Float32Array, style: HexStyle): void {
    this.hexes.setValues(values);
    this.style = style;
    this.requestDraw();
  }

  /** Redraws the static map layers after the paint tool changed them. */
  setLand(land: Uint8Array): void {
    this.hexes.setLand(land);
    this.requestDraw();
  }

  setRivers(riverFlow: Float32Array): void {
    this.rivers.setLines(riverLines(this.grid, riverFlow));
    this.requestDraw();
  }

  /** Outlines of painted cells and edges (paint mode only). */
  setPaintMarks(lines: readonly EdgeLine[]): void {
    this.paintMarks.setLines(lines);
    this.requestDraw();
  }

  setBorders(lines: readonly EdgeLine[]): void {
    this.borders.setLines(lines);
    this.requestDraw();
  }

  /** Outlines one cell (or nothing, for -1). */
  setHighlight(cell: number): void {
    const lines =
      cell < 0
        ? []
        : [0, 1, 2, 3, 4, 5].map((dir) => ({ cell, dir, width: 0.12, color: [1, 1, 1, 0.95] as [number, number, number, number] }));
    this.highlight.setLines(lines);
    this.requestDraw();
  }

  /** Centers the view on a cell, zooming in if the view is far out. */
  focusCell(cell: number, minZoom = 14): void {
    const [x, y] = cellCenter(this.grid, cell);
    this.camera.cx = x;
    this.camera.cy = y;
    this.camera.zoom = Math.max(this.camera.zoom, minZoom);
    this.requestDraw();
  }

  setShowBorders(show: boolean): void {
    this.showBorders = show;
    this.requestDraw();
  }

  setShowRivers(show: boolean): void {
    this.showRivers = show;
    this.requestDraw();
  }

  requestDraw(): void {
    if (this.pending) return;
    this.pending = true;
    nextFrame(() => {
      this.pending = false;
      this.draw();
    });
  }

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.camera.width = Math.max(1, w);
    this.camera.height = Math.max(1, h);
    if (!this.fitted) this.fitMap();
    this.requestDraw();
  }

  private draw(): void {
    const { gl } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.07, 0.07, 0.08, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const view = this.camera.viewUniform();
    // Grid lines appear once hexes are big enough to read (~14px to ~30px wide).
    const gridAlpha = Math.min(1, Math.max(0, (this.camera.zoom - 14) / 16));
    this.hexes.draw(view, this.style, gridAlpha);
    if (this.showBorders) this.borders.draw(view, this.camera.zoom);
    if (this.showRivers) this.rivers.draw(view, this.camera.zoom);
    this.paintMarks.draw(view, this.camera.zoom);
    this.highlight.draw(view, this.camera.zoom);
    this.onDraw?.();
  }
}

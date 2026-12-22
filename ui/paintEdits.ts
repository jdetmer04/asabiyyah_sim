import { cellAt, cellCenter, cornerOffset, edgeCorners, vertexCount, vertexId, vertexPosition, type HexGrid } from "../sim/grid";
import type { WorldMap } from "../sim/map";

/**
 * The paint tool's data (docs/core-rules.md, "Paint tool"): edits over the
 * pipeline's map, and their exchange format with tools/pipeline/paint.py.
 * No DOM here; ui/paint.ts is the controller.
 */

export type PaintLayer = "land" | "marsh" | "river" | "cataract" | "rain";
const PAINT_LAYERS: readonly PaintLayer[] = ["land", "marsh", "river", "cataract", "rain"];

/**
 * Every value is absolute (what the cell, edge or vertex should be), so
 * applying edits to a map that already has them changes nothing.
 */
export class PaintEdits {
  /** cell -> 1 land, 0 sea */
  readonly land = new Map<number, number>();
  /** cell -> marsh fraction 0..1 */
  readonly marsh = new Map<number, number>();
  /** cell -> annual rainfall, mm */
  readonly rain = new Map<number, number>();
  /** edge -> river flow, m^3/s; 0 = no river */
  readonly river = new Map<number, number>();
  /** vertex -> 1 cataract, 0 none */
  readonly cataract = new Map<number, number>();

  layer(l: PaintLayer): Map<number, number> {
    return this[l];
  }

  get size(): number {
    return PAINT_LAYERS.reduce((n, l) => n + this[l].size, 0);
  }

  clone(): PaintEdits {
    const out = new PaintEdits();
    out.copyFrom(this);
    return out;
  }

  copyFrom(other: PaintEdits): void {
    for (const l of PAINT_LAYERS) {
      this[l].clear();
      for (const [k, v] of other[l]) this[l].set(k, v);
    }
  }
}

/** The two vertices at the ends of an edge. */
function edgeVertices(grid: HexGrid, edge: number): [number, number] {
  const cell = Math.floor(edge / 3);
  const [ka, kb] = edgeCorners(edge % 3);
  return [vertexId(grid, cell, ka), vertexId(grid, cell, kb)];
}

/**
 * The map with edits applied, as the pipeline would build it (except that
 * rivers are not rerouted: a painted-on river is a barrier and irrigates but
 * is not in the travel network; a painted-off river also cuts the network).
 */
export function applyEdits(base: WorldMap, grid: HexGrid, edits: PaintEdits): WorldMap {
  if (edits.size === 0) return base;
  const n = grid.cellCount;
  const land = base.land.slice();
  const rainfall = base.rainfall.slice();
  const slope = base.slope.slice();
  const marsh = base.marsh ? base.marsh.slice() : new Float32Array(n);
  const riverFlow = base.riverFlow.slice();
  const vertexDown = base.vertexDown.slice();
  const cataract = base.cataract ? base.cataract.slice() : new Uint8Array(vertexCount(base.width, base.height));

  for (const [c, v] of edits.land) {
    land[c] = v ? 1 : 0;
    if (!v) rainfall[c] = slope[c] = 0; // the pipeline zeroes these on sea
  }
  for (const [c, v] of edits.rain) if (land[c]) rainfall[c] = Math.max(0, v);
  for (const [c, v] of edits.marsh) marsh[c] = v;
  for (let c = 0; c < n; c++) if (!land[c]) marsh[c] = 0;
  for (const [e, flow] of edits.river) {
    riverFlow[e] = flow;
    if (flow > 0) continue;
    const [a, b] = edgeVertices(grid, e);
    if (vertexDown[a] === b) vertexDown[a] = -1;
    if (vertexDown[b] === a) vertexDown[b] = -1;
  }
  for (const [v, on] of edits.cataract) cataract[v] = on ? 1 : 0;
  return { ...base, land, rainfall, slope, marsh, riverFlow, vertexDown, cataract };
}

// ---- Pointer geometry ----

/** Cells within `radius` steps of `cell` (radius 0 = just the cell). */
export function brushCells(grid: HexGrid, cell: number, radius: number): number[] {
  const seen = new Set([cell]);
  let ring = [cell];
  for (let r = 0; r < radius; r++) {
    const next: number[] = [];
    for (const c of ring) {
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbors[c * 6 + d];
        if (j >= 0 && !seen.has(j)) {
          seen.add(j);
          next.push(j);
        }
      }
    }
    ring = next;
  }
  return [...seen].sort((a, b) => a - b);
}

/** The edge of `cell` nearest to world point (x, y), or -1 on the map boundary. */
export function nearestEdge(grid: HexGrid, cell: number, x: number, y: number): number {
  const [cx, cy] = cellCenter(grid, cell);
  let best = -1;
  let bestD = Infinity;
  for (let d = 0; d < 6; d++) {
    const [ka, kb] = edgeCorners(d);
    const [ax, ay] = cornerOffset(ka);
    const [bx, by] = cornerOffset(kb);
    const dist = Math.hypot(cx + (ax + bx) / 2 - x, cy + (ay + by) / 2 - y);
    if (dist < bestD) {
      bestD = dist;
      best = grid.edgeOf[cell * 6 + d];
    }
  }
  return best;
}

/** The corner (vertex id) of `cell` nearest to world point (x, y). */
export function nearestVertex(grid: HexGrid, cell: number, x: number, y: number): number {
  const [cx, cy] = cellCenter(grid, cell);
  let best = 0;
  let bestD = Infinity;
  for (let k = 0; k < 6; k++) {
    const [ox, oy] = cornerOffset(k);
    const dist = Math.hypot(cx + ox - x, cy + oy - y);
    if (dist < bestD) {
      bestD = dist;
      best = k;
    }
  }
  return vertexId(grid, cell, best);
}

/** The on-map cells sharing a vertex (up to 3). */
function vertexCells(grid: HexGrid, v: number): number[] {
  const [x, y] = vertexPosition(grid, v);
  // A top corner (type 0) has one cell below it and two above; a bottom corner the reverse.
  const s = v & 1 ? -1 : 1;
  const probes: [number, number][] = [[0, 0.3 * s], [-0.26, -0.15 * s], [0.26, -0.15 * s]];
  return probes.map(([dx, dy]) => cellAt(grid, x + dx, y + dy)).filter((c) => c >= 0);
}

// ---- Exchange format (tools/pipeline/paint.py) ----

type Cell3 = [number, number, number];
export interface PaintFile {
  description?: string;
  map?: string;
  coast?: { cells: Cell3[] };
  marsh?: { cells: Cell3[] };
  rainfall?: { cells: Cell3[] };
  riverEdges?: { edges: [number, number, number, number, number][] };
  cataracts?: { cataracts: { name?: string; lon: number; lat: number; off?: boolean }[] };
}

const round = (v: number, digits: number) => Number(v.toFixed(digits));

/** Lon/lat of a vertex: the mean of its three cells' centers, or null on the map edge. */
function vertexLonLat(map: WorldMap, grid: HexGrid, v: number): [number, number] | null {
  const cells = vertexCells(grid, v);
  if (cells.length < 3 || !map.lon || !map.lat) return null;
  return [
    cells.reduce((s, c) => s + map.lon![c], 0) / 3,
    cells.reduce((s, c) => s + map.lat![c], 0) / 3,
  ];
}

/** True if a vertex can be exported (all three of its cells are on the map). */
export function vertexExportable(map: WorldMap, grid: HexGrid, v: number): boolean {
  return vertexCells(grid, v).length === 3 && !!map.lon && !!map.lat;
}

/** The sections of a paint file, without its description. */
export type PaintSections = Pick<PaintFile, "coast" | "marsh" | "rainfall" | "riverEdges" | "cataracts">;

/** Two sets of sections as one, without exact repeats. */
export function joinSections(a: PaintSections, b: PaintSections): PaintSections {
  const join = <T>(x: T[] = [], y: T[] = []): T[] => [...new Map([...x, ...y].map((e) => [JSON.stringify(e), e])).values()];
  const out: PaintSections = {};
  for (const k of ["coast", "marsh", "rainfall"] as const) if (a[k] || b[k]) out[k] = { cells: join(a[k]?.cells, b[k]?.cells) };
  if (a.riverEdges || b.riverEdges) out.riverEdges = { edges: join(a.riverEdges?.edges, b.riverEdges?.edges) };
  if (a.cataracts || b.cataracts) out.cataracts = { cataracts: join(a.cataracts?.cataracts, b.cataracts?.cataracts) };
  return out;
}

/**
 * The pipeline's paint file for these edits. Needs the map's lon/lat arrays.
 * `elsewhere` (from editsFromFile) is written back as it was: both maps share
 * one paint.json, so an export from one must not drop the other's edits.
 */
export function editsToFile(map: WorldMap, grid: HexGrid, edits: PaintEdits, mapName: string, elsewhere: PaintSections = {}): PaintFile {
  const { lon, lat } = map;
  if (!lon || !lat) throw new Error("This map has no lon/lat, so its edits can't be exported.");
  const ll = (c: number): [number, number] => [round(lon[c], 5), round(lat[c], 5)];
  const sorted = (m: Map<number, number>) => [...m].sort((a, b) => a[0] - b[0]);
  const cells = (m: Map<number, number>, digits: number) => sorted(m).map(([c, v]) => [...ll(c), round(v, digits)] as Cell3);
  const file: PaintFile = {
    description: `Edits painted in the app on ${mapName}. build_map applies tools/pipeline/corrections/paint.json after the other corrections (see tools/pipeline/paint.py).`,
    map: mapName,
  };
  if (edits.land.size) file.coast = { cells: cells(edits.land, 0) };
  if (edits.marsh.size) file.marsh = { cells: cells(edits.marsh, 3) };
  if (edits.rain.size) file.rainfall = { cells: cells(edits.rain, 0) };
  if (edits.river.size) {
    file.riverEdges = {
      edges: sorted(edits.river).map(([e, flow]) => {
        const a = Math.floor(e / 3);
        const b = grid.neighbors[a * 6 + (e % 3)];
        return [...ll(a), ...ll(b), round(flow, 1)] as [number, number, number, number, number];
      }),
    };
  }
  if (edits.cataract.size) {
    const marks: NonNullable<PaintFile["cataracts"]>["cataracts"] = [];
    for (const [v, on] of sorted(edits.cataract)) {
      const p = vertexLonLat(map, grid, v);
      if (!p) continue;
      marks.push({ name: "painted", lon: round(p[0], 5), lat: round(p[1], 5), ...(on ? {} : { off: true }) });
    }
    file.cataracts = { cataracts: marks };
  }
  return { ...file, ...joinSections(elsewhere, file) };
}

/** Edits from a paint file; those that don't fit this map are counted in `skipped` and kept in `elsewhere`. */
export function editsFromFile(file: PaintFile, map: WorldMap, grid: HexGrid): { edits: PaintEdits; skipped: number; elsewhere: PaintSections } {
  const edits = new PaintEdits();
  const elsewhere: PaintSections = {};
  const { lon, lat } = map;
  if (!lon || !lat) return { edits, skipped: 0, elsewhere };
  let skipped = 0;
  // Nearest cell center within 0.6 hex widths (brute force; files are small).
  const maxKm = 0.6 * map.hexKm;
  const nearest = (plon: number, plat: number): number => {
    const k = Math.cos((plat * Math.PI) / 180);
    let best = -1;
    let bestD = Infinity;
    for (let c = 0; c < lon.length; c++) {
      const d = ((lon[c] - plon) * k) ** 2 + (lat[c] - plat) ** 2;
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return Math.sqrt(bestD) * 111 <= maxKm ? best : -1;
  };
  const cellLayer = (key: "coast" | "marsh" | "rainfall", into: Map<number, number>) => {
    for (const cell of file[key]?.cells ?? []) {
      const c = nearest(cell[0], cell[1]);
      if (c >= 0) into.set(c, cell[2]);
      else {
        skipped++;
        (elsewhere[key] ??= { cells: [] }).cells.push(cell);
      }
    }
  };
  cellLayer("coast", edits.land);
  cellLayer("marsh", edits.marsh);
  cellLayer("rainfall", edits.rain);
  for (const edge of file.riverEdges?.edges ?? []) {
    const [lonA, latA, lonB, latB, flow] = edge;
    const a = nearest(lonA, latA);
    const b = nearest(lonB, latB);
    const d = a >= 0 && b >= 0 ? [0, 1, 2, 3, 4, 5].find((d) => grid.neighbors[a * 6 + d] === b) : undefined;
    if (d === undefined) {
      skipped++;
      (elsewhere.riverEdges ??= { edges: [] }).edges.push(edge);
    } else edits.river.set(grid.edgeOf[a * 6 + d], flow);
  }
  for (const m of file.cataracts?.cataracts ?? []) {
    const c = nearest(m.lon, m.lat);
    let best = -1;
    let bestD = Infinity;
    for (let k = 0; c >= 0 && k < 6; k++) {
      const v = vertexId(grid, c, k);
      const p = vertexLonLat(map, grid, v);
      if (!p) continue;
      const d = Math.hypot(p[0] - m.lon, p[1] - m.lat);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    if (best < 0) {
      skipped++;
      (elsewhere.cataracts ??= { cataracts: [] }).cataracts.push(m);
    } else edits.cataract.set(best, m.off ? 0 : 1);
  }
  return { edits, skipped, elsewhere };
}

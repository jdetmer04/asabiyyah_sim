import { RUNOFF_DEFAULTS, type CultureSeed, type Landmark, type WorldMap } from "../sim/map";
import type { PaintFile } from "./paintEdits";

/** Reader for .chmap files written by tools/pipeline/export.py. */

interface ArraySpec {
  dtype: "f32" | "i32" | "u8";
  offset: number;
  length: number;
}

interface Header {
  version: number;
  name: string;
  width: number;
  height: number;
  hexKm: number;
  landmarks?: Landmark[];
  cultureSeeds?: CultureSeed[];
  /** Paint-tool edits the pipeline applied (tools/pipeline/paint.py); already in the arrays. */
  paintEdits?: PaintFile | null;
  /** Pipeline settings; the runoff ones let the sim vary river flow with rain (sim/rules/climate.ts). */
  params?: { runoffThreshold?: number; runoffCoef?: number; minFlow?: number };
  arrays: Record<string, ArraySpec>;
}

export type LoadedMap = WorldMap & { name: string; paintEdits: PaintFile | null };

export function parseChmap(buf: ArrayBuffer): LoadedMap {
  const view = new DataView(buf);
  const magic = new TextDecoder().decode(new Uint8Array(buf, 0, 4));
  if (magic !== "CHMP") throw new Error("Not a .chmap file");
  const headerLen = view.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, headerLen))) as Header;
  if (header.version !== 1) throw new Error(`Unsupported .chmap version ${header.version}`);

  const get = (name: string) => {
    const arr = getOptional(name);
    if (!arr) throw new Error(`.chmap is missing array "${name}"`);
    return arr;
  };
  // Layers added after the first maps (marsh, oasis, playa, runoffMm/runoffSlope, cataract, windX/windY, gdd5, forest, ore, offmapSteppe, floor, floodplain): older files load without them.
  const getOptional = (name: string) => {
    const spec = header.arrays[name];
    if (!spec) return undefined;
    // Copy out so each array owns its buffer (cheap to transfer or clone).
    switch (spec.dtype) {
      case "f32": return new Float32Array(buf.slice(spec.offset, spec.offset + spec.length * 4));
      case "i32": return new Int32Array(buf.slice(spec.offset, spec.offset + spec.length * 4));
      case "u8": return new Uint8Array(buf.slice(spec.offset, spec.offset + spec.length));
    }
  };

  return {
    name: header.name,
    width: header.width,
    height: header.height,
    hexKm: header.hexKm,
    elevation: get("elevation") as Float32Array,
    rainfall: get("rainfall") as Float32Array,
    slope: get("slope") as Float32Array,
    land: get("land") as Uint8Array,
    riverFlow: get("riverFlow") as Float32Array,
    vertexFlow: get("vertexFlow") as Float32Array,
    vertexDown: get("vertexDown") as Int32Array,
    lon: get("lon") as Float32Array,
    lat: get("lat") as Float32Array,
    landmarks: header.landmarks ?? [],
    cultureSeeds: header.cultureSeeds ?? [],
    runoff: {
      thresholdMm: header.params?.runoffThreshold ?? RUNOFF_DEFAULTS.thresholdMm,
      coef: header.params?.runoffCoef ?? RUNOFF_DEFAULTS.coef,
      minFlow: header.params?.minFlow ?? RUNOFF_DEFAULTS.minFlow,
    },
    paintEdits: header.paintEdits ?? null,
    marsh: getOptional("marsh") as Float32Array | undefined,
    oasis: getOptional("oasis") as Float32Array | undefined,
    playa: getOptional("playa") as Float32Array | undefined,
    runoffMm: getOptional("runoffMm") as Float32Array | undefined,
    runoffSlope: getOptional("runoffSlope") as Float32Array | undefined,
    cataract: getOptional("cataract") as Uint8Array | undefined,
    windX: getOptional("windX") as Float32Array | undefined,
    windY: getOptional("windY") as Float32Array | undefined,
    floor: getOptional("floor") as Float32Array | undefined,
    floodplain: getOptional("floodplain") as Float32Array | undefined,
    gdd5: getOptional("gdd5") as Float32Array | undefined,
    forest: getOptional("forest") as Float32Array | undefined,
    ore: getOptional("ore") as Float32Array | undefined,
    offmapSteppe: getOptional("offmapSteppe") as Float32Array | undefined,
  };
}

export async function loadMap(url: string): Promise<LoadedMap> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return parseChmap(await res.arrayBuffer());
}

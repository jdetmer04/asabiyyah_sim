import type { Landmark, WorldMap } from "../sim/map";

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
  arrays: Record<string, ArraySpec>;
}

export function parseChmap(buf: ArrayBuffer): WorldMap & { name: string } {
  const view = new DataView(buf);
  const magic = new TextDecoder().decode(new Uint8Array(buf, 0, 4));
  if (magic !== "CHMP") throw new Error("Not a .chmap file");
  const headerLen = view.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, headerLen))) as Header;
  if (header.version !== 1) throw new Error(`Unsupported .chmap version ${header.version}`);

  const get = (name: string) => {
    const spec = header.arrays[name];
    if (!spec) throw new Error(`.chmap is missing array "${name}"`);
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
  };
}

export async function loadMap(url: string): Promise<WorldMap> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return parseChmap(await res.arrayBuffer());
}

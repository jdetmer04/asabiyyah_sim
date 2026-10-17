import type { WorldMap } from "../sim/map";
import type { DerivedStatics } from "../sim/state";
import { Palette, type HexStyle } from "./render/hexLayer";

/**
 * Map modes. Each state variable gets one before it influences other rules.
 * Static overlays read from the map; dynamic ones (population, owner, ...)
 * will read arrays posted by the sim worker as they arrive in later milestones.
 */
export interface Overlay {
  id: string;
  label: string;
  /** Units shown in the legend. */
  unit: string;
  values(map: WorldMap, statics: DerivedStatics): Float32Array;
  style(values: Float32Array, map: WorldMap): HexStyle;
}

/** Min and max over land cells. */
function landRange(values: Float32Array, map: WorldMap): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < values.length; i++) {
    if (!map.land[i]) continue;
    lo = Math.min(lo, values[i]);
    hi = Math.max(hi, values[i]);
  }
  return lo <= hi ? [lo, hi] : [0, 1];
}

export const overlays: Overlay[] = [
  {
    id: "terrain",
    label: "Terrain",
    unit: "m",
    values: (m) => m.elevation,
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Terrain, min: 0, max: Math.max(hi, 1), log: false };
    },
  },
  {
    id: "rainfall",
    label: "Rainfall",
    unit: "mm/yr",
    values: (m) => m.rainfall,
    style: (v, m) => {
      const [lo, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: lo, max: hi, log: false };
    },
  },
  {
    id: "slope",
    label: "Slope",
    unit: "",
    values: (m) => m.slope,
    style: (v, m) => {
      const [lo, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: lo, max: hi, log: false };
    },
  },
  {
    id: "ymax",
    label: "Ymax (food potential)",
    unit: "food/yr",
    values: (_m, s) => s.Ymax,
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: 0, max: Math.max(hi, 1), log: false };
    },
  },
  {
    id: "riverAccess",
    label: "River access",
    unit: "",
    values: (_m, s) => s.riverAccess,
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
];

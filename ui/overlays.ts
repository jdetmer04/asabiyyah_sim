import type { SimConfig } from "../sim/config";
import type { HexGrid } from "../sim/grid";
import { cultureDistance, frontierStrength } from "../sim/rules/culture";
import { hinterlandSurplus } from "../sim/rules/hinterland";
import type { WorldMap } from "../sim/map";
import { cellYield, thermalFactor } from "../sim/rules/production";
import type { DerivedStatics } from "../sim/state";
import type { Fields } from "./protocol";
import { vassalShade } from "./polityColor";
import { Palette, type HexStyle } from "./render/hexLayer";

/** What overlays can read: the static map and fields, plus the sim's latest dynamic fields. */
export interface OverlayInput {
  map: WorldMap;
  grid: HexGrid;
  statics: DerivedStatics;
  fields: Fields | null;
  config: SimConfig;
  /** Cell the "Culture" overlay compares against: the inspected cell, else the one at the view's center. */
  reference: number;
  /** Culture region per cell (ui/chronicle.ts; -1 at sea), once the worker has sent them */
  regions?: Int32Array | null;
}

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
  /** True if values change as the sim runs (redrawn on every update). */
  dynamic?: boolean;
  values(input: OverlayInput): Float32Array;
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

/**
 * The map-mode picker's sections, in order, with the overlay ids in each.
 * Slope and river access are not modes: they are inputs of Ymax, and the
 * inspector shows them per cell.
 */
export const OVERLAY_GROUPS: { title: string; ids: string[] }[] = [
  { title: "Politics", ids: ["terrainPolitical", "political", "projection", "asabiyya", "polityAsabiyya", "stability", "culture", "culturalFrontier", "cultureRegion"] },
  { title: "Cities", ids: ["urban", "residents", "walls", "catchment", "hinterland", "hemmed"] },
  { title: "People and economy", ids: ["density", "surplus", "trade", "harvest", "insecurity", "canals"] },
  { title: "Herders", ids: ["herders", "herderShare", "switchGap", "raid", "outsiders"] },
  { title: "Land and climate (inputs)", ids: ["terrain", "rainfall", "runoff", "floodplain", "marsh", "oasis", "playa", "growingSeason", "forest", "ore", "offmapSteppe", "ymax", "pasture", "moveCost", "riverNet", "wind"] },
];

/** What the political palettes draw: the owner's id, or for a vassal's land its overlord's id plus a fraction picking the shade. */
export function politicalValues({ owner, overlord }: Fields): Float32Array {
  return Float32Array.from(owner, (k, i) => (overlord[i] ? vassalShade(overlord[i], k) : k));
}

export const overlays: Overlay[] = [
  {
    id: "cultureRegion",
    label: "Culture regions (king lists)",
    unit: "region",
    // Region + 1 so sea (and everything before the worker sends regions) is 0, drawn as unclaimed.
    values: ({ map, regions }) => (regions ? Float32Array.from(regions, (r) => r + 1) : new Float32Array(map.land.length)),
    style: () => ({ palette: Palette.Political, min: 0, max: 1, log: false }),
  },
  {
    id: "terrainPolitical",
    label: "Terrain + political",
    unit: "polity",
    dynamic: true,
    values: ({ map, fields }) => (fields ? politicalValues(fields) : new Float32Array(map.land.length)),
    style: () => ({ palette: Palette.TerrainPolitical, min: 0, max: 1, log: false }),
  },
  {
    id: "terrain",
    label: "Terrain",
    unit: "m",
    values: ({ map }) => map.elevation,
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Terrain, min: 0, max: Math.max(hi, 1), log: false };
    },
  },
  {
    id: "rainfall",
    label: "Rainfall",
    unit: "mm/yr",
    values: ({ map }) => map.rainfall,
    style: (v, m) => {
      const [lo, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: lo, max: hi, log: false };
    },
  },
  {
    id: "floodplain",
    label: "Floodplain (canals reach it)",
    unit: "share of the cell that is flat and near its floor",
    values: ({ map }) => map.floodplain ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "marsh",
    label: "Marsh",
    unit: "marsh fraction",
    values: ({ map }) => map.marsh ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "oasis",
    label: "Oases",
    unit: "spring-fed share",
    values: ({ map }) => map.oasis ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "playa",
    label: "Playas",
    unit: "salt-flat share",
    values: ({ map }) => map.playa ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "growingSeason",
    label: "Growing season (yield factor)",
    unit: "× farm yield from cold (thermal; 1 = warm)",
    values: ({ map, config }) => (map.gdd5 ? Float32Array.from(map.gdd5, (g, i) => (map.land[i] ? thermalFactor(config, g) : 0)) : new Float32Array(map.land.length).fill(1)),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "forest",
    label: "Forest",
    unit: "potential closed-forest share (forestUncleared of it is not farmed)",
    values: ({ map }) => map.forest ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "ore",
    label: "Copper and tin",
    unit: "1 = found here (GlobaLID ore database)",
    values: ({ map }) => map.ore ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    // The routes themselves are lines over the terrain (render/edgeLayer.ts, routeLines).
    id: "trade",
    label: "Trade routes",
    unit: "m",
    values: ({ map }) => map.elevation,
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Terrain, min: 0, max: Math.max(hi, 1), log: false };
    },
  },
  {
    id: "offmapSteppe",
    label: "Steppe beyond the map edge",
    unit: "km of full pasture behind the edge cell",
    values: ({ map }) => map.offmapSteppe ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 120, log: false }),
  },
  {
    id: "runoff",
    label: "Runoff (water balance)",
    unit: "mm/yr",
    values: ({ map }) => map.runoffMm ?? new Float32Array(map.land.length),
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: 0, max: Math.max(1, hi), log: false };
    },
  },
  {
    id: "wind",
    label: "Prevailing wind",
    unit: "m/s (arrows: direction it blows toward)",
    values: ({ map }) => windSpeed(map),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 5, log: false }),
  },
  {
    id: "riverNet",
    label: "River network (upstream cost)",
    unit: "upstream × downstream cost (1 = sail with the wind); 0 = off network; red marks: cataracts",
    values: ({ grid, statics }) => riverNetwork(grid, statics),
    style: (v, m) => ({ palette: Palette.Sequential, min: 0, max: Math.max(1, landRange(v, m)[1]), log: false }),
  },
  {
    id: "culture",
    label: "Culture (distance from a cell)",
    unit: "cultural distance from the inspected cell (or the view's center); 0 = same people",
    dynamic: true,
    values: ({ map, fields, reference }) => cultureFrom(map, fields, reference),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1.2, log: false }),
  },
  {
    id: "culturalFrontier",
    label: "Cultural frontier (Rule 5)",
    unit: "frontier strength: 0 interior or same-culture border, 1 border between peoples",
    dynamic: true,
    values: ({ map, grid, statics, fields, config }) => culturalFrontier(map, grid, statics, fields, config),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "ymax",
    label: "Ymax (food potential)",
    dynamic: true,
    unit: "food/yr",
    // With canals on, the statics hold the starting canals; the state says what is built now.
    values: ({ map, grid, statics, fields, config }) =>
      config.canals && fields ? statics.Ymax.map((y, i) => (y > 0 && statics.riverAccess[i] > 0 ? cellYield(map, grid, config, i, fields.canals[i]) : y)) : statics.Ymax,
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: 0, max: Math.max(hi, 1), log: false };
    },
  },
  {
    id: "moveCost",
    label: "Movement cost",
    unit: "mean edge cost (1 = 10 km of flat land)",
    values: ({ grid, statics }) => meanEdgeCost(grid, statics),
    style: (v, m) => {
      const [lo, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: lo, max: hi, log: false };
    },
  },
  {
    id: "political",
    label: "Political",
    unit: "polity",
    dynamic: true,
    values: ({ map, fields }) => (fields ? politicalValues(fields) : new Float32Array(map.land.length)),
    style: () => ({ palette: Palette.Political, min: 0, max: 1, log: false }),
  },
  {
    id: "projection",
    label: "Projection (owner's power)",
    unit: "Π",
    dynamic: true,
    values: ({ map, fields }) => fields?.proj ?? new Float32Array(map.land.length),
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: 0, max: Math.max(hi, 1), log: true };
    },
  },
  {
    id: "urban",
    label: "Cities (urban population)",
    unit: "people in the city",
    dynamic: true,
    values: ({ map, fields }) => {
      if (!fields) return new Float32Array(map.land.length);
      const out = fields.urban.slice();
      for (let i = 0; i < out.length; i++) out[i] += fields.residents[i];
      return out;
    },
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: 1, max: Math.max(hi, 10), log: true };
    },
  },
  {
    id: "residents",
    label: "Farmers living in town",
    unit: "people (nucleation)",
    dynamic: true,
    values: ({ map, fields }) => fields?.residents ?? new Float32Array(map.land.length),
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: 1, max: Math.max(hi, 10), log: true };
    },
  },
  {
    id: "walls",
    label: "City walls",
    unit: "walls (1 = full circuit)",
    dynamic: true,
    values: ({ map, fields }) => fields?.walls ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "insecurity",
    label: "Insecurity (recent losses nearby)",
    unit: "share of passes, ~50 y average",
    dynamic: true,
    values: ({ map, fields }) => fields?.insecurity ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 0.5, log: false }),
  },
  {
    id: "harvest",
    label: "Harvest (this year ÷ normal)",
    unit: "× a normal year (needs harvests on)",
    dynamic: true,
    values: ({ map, fields }) => fields?.harvest ?? new Float32Array(map.land.length).fill(1),
    style: () => ({ palette: Palette.Diverging, min: 0, max: 2, log: false }),
  },
  {
    id: "herders",
    label: "Herders per km²",
    unit: "people/km² (needs pastoralists on)",
    dynamic: true,
    values: ({ map, fields }) => {
      const area = (Math.sqrt(3) / 2) * map.hexKm * map.hexKm;
      const v = new Float32Array(map.land.length);
      if (fields) for (let i = 0; i < v.length; i++) v[i] = fields.herders[i] / area;
      return v;
    },
    style: () => ({ palette: Palette.Sequential, min: 0, max: 0.3, log: false }),
  },
  {
    id: "herderShare",
    label: "Herders' share of people",
    unit: "herders ÷ (farmers + herders)",
    dynamic: true,
    values: ({ map, fields }) => {
      const v = new Float32Array(map.land.length);
      if (fields) for (let i = 0; i < v.length; i++) {
        const t = fields.P[i] + fields.herders[i];
        v[i] = t > 0 ? fields.herders[i] / t : 0;
      }
      return v;
    },
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "switchGap",
    label: "Herding vs farming (switching)",
    unit: "herding's ~10-year relative advantage; red: farming pays more (herders settle), blue: herding pays more (needs switching on)",
    dynamic: true,
    values: ({ map, fields }) => fields?.switchGap ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Diverging, min: -0.5, max: 0.5, log: false }),
  },
  {
    id: "raid",
    label: "Raids (surplus taken by herders)",
    unit: "share of surplus per year (needs raids on)",
    dynamic: true,
    values: ({ map, fields }) => fields?.raid ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 0.3, log: false }),
  },
  {
    id: "canals",
    label: "Canals built",
    unit: "share of the canal ceiling built (riverAccess; 1 everywhere with canals off)",
    dynamic: true,
    values: ({ map, statics, fields }) => {
      const v = new Float32Array(map.land.length);
      if (fields) for (let i = 0; i < v.length; i++) v[i] = statics.riverAccess[i] > 0 ? fields.canals[i] / statics.riverAccess[i] : 0;
      return v;
    },
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "outsiders",
    label: "Settled outsiders' share of farmers",
    unit: "share (needs takeovers and switching on)",
    dynamic: true,
    values: ({ map, fields }) => {
      const v = new Float32Array(map.land.length);
      if (fields) for (let i = 0; i < v.length; i++) v[i] = fields.P[i] > 0 ? fields.outsiders[i] / fields.P[i] : 0;
      return v;
    },
    style: () => ({ palette: Palette.Sequential, min: 0, max: 0.2, log: false }),
  },
  {
    id: "pasture",
    label: "Pasture potential",
    unit: "food/yr (needs pastoralists on)",
    values: ({ map, statics }) => statics.pasture?.Gmax ?? new Float32Array(map.land.length),
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: 0, max: Math.max(hi, 1), log: false };
    },
  },
  {
    id: "catchment",
    label: "Tribute catchments",
    unit: "city",
    dynamic: true,
    values: ({ map, fields }) => (fields ? Float32Array.from(fields.catchment) : new Float32Array(map.land.length)),
    style: () => ({ palette: Palette.Political, min: 0, max: 1, log: false }),
  },
  {
    id: "hinterland",
    label: "Founding hinterland (pooled surplus)",
    unit: "× threshold",
    dynamic: true,
    values: ({ map, grid, fields, config }) => {
      if (!fields) return new Float32Array(map.land.length);
      const pool = hinterlandSurplus(map, grid, config, fields.S, fields.owner);
      for (let i = 0; i < pool.length; i++) pool[i] /= config.hinterlandThreshold;
      return pool;
    },
    style: () => ({ palette: Palette.Sequential, min: 0, max: 3, log: false }),
  },
  {
    id: "hemmed",
    label: "Hemmed-in land",
    unit: "0–1",
    dynamic: false,
    values: ({ map, statics }) => statics.hemmed ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "stability",
    label: "Years since change of hands",
    unit: "years",
    dynamic: true,
    values: ({ map, fields }) => yearsSinceChange(map, fields),
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: 1, max: Math.max(hi, 10), log: true };
    },
  },
  {
    id: "polityAsabiyya",
    label: "Asabiyya by polity",
    unit: "polity mean",
    dynamic: true,
    values: ({ map, fields }) => polityMeanA(map, fields),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "asabiyya",
    label: "Asabiyya by cell",
    unit: "cohesion",
    dynamic: true,
    values: ({ map, fields }) => fields?.A ?? new Float32Array(map.land.length),
    style: () => ({ palette: Palette.Sequential, min: 0, max: 1, log: false }),
  },
  {
    id: "density",
    label: "Population density",
    unit: "people/km²",
    dynamic: true,
    values: ({ map, fields }) => density(map, fields),
    style: (v, m) => {
      const [, hi] = landRange(v, m);
      return { palette: Palette.Sequential, min: 0, max: Math.max(hi, 1), log: true };
    },
  },
  {
    id: "surplus",
    label: "Surplus",
    unit: "food/yr",
    dynamic: true,
    values: ({ map, fields }) => fields?.S ?? new Float32Array(map.land.length),
    style: (v, m) => {
      const [lo, hi] = landRange(v, m);
      const r = Math.max(Math.abs(lo), Math.abs(hi), 1);
      return { palette: Palette.Diverging, min: -r, max: r, log: false };
    },
  },
];

/**
 * Each owned cell shows its polity's population-weighted mean asabiyya: how
 * cohesive the state is as a whole, which is what drives its power. Unclaimed
 * cells show 0.
 */
function polityMeanA(map: WorldMap, fields: Fields | null): Float32Array {
  const out = new Float32Array(map.land.length);
  if (!fields) return out;
  const { owner, P, A } = fields;
  let maxId = 0;
  for (let i = 0; i < owner.length; i++) maxId = Math.max(maxId, owner[i]);
  const wSum = new Float64Array(maxId + 1);
  const aSum = new Float64Array(maxId + 1);
  for (let i = 0; i < owner.length; i++) {
    if (!owner[i]) continue;
    wSum[owner[i]] += P[i];
    aSum[owner[i]] += P[i] * A[i];
  }
  for (let i = 0; i < owner.length; i++) {
    const k = owner[i];
    out[i] = k && wSum[k] > 0 ? aSum[k] / wSum[k] : 0;
  }
  return out;
}

/** Years since each land cell last changed hands (cells that never did count from year 0); click a cell for why it did. */
function yearsSinceChange(map: WorldMap, fields: Fields | null): Float32Array {
  const out = new Float32Array(map.land.length);
  if (!fields) return out;
  for (let i = 0; i < out.length; i++) out[i] = Math.max(1, fields.year - fields.changeYear[i]);
  return out;
}

function density(map: WorldMap, fields: Fields | null): Float32Array {
  const out = new Float32Array(map.land.length);
  if (!fields) return out;
  const area = (Math.sqrt(3) / 2) * map.hexKm * map.hexKm;
  for (let i = 0; i < out.length; i++) out[i] = fields.P[i] / area;
  return out;
}

/** Per cell: the cheapest upstream factor (upstream / downstream cost) among its river links; 0 off the network. */
function riverNetwork(grid: HexGrid, statics: DerivedStatics): Float32Array {
  const out = new Float32Array(grid.cellCount);
  const g = statics.moveGraph;
  for (let i = 0; i < grid.cellCount; i++) {
    let best = Infinity;
    for (let q = g.cellVertStart[i]; q < g.cellVertStart[i + 1]; q++) {
      const v = g.cellVerts[q] - grid.cellCount;
      if (g.down[v] >= 0) best = Math.min(best, g.upCost[v] / g.downCost[v]);
    }
    out[i] = best === Infinity ? 0 : best;
  }
  return out;
}

function cultureFrom(map: WorldMap, fields: Fields | null, ref: number): Float32Array {
  const out = new Float32Array(map.land.length);
  if (!fields || ref < 0) return out;
  for (let i = 0; i < out.length; i++) out[i] = map.land[i] ? cultureDistance(fields.culture, i, ref) : 0;
  return out;
}

function culturalFrontier(map: WorldMap, grid: HexGrid, statics: DerivedStatics, fields: Fields | null, config: SimConfig): Float32Array {
  const out = new Float32Array(map.land.length);
  if (!fields) return out;
  const bloc = config.peaceDulls && config.vassals ? fields.owner.map((k, i) => fields.overlord[i] || k) : undefined;
  for (let i = 0; i < out.length; i++) {
    if (map.land[i]) out[i] = frontierStrength(map, grid, statics.Ymax, fields.owner, fields.culture, config, i, { P: fields.P, H: fields.herders }, bloc);
  }
  return out;
}

function windSpeed(map: WorldMap): Float32Array {
  const out = new Float32Array(map.land.length);
  if (map.windX && map.windY) for (let i = 0; i < out.length; i++) out[i] = Math.hypot(map.windX[i], map.windY[i]);
  return out;
}

/** Per-cell mean crossing cost over its passable edges (per-edge values shown per cell). */
function meanEdgeCost(grid: HexGrid, statics: DerivedStatics): Float32Array {
  const out = new Float32Array(grid.cellCount);
  for (let i = 0; i < grid.cellCount; i++) {
    let sum = 0;
    let count = 0;
    for (let d = 0; d < 6; d++) {
      const e = grid.edgeOf[i * 6 + d];
      if (e < 0 || !Number.isFinite(statics.crossCost[e])) continue;
      sum += statics.crossCost[e];
      count++;
    }
    out[i] = count ? sum / count : 0;
  }
  return out;
}

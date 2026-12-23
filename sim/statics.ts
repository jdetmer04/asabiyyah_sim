import type { SimConfig } from "./config";
import type { HexGrid } from "./grid";
import type { WorldMap } from "./map";
import { computeClimateStatics } from "./rules/climate";
import { computePastureStatics } from "./rules/herders";
import { contactPairs } from "./rules/culture";
import { buildMoveGraph, computeCrossCost } from "./rules/movement";
import { hemmedIn } from "./rules/hinterland";
import { migrationLinks } from "./rules/population";
import { computeProductionStatics } from "./rules/production";
import type { DerivedStatics } from "./state";

/** All static per-cell and per-edge fields derived from the map and config. */
export function computeStatics(map: WorldMap, grid: HexGrid, config: SimConfig): DerivedStatics {
  const moveGraph = buildMoveGraph(map, grid, config);
  const crossCost = computeCrossCost(map, grid, config);
  const production = computeProductionStatics(map, grid, config);
  return {
    ...production,
    climate: config.harvests ? computeClimateStatics(map, grid, config, production.Ymax, production.access0, production.irrigationSource, config.canals ? production.riverAccess : undefined) : undefined,
    hemmed: config.towns ? hemmedIn(map, grid, config, production.L) : undefined,
    crossCost,
    migrationLinks: migrationLinks(grid, crossCost),
    moveGraph,
    contacts: contactPairs(grid, moveGraph),
    pasture: config.pastoralists ? computePastureStatics(map, grid, config, production.Ymax) : undefined,
  };
}

import type { SimConfig } from "./config";
import type { HexGrid } from "./grid";
import type { WorldMap } from "./map";
import { contactPairs } from "./rules/culture";
import { buildMoveGraph, computeCrossCost } from "./rules/movement";
import { migrationLinks } from "./rules/population";
import { computeProductionStatics } from "./rules/production";
import type { DerivedStatics } from "./state";

/** All static per-cell and per-edge fields derived from the map and config. */
export function computeStatics(map: WorldMap, grid: HexGrid, config: SimConfig): DerivedStatics {
  const moveGraph = buildMoveGraph(map, grid, config);
  const crossCost = computeCrossCost(map, grid, config);
  return {
    ...computeProductionStatics(map, grid, config),
    crossCost,
    migrationLinks: migrationLinks(grid, crossCost),
    moveGraph,
    contacts: contactPairs(map, grid, moveGraph),
  };
}

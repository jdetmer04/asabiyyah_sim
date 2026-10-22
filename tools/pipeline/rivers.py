"""River routing on the hex-vertex network.

Vertices are hex corners and the links between them are hex edges, so rivers
run along edges. Each vertex gets the mean elevation of the hexes touching
it. A priority flood from the outlets (vertices touching sea or the map
boundary) fills depressions and gives every vertex a downstream receiver;
runoff is then accumulated down that tree. An edge's flow is the flow of
the vertex draining across it. Inflows (rivers entering from beyond the
grid, e.g. the Nile) add a fixed discharge at a cell's lowest corner, and
sinks (terminal playas of closed basins) make a cell's lowest corner an
outlet, so the basin's water ends there instead of spilling. River ends
(inland deltas on sloping ground, where a sink would be bypassed) cut the
biggest-flow corner of a cell from its receiver, so the river stops there.
"""

import heapq
from dataclasses import dataclass

import numpy as np

from .grid import EVEN_ROW, ODD_ROW, edge_corners, vertex_count, vertex_id

SECONDS_PER_YEAR = 365.25 * 24 * 3600


@dataclass
class RiverNetwork:
    """All arrays index the grid the network was built on."""

    vertex_flow: np.ndarray  # m^3/s leaving each vertex
    vertex_down: np.ndarray  # receiver vertex id, -1 for outlets
    edge_flow: np.ndarray  # (cells * 3) m^3/s along each edge, 0 if none
    edge_vertices: dict[int, tuple[int, int]]
    inflow_vertices: list[int]  # the vertex each inflow entered at, in the order given
    vertex_elev: np.ndarray  # routing elevation of each vertex (inf off the map)
    vertex_filled: np.ndarray  # level after filling depressions; > vertex_elev in a filled pit


def lowest_corner(width: int, cell: int, v_elev: np.ndarray) -> int:
    """The corner of `cell` with the lowest vertex elevation (ties: lowest id)."""
    row, col = divmod(cell, width)
    corners = [vertex_id(width, col, row, k) for k in range(6)]
    return min(corners, key=lambda v: (v_elev[v], v))


def main_stem(vertex_down: np.ndarray, start: int) -> list[int]:
    """Vertices from `start` down the receiver chain to its outlet (inclusive)."""
    path = [start]
    while vertex_down[path[-1]] >= 0:
        path.append(int(vertex_down[path[-1]]))
    return path


def route(
    width: int,
    height: int,
    elevation: np.ndarray,
    land: np.ndarray,
    runoff_m: np.ndarray,
    cell_area_m2: float,
    inflows: list[tuple[int, float]] | None = None,
    sinks: list[int] | None = None,
    ends: list[int] | None = None,
) -> RiverNetwork:
    """`runoff_m` is per-cell yearly runoff depth in meters; `inflows` are
    (cell, m^3/s) pairs added at each cell's lowest corner; `sinks` are cells
    whose lowest corner becomes an outlet; `ends` are cells whose corner with
    the most flow loses its receiver (the river ends there)."""
    n_cells = width * height
    n_vert = vertex_count(width, height)

    # Vertex <-> cell incidence and the vertex graph (edges between on-map cells only).
    vert_cells: list[list[int]] = [[] for _ in range(n_vert)]
    adjacency: list[list[tuple[int, int]]] = [[] for _ in range(n_vert)]
    edge_vertices: dict[int, tuple[int, int]] = {}
    for row in range(height):
        offsets = ODD_ROW if row & 1 else EVEN_ROW
        for col in range(width):
            cell = row * width + col
            for k in range(6):
                vert_cells[vertex_id(width, col, row, k)].append(cell)
            for d in range(3):
                dc, dr = offsets[d]
                if not (0 <= col + dc < width and 0 <= row + dr < height):
                    continue
                ka, kb = edge_corners(d)
                va, vb = vertex_id(width, col, row, ka), vertex_id(width, col, row, kb)
                e = cell * 3 + d
                edge_vertices[e] = (va, vb)
                adjacency[va].append((vb, e))
                adjacency[vb].append((va, e))

    v_elev = np.full(n_vert, np.inf)
    v_runoff = np.zeros(n_vert)  # m^3/yr
    outlet = np.zeros(n_vert, dtype=bool)
    for v, cells in enumerate(vert_cells):
        if not cells:
            continue
        v_elev[v] = float(np.mean(elevation[cells]))
        # Each cell has 6 corners: give each a sixth of the cell's runoff.
        v_runoff[v] = sum(runoff_m[c] for c in cells if land[c]) * cell_area_m2 / 6
        # Outlet: on the map boundary (fewer than 3 cells) or touching sea.
        outlet[v] = len(cells) < 3 or not all(land[c] for c in cells)
    for cell in sinks or []:
        outlet[lowest_corner(width, cell, v_elev)] = True
    inflow_vertices = []
    for cell, q in inflows or []:
        v = lowest_corner(width, cell, v_elev)
        v_runoff[v] += q * SECONDS_PER_YEAR
        inflow_vertices.append(v)

    # Priority flood. Ties pop in insertion order (deterministic), which on
    # flats routes water along the shortest path back to where it was reached.
    down = np.full(n_vert, -1, dtype=np.int64)
    down_edge = np.full(n_vert, -1, dtype=np.int64)
    filled = np.full(n_vert, np.inf)
    visited = np.zeros(n_vert, dtype=bool)
    order: list[int] = []
    heap: list[tuple[float, int, int]] = []
    counter = 0
    for v in np.flatnonzero(outlet):
        filled[v] = v_elev[v]
        visited[v] = True
        heapq.heappush(heap, (filled[v], counter, int(v)))
        counter += 1
    while heap:
        _, _, v = heapq.heappop(heap)
        order.append(v)
        for u, e in adjacency[v]:
            if visited[u]:
                continue
            visited[u] = True
            filled[u] = max(v_elev[u], filled[v])
            down[u] = v
            down_edge[u] = e
            heapq.heappush(heap, (filled[u], counter, u))
            counter += 1

    # Accumulate from the most upstream vertices down.
    def accumulate() -> np.ndarray:
        flow = v_runoff.copy()
        for v in reversed(order):
            if down[v] >= 0:
                flow[down[v]] += flow[v]
        return flow

    flow = accumulate()
    if ends:
        for cell in ends:
            row, col = divmod(cell, width)
            v = max((vertex_id(width, col, row, k) for k in range(6)), key=lambda u: (flow[u], -u))
            down[v] = -1
            down_edge[v] = -1
        flow = accumulate()
    flow_m3s = flow / SECONDS_PER_YEAR

    edge_flow = np.zeros(n_cells * 3, dtype=np.float32)
    has_down = down_edge >= 0
    edge_flow[down_edge[has_down]] = flow_m3s[has_down]

    return RiverNetwork(flow_m3s.astype(np.float32), down, edge_flow, edge_vertices, inflow_vertices, v_elev, filled)


def spilled_basins(net: RiverNetwork, min_depth: float, min_flow: float) -> list[tuple[int, float, float]]:
    """Filled depressions at least `min_depth` m deep whose spill carries at least
    `min_flow` m^3/s: closed basins that routing has given an invented outflow.
    Returns (deepest vertex, depth m, spill flow m^3/s), biggest flow first."""
    on_map = np.isfinite(net.vertex_elev)
    depth = np.zeros(on_map.size)
    depth[on_map] = net.vertex_filled[on_map] - net.vertex_elev[on_map]
    pond = depth > 1e-6
    # Each pond vertex drains down a chain that stays in the pond until it spills;
    # group vertices by the first non-pond vertex they reach (the spill target).
    target = np.full(depth.size, -1, dtype=np.int64)
    for v in np.flatnonzero(pond):
        path = []
        u = int(v)
        while u >= 0 and pond[u] and target[u] < 0:
            path.append(u)
            u = int(net.vertex_down[u])
        t = target[u] if u >= 0 and pond[u] else u
        target[path] = t
    found = []
    for t in np.unique(target[pond]):
        members = np.flatnonzero(pond & (target == t))
        deepest = int(members[np.argmax(depth[members])])
        flow = float(net.vertex_flow[members].max())
        if depth[deepest] >= min_depth and flow >= min_flow:
            found.append((deepest, float(depth[deepest]), flow))
    return sorted(found, key=lambda f: -f[2])

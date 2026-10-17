"""River routing on the hex-vertex network.

Vertices are hex corners and the links between them are hex edges, so rivers
run along edges. Each vertex gets the mean elevation of the hexes touching
it. A priority flood from the outlets (vertices touching sea or the map
boundary) fills depressions and gives every vertex a downstream receiver;
runoff is then accumulated down that tree. An edge's flow is the flow of
the vertex draining across it.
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


def route(
    width: int,
    height: int,
    elevation: np.ndarray,
    land: np.ndarray,
    runoff_m: np.ndarray,
    cell_area_m2: float,
) -> RiverNetwork:
    """`runoff_m` is per-cell yearly runoff depth in meters."""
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
    flow = v_runoff.copy()
    for v in reversed(order):
        if down[v] >= 0:
            flow[down[v]] += flow[v]
    flow_m3s = flow / SECONDS_PER_YEAR

    edge_flow = np.zeros(n_cells * 3, dtype=np.float32)
    has_down = down_edge >= 0
    edge_flow[down_edge[has_down]] = flow_m3s[has_down]

    return RiverNetwork(flow_m3s.astype(np.float32), down, edge_flow, edge_vertices)

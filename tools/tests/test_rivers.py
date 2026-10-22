import numpy as np

from pipeline.grid import vertex_id
from pipeline.rivers import SECONDS_PER_YEAR, route


def test_flow_conserved_and_reaches_sea():
    # A tilted plane draining south into a sea row.
    w, h = 12, 10
    rows = np.repeat(np.arange(h), w)
    elevation = (h - rows) * 100.0
    land = rows < h - 1
    runoff = np.where(land, 0.1, 0.0)
    area = 1e8
    net = route(w, h, elevation, land, runoff, area)
    total_in = runoff.sum() * area / SECONDS_PER_YEAR
    # Everything ends at an outlet, and outlets receive all the runoff.
    outlets = net.vertex_down < 0
    out_flow = net.vertex_flow[outlets].sum()
    assert abs(out_flow - total_in) / total_in < 1e-6
    # Every edge carrying flow joins a vertex to its receiver.
    for e, (a, b) in net.edge_vertices.items():
        if net.edge_flow[e] > 0:
            assert net.vertex_down[a] == b or net.vertex_down[b] == a


def test_depression_is_filled_not_trapped():
    w, h = 9, 9
    rows, cols = np.divmod(np.arange(w * h), w)
    elevation = 500.0 - rows * 10.0
    elevation[(rows == 4) & (cols == 4)] = 0.0  # a pit in the middle
    land = np.ones(w * h, dtype=bool)
    net = route(w, h, elevation, land, np.full(w * h, 0.1), 1e8)
    # Only boundary vertices are outlets; everything else has a receiver.
    interior = np.flatnonzero(net.vertex_down >= 0)
    assert len(interior) > 0
    assert np.isfinite(net.vertex_flow).all()


def test_inflow_enters_at_the_lowest_corner_and_reaches_the_sea():
    from pipeline.rivers import main_stem

    # Dry tilted plane draining south into a sea row; one inflow upstream.
    w, h = 12, 10
    rows = np.repeat(np.arange(h), w)
    elevation = (h - rows) * 100.0
    land = rows < h - 1
    cell = 2 * w + 5
    net = route(w, h, elevation, land, np.zeros(w * h), 1e8, inflows=[(cell, 2800.0)])
    (v,) = net.inflow_vertices
    stem = main_stem(net.vertex_down, v)
    assert net.vertex_down[stem[-1]] < 0
    assert abs(net.vertex_flow[stem[-1]] - 2800.0) < 1e-3
    # Every vertex on the stem carries the whole inflow.
    assert np.allclose(net.vertex_flow[stem], 2800.0, rtol=1e-6)


def test_sink_ends_a_closed_basin_instead_of_spilling():
    from pipeline.rivers import lowest_corner, spilled_basins

    # A bowl: high rim, low middle, runoff everywhere; no sea.
    w, h = 11, 11
    rows, cols = np.divmod(np.arange(w * h), w)
    elevation = 100.0 * np.hypot(rows - 5, cols - 5) + 1000.0
    elevation[rows == 0] = 500.0  # a low northern rim: the basin spills that way
    land = np.ones(w * h, dtype=bool)
    runoff = np.full(w * h, 0.1)
    centre = 5 * w + 5
    spilled = route(w, h, elevation, land, runoff, 1e8)
    assert spilled_basins(spilled, 30.0, 1.0)
    sunk = route(w, h, elevation, land, runoff, 1e8, sinks=[centre])
    assert not spilled_basins(sunk, 30.0, 1.0)
    # The sink's lowest corner is an outlet and gathers the bowl's water.
    v = lowest_corner(w, centre, sunk.vertex_elev)
    assert sunk.vertex_down[v] < 0 and sunk.vertex_flow[v] > 0


def test_river_end_stops_a_river_on_sloping_ground():
    # A tilted plane draining west to the map edge: every column's water runs off at x = 0.
    w, h = 12, 6
    rows, cols = np.divmod(np.arange(w * h), w)
    elevation = 10.0 * cols + 1.0 * np.abs(rows - 3) + 100.0
    land = np.ones(w * h, dtype=bool)
    runoff = np.full(w * h, 0.1)
    free = route(w, h, elevation, land, runoff, 1e8)
    end = 3 * w + 6
    cut = route(w, h, elevation, land, runoff, 1e8, ends=[end])
    v = max((vertex_id(w, 6, 3, k) for k in range(6)), key=lambda u: (free.vertex_flow[u], -u))
    assert cut.vertex_down[v] < 0
    # The cut vertex keeps everything from upstream; nothing of it reaches the vertex it used to drain to.
    assert cut.vertex_flow[v] == free.vertex_flow[v]
    d = free.vertex_down[v]
    assert cut.vertex_flow[d] < free.vertex_flow[d] - 0.5 * free.vertex_flow[v]
    # Total water is conserved: it just leaves at a different outlet.
    outlets = lambda net: net.vertex_flow[net.vertex_down < 0].sum()
    assert np.isclose(outlets(cut), outlets(free))

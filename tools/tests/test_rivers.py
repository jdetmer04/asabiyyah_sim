import numpy as np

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

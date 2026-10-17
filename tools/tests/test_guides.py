import numpy as np

from pipeline.boxes import Box
from pipeline.frame import make_frame
from pipeline.guides import Guide, burn, guide_cells
from pipeline.grid import neighbor_table
from pipeline.rivers import route


def small_frame():
    return make_frame(Box("t", 30.0, 32.0, 44.0, 46.0, 10.0), pad_km=20)


def test_guide_cells_form_a_neighbor_chain():
    f = small_frame()
    cells = guide_cells(f, Guide("g", [(44.2, 31.8), (45.0, 31.0), (45.8, 30.3)]))
    nb = neighbor_table(f.full_width, f.full_height)
    assert len(cells) > 10
    for a, b in zip(cells, cells[1:]):
        assert b in nb[a]


def test_burned_guide_captures_flow():
    f = small_frame()
    w, h = f.full_width, f.full_height
    rows = np.repeat(np.arange(h), w)
    elevation = (h - rows) * 0.5  # nearly flat plain tilting south
    land = rows < h - 2
    runoff = np.where(land, 0.05, 0.0)
    cells = guide_cells(f, Guide("g", [(44.3, 31.9), (45.6, 30.4)]))
    burned = elevation.copy()
    burn(burned, land, cells, depth=60.0)
    net = route(w, h, burned, land, runoff, 1e8)
    # Within the rows the guide spans, the strongest edges lie along it.
    # (Below its end, the river goes on downhill to the sea on its own.)
    nb = neighbor_table(w, h)
    near = set(cells) | {int(n) for c in cells for n in nb[c] if n >= 0}
    last_row = cells[-1] // w
    span = np.flatnonzero((np.arange(w * h * 3) // 3) // w < last_row)
    top = span[np.argsort(net.edge_flow[span])[-20:]]
    assert all(int(e) // 3 in near for e in top)
    # And the guide's last stretch carries most of the plain's runoff.
    assert net.edge_flow[top].max() > 0.3 * net.vertex_flow[net.vertex_down < 0].sum()

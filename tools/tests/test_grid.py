import numpy as np

from pipeline.grid import (
    cell_at,
    cell_centers,
    corner_offset,
    edge_corners,
    neighbor_table,
    vertex_id,
    vertex_position,
)

W, H = 9, 7


def test_neighbors_symmetric():
    nb = neighbor_table(W, H)
    for i in range(nb.shape[0]):
        for d in range(6):
            j = nb[i, d]
            if j >= 0:
                assert nb[j, (d + 3) % 6] == i


def test_matches_ts_corner():
    # Same expectation as sim/grid.test.ts: cell 0 has no W, NE or NW neighbor.
    nb = neighbor_table(W, H)
    assert nb[0, 3] == -1 and nb[0, 1] == -1 and nb[0, 2] == -1


def test_cell_at_centers_and_near_corners():
    x, y = cell_centers(W, H)
    assert (cell_at(W, H, x, y) == np.arange(W * H)).all()
    for k in range(6):
        ox, oy = corner_offset(k)
        assert (cell_at(W, H, x + 0.9 * ox, y + 0.9 * oy) == np.arange(W * H)).all()
    assert cell_at(W, H, np.array([-2.0]), np.array([-2.0]))[0] == -1


def test_vertex_ids_match_corner_positions():
    x, y = cell_centers(W, H)
    for cell in range(W * H):
        row, col = divmod(cell, W)
        for k in range(6):
            ox, oy = corner_offset(k)
            vx, vy = vertex_position(W, vertex_id(W, col, row, k))
            assert abs(vx - (x[cell] + ox)) < 1e-9 and abs(vy - (y[cell] + oy)) < 1e-9


def test_shared_edges_share_vertices():
    nb = neighbor_table(W, H)
    for cell in range(W * H):
        row, col = divmod(cell, W)
        for d in range(6):
            j = nb[cell, d]
            if j < 0:
                continue
            jr, jc = divmod(int(j), W)
            mine = {vertex_id(W, col, row, k) for k in edge_corners(d)}
            theirs = {vertex_id(W, jc, jr, k) for k in edge_corners((d + 3) % 6)}
            assert mine == theirs

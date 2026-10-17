from pipeline.grid import neighbor_table


def test_neighbors_symmetric():
    nb = neighbor_table(9, 7)
    for i in range(nb.shape[0]):
        for d in range(6):
            j = nb[i, d]
            if j >= 0:
                assert nb[j, (d + 3) % 6] == i


def test_matches_ts_corner():
    # Same expectation as sim/grid.test.ts: cell 0 has no W, NE or NW neighbor.
    nb = neighbor_table(9, 7)
    assert nb[0, 3] == -1 and nb[0, 1] == -1 and nb[0, 2] == -1

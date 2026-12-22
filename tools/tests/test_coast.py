import numpy as np

from pipeline.coast import SeaPolygon, apply_coast, inside


def test_inside_square():
    sq = np.array([[0, 0], [2, 0], [2, 2], [0, 2]], dtype=float)
    lon = np.array([1.0, 3.0, 1.0, -0.5])
    lat = np.array([1.0, 1.0, 2.5, 1.0])
    assert inside(sq, lon, lat).tolist() == [True, False, False, False]


def test_only_low_ground_becomes_sea():
    sq = SeaPolygon("s", 4.0, np.array([[0, 0], [2, 0], [2, 2], [0, 2]], dtype=float))
    lon = np.array([1.0, 1.0, 3.0])
    lat = np.array([1.0, 1.5, 1.0])
    elevation = np.array([2.0, 50.0, 1.0])
    land = np.ones(3, dtype=bool)
    assert apply_coast([sq], lon, lat, elevation, land) == 1
    assert land.tolist() == [False, True, True]


def test_mostly_water_cells_become_sea_whatever_their_mean():
    sq = SeaPolygon("lake", -np.inf, np.array([[0, 0], [2, 0], [2, 2], [0, 2]], dtype=float), water_level=10.0)
    lon = lat = np.array([1.0, 1.0, 1.0])
    elevation = np.array([200.0, 200.0, 5.0])  # two shores under a mountain, one open lake
    land = np.array([True, True, True])
    shares = np.array([0.7, 0.3, 1.0])
    assert apply_coast([sq], lon, lat, elevation, land, lambda level: shares) == 2
    assert land.tolist() == [False, True, False]

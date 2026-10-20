import numpy as np

from pipeline.oases import Oasis, oasis_layer


def test_oasis_fills_nearest_land_hexes_by_area():
    # A 5 x 1 strip of hexes ~0.1 deg apart on the equator; the middle one is sea.
    lon = np.array([0.0, 0.1, 0.2, 0.3, 0.4])
    lat = np.zeros(5)
    land = np.array([True, True, False, True, True])
    hex_km = 10.0
    hex_area = np.sqrt(3) / 2 * hex_km**2
    share, lines = oasis_layer([Oasis("A", 0.21, 0.0, 1.5 * hex_area)], lon, lat, land, hex_km)
    assert share[2] == 0  # sea gets nothing
    assert np.isclose(share.sum(), 1.5)
    assert share.max() <= 1.0
    assert "2 hexes" in lines[0]


def test_oasis_off_the_map_is_skipped():
    share, lines = oasis_layer([Oasis("far", 50.0, 50.0, 10.0)], np.zeros(3), np.zeros(3), np.ones(3, bool), 10.0)
    assert share.sum() == 0
    assert "off the map" in lines[0]

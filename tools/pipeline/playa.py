"""Playa layer: per-cell share of salt flat, 0 to 1.

The terminal salt flats of closed basins (the Kavir, Namak, Gavkhouni...)
grow nothing whatever the water: the sim leaves their share of a hex
unfarmed and doesn't spread canals onto it (Rule 1). Polygons and levels
work as in the marsh layer (marsh.py): a land hex inside a polygon takes the
largest value whose maxElevation its mean elevation is at or below, so only
the floor is playa and the alluvial fans around it stay farmable.
"""

from pathlib import Path

import numpy as np

from .marsh import load_marsh, marsh_from_polygons

DEFAULT_PLAYAS = Path(__file__).resolve().parent / "corrections" / "playas.json"


def playa_layer(path: Path, lon: np.ndarray, lat: np.ndarray, elevation: np.ndarray, land: np.ndarray) -> np.ndarray:
    """Playa share per cell (float32; 0 on sea and outside every polygon)."""
    return marsh_from_polygons(load_marsh(path).polygons, lon, lat, elevation, land)

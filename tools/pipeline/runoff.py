"""Runoff from a monthly water balance (Thornthwaite-Mather, with snow).

Rain alone can't say how much of it runs off: the same 500 mm gives a big
river on the cold, snowy Anatolian and Zagros highlands, where little
evaporates, and almost nothing on a hot lowland margin. Per hex, from its
12 monthly rainfall and mean temperature values (WorldClim) and latitude:

- Potential evapotranspiration (PET) by Thornthwaite's formula: a heat index
  from the monthly temperatures, scaled by day length and month length.
- Precipitation in months below 0 C is stored as snow; snow melts at
  MELT_MM_PER_DEG mm per degree above 0 C per month.
- A soil bucket of SOIL_MM: water beyond PET fills it, and what overflows
  runs off; in dry months evaporation draws it down exponentially
  (soil * (1 - exp(-deficit / SOIL_MM))).
- Three years from a full bucket, keeping the last year's surplus.

Also returns the marginal runoff per mm of extra rain (the same balance
with all months' rain x1.1), which the sim uses for year-to-year floods.
"""

import math

import numpy as np

SOIL_MM = 100.0
MELT_MM_PER_DEG = 100.0
YEARS = 3
MID_MONTH_DAY = np.array([15, 46, 74, 105, 135, 166, 196, 227, 258, 288, 319, 349])
MONTH_DAYS = np.array([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])


def day_length_hours(lat_deg: np.ndarray) -> np.ndarray:
    """(12, n) mean day length in hours at mid-month."""
    lat = np.radians(lat_deg)[None, :]
    decl = 0.409 * np.sin(2 * math.pi * MID_MONTH_DAY / 365 - 1.39)[:, None]
    ws = np.arccos(np.clip(-np.tan(lat) * np.tan(decl), -1.0, 1.0))
    return 24 / math.pi * ws


def thornthwaite_pet(tavg: np.ndarray, lat_deg: np.ndarray) -> np.ndarray:
    """(12, n) PET in mm/month from monthly mean temperature (C)."""
    t = np.maximum(tavg, 0.0)
    heat = np.sum((t / 5.0) ** 1.514, axis=0)
    a = 6.75e-7 * heat**3 - 7.71e-5 * heat**2 + 1.792e-2 * heat + 0.49239
    safe = np.maximum(heat, 1e-6)
    pet = 16.0 * (10.0 * t / safe) ** a
    hot = tavg > 26.5  # Thornthwaite's table above 26.5 C
    pet = np.where(hot, -415.85 + 32.24 * tavg - 0.43 * tavg**2, pet)
    pet = np.where(tavg > 0, pet, 0.0)
    return pet * (day_length_hours(lat_deg) / 12.0) * (MONTH_DAYS[:, None] / 30.0)


def water_balance(prec: np.ndarray, pet: np.ndarray, tavg: np.ndarray) -> np.ndarray:
    """Yearly runoff (mm) from (12, n) monthly precipitation, PET and temperature."""
    n = prec.shape[1]
    soil = np.full(n, SOIL_MM)
    snow = np.zeros(n)
    runoff = np.zeros(n)
    for year in range(YEARS):
        runoff[:] = 0
        for m in range(12):
            cold = tavg[m] < 0
            snow = snow + np.where(cold, prec[m], 0.0)
            melt = np.where(cold, 0.0, np.minimum(snow, MELT_MM_PER_DEG * np.maximum(tavg[m], 0.0)))
            snow = snow - melt
            water = np.where(cold, 0.0, prec[m]) + melt
            wet = water >= pet[m]
            soil_wet = soil + (water - pet[m])
            surplus = np.where(wet, np.maximum(0.0, soil_wet - SOIL_MM), 0.0)
            drawn = soil * (1 - np.exp(-np.maximum(0.0, pet[m] - water) / SOIL_MM))
            soil = np.where(wet, np.minimum(soil_wet, SOIL_MM), soil - drawn)
            runoff += surplus
    return runoff


def runoff_mm(prec: np.ndarray, tavg: np.ndarray, lat_deg: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Per hex: yearly runoff (mm) and its marginal rate per mm of extra rain (0..1)."""
    pet = thornthwaite_pet(tavg, lat_deg)
    base = water_balance(prec, pet, tavg)
    wetter = water_balance(prec * 1.1, pet, tavg)
    total = np.maximum(prec.sum(axis=0), 1e-6)
    slope = np.clip((wetter - base) / (0.1 * total), 0.0, 1.0)
    return base, slope

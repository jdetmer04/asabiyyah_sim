"""Reference points: ancient sites for orientation, and modern river towns
used to check that routed rivers run where the real ones do."""

# (name, lon, lat)
SITES = [
    ("Eridu", 45.996, 30.816),
    ("Ur", 46.103, 30.962),
    ("Uruk", 45.637, 31.322),
    ("Lagash", 46.406, 31.413),
    ("Nippur", 45.231, 32.127),
    ("Kish", 44.604, 32.541),
    ("Babylon", 44.421, 32.536),
    ("Akkad?", 44.08, 33.10),
    ("Mari", 40.888, 34.549),
    ("Assur", 43.262, 35.456),
    ("Nineveh", 43.152, 36.359),
    ("Susa", 48.258, 32.189),
    ("Ebla", 36.798, 35.798),
]

# Modern towns on the main rivers: (name, lon, lat, river)
RIVER_TOWNS = [
    ("Raqqa", 39.01, 35.95, "Euphrates"),
    ("Deir ez-Zor", 40.14, 35.33, "Euphrates"),
    ("Abu Kamal", 40.92, 34.45, "Euphrates"),
    ("Haditha", 42.36, 34.14, "Euphrates"),
    ("Hit", 42.83, 33.64, "Euphrates"),
    ("Fallujah", 43.78, 33.35, "Euphrates"),
    ("Samawah", 45.29, 31.31, "Euphrates"),
    ("Nasiriyah", 46.26, 31.05, "Euphrates"),
    ("Mosul", 43.13, 36.34, "Tigris"),
    ("Tikrit", 43.68, 34.60, "Tigris"),
    ("Samarra", 43.87, 34.20, "Tigris"),
    ("Baghdad", 44.37, 33.31, "Tigris"),
    ("Kut", 45.82, 32.51, "Tigris"),
    ("Amarah", 47.14, 31.84, "Tigris"),
    ("Basra", 47.79, 30.51, "Shatt al-Arab"),
    ("Diyarbakir", 40.23, 37.91, "Tigris"),
    ("Ahvaz", 48.68, 31.32, "Karun"),
]

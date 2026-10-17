"""Reference points: ancient sites for orientation, and points used to check
that routed rivers run where the real ones did."""

# (name, lon, lat)
SITES = [
    ("Eridu", 45.996, 30.816),
    ("Ur", 46.103, 30.962),
    ("Uruk", 45.637, 31.322),
    ("Lagash", 46.406, 31.413),
    ("Sippar", 44.25, 33.06),
    ("Nippur", 45.231, 32.127),
    ("Shuruppak", 45.51, 31.78),
    ("Girsu", 46.17, 31.55),
    ("Kish", 44.604, 32.541),
    ("Babylon", 44.421, 32.536),
    ("Akkad?", 44.08, 33.10),
    ("Mari", 40.888, 34.549),
    ("Assur", 43.262, 35.456),
    ("Nineveh", 43.152, 36.359),
    ("Susa", 48.258, 32.189),
    ("Ebla", 36.798, 35.798),
]

# Points that should sit on a routed river: modern towns where the course
# hasn't moved much, and ancient sites for the c. 3000 BCE courses in the
# south (see corrections/ancient_rivers.json). (name, lon, lat, river)
RIVER_CHECKS = [
    ("Raqqa", 39.01, 35.95, "Euphrates"),
    ("Deir ez-Zor", 40.14, 35.33, "Euphrates"),
    ("Mari", 40.888, 34.549, "Euphrates"),
    ("Abu Kamal", 40.92, 34.45, "Euphrates"),
    ("Haditha", 42.36, 34.14, "Euphrates"),
    ("Hit", 42.83, 33.64, "Euphrates"),
    ("Fallujah", 43.78, 33.35, "Euphrates"),
    ("Sippar", 44.25, 33.06, "Euphrates"),
    ("Kish", 44.604, 32.541, "Euphrates"),
    ("Nippur", 45.231, 32.127, "Euphrates"),
    ("Shuruppak", 45.51, 31.78, "Euphrates"),
    ("Uruk", 45.637, 31.322, "Euphrates"),
    ("Ur", 46.103, 30.962, "Euphrates"),
    ("Diyarbakir", 40.23, 37.91, "Tigris"),
    ("Mosul", 43.13, 36.34, "Tigris"),
    ("Assur", 43.262, 35.456, "Tigris"),
    ("Tikrit", 43.68, 34.60, "Tigris"),
    ("Samarra", 43.87, 34.20, "Tigris"),
    ("Baghdad", 44.37, 33.31, "Tigris"),
    ("Kut", 45.82, 32.51, "Tigris"),
    ("Girsu", 46.17, 31.55, "Tigris"),
    ("Lagash", 46.406, 31.413, "Tigris"),
    ("Ahvaz", 48.68, 31.32, "Karun"),
]

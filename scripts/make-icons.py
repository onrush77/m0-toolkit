"""Genera le icone pixel-art dell'estensione da un'unica griglia 16x16."""
from pathlib import Path
from PIL import Image

GRID = [
    "................",
    ".nnnnnnnnnnnnnn.",
    "nnnnnnnnnnnnnnnn",
    "nnnnnnnnnnnnnnnn",
    "nnynnnynnyyynnnn",
    "nnyynyynynnnynnn",
    "nnyyyyynynnyynnn",
    "nnynynynynynynnn",
    "nnynnnynyynnynnn",
    "nnynnnynynnnynnn",
    "nnynnnynnyyynnnn",
    "nnnnnnnnnnnnnnnn",
    "nnmmmmmmmmmnnnnn",
    "nnnnnnnnnnnnnnnn",
    ".nnnnnnnnnnnnnn.",
    "................",
]
COLORS = {".": (0, 0, 0, 0), "n": (55, 47, 129, 255), "y": (255, 220, 118, 255), "m": (146, 236, 196, 255)}

base = Image.new("RGBA", (16, 16))
for y, row in enumerate(GRID):
    for x, cell in enumerate(row):
        base.putpixel((x, y), COLORS[cell])
out = Path(__file__).resolve().parent.parent / "public" / "icon"
out.mkdir(parents=True, exist_ok=True)
for size in (16, 32, 48, 96, 128):
    base.resize((size, size), Image.Resampling.NEAREST).save(out / f"{size}.png")

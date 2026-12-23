"""Collects the rendered trees into one picture per course: python prepare-roadside-atlas.py <rendered folder>.

Each cell is square with the foot of the plant at the bottom edge. Colour is spread under the clear
parts, so the leaves keep no dark or light rim when the picture is drawn small.
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

CELL = 512
SETS = {
    'trees-country': ['lime-a', 'lime-b', 'bush-a', 'bush-b'],
    'trees-alpine': ['fir-a', 'fir-b', 'fir-c', 'bush-b'],
    'trees-dry': ['umbrella-a', 'umbrella-b', 'aloe-a', 'aloe-b', 'bush-a', 'bush-b'],
}
shots = Path(sys.argv[1])
out = Path(__file__).resolve().parent.parent / 'dist/assets/roadside'
out.mkdir(parents=True, exist_ok=True)
for name, cells in SETS.items():
    sheet = Image.new('RGBA', (CELL * len(cells), CELL))
    for i, cell in enumerate(cells):
        image = Image.open(shots / f'{cell}.png').convert('RGBA')
        box = image.getbbox()
        # The foot stands on the bottom edge and a clear border keeps neighbours apart.
        image = image.crop((0, box[3] - image.width, image.width, box[3])).resize((CELL - 16, CELL - 16), Image.LANCZOS)
        cut = Image.new('RGBA', (CELL, CELL))
        cut.paste(image, (8, 16))
        solid = cut.getchannel('A').point(lambda a: 255 if a > 90 else 0)
        under = Image.new('RGB', cut.size)
        for radius in (48, 16, 6, 2):
            weight = solid.filter(ImageFilter.GaussianBlur(radius))
            colour = Image.composite(cut.convert('RGB'), Image.new('RGB', cut.size), solid).filter(ImageFilter.GaussianBlur(radius))
            spread = Image.merge('RGB', [Image.composite(c, c, c) for c in colour.split()])
            px, wt = spread.load(), weight.load()
            for y in range(CELL):
                for x in range(CELL):
                    w = wt[x, y]
                    if w > 3:
                        px[x, y] = tuple(min(255, v * 255 // w) for v in px[x, y])
            under = Image.composite(spread, under, weight.point(lambda w: 255 if w > 3 else 0))
        rgb = Image.composite(cut.convert('RGB'), under, solid)
        rgb.putalpha(cut.getchannel('A'))
        sheet.paste(rgb, (i * CELL, 0))
    sheet.save(out / f'{name}.webp', quality=80, alpha_quality=80, method=6, exact=True)
    print(name, sheet.size, (out / f'{name}.webp').stat().st_size // 1000, 'KB')

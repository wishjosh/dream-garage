# Marina City's night view: Shanghai Bund (Poly Haven, CC0) without readable signs or the crowd.
# python scripts/prepare-night-panorama.py <shanghai_bund.jpg 8192x4096> <output folder>
import sys
import numpy as np
from PIL import Image, ImageFilter

BAND = (989, 2171)      # same rows as the day photograph, so one shader serves both
WATERLINE = 2046        # people, railings and paving stand below this row

# Names and logos on the buildings: x0, y0, x1, y1 in the 8192 x 4096 picture.
SIGNS = [(336, 1156, 508, 1222), (880, 1596, 1262, 1668), (1540, 1608, 1750, 1688), (3570, 1748, 3632, 1984),
         (3542, 1892, 3620, 2036), (3298, 1814, 3402, 1844), (3210, 1796, 3278, 1828), (2760, 1866, 2822, 1910),
         (3476, 1940, 3536, 1972), (3104, 1904, 3168, 1934), (3176, 1788, 3202, 1872), (5592, 1818, 5664, 1972),
         (5252, 1758, 5302, 1784), (5438, 1826, 5528, 1858), (5152, 1898, 5210, 1928), (5084, 1922, 5128, 1952),
         (4972, 1810, 5024, 1836), (4518, 1922, 4582, 2034)]
# Flags give way to the sky beside them.
FLAGS = [(664, 1040, 706, 1086), (1080, 1290, 1136, 1352), (1572, 1472, 1608, 1524), (2074, 1532, 2102, 1580),
         (8116, 1208, 8166, 1242)]

source, out = sys.argv[1], sys.argv[2]
picture = Image.open(source).convert('RGB')
assert picture.size == (8192, 4096)


def wipe(box):
    # Average along the sign's long side, so the letters go and the edges of the building stay.
    x0, y0, x1, y1 = box
    area = np.asarray(picture.crop(box)).astype(np.float32)
    along = 0 if y1 - y0 > x1 - x0 else 1
    flat = np.repeat(area.mean(axis=along, keepdims=True), area.shape[along], axis=along)
    clean = Image.fromarray((flat * .85).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))
    mask = Image.new('L', clean.size, 0)
    mask.paste(255, (3, 3, clean.width - 3, clean.height - 3))
    picture.paste(clean, (x0, y0), mask.filter(ImageFilter.GaussianBlur(2)))


for sign in SIGNS:
    wipe(sign)
for x0, y0, x1, y1 in FLAGS:
    shift = -(x1 - x0) - 24 if x1 > 8000 else x1 - x0 + 24
    picture.paste(picture.crop((x0 + shift, y0, x1 + shift, y1)), (x0, y0))

# Walk back along the far bank in reverse. Change the order at breaks between
# buildings and skip the Pearl. Keep the start view at its original longitude.
left, right = 2624, 6700
pieces = [(4300, 3650, 651), (2990, 2624, 401), (3650, 3000, 686),
          (6690, 6110, 717), (5730, 5072, 900), (4300, 3650, 761)]
bank = picture.crop((left, 0, right, WATERLINE))
ring = Image.new('RGB', (8192, WATERLINE))
ring.paste(bank)
at = bank.width
for start, end, width in pieces:
    height = round(WATERLINE * width / (start - end))
    strip = picture.crop((end, 0, start, WATERLINE)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    ring.paste(strip.resize((width, height), Image.LANCZOS), (at, WATERLINE - height))
    at += width
assert at == ring.width

# Blend the difference in sky colour into both sides of each seam: first the wide glow
# over the roofs, then what is left right at the edge. Towers and lamps do not count.
line = np.asarray(ring).astype(np.float32)
widths = [bank.width] + [p[2] for p in pieces]
starts = np.cumsum([0] + widths[:-1])
for reach, sample, tall in ((900, 90, 121), (300, 10, 41), (120, 3, 21)):
    offset = np.zeros_like(line)
    for i, seam in enumerate(starts):
        before, after = min(reach, int(widths[i-1] * .95)), min(reach, int(widths[i] * .95))
        level = [np.median(line[:, (np.arange(*span) + seam) % ring.width], axis=1) for span in ((-sample, 0), (0, sample))]
        diff = np.stack([np.convolve(np.pad(c, tall // 2, mode='edge'), np.ones(tall) / tall, 'valid') for c in (level[1] - level[0]).T], axis=1)
        rise = [.25 - .25 * np.cos(np.linspace(0, np.pi, n)) for n in (before, after)]
        x = (np.arange(-before, after) + seam) % ring.width
        offset[:, x] += diff[:, None, :] * np.r_[rise[0], -rise[1][::-1]][None, :, None]
    line += offset
clouds = bank.transpose(Image.Transpose.FLIP_LEFT_RIGHT).resize((8192-bank.width, WATERLINE))
fade = np.interp(np.arange(WATERLINE), [1010, 1280], [1, 0])[:, None, None]
line[:, bank.width:] += (np.asarray(clouds) - line[:, bank.width:]) * fade
picture.paste(Image.fromarray(np.roll(line.clip(0, 255).astype(np.uint8), left, axis=1)))

pixels = np.asarray(picture).astype(np.float32) / 255
# The original is exposed so long that the night sky is grey: deepen the shade, keep the lights.
luma = (pixels @ np.array([.3, .6, .1], np.float32))[..., None]
pixels = luma + (pixels - luma) * 1.12
pixels = np.clip(pixels, 0, 1) ** 1.7
# Below the waterline the city lies on dark water instead of the crowd.
rows = np.arange(WATERLINE, 4096)
mirror = np.clip(WATERLINE - 1 - (rows - WATERLINE) * .9, 0, None).astype(int)
water = Image.fromarray((np.clip(pixels[mirror], 0, 1) * 255).astype(np.uint8))
small = water.resize((2048, max(1, len(rows) // 14)), Image.BOX).filter(ImageFilter.GaussianBlur(1.2))
streaks = np.asarray(small.resize(water.size, Image.BICUBIC)).astype(np.float32) / 255
pixels[WATERLINE:] = streaks * .5
result = Image.fromarray((np.clip(pixels, 0, 1) * 255 + .5).astype(np.uint8))

result.resize((2048, 1024), Image.LANCZOS).save(out + '/harbour-night.webp', quality=76, method=6)
band = result.crop((0, BAND[0], 8192, BAND[1]))
band.save(out + '/harbour-night-horizon-8k.webp', quality=34, method=6)
band.resize((4096, (BAND[1] - BAND[0]) // 2), Image.LANCZOS).save(out + '/harbour-night-horizon-4k.webp', quality=80, method=6)

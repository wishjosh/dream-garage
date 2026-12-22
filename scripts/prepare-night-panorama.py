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

pixels = np.asarray(picture).astype(np.float32) / 255
# The original is exposed so long that the night sky is grey: deepen the shade, keep the lights.
luma = (pixels @ np.array([.3, .6, .1], np.float32))[..., None]
pixels = luma + (pixels - luma) * 1.12
pixels = np.clip(pixels, 0, 1) ** 1.7
# Floodlit stone close to the camera would outshine the skyline.
yellow = np.clip((pixels[..., 0] - pixels[..., 2] - .25) * 2, 0, 1)[..., None]
near = np.interp(np.arange(8192), [0, 2300, 2700, 6500, 6900, 8191], [1, 1, 0, 0, 1, 1])[None, :, None]
pixels = pixels * (1 - .5 * yellow * near)
# Below the waterline the city lies on dark water instead of the crowd.
rows = np.arange(WATERLINE, 4096)
mirror = np.clip(WATERLINE - 1 - (rows - WATERLINE) * .9, 0, None).astype(int)
water = Image.fromarray((np.clip(pixels[mirror], 0, 1) * 255).astype(np.uint8))
small = water.resize((2048, max(1, len(rows) // 14)), Image.BOX).filter(ImageFilter.GaussianBlur(1.2))
streaks = np.asarray(small.resize(water.size, Image.BICUBIC)).astype(np.float32) / 255
pixels[WATERLINE:] = streaks * .5
result = Image.fromarray((np.clip(pixels, 0, 1) * 255 + .5).astype(np.uint8))

result.resize((2048, 1024), Image.LANCZOS).save(out + '/harbour-night.webp', quality=82, method=6)
band = result.crop((0, BAND[0], 8192, BAND[1]))
band.save(out + '/harbour-night-horizon-8k.webp', quality=80, method=6)
band.resize((4096, (BAND[1] - BAND[0]) // 2), Image.LANCZOS).save(out + '/harbour-night-horizon-4k.webp', quality=82, method=6)

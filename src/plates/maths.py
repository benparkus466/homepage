"""The plate of Mathematics and Its Applications: ∀⊥ ⇔ ∃⊥ ∎. A contradiction holds of everything if and only if it holds
of something: where there is anything at all, both sides are false. The variables are left out.
The signs are cut like letters in stone, with the light from the upper left, and printed in the site's sine wave: the ground is the
tile of 8 x 4 px, the signs have the same wave at half the size, and the tone is the weight of the line.
python src/plates/maths.py  writes public/images/plate-maths.webp and plate-maths-dark.webp (1920 x 800, shown at 480 x 200)."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

W, H, S = 480, 200, 4
OUT = Path(__file__).resolve().parents[2] / 'public/images'


def strokes(*polygons):
    m = Image.new('L', (W * S, H * S), 0)
    d = ImageDraw.Draw(m)
    for p, ink in polygons:
        d.polygon([(x * S, y * S) for x, y in p], fill=255 if ink else 0)
    return np.asarray(m) > 127


def box(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


T, B, w = 57, 143, 16                       # the top and the foot of the signs, and the width of a stroke
MID = (T + B) / 2


def forall(x, width):                       # a turned A: two sides and a bar
    half, cx = width / 2, x + width / 2
    k = (half - 4) / (B - T)                # the slope of a side
    side = w * np.hypot(1, k)
    at = lambda y: half - 2 - (y - T) * k
    y0, y1 = T + 22, T + 36
    return [([(cx - half, T), (cx - half + side, T), (cx, B - 8 - (B - T) * .12), (cx + half - side, T), (cx + half, T), (cx + 5, B), (cx - 5, B)], 1),
            ([(cx - at(y0), y0), (cx + at(y0), y0), (cx + at(y1), y1), (cx - at(y1), y1)], 1)]


def exists(x, width):                       # a turned E
    r = x + width
    return [(box(r - w, T, r, B), 1), (box(x, T, r, T + w), 1), (box(x + 7, MID - w / 2, r, MID + w / 2), 1), (box(x, B - w, r, B), 1)]


def iff(x, width):                          # equivalence: two shafts and an open head at each end
    r, reach, tall, thick = x + width, 23, 30, 13
    left = [(x, MID), (x + reach, MID - tall), (x + reach + thick, MID - tall), (x + thick, MID), (x + reach + thick, MID + tall), (x + reach, MID + tall)]
    shafts = [(box(x + 17, MID + y - 4.5, r - 17, MID + y + 4.5), 1) for y in (-9.5, 9.5)]
    return shafts + [(left, 1), ([(x + r - u, v) for u, v in left], 1)]


def falsum(x, width):                       # the contradiction
    return [(box(x + width / 2 - w / 2, T, x + width / 2 + w / 2, B), 1), (box(x, B - w, x + width, B), 1)]


def done(x, width):                         # the end of a proof
    return [(box(x, B - width, x + width, B), 1)]


row = (forall, 74, 8), (falsum, 54, 16), (iff, 116, 18), (exists, 46, 11), (falsum, 54, 17), (done, 34, 0)   # each with its width and the air after it
x, drawn = (W - sum(width + air for _, width, air in row)) / 2, []
for sign, width, air in row:
    drawn += sign(x, width)
    x += width + air
signs = strokes(*drawn)

depth = ndimage.distance_transform_edt(signs) / S
flat = depth > w / 2 + .5                   # a sign wider than a stroke is cut to the same depth and has a flat, full floor
soft = ndimage.gaussian_filter(np.minimum(depth, w / 2), 1.1)
gy, gx = np.gradient(soft * S)
n = np.sqrt(gx ** 2 + gy ** 2 + .35)
light = (gx * .62 + gy * .78) / n           # a cut goes down from its edge: the faces turned to the light are the far ones
tone = np.clip(.5 + .52 * light, .06, .97)  # 0 paper, 1 ink
full = lambda t: np.where(flat, .9, t)


def waves(size, weight):                    # y = 2 - 1.14 sin(pi x / 4), `size` times the tile of the rules
    y, x = np.mgrid[0:H * S, 0:W * S] + .5
    x, y = x / S / size, y / S / size
    off = (y - 2 + 1.14 * np.sin(np.pi * x / 4) + 2) % 4 - 2
    slope = 1.14 * np.pi / 4 * np.cos(np.pi * x / 4)
    return np.clip((weight / 2 - np.abs(off) / np.sqrt(1 + slope ** 2)) * S * size + .5, 0, 1)


halo = ndimage.distance_transform_edt(~signs) / S > 4
for name, t in (('plate-maths', full(tone)), ('plate-maths-dark', full(1 - tone))):
    ink = waves(.5, .35 + 3.1 * t) * signs + waves(1, 1.05) * halo * .45
    alpha = Image.fromarray((np.clip(ink, 0, 1) * 255).astype('uint8'))
    sheet = Image.new('RGBA', alpha.size, (0, 0, 0, 0))
    sheet.putalpha(alpha)
    sheet.save(OUT / (name + '.webp'), quality=60, alpha_quality=70, method=6)
    print(name, (OUT / (name + '.webp')).stat().st_size // 1024, 'KB')

# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Cuts the two plates of the San Dominick's bow, the way a wood engraver would.

A tone is painted for every part of the scene. Then each part is cut in lines that follow its
form, and the lines swell where the tone is dark. Only the ink is saved, as transparency, so the
page chooses its colour.

    npm install
    uv run art/engrave.py
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

W, H, S = 1500, 1000, 2
OUT = Path(__file__).parent.parent / "src/plates"
FONTS = Path(__file__).parent.parent / "node_modules/@fontsource/old-standard-tt/files"
FONT = FONTS / "old-standard-tt-latin-700-normal.woff"
ITALIC = FONTS / "old-standard-tt-latin-400-italic.woff"
Y, X = np.mgrid[0 : H * S, 0 : W * S].astype(np.float32) / S
WATER = 812


def noise(scale, seed, stretch=1.0):
    small = np.random.default_rng(seed).normal(size=(H * S // 8, W * S // 8)).astype(np.float32)
    n = gaussian_filter(small, (scale * S / 8, scale * S * stretch / 8), mode="wrap")
    big = np.asarray(Image.fromarray(n).resize((W * S, H * S), Image.BICUBIC))
    return big / (big.std() * 2)


def shape(*polygons, blur=0.0):
    image = Image.new("L", (W * S, H * S))
    draw = ImageDraw.Draw(image)
    for points in polygons:
        draw.polygon([(x * S, y * S) for x, y in points], fill=255)
    mask = np.asarray(image).astype(np.float32) / 255
    return gaussian_filter(mask, blur * S) if blur else mask


def spline(points, steps=14):
    """A smooth line through the points."""
    p = np.array([points[0], *points, points[-1]], float)
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in np.linspace(0, 1, steps, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return [tuple(q) for q in out] + [tuple(p[-1])]


def stroke(points, width, end=None):
    """A line with body: a polygon that tapers from one width to the other."""
    end = width if end is None else end
    p = np.array(points, float)
    d = np.gradient(p, axis=0)
    n = np.stack([-d[:, 1], d[:, 0]], 1) / (np.hypot(d[:, 0], d[:, 1])[:, None] + 1e-6)
    w = np.linspace(width, end, len(p))[:, None] / 2
    return [tuple(q) for q in np.vstack([p + n * w, (p - n * w)[::-1]])]


def ellipse(cx, cy, rx, ry, turn=0.0, n=60):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    t = np.radians(turn)
    x, y = rx * np.cos(a), ry * np.sin(a)
    return [tuple(q) for q in np.stack([cx + x * np.cos(t) - y * np.sin(t), cy + x * np.sin(t) + y * np.cos(t)], 1)]


class Block:
    """Tone (0 light, 1 dark) and, for each part, the field whose contours the lines follow."""

    def __init__(self):
        self.tone = np.zeros_like(X)
        self.field = Y.copy()
        self.clear = np.zeros_like(X)

    def lay(self, mask, tone, field=None, edge=0.0, halo=0.0):
        hard = mask > 0.5
        self.tone = self.tone * (1 - mask) + np.clip(tone, 0, 1) * mask
        if field is not None:
            self.field = np.where(hard, field, self.field)
        self.clear = np.where(hard, 0, self.clear)
        if halo:
            near = (distance_transform_edt(~hard) / S < halo) & ~hard
            self.clear = np.where(near, 1, self.clear)
        if edge:
            rim = hard & (distance_transform_edt(hard) / S < edge)
            self.tone = np.where(rim, 1.0, self.tone)

    def cut(self, pitch, night):
        waver = noise(16, 7) * 0.9 + noise(3, 8) * 0.25
        ragged = noise(2.2, 9, 3) * 0.09
        ink = 1 - self.tone if night else self.tone
        ink = np.clip(ink + ragged * (ink > 0.04) * (ink < 0.97), 0, 1)

        def lines(field, step, amount):
            phase = np.abs(((field + waver) / step) % 1 - 0.5) * 2
            return phase > 1 - amount

        cut = lines(self.field, pitch, np.clip(ink * 1.08, 0, 1)) & (ink > 0.05)
        cross = np.clip((ink - 0.62) * 1.5, 0, 0.6)
        cut |= lines(self.field * 0.35 + X * 0.8, pitch * 1.1, cross) & (cross > 0.03)
        cut |= ink > 0.96
        cut &= ~(self.clear > 0.5)
        return cut


def bone(a, c, width, knob=1.5):
    """A long bone: narrow in the shaft, swelling to a knuckle at each end."""
    a, c = np.array(a, float), np.array(c, float)
    t = np.linspace(0, 1, 24)
    along = a + (c - a) * t[:, None]
    n = np.array([-(c - a)[1], (c - a)[0]]) / np.hypot(*(c - a))
    along += n * np.sin(t * np.pi)[:, None] * width * 0.35
    w = (width / 2) * (1 + (knob - 1) * np.abs(2 * t - 1) ** 5)[:, None]
    ends = [ellipse(*q, width * knob * 0.52, width * knob * 0.52) for q in (a, c)]
    return [[tuple(q) for q in np.vstack([along + n * w, (along - n * w)[::-1]])], *ends]


def bones():
    """A skeleton in profile, leaning out over the water: (depth, polygons) from the far side to the near."""
    spine = spline([(392, 214), (412, 238), (430, 274), (439, 316), (440, 352), (452, 386)])
    breast = spline([(364, 252), (366, 286), (378, 318)])
    far, near = [], []
    for side, out in ((far, 0.0), (near, 1.0)):
        for i in range(10):
            a = np.array(spine[int((0.17 + 0.052 * i) * (len(spine) - 1))])
            if i < 8:
                c = np.array(breast[min(int((i / 7.4) * (len(breast) - 1)), len(breast) - 1)])
            else:
                c = np.array([388 + (i - 8) * 14, 336 + (i - 8) * 8])  # the floating ribs
            mid = (a + c) / 2 + [2 + 5 * out, 13 + 5 * out + i * 0.9]
            side.append([stroke(spline([a, a + [7 * out, 4], mid + [14, -5], mid - [12, -3], c]), 5.6 if out else 4, 3.2)])
    vertebrae = [[ellipse(x, y, 6.4, 4.2, 68)] for x, y in spine[:: max(1, len(spine) // 19)]]
    shoulder, elbow, wrist = (400, 246), (334, 292), (268, 262)
    blade = [spline([(404, 240), (432, 246), (440, 296), (424, 288), (404, 240)])]
    collar = [stroke(spline([(402, 242), (384, 236), (362, 250)]), 6, 4)]
    hip = [spline([(438, 366), (462, 350), (484, 366), (486, 392), (470, 404), (462, 424), (446, 426), (440, 410), (450, 396), (438, 366)])]
    hand = [ellipse(258, 257, 9, 6.5, 24)]
    for reach in ([(250, 252), (232, 244), (214, 243), (198, 247)], [(249, 256), (230, 253), (213, 257), (203, 267)],
                  [(250, 260), (234, 262), (222, 270), (220, 281)], [(253, 263), (241, 269), (235, 278), (238, 287)], [(256, 251), (246, 240), (234, 234)]):
        hand.append(stroke(spline(reach), 4.6, 2.6))
    back = [bone((420, 250), (452, 312), 8), bone((452, 312), (470, 380), 6)]
    legs = [bone((468, 400), (492, 470), 12), bone((456, 408), (462, 476), 13), bone((462, 476), (538, 494), 9), bone((492, 470), (556, 486), 7)]
    arm = [bone(shoulder, elbow, 9), bone(elbow, wrist, 6.5), bone((elbow[0] + 3, elbow[1] + 5), (wrist[0] + 2, wrist[1] + 6), 4)]
    cx, cy = 366, 184
    at = lambda points: [(cx + x * 1.12 + y * 0.16, cy + y * 1.12 - x * 0.1) for x, y in points]
    skull = at(spline([(-21, -5), (-21, -17), (-9, -28), (8, -29), (22, -20), (26, -6), (20, 7), (9, 12), (1, 12), (-5, 19), (-17, 20), (-18, 12), (-24, 6), (-21, -5)]))
    jaw = at(spline([(6, 12), (7, 22), (-2, 31), (-16, 35), (-20, 30), (-18, 25), (-8, 25), (-1, 21), (0, 12), (6, 12)]))
    dark = [at(ellipse(-11.5, 0, 6.6, 6.2, 12)), at([(-20, 4), (-15, 11), (-20, 12)]), at(ellipse(5, 8, 4.5, 2.6, -25))]
    teeth = [at(stroke([(x, 16.5), (x - 0.3, 20.5)], 1.1)) for x in (-15.5, -12.5, -9.5, -6.5)] + [at(stroke([(x - 1, 26), (x - 1.2, 29)], 1.1)) for x in (-15.5, -12.5, -9.5)]
    return far, [*vertebrae, blade, *back, hip, *legs, *near, [stroke(breast, 7, 6)], collar, *arm, hand], skull, jaw, dark + teeth


def scene(night):
    b = Block()
    # The sky, in level lines; by day vapors, by night a moon behind them.
    drift = noise(34, 1, 5)
    if night:
        moon = np.hypot(X - 128, Y - 128)
        glow = np.exp(-moon / 170)
        sky = 0.93 - 0.42 * glow + 0.06 * drift
    else:
        sky = 0.27 + 0.13 * drift + 0.12 * np.exp(-((Y - 90) / 120) ** 2) - 0.13 * np.exp(-((Y - 690) / 120) ** 2)
    b.lay(np.ones_like(X), sky, Y + drift * 3.4)
    if night:
        b.lay(shape(ellipse(128, 128, 42, 42)), 0.0, halo=3)

    # Sea: long swells like leaded metal.
    swell = np.sin(X / 118 + Y / 60 + noise(40, 3, 4) * 0.8) * (2.5 + np.maximum(Y - WATER, 0) / 24)
    sea = 0.4 + 0.2 * np.sin((Y + swell * 2.2) / (7 + np.maximum(Y - WATER, 0) / 13) + X / 210) + 0.1 * noise(9, 4, 9)
    if night:
        path = np.exp(-(((X - 210) / (70 + (Y - WATER) * 0.9)) ** 2))
        sea = 0.93 - path * (0.42 + 0.42 * np.sin((Y + swell) / 6.5 + noise(6, 5, 6)))
    b.lay((Y > WATER).astype(np.float32), sea, Y + swell)

    if not night:  # fowl
        for x, y, r in [(120, 300, 24), (205, 246, 17), (268, 352, 14), (92, 430, 13), (640, 96, 15), (700, 62, 11)]:
            b.lay(shape(stroke(spline([(x - r * 1.3, y + r * .1), (x - r * .8, y - r * .32), (x - r * .3, y - r * .22), (x, y), (x + r * .32, y - r * .26), (x + r * .85, y - r * .4), (x + r * 1.35, y)]), 2.6, 2.2)), 1.0, halo=1.5)

    # Bowsprit and jib-boom.
    spar = [(980, 310), (300, 78), (24, -14)]
    b.lay(shape(stroke(spar, 38, 15)), 0.5 + 0.42 * np.clip((Y - (262 - (840 - X) * 0.342)) / 17, -1, 1), Y - X * 0.341, edge=2, halo=4)
    for x in (455, 480):  # gammoning
        y = 262 - (840 - x) * 0.341
        b.lay(shape(stroke([(x - 5, y - 19), (x + 6, y + 20)], 9)), 0.9, halo=1.5)

    # The hull. Planks follow the sheer.
    sheer = lambda x: 306 - 84 * np.clip((1060 - x) / 380, 0, 1) ** 1.7
    rail = [(x, sheer(x)) for x in np.linspace(700, 1520, 40)]
    stem = spline([(728, 842), (668, 800), (636, 720), (640, 620), (668, 520), (692, 420), (700, 222)])
    hull = shape(rail + [(1520, 850)] + stem)
    lift = np.clip((1060 - X) / 380, 0, 1.2) ** 1.7
    plank = Y + lift * (84 - 60 * np.clip((Y - 230) / 580, 0, 1))
    turn = np.clip((X - 640) / 420, 0, 1)
    side = (0.93 - 0.3 * np.sin(turn * np.pi * 0.62)) + 0.1 * noise(12, 11, 7)
    pale = np.clip(noise(7, 12, 0.35), 0, 1) * 0.35  # white-washed, streaked
    side = side - pale * (0.35 if night else 1)
    if night:
        side = np.clip(side + 0.2 + 0.08 * turn, 0, 0.93)
    b.lay(hull, side, plank, edge=3, halo=5)
    for k in range(1, 10):  # seams
        at = [(x, sheer(x) + k * 54 + 24 * k / 10 * np.clip((1060 - x) / 380, 0, 1.2) ** 1.7) for x in np.linspace(640, 1520, 60)]
        seam = shape(stroke(at, 3)) * hull
        b.lay(seam, 0.99 if not night else 0.78)
    for y0, thick in [(10, 18), (112, 15)]:  # rail and wale
        band = shape(stroke([(x, sheer(x) + y0) for x in np.linspace(690, 1520, 40)], thick)) * hull
        b.lay(band, 0.32 if not night else 0.62, plank, edge=2)
    for x in (1010, 1290):  # ports, shut
        y = sheer(x) + 190
        b.lay(shape([(x, y), (x + 92, y + 3), (x + 92, y + 82), (x, y + 80)]), 0.9, X, edge=4, halo=3)
        for dx in (18, 64):
            b.lay(shape([(x + dx, y - 9), (x + dx + 10, y - 9), (x + dx + 10, y + 34), (x + dx, y + 34)]), 1.0 if not night else 0.55, halo=1.5)
    hawse = ellipse(790, 432, 19, 23)
    b.lay(shape(ellipse(790, 432, 29, 33)), 0.25 if not night else 0.5, plank, edge=2)
    b.lay(shape(hawse), 1.0)
    chain = [(790 - i * 1.6 - 0.004 * i * i, 440 + i * 9.2) for i in range(44)]
    for i, (x, y) in enumerate(chain):
        if y < WATER + 14:
            b.lay(shape(ellipse(x, y, 6.5 if i % 2 else 3, 8.4)), 0.2 if not night else 0.35, edge=2.2, halo=1.5)

    # Beak: the knee that carries the figure.
    knee = shape(spline([(700, 408), (628, 440), (552, 466), (470, 478), (404, 474)]) + spline([(396, 492), (420, 540), (500, 588), (590, 640), (640, 716), (668, 700), (690, 560), (700, 408)]))
    b.lay(knee, (0.62 if not night else 0.86) + 0.14 * noise(10, 13, 5), Y + (X - 400) * 0.18 - 40 * np.exp(-((X - 660) / 80) ** 2), edge=3, halo=4)
    for a, c, d in [((700, 392), (560, 446), (428, 462)), ((694, 620), (590, 572), (452, 520))]:
        b.lay(shape(stroke(spline([a, c, d]), 17, 9)), 0.25 if not night else 0.6, edge=2, halo=2)

    # The board under the figure, with the chalked words.
    slope = 0.135
    board = [(404, 482), (684, 482 + 280 * slope), (676, 534 + 272 * slope), (424, 536)]
    b.lay(shape(board), 0.97, Y - X * slope, halo=3)
    write(b, "Seguid vuestro jefe", ITALIC, 28, (448, 497), slope, 0.0, rough=True)
    # Headboard, once gilt.
    name = [(850, 336), (1262, 350), (1262, 408), (850, 394)]
    b.lay(shape(name), 0.0 if not night else 0.95, edge=3, halo=3)
    write(b, "SAN DOMINICK", FONT, 44, (878, 340), 0.034, 1.0 if not night else 0.1)

    # Sea-grass, like mourning weeds.
    rng = np.random.default_rng(5)
    for _ in range(80):
        x = rng.uniform(854, 1258)
        long = rng.uniform(26, 120) * (1.2 - 0.5 * abs(x - 1056) / 200)
        y = 396 + (x - 850) * 0.034
        sway = rng.uniform(-14, 6)
        b.lay(shape(stroke(spline([(x, y), (x + sway * .4, y + long * .5), (x + sway, y + long)]), 4.2, 1)), 0.98 if not night else 0.72)
    for _ in range(150):  # weed at the waterline
        x = rng.uniform(690, 1510)
        b.lay(shape(stroke([(x, WATER + 6), (x + rng.uniform(-8, 8), WATER - rng.uniform(6, 42))], 4, 1)), 0.98 if not night else 0.8)

    # The sea again, over the foot of the hull, with the hull's darkness in it.
    foot = Y > WATER + 12 + 3.5 * np.sin(X / 23) + 2 * np.sin(X / 9 + 1)
    under = np.clip((X - 650) / 60, 0, 1) * np.exp(-np.maximum(Y - WATER, 0) / 95)
    b.lay(foot * shape([(655, 800), (1520, 800), (1520, 1000), (655, 1000)]), np.clip(sea + under * (0.5 if not night else 0.03), 0, 0.97), Y + swell)
    if not night:
        b.lay(shape(stroke([(x, WATER + 13 + 3.5 * np.sin(x / 23) + 2 * np.sin(x / 9 + 1)) for x in range(676, 1520, 4)], 3.4)), 0.0)

    # Rigging.
    rope = lambda points, w=3.2: b.lay(shape(stroke(points, w)), 1.0 if not night else 0.4, halo=1.6)
    rope([(300, 82), (900, -120)])
    rope([(120, 20), (520, -140)])
    rope([(700, 214), (1010, -60)])
    rope([(560, 166), (860, -90)])
    for i, x in enumerate((1090, 1130, 1170, 1210, 1250)):  # shrouds
        rope([(x, sheer(x) - 4), (1180 + (x - 1170) * .16, -80)], 3.6)
    for y in range(20, 290, 30):
        t = (y + 80) / (sheer(1170) + 76)
        rope([(1180 + (1090 - 1170) * (.16 + .84 * t), y), (1180 + (1250 - 1170) * (.16 + .84 * t), y + 2)], 2)
    # A rag of a headsail.
    rag = spline([(560, 162), (610, 128), (668, 70), (720, 24), (716, 82), (742, 120), (706, 134), (716, 176), (672, 168), (640, 190), (560, 162)])
    b.lay(shape(rag), 0.24 + 0.2 * np.sin((X + Y * .4) / 13) if not night else 0.7 + 0.12 * np.sin((X + Y * .4) / 13), X * .8 + Y * .5, edge=2, halo=3)

    figure(b, night)

    if night:  # "casting a gigantic ribbed shadow upon the water"
        for i in range(9):
            y = 846 + i * 15
            reach = [52, 92, 116, 126, 128, 118, 100, 74, 44][i]
            b.lay(shape(stroke(spline([(330 - reach, y + 9), (330 - reach * .4, y - 5), (330, y), (330 + reach * .5, y - 5), (330 + reach, y + 8)]), 4, 8)) * (Y > WATER), 1.0, halo=2.2)
    return b


def figure(b, night):
    if not night:
        wrap = spline([(346, 178), (358, 158), (384, 150), (406, 164), (412, 190), (408, 212), (430, 222), (456, 236), (464, 262), (478, 284),
                       (474, 312), (488, 336), (486, 366), (502, 392), (500, 420), (516, 446), (518, 484), (486, 498), (462, 488), (436, 500), (420, 482), (426, 452),
                       (408, 432), (410, 408), (386, 388), (380, 360), (354, 342), (348, 316), (322, 298), (312, 272), (322, 246), (344, 228), (352, 210), (346, 178)])
        mask = shape(wrap)
        axis = X - 0.42 * (Y - 170) - 378  # distance from the body's own line
        crease = np.sin((axis + 0.9 * (Y % 78 - 39)) / 7.5 + 2.4 * noise(15, 41)) + 0.7 * np.sin((axis - 0.6 * Y) / 13 + 2 * noise(22, 42))
        head = np.exp(-(((X - 380) / 34) ** 2 + ((Y - 186) / 30) ** 2))
        folds = 0.36 + 0.21 * crease * (1 - 0.6 * head) + 0.42 * np.clip(axis / 62, -0.5, 1)
        b.lay(mask, np.clip(folds, 0.05, 0.93), axis + 9 * np.sin(Y / 25) + 0.35 * Y, edge=3, halo=6)
        for y, dip, wide in [(216, 7, 60), (306, 15, 96), (374, 11, 84), (440, 12, 70)]:  # lashings
            c = 378 + (y - 170) * 0.42
            for off, tilt in ((0, 6), (7, 2)):
                band = spline([(c - wide, y - 12 + tilt + off), (c - 20, y + dip + off), (c + 24, y + dip + 5 + off), (c + wide, y + 8 - tilt + off)])
                b.lay(shape(stroke(band, 4.4)) * mask, 0.12, edge=1.5, halo=1.6)
        for tail in ([(470, 326), (484, 348), (478, 372), (490, 392)], [(398, 232), (390, 250), (396, 268)]):  # loose ends
            b.lay(shape(stroke(spline(tail), 4, 2)), 0.9, halo=2)
        flap = spline([(428, 462), (408, 474), (398, 498), (376, 514), (384, 526), (366, 548), (394, 540), (412, 522), (430, 512), (442, 486), (428, 462)])
        b.lay(shape(flap), 0.34 + 0.3 * np.sin((X + Y * .5) / 6), X + Y * .4, edge=2.5, halo=3)
        return
    far, near, skull, jaw, dark = bones()
    b.lay(shape(spline([(352, 236), (420, 222), (478, 300), (506, 440), (430, 452), (400, 380), (350, 322), (352, 236)]), blur=7), 0.985)
    for part in far:
        b.lay(shape(*part), 0.55, Y, halo=1.2)
    for part in near:
        b.lay(shape(*part), 0.04, halo=2.2)
    for part in (jaw, skull):
        b.lay(shape(part), 0.62 * np.clip((X - 366 + (Y - 184) * 0.5) / 30, 0, 1) ** 1.3, Y * .8 + X * .55, halo=3)
    for hole in dark:
        b.lay(shape(hole), 1.0)
    for x, y in [(470, 482), (524, 492)]:  # iron, riveted
        b.lay(shape([(x - 6, y - 15), (x + 6, y - 14), (x + 6, y + 14), (x - 6, y + 12)]), 0.62, X, edge=1.6, halo=2)


def write(b, words, font, size, at, slope, tone, rough=False):
    image = Image.new("L", (W * S, H * S))
    ImageDraw.Draw(image).text((at[0] * S, at[1] * S), words, font=ImageFont.truetype(str(font), size * S), fill=255, stroke_width=S // 2 if rough else 0, stroke_fill=255)
    mask = np.asarray(image).astype(np.float32) / 255
    wobble = noise(5, 21) * 1.5 if rough else 0
    mask = map_coordinates(mask, [(Y - (X - at[0]) * slope + wobble) * S, (X + (noise(6, 22) * 1.5 if rough else 0)) * S], order=1)
    if rough:
        mask = mask * (noise(1.2, 23) > -0.95)
    b.lay(mask, tone)


def vignette(night):
    """The block's own uneven border."""
    d = np.minimum.reduce([X, W - X, Y, H - Y]) + noise(14, 31) * 3
    return d > 9


for name, night in [("morning", False), ("night", True)]:
    np.random.seed(1)
    cut = scene(night).cut(5.4, night) & vignette(night)
    alpha = Image.fromarray((cut * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
    plate = Image.new("LA", (W, H), 0)
    plate.putalpha(alpha)
    OUT.mkdir(parents=True, exist_ok=True)
    plate.convert("RGBA").save(OUT / f"{name}.webp", quality=1, alpha_quality=70, method=6)
    ground = (16, 23, 28) if night else (205, 208, 203)
    ink = (222, 214, 190) if night else (27, 35, 39)
    proof = Image.composite(Image.new("RGB", (W, H), ink), Image.new("RGB", (W, H), ground), alpha)
    proof.save(Path(__file__).parent / f"proof-{name}.png")
    print(name, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")

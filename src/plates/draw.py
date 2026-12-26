"""Draws the plates of the interactive pages on /1co/ in one ink: python src/plates/draw.py
Every plate is src/plates/<name>.svg, and build.py puts it where a page says <svg data-plate="<name>">. The land and the places of
the languages come from public/languages/. The letters are outlines of the STIX fonts, which come with matplotlib."""
import json, math, re, subprocess, sys
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.rcParams['mathtext.fontset'] = 'stix'
matplotlib.rcParams['font.family'] = 'STIXGeneral'
from matplotlib.path import Path as Shape
from matplotlib.textpath import TextPath

HERE = Path(__file__).parent
DATA = HERE.parents[1] / 'public/languages'
LAND = [np.array(p, float).reshape(-1, 2) / 100 for p in json.loads((DATA / 'land.json').read_text(encoding='utf-8'))]
LANGS = json.loads((DATA / 'words.json').read_text(encoding='utf-8'))['langs']
PAPER = 'var(--bg)'
sin, cos, pi = math.sin, math.cos, math.pi


def num(v):
    return ('%.1f' % v).rstrip('0').rstrip('.').replace('-0.', '-.').lstrip('0') or '0'


def d(points, close=False):
    out, last = '', None
    for x, y in points:
        p = num(x) + ' ' + num(y)
        if p != last:
            out += ('M' if not out else 'L') + p
        last = p
    return out + ('Z' if close else '')


class Plate:
    def __init__(self, name, width=480, height=200):
        self.name, self.w, self.h, self.parts, self.lines = name, width, height, [], {}

    def line(self, points, weight=1):   # lines of one weight are one path until something is laid over them
        self.lines.setdefault(round(weight, 2), []).append(d(points))

    def flush(self):
        for weight, ds in sorted(self.lines.items()):
            self.parts.append('<path stroke-width="%s" d="%s"/>' % (num(weight) if weight >= .1 else weight, ''.join(ds)))
        self.lines = {}

    def add(self, svg):
        self.flush()
        self.parts.append(svg)

    def shape(self, points, weight=1.6, fill=PAPER, close=True):
        self.add('<path stroke-width="%s" fill="%s" d="%s"/>' % (weight, fill, d(points, close)))

    def disc(self, x, y, r, weight=1.6, fill=PAPER):
        self.add('<circle cx="%s" cy="%s" r="%s" stroke-width="%s" fill="%s"/>' % (num(x), num(y), num(r), weight, fill))

    def tone(self, points, tone, steps=(.45, .7, 1, 1.4, 1.9)):
        """An engraved line: the weight follows tone(x, y) from 0 (no ink) to 1."""
        run, now = [], 0
        for p in points:
            t = tone(*p)
            k = 0 if t <= 0 else 1 + min(len(steps) - 1, int(t * len(steps)))
            if k != now:
                if now and len(run) > 1:
                    self.line(thin(run), steps[now - 1])
                run, now = ([run[-1]] if run and k and now else []), k
            if k:
                run.append(p)
        if now and len(run) > 1:
            self.line(thin(run), steps[now - 1])

    def hatch(self, tone, angle=0, gap=3, box=None, step=1, **kw):
        x0, y0, x1, y1 = box or (0, 0, self.w, self.h)
        cx, cy, r = (x0 + x1) / 2, (y0 + y1) / 2, math.hypot(x1 - x0, y1 - y0) / 2
        a, b = cos(math.radians(angle)), sin(math.radians(angle))
        n = int(r // gap)
        for i in range(-n, n + 1):
            pts = [(cx + a * t - b * i * gap, cy + b * t + a * i * gap) for t in np.arange(-r, r, step)]
            self.tone([p for p in pts if x0 <= p[0] <= x1 and y0 <= p[1] <= y1], tone, **kw)

    def text(self, s, x, y, size, anchor=.5, weight=0, fill='currentColor', **kw):
        path = TextPath((0, 0), s, size=size, **kw)
        box = path.get_extents()
        dx, out = x - box.x0 - anchor * box.width, ''
        for pts, code in path.iter_segments(curves=True, simplify=False):
            c = {1: 'M', 2: 'L', 3: 'Q', 4: 'C', 79: 'Z'}[int(code)]
            out += c if c == 'Z' else c + ' '.join(num(v) for v in np.column_stack([pts[::2] + dx, y - pts[1::2]]).ravel())
        self.add('<path fill="%s" stroke%s d="%s"/>' % (fill, '="none"' if not weight else '-width="%s"' % weight, out))
        return box.width, box.height

    def save(self):
        self.flush()
        svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d"%s><g fill="none" stroke="currentColor" stroke-linejoin="round">%s</g></svg>\n' % (self.w, self.h, ' preserveAspectRatio="xMidYMid slice"' if self.w > 480 else '', ''.join(self.parts))
        (HERE / (self.name + '.svg')).write_text(svg, encoding='utf-8', newline='\n')
        print('%-12s %5.1f KB' % (self.name, len(svg) / 1024))


def thin(points, tolerance=.12):   # drops the points that a straight line goes through anyway
    if len(points) < 3:
        return points
    (x0, y0), (x1, y1) = points[0], points[-1]
    length = math.hypot(x1 - x0, y1 - y0) or 1
    far, at = max((abs((y1 - y0) * x - (x1 - x0) * y + x1 * y0 - y1 * x0) / length, i) for i, (x, y) in enumerate(points))
    return [points[0], points[-1]] if far < tolerance else thin(points[:at + 1])[:-1] + thin(points[at:])


def curve(points, n=14, close=False):   # a smooth line through the points (Catmull-Rom)
    p = [points[-1], *points, points[0], points[1]] if close else [points[0], *points, points[-1]]
    out = []
    for a, b, c, e in zip(p, p[1:], p[2:], p[3:]):
        for i in range(n):
            t = i / n
            out.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t ** 3) for k in (0, 1)))
    return out if close else out + [points[-1]]


def ring(x, y, rx, ry=None, a=0, b=360, n=48):
    ry = ry or rx
    return [(x + rx * cos(math.radians(a + (b - a) * i / n)), y + ry * sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]


def raster(polygons, res=4):   # where the land is, on a grid of quarter degrees
    from PIL import Image, ImageDraw
    img = Image.new('1', (360 * res, 180 * res))
    draw = ImageDraw.Draw(img)
    for p in polygons:
        draw.polygon([((lon + 180) * res, (90 - lat) * res) for lon, lat in p], fill=1)
    grid = np.array(img)
    return lambda lon, lat: bool(grid[min(180 * res - 1, max(0, int((90 - lat) * res))), int((lon + 180) * res) % (360 * res)])


land = raster(LAND)


# ---------- Lightweight Globe: a globe on its stand
def globe():
    p, W = Plate('globe', 984, 200), 984
    X, Y, R, LON, LAT, TILT = W / 2, 92, 74, 62, 22, math.radians(23.5)

    def seen(lon, lat):
        a, b, c = math.radians(lon - LON), math.radians(lat), math.radians(LAT)
        x, y, z = cos(b) * sin(a), cos(c) * sin(b) - sin(c) * cos(b) * cos(a), sin(c) * sin(b) + cos(c) * cos(b) * cos(a)
        return X + R * (x * cos(TILT) + y * sin(TILT)), Y - R * (y * cos(TILT) - x * sin(TILT)), z

    halo = lambda x, y: math.hypot(x - X, y - Y) < R + 15 or (y > Y + R - 4 and abs(x - X) < 62)
    p.hatch(lambda x, y: 0 if halo(x, y) else .5, gap=4, step=2, steps=(.6,) * 5)
    # the ring and the foot
    axis = pi / 2 - TILT
    top, foot = (X + (R + 8) * cos(axis), Y - (R + 8) * sin(axis)), (X - (R + 8) * cos(axis), Y + (R + 8) * sin(axis))
    deg = -math.degrees(axis)
    p.line(ring(X, Y, R + 5.5, a=deg, b=deg - 180, n=60), 1.4)
    p.line(ring(X, Y, R + 11, a=deg, b=deg - 180, n=60), 1.4)
    for k in range(0, 181, 10):
        a = math.radians(deg - k)
        p.line([(X + (R + 5.5) * cos(a), Y + (R + 5.5) * sin(a)), (X + (R + 11) * cos(a), Y + (R + 11) * sin(a))], .8)
    p.shape([(X - 5, 169), (X + 5, 169), (X + 7, 184), (X - 7, 184)], 1.4)
    p.shape([(X - 46, 184), (X + 46, 184), (X + 52, 194), (X - 52, 194)], 1.4)
    for y in (187, 189.500, 192):
        p.line([(X - 46 - (y - 184) * .6, y), (X + 46 + (y - 184) * .6, y)], .7)
    p.disc(X, Y, R, 1.6)
    # the parallels, thin on the sea and thick on the land, heavier away from the light
    for lat in np.arange(-88, 89, 2.45):
        pts = [seen(lon, lat) + (lon,) for lon in np.arange(LON - 180, LON + 180, .7)]
        cut = next((i for i, q in enumerate(pts) if q[2] <= 0), 0)
        pts = pts[cut:] + pts[:cut]
        where = {(q[0], q[1]): q[3] for q in pts if q[2] > .02}

        def tone(x, y):
            dark = min(1, max(0, .5 + .42 * ((x - X) * .75 + (y - Y) * .6) / R))
            return .5 + .49 * dark if land((where[x, y] + 180) % 360 - 180, lat) else .02 + .34 * dark
        p.tone(list(where), tone, steps=(.35, .55, 1.5, 1.8, 2.1))
    for (x, y), a in ((top, axis), (foot, axis + pi)):
        p.disc(x, y, 3.2, 1.2)
    p.save()


# ---------- Common Beliefs, Tested: a book, and a question in the head of its reader
def beliefs():
    p = Plate('beliefs')
    p.add('<g transform="translate(58 0)">')
    head = [(232, 200), (233, 176), (229, 163)] + curve([(229, 163), (212, 164), (203, 158), (202, 148)], 5) + [
        (206, 143), (199, 138), (203, 133), (197, 127), (201, 119), (184, 113)] + curve([(184, 113), (193, 97), (199, 84), (199, 70), (206, 44), (230, 20), (264, 9), (300, 16), (326, 42), (335, 76), (327, 112), (314, 140), (312, 168), (320, 200)], 10)
    inside = Shape(head)
    mx, my, mr = 266, 74, 40

    def tone(x, y):
        if math.hypot(x - mx, y - my) < mr + 3 or not inside.contains_point((x, y)):
            return 0
        return .12 + .8 * min(1, max(0, (x - 186) / 190 + (y - 60) / 420))
    p.shape(head[1:-1] and head, 1.8, close=False)
    p.hatch(tone, 45, 3.6, (180, 0, 345, 200), .8)
    p.disc(mx, my, mr, 1.6)
    p.disc(mx, my, mr - 3.5, .8)
    p.text('?', mx, my + 21, 62, weight=1)
    # the open book
    bx, by = 104, 150
    left = curve([(bx, by - 34), (bx - 26, by - 46), (bx - 62, by - 38)], 10)
    right = [(2 * bx - x, y) for x, y in left]
    for page in (left, right):
        s = -1 if page is left else 1
        p.shape(page + [(bx + s * 70, by + 14)] + [(x + s * 8 * abs(x - bx) / 62, y + 52) for x, y in reversed(page)], 1.6)
        for i in range(1, 8):
            k = i / 8.4
            p.line(thin([(x + s * 8 * k * abs(x - bx) / 62, y + 6 + 44 * k) for x, y in page if 7 < abs(x - bx) < 55]), 1.9 if i == 1 else .9)
    for i in (1, 2, 3):   # the leaves under the open page
        for s in (-1, 1):
            p.line([(bx + s * (62 + 2.2 * i), by - 38 + 3.2 * i), (bx + s * (70 + 2.4 * i), by + 14 + 3.4 * i)] + [(bx + s * (70 + 2.4 * i) * (1 - t), by + 14 + 3.4 * i - 9 * sin(t * pi * .62) + 5.5 * t) for t in np.linspace(.03, 1, 12)], .8)
    p.line([(bx, by - 34), (bx, by + 18)], 1.8)
    p.add('</g>')
    p.save()


# ---------- A Walk Without Memory: one state that keeps, sends and receives
def arrow(p, points, weight=1.6, size=8):
    p.line(thin(points, .05), weight)
    (x0, y0), (x, y) = points[-4], points[-1]
    a = math.atan2(y - y0, x - x0)
    p.shape([(x, y), (x - size * cos(a - .42), y - size * sin(a - .42)), (x - size * cos(a + .42), y - size * sin(a + .42))], .6, 'currentColor')


def markov():
    p = Plate('markov')
    ax, bx, y, r = 176, 352, 118, 42
    p.disc(ax, y, r, 1.8)
    p.hatch(lambda u, v: .5 if math.hypot(u - ax, v - y) < r - .5 else 0, 0, 3.6, (ax - r, y - r, ax + r, y + r), .8)
    p.disc(bx, y, r, 1.8)
    loop = ring(ax, y - 62, 27, 31, 128, 412, 60)
    arrow(p, [q for q in loop if math.hypot(q[0] - ax, q[1] - y) > r + 1.5])
    over = [(ax + (bx - ax) * t, y - 17 - 58 * t * (1 - t)) for t in np.linspace(0, 1, 90)]
    free = lambda q: math.hypot(q[0] - ax, q[1] - y) > r + 2 and math.hypot(q[0] - bx, q[1] - y) > r + 2
    arrow(p, [q for q in over if free(q)])
    arrow(p, [(ax + bx - u, 2 * y - v) for u, v in over if free((u, v))])
    for s, x, v in (('0.7', ax + 50, y - 76), ('0.3', (ax + bx) / 2, y - 47), ('1', (ax + bx) / 2, y + 56)):
        p.add('<text x="%s" y="%s">%s</text>' % (num(x), num(v), s))
    p.save()


# ---------- Analytic Philosophy, Argued: sentences of predicate logic, and a line wherever one follows from another
def philosophy():
    p = Plate('philosophy')
    nodes = {'all': (r'$\forall x\,(Fx\rightarrow Gx)$', 112, 32), 'none': (r'$\neg\exists x\,(Fx\wedge\neg Gx)$', 364, 32), 'if': (r'$Fa\rightarrow Ga$', 84, 98), 'f': (r'$Fa$', 178, 131),
             'or': (r'$\neg Fa\vee Ga$', 390, 98), 'g': (r'$Ga$', 92, 168), 'both': (r'$Fa\wedge Ga$', 252, 168), 'some': (r'$\exists x\,(Fx\wedge Gx)$', 398, 168)}
    joins = [('all', 'none'), ('all', 'if'), ('if', 'or'), ('none', 'or'), ('if', 'g'), ('f', 'g'), ('f', 'both'), ('g', 'both'), ('both', 'some')]
    for a, b in joins:
        p.line([nodes[a][1:], nodes[b][1:]], 1.1)
    for s, x, y in nodes.values():
        box = TextPath((0, 0), s, size=21).get_extents()
        w = box.width / 2 + 9
        p.add('<path fill="%s" stroke="none" d="M%s %sh%sv30h-%sZ"/>' % (PAPER, num(x - w), num(y - 15), num(2 * w), num(2 * w)))
        p.text(s, x, y + 6.5, 21)
    p.save()


# ---------- How Languages Grow Apart: every language a mark at its place, one shape for each branch
def languages():
    p, G, K = Plate('languages'), 5.6, 3.5
    place = lambda lon, lat: (240 + (lon - 41) * K * .8, (68.5 - lat) * K)
    back = lambda x, y: (41 + (x - 240) / (K * .8), 68.5 - y / K)
    cells = [(c * G + (r % 2) * G / 2, r * G * .866) for r in range(1, 42) for c in range(0, 87)]
    branches = {}
    for i, (name, branch, lat, lon, *_) in enumerate(LANGS):
        branches.setdefault(branch, []).append(place(lon, lat))
    print('   ', {k: len(v) for k, v in branches.items()})
    taken = {}
    order = sorted(branches, key=lambda b: -len(branches[b]))
    for b in order:
        for x, y in branches[b]:
            if 4 < x < 476 and 4 < y < 196:
                at = min((c for c in cells if c not in taken and land(*back(*c))), key=lambda c: (c[0] - x) ** 2 + (c[1] - y) ** 2)
                taken[at] = b
    dots = ''.join('M%s %sh0' % (num(x), num(y)) for x, y in cells if (x, y) not in taken and land(*back(x, y)))
    p.add('<path stroke-linecap="round" stroke-width="1.5" opacity=".75" d="%s"/>' % dots)
    s = 2.75
    draw = [lambda x, y: ('M%s %sa%s %s 0 1 0 .1 0Z' % (num(x), num(y - s), s, s), 1),
            lambda x, y: (d([(x - s, y - s), (x + s, y - s), (x + s, y + s), (x - s, y + s)], 1), 1),
            lambda x, y: (d([(x, y - s - .5), (x + s + .3, y + s - .3), (x - s - .3, y + s - .3)], 1), 1),
            lambda x, y: (d([(x - s, y - s), (x + s, y - s), (x + s, y + s), (x - s, y + s)], 1), 0),
            lambda x, y: ('M%s %sa%s %s 0 1 0 .1 0Z' % (num(x), num(y - s), s, s), 0),
            lambda x, y: (d([(x, y - s - .8), (x + s + .8, y), (x, y + s + .8), (x - s - .8, y)], 1), 1),
            lambda x, y: (d([(x, y - s - .5), (x + s + .3, y + s - .3), (x - s - .3, y + s - .3)], 1), 0),
            lambda x, y: (d([(x, y - s - .8), (x + s + .8, y), (x, y + s + .8), (x - s - .8, y)], 1), 0),
            lambda x, y: (d([(x - s, y), (x + s, y)]) + d([(x, y - s), (x, y + s)]), 0),
            lambda x, y: (d([(x - s, y - s), (x + s, y + s)]) + d([(x + s, y - s), (x - s, y + s)]), 0)]
    for b, f in zip(order, draw):
        marks = [f(*at) for at, k in taken.items() if k == b]
        p.add('<path stroke-width="1.2" fill="%s" d="%s"/>' % ('currentColor' if marks[0][1] else PAPER, ''.join(m[0] for m in marks)))
    p.save()


# ---------- Intaglio Press and FX Spread: the middle of the prints that js/project-prints.js draws on /1co/, for a card and a cover
def press():
    p, exp = Plate('press', 480, 136), math.exp
    for y in range(4, 110, 3):
        p.line([(190, y), (400, y)], .65)
    p.disc(323, 44, 33, 1.5)
    for i in range(-26, 31, 3):
        half = math.sqrt(940 - i * i)
        p.line([(323 - half, 44 + i), (323 + half, 44 + i)], round(.4 + (i + 26) * .024, 1))
    ridges = (lambda x: 85 - 55 * exp(-(x - 159) ** 2 / 5100) - 30 * exp(-(x - 380) ** 2 / 4700) + 4 * sin(x * .11) + 2 * sin(x * .24) + sin(x * .83),
              lambda x: 85 + 21 * sin(x * .019 - 1.6) + 9 * sin(x * .04) + 3 * sin(x * .1) + sin(x * .85),
              lambda x: 120 - 58 * exp(-(x - 475) ** 2 / 13900) - 33 * exp(-x * x / 8300) + 2 * sin(x * .13) + sin(x * .67))
    for j, ridge in enumerate(ridges):
        p.shape([(x, ridge(x)) for x in range(190, 401, 2)] + [(400, 144), (190, 144)], 1.6)
        slope = .88 if j == 1 else -.74
        for k in range(221):
            i = -80 + 2.9 * k
            cut = [(i + slope * t * 110 + 3 * sin(t * 7 + i / 30) - 3 * sin(i / 30), ridge(i) + t * 116) for t in (n / 11 for n in range(12))]
            cut = [(x, y) for x, y in cut if 190 <= x <= 400 and y <= 142]
            if len(cut) > 1:
                p.line(cut, round(.87 + .36 * j + .32 * sin(i * .24), 1))
    p.save()


def dollar():
    p = Plate('dollar', 480, 136)
    for j in range(26):
        a = 2 * pi * j / 26
        p.line([(x, 68 + (11 + 24 * (.5 + .5 * cos(8 * pi * x / 480))) * sin(a + 1.5 * sin(6 * pi * x / 480)) + 9 * sin(3 * a + 12 * pi * x / 480)) for x in range(140, 342, 3)], .67)
    p.add('<ellipse cx="240" cy="68" rx="74" ry="61" fill="%s" stroke-width="1.6"/>' % PAPER)
    for i in range(10):
        p.line([(240 + (65 + i * .68 + 2.2 * cos(32 * a + i * .47)) * cos(a), 68 + (51 + i * .66 + 2.2 * cos(32 * a + i * .47)) * sin(a)) for a in (2 * pi * n / 200 for n in range(201))], .68)
    # The pillars and the S are the same outlines as in js/project-prints.js.
    script = (HERE.parents[1] / 'public/js/project-prints.js').read_text(encoding='utf-8')
    script = script[script.index('function dollar()'):script.index('function engraving()')].replace("'+paper+'", PAPER)
    pillar = ''.join(re.findall(r"'([^'\n]*)'", script[script.index("const pillar"):script.index("art += '<ellipse")]))
    s = re.findall(r'<path (?:stroke-width="1.9" )?d="[^"]*"(?: stroke-width="2")?/>', script[script.index("scale(-1 1)"):])
    curl = re.search(r'<path d="([^"]*)" transform', script).group(1)
    p.add('<g transform="translate(175 1)">%s</g><g transform="translate(305 1) scale(-1 1)">%s</g>%s' % (pillar, pillar, ''.join(s)))
    p.add(''.join('<path d="%s" transform="translate(0 %d)" stroke-width=".94"/>' % (curl, dy) for dy in (-2, 0, 2)))
    p.save()


# ---------- The Great Sleep: the least model worth getting up for, the best model out, and what the budget brings after that
def sleep():
    p, script = Plate('sleep'), """import {solve, luck, releases, best, wake} from './public/sleep/model.js';
        let s = 522654; const rule = solve({g: .5, T: 3, r: .2, every: 2}), models = releases(rule, luck(120, () => (s = s * 16807 % 2147483647) / 2147483647));
        console.log(JSON.stringify({R: [...rule.R], models: [...models], tops: [...best(models)], up: wake(rule.R, best(models))}))"""
    m = json.loads(subprocess.run(['node', '--input-type=module', '-e', script], cwd=HERE.parents[1], capture_output=True, text=True, check=True).stdout)
    x0, k, base, up, months = 60, 5, 190, m['up'], 72
    x, y = (lambda t: x0 + k * t), (lambda v: base - 40 * v)
    hill = [(x(t + e), y(m['R'][t])) for t in range(up) for e in (0, 1)]
    p.shape([(x(0), base)] + hill + [(x(up), base)], 1.8)
    p.hatch(lambda u, v: 1 if x(0) <= u < x(up) and v > y(m['R'][min(int((u - x0) / k), up - 1)]) + 1 else 0, 0, 2.4, (x(0), 20, x(up), base), k / 4)
    stair = [(x(0), y(1))]
    for t in range(1, up):
        if m['tops'][t] != m['tops'][t - 1]:
            stair += [(x(t + .5), stair[-1][1]), (x(t + .5), y(m['tops'][t]))]
    p.add('<path stroke="var(--bg)" stroke-width="3" d="%s"/>' % d(stair + [(x(up), stair[-1][1])]))
    top = y(m['tops'][up])
    p.shape([(x(up), base), (x(up), top), (x(months), top), (x(months), base)], 1.8)
    p.hatch(lambda u, v: .1, 0, 4.8, (x(up) + 1, top + 4, x(months) - 1, base - 3), 2)
    for t in range(up + 1, months):
        if m['models'][t] > m['tops'][up]:
            p.line([(x(t + .5), top), (x(t + .5), max(y(m['models'][t]), 6))], 2.4)
    p.save()


if __name__ == '__main__':
    ALL = {f.__name__: f for f in (globe, beliefs, markov, philosophy, languages, sleep, press, dollar)}
    for name in sys.argv[1:] or ALL:
        ALL[name]()

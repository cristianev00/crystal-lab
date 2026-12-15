# gallery.py  -  Floor 6, room 2: the studio of whoever has been drawing you.
# Run by scripts/assets/floor6-gallery.sh:
#   Blender -b --factory-startup --python blender/floor6/gallery.py -- --out blender/out/floor6 [--samples 160] [--px 4096]
#   ... -- --out blender/out/floor6 --look front,left,right,desk      (only quick pictures)
#
# Fixed places (act1.js): the room is 6.4 wide, 3.4 high, z 3 to -2.6; you stand at (0, 1.35). On the far wall hang seven
# drawings (1.16 x 0.65) round a large one (1.96 x 1.1) over the brass counter, whose two numbers are at (0, 0.86, -2.325).
# The false Felix stands at (1.75, -1.1) and leans in to (0.95, -0.1): keep that floor empty, and the line from you to the
# drawings. The game hangs the sheets in the frames (the figure fades in there); gallery.json says where, and which clocks.
import argparse
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.path.dirname(HERE)
sys.path[:0] = [BLENDER, HERE]

import bpy  # noqa: E402
import numpy as np  # noqa: E402

import lobby  # noqa: E402
import station  # noqa: E402
import store  # noqa: E402
import trains  # noqa: E402
from lib import atmos, bake as LB, geo, markers, textures as tx  # noqa: E402
from lib.geo import T, bbox, box, cylinder, lathe, material, world_uvs  # noqa: E402
from lobby import put, sheet  # noqa: E402
from store import M, copy, gear, group, model  # noqa: E402
from trains import tube  # noqa: E402

W, HH, Z0, Z1 = 6.4, 3.4, 3.0, -2.6
LAMPS = ((-1.5, 2.8, -1.2), (1.5, 2.8, -1.2))
WIN = (0.55, 1.3, 1.05, 2.65)                       # the window in the right wall: middle z, width, bottom, top
RAIL = 3.12
rnd = random.Random(1907)
FRAMES = [(-2.4, 2.55, 1.16, 0.65), (-2.4, 1.75, 1.16, 0.65), (-2.4, 0.95, 1.16, 0.65), (0, 2.72, 1.16, 0.65),
          (2.4, 2.55, 1.16, 0.65), (2.4, 1.75, 1.16, 0.65), (2.4, 0.95, 1.16, 0.65), (0, 1.62, 1.96, 1.1)]
FRAMES = [(*f, round(rnd.uniform(-0.016, 0.016), 4)) for f in FRAMES]


# ---------------------------------------------------------------- pencil
class Sheet:
    """A square of drawing paper, 512 points wide; lines are given from 0 to 1, y down."""
    def __init__(self, seed, n=512):
        self.n, self.rng = n, np.random.default_rng(seed)
        g = tx.noise(n, 60, self.rng)[..., None]
        self.a = np.ones((n, n, 3)) * np.array([0.72, 0.66, 0.53]) * (1 + g * 0.1 + tx.noise(n, 1.2, self.rng)[..., None] * 0.04)
        y, x = np.mgrid[0:n, 0:n] / n
        e = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))
        self.a *= (0.72 + 0.28 * np.clip(e / 0.09 + tx.noise(n, 30, self.rng) * 0.4, 0, 1))[..., None]
        self.ink = np.zeros((n, n))

    def line(self, pts, w=1.6, k=0.8, wob=0.0025):
        n = self.n
        p = [(x * n + self.rng.normal(0, wob * n), y * n + self.rng.normal(0, wob * n)) for x, y in pts]
        for (x0, y0), (x1, y1) in zip(p, p[1:]):
            a, b = int(max(0, min(x0, x1) - 4)), int(min(n, max(x0, x1) + 5))
            c, d = int(max(0, min(y0, y1) - 4)), int(min(n, max(y0, y1) + 5))
            if a >= b or c >= d:
                continue
            yy, xx = np.mgrid[c:d, a:b]
            q = np.clip(((xx - x0) * (x1 - x0) + (yy - y0) * (y1 - y0)) / max(1e-6, (x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
            r = np.hypot(xx - x0 - q * (x1 - x0), yy - y0 - q * (y1 - y0))
            self.ink[c:d, a:b] = np.maximum(self.ink[c:d, a:b], np.clip(w * 1.25 - r, 0, 1) * min(1, k * 1.2))

    def arc(self, x, y, rx, ry, a=0.0, b=math.tau, w=1.6, k=0.8, n=40, twice=True):
        for j in range(2 if twice else 1):
            o = self.rng.normal(0, 0.003, 2)
            self.line([(x + o[0] + math.cos(a + (b - a) * i / n) * rx, y + o[1] + math.sin(a + (b - a) * i / n) * ry) for i in range(n + 1)], w, k, 0.0006)

    def shade(self, inside, step=0.013, k=0.5, slope=1.0):
        """Slanting strokes wherever inside(x, y) is true."""
        c = -1.0
        while c < 2:
            run = []
            for i in range(101):
                x = i / 100
                y = c + x * slope
                if 0 < y < 1 and inside(x, y):
                    run.append((x, y))
                elif len(run) > 1:
                    self.line([run[0], run[-1]], 1.3, k * self.rng.uniform(0.7, 1.1), 0.002)
                    run = []
                else:
                    run = []
            if len(run) > 1:
                self.line([run[0], run[-1]], 1.3, k, 0.002)
            c += step

    def done(self):
        g = np.clip(self.ink * (0.8 + 0.25 * tx.noise(self.n, 1.0, self.rng)), 0, 1)[..., None]
        return np.clip(self.a * (1 - g) + np.array([0.06, 0.06, 0.065]) * g, 0, 1)


def eye(s, x, y, r):
    s.arc(x, y + r * 0.35, r, r * 0.75, math.pi * 1.08, math.pi * 1.92, 2.4, 0.95)
    s.arc(x, y - r * 0.3, r, r * 0.62, math.pi * 0.1, math.pi * 0.9, 1.5, 0.7)
    s.arc(x, y - r * 0.5, r * 1.15, r * 0.7, math.pi * 1.15, math.pi * 1.85, 1.5, 0.5)
    s.arc(x, y, r * 0.36, r * 0.36)
    s.shade(lambda a, b: math.hypot(a - x, b - y) < r * 0.35, 0.011, 0.7)
    s.shade(lambda a, b: math.hypot(a - x, b - y) < r * 0.17, 0.005, 1.0, -1)
    for q in range(9):
        a = math.pi * (1.14 + 0.72 * q / 8)
        s.line([(x + math.cos(a) * r, y + r * 0.35 + math.sin(a) * r * 0.75), (x + math.cos(a) * r * 1.2, y + r * 0.2 + math.sin(a) * r * 1.0)], 1.5, 0.8)


def head(s, x, y, r, dark=0.75):
    """You, from behind."""
    s.arc(x, y, r, r * 1.2)
    s.shade(lambda a, b: ((a - x) / r) ** 2 + ((b - y) / (r * 1.2)) ** 2 < 1, 0.009, dark, 1.6)
    s.shade(lambda a, b: ((a - x) / r) ** 2 + ((b - y) / (r * 1.2)) ** 2 < 0.8, 0.016, dark, -2.2)
    for q in (-1, 1):
        s.arc(x + q * r * 1.04, y + r * 0.2, r * 0.13, r * 0.25, w=1.5)
        s.line([(x + q * r * 0.42, y + r * 1.1), (x + q * r * 0.45, y + r * 1.6), (x + q * r * 1.5, y + r * 1.95), (x + q * r * 2.1, y + r * 2.5), (x + q * r * 2.3, y + r * 4)], 2.0, 0.9)
    s.shade(lambda a, b: b > y + r * (1.9 + 0.35 * abs(a - x) / r) and abs(a - x) < r * 2.15, 0.02, 0.45)


def dial(s, x, y, r, deg=None):
    s.arc(x, y, r, r, w=2.2)
    s.arc(x, y, r * 0.9, r * 0.9, w=1.2, k=0.5)
    for q in range(12):
        a = q * math.tau / 12
        s.line([(x + math.sin(a) * r * 0.76, y - math.cos(a) * r * 0.76), (x + math.sin(a) * r * 0.88, y - math.cos(a) * r * 0.88)], 2.0, 0.9)
    for a, n, w in ((-0.01, 0.5, 3.2), (-0.105, 0.74, 2.2)):
        for _ in range(3):
            s.line([(x, y), (x + math.sin(a) * r * n, y - math.cos(a) * r * n)], w, 0.95)


def hand(s):
    """A hand holding a pencil."""
    s.line([(0.96, 0.92), (0.72, 0.74), (0.6, 0.68), (0.5, 0.66), (0.4, 0.68), (0.33, 0.73)], 2.1, 0.9)
    s.line([(0.98, 0.66), (0.82, 0.5), (0.7, 0.42), (0.58, 0.4), (0.46, 0.46), (0.36, 0.57), (0.3, 0.66), (0.33, 0.73)], 2.1, 0.9)
    for k in range(3):
        d = k * 0.055
        s.line([(0.46 + d, 0.64 + d * 0.4), (0.4 + d, 0.7 + d * 0.5), (0.42 + d, 0.76 + d * 0.4), (0.52 + d, 0.73 + d * 0.3)], 1.8, 0.8)
    s.line([(0.2, 0.8), (0.26, 0.7), (0.66, 0.16), (0.71, 0.2), (0.3, 0.74), (0.2, 0.8)], 2.0, 0.95)
    s.shade(lambda a, b: 0.5 < a < 0.95 and 0.5 + (a - 0.5) * 0.75 < b < 0.66 + (a - 0.5) * 0.55, 0.016, 0.4)
    s.line([(0.08, 0.83), (0.12, 0.8), (0.16, 0.83), (0.2, 0.8)], 1.8, 0.9)


def tally(s):
    for r in range(6):
        for c in range(5):
            x, y = 0.1 + c * 0.17, 0.1 + r * 0.14
            if r == 5 and c > 2:
                break
            for k in range(4):
                s.line([(x + k * 0.026, y), (x + k * 0.026 + 0.004, y + 0.09)], 1.9, 0.9, 0.004)
            s.line([(x - 0.02, y + 0.075), (x + 0.1, y + 0.015)], 1.9, 0.9, 0.004)


def room(s):
    """This room, and you in the middle of it, very small."""
    for a, b in (((0.04, 0.06), (0.3, 0.3)), ((0.96, 0.06), (0.7, 0.3)), ((0.04, 0.94), (0.3, 0.66)), ((0.96, 0.94), (0.7, 0.66))):
        s.line([a, b], 1.8, 0.8)
    s.line([(0.3, 0.3), (0.7, 0.3), (0.7, 0.66), (0.3, 0.66), (0.3, 0.3)], 1.8, 0.8)
    for x, y, w, h in ((0.43, 0.4, 0.14, 0.1), (0.33, 0.34, 0.07, 0.05), (0.33, 0.42, 0.07, 0.05), (0.33, 0.5, 0.07, 0.05), (0.6, 0.34, 0.07, 0.05), (0.6, 0.42, 0.07, 0.05), (0.6, 0.5, 0.07, 0.05)):
        s.line([(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)], 1.4, 0.8, 0.001)
    s.shade(lambda a, b: a < 0.3 and abs(b - 0.48) < 0.44 - a * 0.85, 0.02, 0.4)
    head(s, 0.5, 0.64, 0.035, 1.0)


def sketches(path):
    """Eight sheets in one picture, 4 x 2. The last two are faces whose features were never put in."""
    S = [Sheet(k + 70) for k in range(8)]
    eye(S[0], 0.5, 0.5, 0.3)
    for x, y, r in ((0.25, 0.2, 0.13), (0.7, 0.3, 0.17), (0.3, 0.52, 0.18), (0.72, 0.68, 0.14), (0.28, 0.84, 0.11)):
        eye(S[1], x, y, r)
    head(S[2], 0.5, 0.36, 0.15)
    dial(S[3], 0.5, 0.48, 0.36)
    hand(S[4])
    tally(S[5])
    room(S[6])
    s = S[7]                                        # your face, but the place of the eyes has been rubbed out
    s.arc(0.5, 0.48, 0.25, 0.33)
    s.shade(lambda a, b: ((a - 0.5) / 0.27) ** 2 + ((b - 0.33) / 0.24) ** 2 < 1 and b < 0.36 + 0.06 * math.sin(a * 25), 0.009, 0.85, 1.4)
    s.line([(0.5, 0.48), (0.475, 0.6), (0.51, 0.61)], 1.6, 0.6)
    s.line([(0.42, 0.69), (0.5, 0.7), (0.58, 0.685)], 2.0, 0.85)
    for q in (-1, 1):
        s.line([(0.5 + q * 0.1, 0.79), (0.5 + q * 0.11, 0.9), (0.5 + q * 0.36, 0.98)], 1.8, 0.8)
    s.shade(lambda a, b: abs(b - 0.48) < 0.055 and abs(a - 0.5) < 0.2, 0.012, 0.28, 0.2)
    im = [q.done() for q in S]
    top = np.concatenate([np.concatenate(im[:4], 1), np.concatenate(im[4:], 1)], 0)
    return tx.save(top, path)


def materials(tex):
    store.materials(tex)
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    a = os.path.join(BLENDER, "assets")
    sketches(p("sketches"))
    tx.painted(p("oxblood"), base=(0.225, 0.1, 0.088), px=1024, seed=51, grime=0.6)
    tx.plaster(p("ceiling3"), px=1024, seed=23, base=(0.3, 0.27, 0.22), stains=0.9)
    tx.tinted(os.path.join(a, "lacquered_cherry_wood_Diffuse.jpg"), p("walnut"), (0.8, 0.88, 0.8), px=1024)
    tx.tinted(os.path.join(a, "lacquered_cherry_wood_Diffuse.jpg"), p("pine"), (1.35, 1.5, 1.2), px=1024)
    tx.tinted(os.path.join(a, "dark_wooden_planks_Diffuse.jpg"), p("boards2"), (1.05, 0.95, 0.82), px=1024)
    M.wall = material("gallery_wall", tex=p("oxblood"), gloss=0.9)
    M.ceil = material("gallery_ceiling", tex=p("ceiling3"), gloss=0.95)
    M.floor = material("gallery_floor", tex=p("boards2"), gloss=0.45)
    M.wood = material("gallery_wood", tex=p("walnut"), gloss=0.34)
    M.pine = material("gallery_easel", tex=p("pine"), gloss=0.6)
    M.sketch = material("gallery_sketch", tex=p("sketches"), gloss=0.95)
    M.blank = material("gallery_blank", (0.5, 0.45, 0.35), gloss=0.95)
    M.brass = material("gallery_brass", (0.3, 0.185, 0.055), gloss=0.28, shine=0.7)
    M.linen = material("gallery_linen", (0.17, 0.155, 0.125), gloss=0.97)
    M.black = material("gallery_black", (0.022, 0.018, 0.016), gloss=0.3)
    M.lead = material("gallery_lead", (0.05, 0.05, 0.055), gloss=0.4, shine=0.4)
    M.yellow = material("gallery_yellow", (0.42, 0.24, 0.035), gloss=0.4)
    M.red = material("gallery_red", (0.3, 0.03, 0.02), gloss=0.45)
    M.shade = material("gallery_shade", (0.025, 0.1, 0.065), gloss=0.2)
    M.snow = material("gallery_snow", (0.62, 0.68, 0.78), gloss=0.9)
    M.sky = material("gallery_night", (0.02, 0.035, 0.07), unbaked=1, gloss=1.0)
    M.pane = material("gallery_glass", (0.05, 0.05, 0.05), alpha=0.15, unbaked=1, gloss=0.04)


def frame(x, y, w, h, tilt, big):
    """A moulded frame on two cords from the rail. The sheet itself is the game's."""
    P, m, t = [], M.black, 0.085 if big else 0.055
    for s in (-1, 1):
        P.append(put(bbox("f_side", (t, h + t * 1.98, 0.036), (s * (w / 2 + t / 2 - 0.004), 0, 0.018), m, 0.01, 3)))
        P.append(put(bbox("f_end", (w + t * 2, t, 0.038), (0, s * (h / 2 + t / 2 - 0.004), 0.019), m, 0.01, 3)))
        P.append(bbox("f_lip", (0.012, h, 0.006), (s * (w / 2 - 0.004), 0, 0.03), M.brass, 0.002, 1))
        P.append(bbox("f_lip", (w, 0.012, 0.0062), (0, s * (h / 2 - 0.004), 0.03), M.brass, 0.002, 1))
    P.append(box("f_mat", (w, h, 0.008), (0, 0, 0.01), M.blank))
    ob = group(P, (x, y, Z1), name="frame")
    ob.rotation_euler.y = -tilt
    return [ob]


def shell():
    S = []
    c, d = (Z0 + Z1) / 2, Z0 - Z1
    n = 34                                          # floor boards, along the room, in lengths
    for i in range(n):
        bw = W / n
        z = Z1 - rnd.uniform(0, 1.6)
        while z < Z0:
            ln = rnd.uniform(1.5, 2.6)
            a, b = max(z, Z1), min(z + ln, Z0)
            if b - a > 0.02:
                S.append(world_uvs(bbox("board", (bw - 0.003, 0.03, b - a - 0.003), (-W / 2 + (i + 0.5) * bw, -0.015 - rnd.uniform(0, 0.0015), (a + b) / 2), M.floor, 0.002, 1), 1.4, offset=(rnd.uniform(0, 5), rnd.uniform(0, 5))))
            z += ln
    S.append(box("under", (W, 0.02, d), (0, -0.045, c), M.dark))
    S.append(world_uvs(box("w_left", (0.1, HH, d), (-W / 2 - 0.05, HH / 2, c), M.wall), 2.2))
    S.append(world_uvs(box("w_far", (W, HH, 0.1), (0, HH / 2, Z1 - 0.05), M.wall), 2.2))
    S.append(world_uvs(box("w_near", (W, HH, 0.1), (0, HH / 2, Z0 + 0.05), M.wall), 2.2))
    S.append(world_uvs(box("ceil", (W, 0.06, d), (0, HH + 0.03, c), M.ceil), 2.6))
    wz, ww, y0, y1 = WIN
    for za, zb, ya, yb in ((Z1, wz - ww / 2, 0, HH), (wz + ww / 2, Z0, 0, HH), (wz - ww / 2, wz + ww / 2, 0, y0), (wz - ww / 2, wz + ww / 2, y1, HH)):
        S.append(world_uvs(box("w_right", (0.3, yb - ya, zb - za), (W / 2 + 0.15, (ya + yb) / 2, (za + zb) / 2), M.wall), 2.2))
    # skirting, the picture rail, a moulding; two beams across the ceiling
    for y, h, t, m in ((0.09, 0.18, 0.026, M.wood), (0.19, 0.03, 0.034, M.wood), (RAIL, 0.045, 0.035, M.wood), (RAIL + 0.03, 0.02, 0.05, M.wood), (HH - 0.04, 0.08, 0.07, M.ceil)):
        for s in (-1, 1):
            S.append(put(bbox("run", (t, h, d), (s * (W / 2 - t / 2), y, c), m, 0.006, 2)))
            S.append(put(bbox("run", (W, h, t), (0, y, (Z1 + t / 2) if s < 0 else (Z0 - t / 2)), m, 0.006, 2)))
    for z in (-1.2, 1.1):
        S.append(put(bbox("beam", (W, 0.17, 0.2), (0, HH - 0.085, z), M.wood, 0.012, 2), 1.4))
    # the window: casing, six panes, a deep sill with snow outside
    x = W / 2
    for s in (-1, 1):
        S.append(put(bbox("win", (0.035, y1 - y0 + 0.24, 0.12), (x - 0.017, (y0 + y1) / 2, wz + s * (ww / 2 + 0.05)), M.wood, 0.008, 2)))
        S.append(put(bbox("win_in", (0.2, y1 - y0, 0.05), (x + 0.17, (y0 + y1) / 2, wz + s * (ww / 2 - 0.025)), M.wood, 0.005, 1)))
    S.append(put(bbox("win", (0.06, 0.14, ww + 0.32), (x - 0.02, y1 + 0.08, wz), M.wood, 0.008, 2)))
    S.append(put(bbox("sill", (0.3, 0.04, ww + 0.26), (x + 0.04, y0 - 0.005, wz), M.wood, 0.01, 2)))
    S.append(put(bbox("win_in", (0.2, 0.05, ww), (x + 0.17, y1 - 0.025, wz), M.wood, 0.005, 1)))
    for k in (-1, 1):
        S.append(put(bbox("bar", (0.03, y1 - y0, 0.028), (x + 0.2, (y0 + y1) / 2, wz + k * ww / 6), M.wood, 0.004, 1)))
    for k, w in ((0, 0.05), (1, 0.028), (-1, 0.028)):
        S.append(put(bbox("bar", (0.032, w, ww), (x + 0.2, (y0 + y1) / 2 + k * (y1 - y0) / 4, wz), M.wood, 0.004, 1)))
    for k in range(3):                              # snow lies in the corners of the panes
        q = wz - ww / 2 + (k + 0.5) * ww / 3
        for y in (y0 + 0.02, (y0 + y1) / 2 + 0.025, (y0 + y1) / 2 - (y1 - y0) / 4 + 0.014):
            S.append(trains.poly("drift", [(x + 0.22, y, q - ww / 6), (x + 0.22, y, q + ww / 6), (x + 0.22, y + 0.03, q + ww / 6), (x + 0.22, y + 0.012, q), (x + 0.22, y + 0.04, q - ww / 6), (x + 0.26, y, q - ww / 6), (x + 0.26, y, q + ww / 6), (x + 0.26, y + 0.03, q + ww / 6), (x + 0.26, y + 0.012, q), (x + 0.26, y + 0.04, q - ww / 6)],
                                 [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (1, 0, 5, 6), (2, 1, 6, 7), (3, 2, 7, 8), (4, 3, 8, 9), (0, 4, 9, 5)], M.snow))
    return S


def counter():
    """A brass tally counter on a turned stand: two windows, a lever, a little bell. Each press is one more person."""
    z, P = Z1 + 0.16, []
    P.append(bbox("c_body", (0.62, 0.34, 0.2), (0, 0.86, z - 0.002), M.brass, 0.03, 5))
    for s in (-1, 1):                               # a raised rim round the numbers, which the game paints
        P.append(bbox("c_rim", (0.02, 0.29, 0.03), (s * 0.251, 0.86, z + 0.106), M.brass, 0.006, 2))
        P.append(bbox("c_rim", (0.522, 0.02, 0.031), (0, 0.86 + s * 0.135, z + 0.106), M.brass, 0.006, 2))
        for y in (0.73, 0.99):
            P.append(cylinder("c_screw", 0.009, 0.006, (s * 0.283, y, z + 0.1), M.steel, axis="z", verts=12))
    P.append(box("c_bar", (0.012, 0.25, 0.012), (0, 0.86, z + 0.122), M.brass))
    P.append(box("c_pit", (0.49, 0.25, 0.004), (0, 0.86, z + 0.1), M.dark))
    P.append(tube("c_lever", [(0.31, 0.86, z), (0.36, 0.86, z), (0.385, 0.9, z + 0.02), (0.39, 0.98, z + 0.05)], 0.009, M.steel, 10))
    P.append(lathe("c_knob", [(0, -0.02), (0.014, -0.014), (0.018, 0.002), (0.012, 0.018), (0, 0.022)], (0.39, 0.995, z + 0.055), M.black, 16))
    wheel = gear("c_wheel", 0.07, 22, 0.012, (-0.325, 0.86, z), M.brass)
    wheel.rotation_euler.z = math.pi / 2
    P.append(wheel)
    P.append(lathe("c_stand", [(0.17, 0), (0.17, 0.02), (0.13, 0.04), (0.05, 0.07), (0.03, 0.12), (0.036, 0.2), (0.022, 0.26), (0.02, 0.5), (0.032, 0.56), (0.024, 0.6), (0.08, 0.66), (0.1, 0.69), (0, 0.69)], (0, 0, z), M.wood, 32))
    return P


def pinned():
    """The side walls: studies of you, over and over, pinned edge to edge. And some that fell down."""
    P = []

    def page(k, w, at, yaw=0.0, roll=0.0, flat=False, curl=0.02):
        c, r = k % 4, k // 4
        n, v, f, uv = 6, [], [], []
        h = w * 1.0
        for j in range(n + 1):
            for i in range(n + 1):
                a, b = i / n - 0.5, j / n - 0.5
                lift = curl * (max(0, abs(a) * 2 - 0.4) ** 2 * (1.2 - b) + max(0, -b - 0.15) * 1.4)
                v.append((a * w, b * h, 0.004 + lift))
                uv.append(((c + 0.012 + (a + 0.5) * 0.976) / 4, 1 - (r + 1 - 0.012 - (b + 0.5) * 0.976) / 2))
        for j in range(n):
            for i in range(n):
                q = j * (n + 1) + i
                f.append((q, q + 1, q + n + 2, q + n + 1))
        co, si = math.cos(roll), math.sin(roll)
        v = [(x * co - y * si, x * si + y * co, z) for x, y, z in v]
        if flat:
            v = [(x, z, -y) for x, y, z in v]
        cy, sy = math.cos(yaw), math.sin(yaw)
        v = [(at[0] + x * cy + z * sy, at[1] + y, at[2] - x * sy + z * cy) for x, y, z in v]
        P.append(sheet("page", v, f, M.sketch, uv))
        if not flat:
            nx, nz = sy, cy
            ox, oy = -si * h * 0.45, co * h * 0.45
            P.append(cylinder("pin", 0.006, 0.012, (at[0] + ox * cy + nx * 0.012, at[1] + oy, at[2] - ox * sy + nz * 0.012), M.red, axis="x" if abs(nx) > 0.5 else "z", verts=10))

    for side in (-1, 1):
        boxes = [(WIN[0] - 0.85, WIN[0] + 0.85, 0.5, 2.95)] if side > 0 else []
        for size, tries in ((0.5, 60), (0.36, 260), (0.25, 600)):
            for _ in range(tries):
                w = size * rnd.uniform(0.92, 1.08)
                z, y = rnd.uniform(Z1 + 0.15 + w / 2, Z0 - 0.3 - w / 2), rnd.uniform(0.75 + w / 2, RAIL - 0.08 - w / 2)
                g = w * 0.47
                if any(z + g > a and z - g < b and y + g > c and y - g < d for a, b, c, d in boxes):
                    continue
                boxes.append((z - g, z + g, y - g, y + g))
                page(rnd.choice((0, 1, 2, 2, 3, 4, 5, 6, 7, 7)), w, (side * W / 2, y, z), -side * math.pi / 2, rnd.uniform(-0.09, 0.09))
    for x, z, w in ((-1.5, -0.4, 0.36), (-1.95, 0.3, 0.3), (-0.75, -1.5, 0.34), (2.3, 1.75, 0.36), (1.1, 0.75, 0.28), (-1.2, 1.4, 0.36), (-2.1, -1.75, 0.3), (0.55, -1.95, 0.28), (2.7, -0.5, 0.34)):
        page(rnd.randrange(8), w, (x, 0.0, z), rnd.uniform(0, 6), 0, True, 0.035)
    for _ in range(16):                             # the ones that were not good enough
        x, z, r = rnd.choice((-1, -1, 1)) * rnd.uniform(1.4, 2.9), rnd.uniform(-2.3, 1.8), rnd.uniform(0.035, 0.06)
        if 0.7 < x < 2.1 and z < 0.2:
            continue
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=T(x, r * 0.85, z))
        o = bpy.context.object
        ph = [rnd.uniform(0, 9) for _ in range(6)]
        for q in o.data.vertices:
            n = q.co.normalized()
            q.co *= 0.86 + 0.16 * abs(math.sin(n.x * 7 + ph[0]) + math.sin(n.y * 8 + ph[1]) * math.sin(n.z * 6 + ph[2])) + 0.05 * math.sin(n.x * 17 + n.y * 13 + ph[3])
        o.data.materials.append(M.blank)
        o.name = "ball"
        P.append(o)
    return P, page


def pencil(x, y, z, yaw, ln=0.17, mat=None, stand=None):
    """Lying flat, or standing in a jar when stand is (lean x, lean z)."""
    mat = mat or rnd.choice((M.yellow, M.yellow, M.black, M.red))
    if stand:
        a, b = (x, y, z), (x + stand[0], y + ln, z + stand[1])
    else:
        a, b = (x, y, z), (x + math.cos(yaw) * ln, y, z - math.sin(yaw) * ln)
    m = lambda q: tuple(p + (r - p) * q for p, r in zip(a, b))  # noqa: E731
    return [tube("pencil", [a, m(0.45), m(0.9)], 0.0038, mat, 6), tube("pencil_wood", [m(0.9), m(0.94), m(0.97)], 0.0026, M.pine, 6), tube("pencil_tip", [m(0.97), m(0.985), b], 0.0013, M.lead, 6)]


def desk(U, page):
    """The drawing table by the left wall, the lamp still on the sheet; a stool pushed back."""
    D, x, z, yaw = [], -2.55, 1.05, math.pi / 2
    tilt = 0.32
    top = []
    top.append(put(bbox("d_top", (1.25, 0.028, 0.8), (0, 0, 0), M.pine, 0.006, 2), 1.0))
    top.append(put(bbox("d_lip", (1.25, 0.035, 0.02), (0, 0.02, 0.39), M.pine, 0.004, 1), 1.0))
    top.append(sheet("d_sheet", [(-0.42, 0.0155, 0.3), (0.42, 0.0155, 0.3), (0.42, 0.0155, -0.28), (-0.42, 0.0155, -0.28)], [(0, 1, 2, 3)], M.blank, [(0, 0), (1, 0), (1, 1), (0, 1)]))
    for k, (a, b, w) in enumerate(((-0.2, 0.02, 0.4), (0.3, -0.1, 0.24), (0.33, 0.15, 0.22))):
        c, r = (2, 0, 7)[k] % 4, (2, 0, 7)[k] // 4
        h = w / 2
        top.append(sheet("d_page", [(a - h, 0.017 + k * 0.001, b + h), (a + h, 0.017 + k * 0.001, b + h), (a + h, 0.017 + k * 0.001, b - h), (a - h, 0.017 + k * 0.001, b - h)], [(0, 1, 2, 3)], M.sketch,
                         [((c + p) / 4, 1 - (r + 1 - q) / 2) for p, q in ((0.012, 0.012), (0.988, 0.012), (0.988, 0.988), (0.012, 0.988))]))
    for k in range(6):
        top += pencil(-0.5 + k * 0.17, 0.023, 0.365 + rnd.uniform(-0.003, 0.003), rnd.uniform(-0.03, 0.03), rnd.uniform(0.07, 0.17))
    top += [put(bbox("d_rule", (0.9, 0.004, 0.035), (0.0, 0.02, -0.33), M.pine, 0.001, 1), 1.0), bbox("d_rubber", (0.045, 0.014, 0.02), (0.06, 0.024, 0.27), M.linen, 0.004, 2)]
    for o in top:                                   # tip it towards whoever sits there
        world_uvs(o, 1.0) if not o.data.uv_layers else None
    t = group(top, name="table_top")
    t.rotation_euler.x = tilt
    g = [t]
    t.location = T(0, 0.86, 0)
    for s in (-1, 1):
        g.append(put(bbox("d_leg", (0.05, 0.98, 0.05), (s * 0.5, 0.49, -0.26), M.pine, 0.005, 1), 1.0))
        g.append(put(bbox("d_leg", (0.05, 0.72, 0.05), (s * 0.5, 0.36, 0.28), M.pine, 0.005, 1), 1.0))
        g.append(put(bbox("d_foot", (0.045, 0.06, 0.62), (s * 0.5, 0.16, 0.01), M.pine, 0.005, 1), 1.0))
    g.append(put(bbox("d_tie", (1.0, 0.07, 0.03), (0, 0.3, -0.26), M.pine, 0.005, 1), 1.0))
    D.append(group(g, (x, 0, z), yaw=yaw, name="desk"))
    # its lamp: an arm with two joints from the wall side, a green shade
    lx, lz = -3.0, 1.6
    D += [cylinder("l_foot", 0.06, 0.02, (lx + 0.06, 1.01, lz), M.brass, verts=24), tube("l_arm", [(lx + 0.06, 1.0, lz), (lx + 0.07, 1.25, lz), (lx + 0.08, 1.48, lz - 0.02), (lx + 0.2, 1.55, lz - 0.2), (lx + 0.36, 1.52, lz - 0.42)], 0.008, M.brass, 10),
          put(bbox("l_shelf", (0.2, 0.025, 0.3), (-W / 2 + 0.1, 0.99, lz), M.wood, 0.005, 1), 1.0)]
    sx, sy, sz = lx + 0.38, 1.44, lz - 0.45
    D.append(lathe("l_shade", [(0.02, 0.1), (0.035, 0.09), (0.06, 0.05), (0.11, 0.0), (0.107, 0.0), (0.056, 0.045), (0.03, 0.08), (0, 0.085)], (sx, sy, sz), M.shade, 30))
    U.append(lathe("bulb", [(0, -0.02), (0.02, -0.012), (0.024, 0.008), (0.012, 0.035), (0, 0.04)], (sx, sy + 0.025, sz), M.bulb, 16))
    # the stool
    kx, kz = -1.85, 1.2
    D.append(lathe("s_seat", [(0, 0.6), (0.15, 0.6), (0.165, 0.61), (0.165, 0.63), (0.14, 0.645), (0, 0.64)], (kx, 0, kz), M.wood, 32))
    for k in range(3):
        a = k * math.tau / 3 + 0.4
        D.append(tube("s_leg", [(kx + math.cos(a) * 0.09, 0.61, kz + math.sin(a) * 0.09), (kx + math.cos(a) * 0.14, 0.3, kz + math.sin(a) * 0.14), (kx + math.cos(a) * 0.2, 0, kz + math.sin(a) * 0.2)], 0.014, M.wood, 10))
    # shavings and stubs under the table: years of them
    for k in range(46):
        a, r = rnd.uniform(0, 6.28), rnd.uniform(0, 0.5) ** 1.0
        px, pz = -2.25 + math.cos(a) * r, 1.1 + math.sin(a) * r * 1.3
        if k < 14:
            D += pencil(px, 0.004, pz, rnd.uniform(0, 6), rnd.uniform(0.03, 0.06))
        else:
            q = rnd.uniform(0.008, 0.014)
            D.append(tube("shaving", [(px + math.cos(i * 1.1) * q, 0.003 + i * 0.0022, pz + math.sin(i * 1.1) * q) for i in range(7)], 0.0016, M.pine, 5))
    return D


def easel():
    """An easel with something on it under a cloth. It is about as wide as a person."""
    g = []
    for s in (-1, 1):
        g.append(tube("e_leg", [(s * 0.34, 0.0, 0.14), (s * 0.2, 0.85, 0.03), (s * 0.05, 1.95, -0.1)], 0.018, M.pine, 8))
    g.append(tube("e_leg", [(0, 0, -0.62), (0, 0.9, -0.36), (0, 1.8, -0.1)], 0.018, M.pine, 8))
    g.append(put(bbox("e_tray", (0.7, 0.03, 0.09), (0, 0.72, 0.07), M.pine, 0.005, 1), 1.0))
    g.append(put(bbox("e_tie", (0.4, 0.045, 0.022), (0, 1.35, -0.03), M.pine, 0.004, 1), 1.0))
    n, m = 44, 34                                   # the cloth: over a board 0.74 x 1.0, falling in folds below it
    v, f = [], []
    for j in range(m + 1):
        q = j / m
        for i in range(n + 1):
            a = i / n - 0.5
            w = 0.8 + 0.08 * q
            y = 1.78 - q * 1.2 + 0.05 * math.sin(a * 9 + 1) * q - 0.03 * (abs(a) * 2) ** 6
            lean = 0.06 - (y - 0.72) * 0.11 + 0.065 * min(1, max(0, (1.0 - y) / 0.22))
            fold = (math.sin(a * 23 + math.sin(q * 3) * 0.8) * 0.5 + math.sin(a * 41 + 2) * 0.25) * (0.006 + 0.04 * q ** 1.6)
            side = max(0, abs(a) * 2 - 0.86) / 0.14
            v.append((a * w, y, lean + 0.035 + fold - side ** 2 * 0.09 + (0.0 if q > 0.04 else -0.035 * (1 - q / 0.04))))
    for j in range(m):
        for i in range(n):
            k = j * (n + 1) + i
            f.append((k, k + n + 1, k + n + 2, k + 1))
    c = sheet("e_cloth", v, f, M.linen, [(p[0], p[1]) for p in v])
    for q in c.data.polygons:
        q.use_smooth = True
    g.append(c)
    g.append(box("e_board", (0.74, 1.0, 0.02), (0, 1.24, 0.005), M.pine))
    g[-1].rotation_euler.x = -0.11
    return [group(g, (-2.72, 0, -0.35), yaw=1.1, name="easel")]


def chest():
    """A plan chest under the window: eight shallow drawers of finished drawings, one not quite shut."""
    D, g = [], []
    w, d, h = 1.35, 0.62, 0.86
    g.append(put(bbox("p_body", (w - 0.02, h - 0.1, d - 0.03), (0, h / 2 + 0.03, -0.01), M.wood, 0.005, 1), 1.0))
    g.append(put(bbox("p_top", (w + 0.05, 0.035, d + 0.05), (0, h, 0), M.wood, 0.01, 3), 1.0))
    g.append(put(bbox("p_base", (w + 0.03, 0.08, d + 0.02), (0, 0.04, 0), M.wood, 0.008, 2), 1.0))
    for k in range(8):
        y, o = 0.135 + k * 0.0905, 0.1 if k == 5 else 0.0
        g.append(put(bbox("p_front", (w - 0.08, 0.078, 0.024), (0, y, d / 2 - 0.012 + o), M.wood, 0.005, 2), 1.0, (k * 0.37, 0)))
        if o:
            g.append(box("p_tray", (w - 0.12, 0.05, o), (0, y - 0.01, d / 2 - 0.025 + o / 2), M.blank))
        for s in (-1, 1):
            g.append(bbox("p_plate", (0.085, 0.034, 0.004), (s * 0.38, y, d / 2 + 0.002 + o), M.brass, 0.0015, 1))
            g.append(tube("p_pull", [(s * 0.38 - 0.03, y + 0.004, d / 2 + o), (s * 0.38 - 0.028, y - 0.008, d / 2 + 0.02 + o), (s * 0.38 + 0.028, y - 0.008, d / 2 + 0.02 + o), (s * 0.38 + 0.03, y + 0.004, d / 2 + o)], 0.004, M.brass, 8))
    D.append(group(g, (W / 2 - 0.34, 0, WIN[0]), yaw=-math.pi / 2, name="chest"))
    y = h + 0.018
    for k in range(4):                              # rolls of paper, a jar of pencils, a jug
        D.append(cylinder("roll", 0.03 - k * 0.003, 0.7 + 0.1 * (k % 2), (W / 2 - 0.16 - k * 0.062, y + 0.03 - k * 0.003, WIN[0] - 0.25 + k * 0.02), M.blank, axis="z", verts=24))
    jx, jz = W / 2 - 0.42, WIN[0] + 0.42
    D.append(lathe("jar", [(0, 0), (0.042, 0), (0.046, 0.01), (0.044, 0.1), (0.048, 0.11), (0.042, 0.11), (0.039, 0.012), (0, 0.01)], (jx, y, jz), M.enamel, 28))
    for k in range(13):
        a = k * 2.4
        D += pencil(jx + math.cos(a) * 0.012, y + 0.012, jz + math.sin(a) * 0.012, 0, rnd.uniform(0.15, 0.2), None, (math.cos(a) * 0.034, math.sin(a) * 0.034))
    D.append(lathe("knife", [(0, 0), (0.007, 0.004), (0.008, 0.06), (0.004, 0.065), (0.004, 0.1), (0, 0.12)], (jx - 0.12, y + 0.008, jz - 0.12), M.steel, 10, axis="x"))
    return D


def hang():
    return [("octagon", 0.0, 2.3, Z0 - 0.002, math.pi, 0.2, 0.0), ("octagon", 1.35, 1.62, Z1 + 0.002, 0.0, 0.13, 0.0), ("ship", -1.35, 1.62, Z1 + 0.002, 0.0, 0.13, 0.0), ("black", 1.35, 2.2, Z1 + 0.002, 0.0, 0.1, 0.02), ("cuckoo", -1.35, 2.25, Z1 + 0.002, 0.0, 0.1, 0.0),
            ("carriage", W / 2 - 0.2, 0.878, WIN[0] + 0.62 - 0.06, -math.pi / 2 + 0.3, 0.055, 0.0)]


def lights(U, D):
    for x, y, z in LAMPS:                           # two long green shades on chains, one over each half of the wall
        top = HH - 0.17
        D += [cylinder("k_rod", 0.006, top - y - 0.12, (x, (top + y + 0.12) / 2, z), M.brass, verts=8), cylinder("k_rose", 0.05, 0.02, (x, top - 0.01, z), M.brass, verts=24),
              lathe("k_shade", [(0.03, 0.14), (0.05, 0.13), (0.07, 0.1), (0.16, 0.035), (0.2, -0.02), (0.195, -0.022), (0.155, 0.028), (0.065, 0.09), (0, 0.11)], (x, y, z), M.shade, 40)]
        U.append(lathe("bulb", [(0, -0.045), (0.022, -0.04), (0.036, -0.02), (0.034, 0.005), (0.016, 0.04), (0, 0.05)], (x, y, z), M.bulb, 20))
    wz, ww, y0, y1 = WIN
    U.append(box("pane", (0.004, y1 - y0, ww), (W / 2 + 0.2, (y0 + y1) / 2, wz), M.pane))
    U.append(box("night", (0.01, y1 - y0 + 0.6, ww + 0.6), (W / 2 + 0.34, (y0 + y1) / 2, wz), M.sky))

    def lum(name, kind, watts, color, at, rot=(0, 0, 0), size=0.04, size_y=None):
        q = bpy.data.lights.new(name, kind)
        q.energy, q.color = watts, color
        if kind == "POINT":
            q.shadow_soft_size = size
        else:
            q.shape, q.size, q.size_y = "RECTANGLE", size, size_y
        o = geo.link(bpy.data.objects.new(name, q))
        o.location, o.rotation_euler = T(*at), rot
        return o
    L = [lum(f"lamp{k}", "POINT", 165, (1, 0.76, 0.5), at, size=0.035) for k, at in enumerate(LAMPS)]
    L += [lum("desk", "POINT", 6, (1, 0.72, 0.42), (-2.62, 1.45, 1.15), size=0.02), lum("fill", "AREA", 30, (0.9, 0.9, 1.0), (0, HH - 0.25, 0.3), size=4.6, size_y=4.0),
          lum("moon", "AREA", 150, (0.2, 0.42, 1.0), (W / 2 + 0.3, (y0 + y1) / 2 + 0.1, wz), (0, math.pi / 2 - 0.35, 0), y1 - y0, ww)]
    return L


LOOK = {"front": ((0, 1.62, 1.35), 0, 0.0), "left": ((0, 1.62, 1.35), 1.15, -0.15), "right": ((0, 1.62, 1.35), -1.15, -0.12), "desk": ((-1.5, 1.75, 1.0), 1.45, -0.6), "wide": ((-0.75, 1.85, 2.85), -0.18, -0.08), "count": ((0, 1.4, -1.2), 0, -0.45)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=160)
    ap.add_argument("--px", type=int, default=4096)
    ap.add_argument("--look", default="")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out = os.path.join(os.path.abspath(a.out), "gallery")
    tex = os.path.join(out, "tex")
    os.makedirs(tex, exist_ok=True)
    geo.reset()
    markers.reset()
    atmos.reset()
    materials(tex)
    U = []
    S = shell()
    for k, (x, y, w, h, t) in enumerate(FRAMES):
        S += frame(x, y, w, h, t, k == 7)
    for x, up in ((-2.4, 2.55), (0, 2.72), (2.4, 2.55)):     # cords from the rail, down behind each column
        for s in (-1, 1):
            S.append(tube("cord", [(x + s * 0.36, RAIL + 0.01, Z1 + 0.03), (x + s * 0.38, (RAIL + up) / 2 + 0.16, Z1 + 0.012), (x + s * 0.4, up + 0.3, Z1 + 0.008)], 0.0035, M.cloth, 6))
    P, page = pinned()
    D = P + counter() + desk(U, page) + easel() + chest()
    lamps = lights(U, D)
    K = store.kinds()
    places = hang()
    models = {k: model(v[0], f"clock_{k}") for k, v in K.items()}
    copies = [copy(models[k], x, y, z, turn, size, tilt) for k, x, y, z, turn, size, tilt in places]
    for o in models.values():
        o.hide_render = True
    print("CLOCKS", len(places), "SHEETS", len(P))
    for m in bpy.data.materials:
        n = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.node_tree else None
        if n and "gloss" not in m:
            m["gloss"] = round(float(n.inputs["Roughness"].default_value), 3)
    for o in S + D:
        if not o.data.uv_layers:
            world_uvs(o, 1.0)
    w = bpy.context.scene.world or bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0
    if a.look:
        store.LOOK = LOOK
        for q in a.look.split(","):
            store.look(q, out)
        return
    atmos.configure(bounds=(-W / 2, W / 2, Z1, Z0), grime=0.6, wet=0.0, bounces=5, ao=(0.35, 0.6), paths=[(0, 2.8, 0, -2.2, 0.6)])
    far = next(o for o in S if o.name.startswith("w_far"))     # one big face, its middle behind a frame: it would be taken for hidden
    A = geo.join([o for o in S if o is not far], "gallery_room")
    E = geo.join(D, "gallery_things")
    r, t = LB.cull_hidden([A, E])
    A = geo.join([A, far], "gallery_room")
    print(f"CULL {r} of {t}")
    LB._split_materials([E], "_b")
    for o in U:
        o.hide_render = True
    sets = (([A], "gallery_room", a.px), ([E], "gallery_things", a.px))
    for obs, nm, px in sets:
        LB.lightmap_uvs(obs, 0.0015)
    for obs, nm, px in sets:
        f = station.dust(obs, px, a.samples, nm != "gallery_room")
        im = LB.denoise(LB._bake_array(obs, nm, px, "DIFFUSE", a.samples, {"DIRECT", "INDIRECT"}))[..., :3] * f[..., None]
        im = np.minimum(im, 2.6)                   # inside the desk lamp's shade: no need to keep all of that
        LB.attach_lightmap(obs, LB._save_lightmap(im, f"{nm}_lightmap", out))
        print(f"TIME baked {nm}, 99% {float(np.percentile(im, 99)):.2f}", flush=True)
    with open(os.path.join(out, "gallery.json"), "w") as f:
        json.dump({"clocks": [[k, *[round(v, 4) for v in q]] for k, *q in places], "frames": FRAMES}, f)
    for o in copies + lamps + list(models.values()):
        bpy.data.objects.remove(o)
    for o in U:
        o.hide_render = False
    for o in (A, E):
        print("PART", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "triangles")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "gallery.blend"), compress=True)
    LB.export(os.path.join(out, "gallery.glb"), os.path.join(out, "gallery.stats.json"))


if __name__ == "__main__":
    main()

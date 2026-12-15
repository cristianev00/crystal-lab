# store.py  -  Floor 6, room 1: the room of a thousand clocks and the wall of drawers. An old clockmaker's store, 1890.
# Run by scripts/assets/floor6-store.sh:
#   Blender -b --factory-startup --python blender/floor6/store.py -- --out blender/out/floor6 [--samples 256] [--px 4096]
#   ... -- --out blender/out/floor6 --look front|left|right|up|drawers      (only a quick picture)
#
# The puzzle's places are fixed (places.js, act1.js): nine by six drawers, the one that opens is column 5, row 3.
# Files: store.glb (the room; one model of every kind of clock; the drawer; the pendulum) and store.json (where each clock
# hangs). The game draws the clocks many times over, so they are not in the light map; their shadows on the wall are.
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

from lib import atmos, bake as LB, geo, markers, textures as tx  # noqa: E402
from lib.geo import T, bbox, box, cylinder, lathe, material, world_uvs  # noqa: E402
from lib.lettering import Lettering, Line  # noqa: E402
from trains import poly, rivets, tube  # noqa: E402

W, HH, Z0, Z1 = 5.6, 3.3, 2.8, -2.9
COLS, ROWS, CW, CH, X0, Y0 = 9, 6, 0.34, 0.24, -9 * 0.34 / 2, 0.28
OPEN = (5, 3)                                       # the drawer that opens
FRONT = Z1 + 0.5                                    # where the drawers' faces are
LAMP = (0.0, 2.6, -0.9)
DADO = 0.98
PEND = [(s, z) for z in (-1.6, -0.5, 0.6) for s in (-1, 1)]
MONO = "/System/Library/Fonts/Menlo.ttc"
rnd = random.Random(2359)


class M:
    pass


def materials(tex):
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    a = os.path.join(BLENDER, "assets")
    tx.tinted(os.path.join(a, "dark_wooden_planks_Diffuse.jpg"), p("boards"), (0.95, 0.8, 0.66), px=1024)
    tx.tinted(os.path.join(a, "lacquered_cherry_wood_Diffuse.jpg"), p("cabinet"), (0.86, 0.91, 0.78), px=1024)
    tx.tinted(os.path.join(a, "lacquered_cherry_wood_Diffuse.jpg"), p("drawer"), (1.17, 1.22, 1.03), px=1024)
    tx.tinted(os.path.join(a, "lacquered_cherry_wood_Diffuse.jpg"), p("dado"), (0.72, 0.8, 0.7), px=1024)
    tx.painted(p("wall"), base=(0.13, 0.2, 0.16), px=1024, seed=41, grime=0.5)
    tx.painted(p("ceiling"), base=(0.2, 0.16, 0.115), px=1024, seed=42, grime=0.6)
    M.floor = material("store_floor", tex=p("boards"), gloss=0.42)
    M.wood = material("store_wood", tex=p("cabinet"), gloss=0.34)
    M.drawer = material("store_drawer", tex=p("drawer"), gloss=0.28)
    M.dado = material("store_dado", tex=p("dado"), gloss=0.36)
    M.wall = material("store_wall", tex=p("wall"), gloss=0.85)
    M.ceil = material("store_ceiling", tex=p("ceiling"), gloss=0.9)
    M.dark = material("store_dark", (0.012, 0.009, 0.007), gloss=0.9)
    M.brass = material("store_brass", (0.55, 0.37, 0.13), gloss=0.26, shine=0.75)
    M.steel = material("store_steel", (0.28, 0.28, 0.3), gloss=0.3, shine=0.7)
    M.iron = material("store_iron", (0.035, 0.033, 0.032), gloss=0.5)
    M.paper = material("store_paper", (0.62, 0.55, 0.4), gloss=0.95)
    M.cloth = material("store_cloth", (0.06, 0.11, 0.08), gloss=0.95)
    M.enamel = material("store_enamel", (0.07, 0.16, 0.12), gloss=0.2)
    M.glass = material("store_glass", (0.05, 0.05, 0.05), alpha=0.25, unbaked=1, gloss=0.05)
    M.bulb = material("store_bulb", (1, 0.75, 0.4), emit=((1, 0.72, 0.38), 4.0), unbaked=1, emissive=1)
    # the clocks: light comes from the game, so these are not baked
    M.c_wood = material("clock_wood", tex=p("drawer"), unbaked=1, gloss=0.3)
    M.c_dark = material("clock_dark", tex=p("dado"), unbaked=1, gloss=0.3)
    M.c_brass = material("clock_brass", (0.58, 0.39, 0.14), unbaked=1, gloss=0.25, shine=0.8)
    M.c_steel = material("clock_steel", (0.035, 0.04, 0.06), unbaked=1, gloss=0.3, shine=0.5)
    M.c_pit = material("clock_pit", (0.012, 0.009, 0.007), unbaked=1, gloss=0.9)
    M.dials = [material(f"dial_{k}", c, unbaked=1, gloss=0.3) for k, c in enumerate(((0.74, 0.68, 0.53), (0.78, 0.76, 0.68), (0.05, 0.05, 0.055), (0.66, 0.52, 0.27)))]


# ------------------------------------------------------------------ small makers

def slab(name, pts, z0, z1, mat, bev=0.0):
    """A flat shape (x, y) with a thickness along z."""
    n = len(pts)
    ob = poly(name, [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat)
    return geo.bevel(ob, bev, 2) if bev else ob


def circle(r, n=24, at=(0, 0), a0=0.0, a1=math.tau):
    full = abs(a1 - a0 - math.tau) < 1e-6
    return [(at[0] + math.cos(a0 + (a1 - a0) * k / (n if full else n - 1)) * r, at[1] + math.sin(a0 + (a1 - a0) * k / (n if full else n - 1)) * r) for k in range(n)]


def gear(name, r, teeth, t, at, mat, spokes=5, axis="z"):
    """A real toothed wheel with a rim, spokes and a hub."""
    pts = []
    for k in range(teeth):
        a = math.tau * k / teeth
        d = math.tau / teeth
        pts += [(math.cos(a + f * d) * q, math.sin(a + f * d) * q) for f, q in ((0, r * 0.9), (0.18, r), (0.42, r), (0.6, r * 0.9))]
    n = len(pts)
    inner = [(math.cos(math.atan2(y, x)) * r * 0.74, math.sin(math.atan2(y, x)) * r * 0.74) for x, y in pts]
    v = [(x, y, z) for z in (0, t) for x, y in pts + inner]
    m = 2 * n
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j, n + i), (m + i, m + j, m + n + j, m + n + i), (i, j, m + j, m + i), (n + i, n + j, m + n + j, m + n + i)]
    out = [poly(name, v, f, mat)]
    for k in range(spokes):
        a = math.tau * k / spokes
        b = box(name, (r * 0.72, r * 0.1, t * 0.7), (math.cos(a) * r * 0.4, math.sin(a) * r * 0.4, t / 2), mat)
        b.rotation_euler.y = -a
        out.append(b)
    out.append(cylinder(name, r * 0.15, t * 2, (0, 0, t / 2), mat, axis="z", verts=14))
    return group(out, at, axis)


def group(objs, at=(0, 0, 0), axis="z", yaw=0.0, name=None):
    """Join, then lay flat (axis y) or turn, then put in place."""
    for o in objs:
        if not o.data.uv_layers:
            world_uvs(o, 1.0)
    bpy.context.view_layer.update()
    ob = geo.join(objs, name or objs[0].name)
    ob.data.transform(ob.matrix_world)
    ob.matrix_world.identity()
    ob.rotation_euler = (-math.pi / 2 if axis == "y" else 0, 0, yaw)
    ob.location = T(*at)
    return ob


# ------------------------------------------------------------------ the room

def shell():
    S = []
    # the floor: boards of every length
    x = -W / 2
    while x < W / 2 - 0.01:
        w = min(rnd.choice((0.16, 0.18, 0.2)), W / 2 - x)
        z = Z1 - rnd.uniform(0, 1.6)
        while z < Z0:
            ln = rnd.uniform(1.5, 2.6)
            a, b = max(z, Z1), min(z + ln, Z0)
            if b - a > 0.05:
                o = bbox("board", (w - 0.005, 0.03, b - a - 0.004), (x + w / 2, -0.015 + rnd.uniform(-0.0015, 0.0015), (a + b) / 2), M.floor, 0.003, 1)
                S.append(world_uvs(o, 1.5, offset=(rnd.uniform(0, 9), rnd.uniform(0, 9))))
                for q in (a + 0.04, b - 0.04):
                    for e in (-0.3, 0.3):
                        S.append(cylinder("nail", 0.004, 0.002, (x + w * (0.5 + e), 0.001, q), M.iron, verts=6))
            z += ln
        x += w
    S.append(box("under", (W, 0.02, Z0 - Z1), (0, -0.045, (Z0 + Z1) / 2), M.dark))
    for nm, size, at in (("w_l", (0.1, HH, Z0 - Z1), (-W / 2 - 0.05, HH / 2, (Z0 + Z1) / 2)), ("w_r", (0.1, HH, Z0 - Z1), (W / 2 + 0.05, HH / 2, (Z0 + Z1) / 2)),
                         ("w_b", (W, HH, 0.1), (0, HH / 2, Z1 - 0.05)), ("w_f", (W, HH, 0.1), (0, HH / 2, Z0 + 0.05))):
        S.append(world_uvs(box(nm, size, at, M.wall), 2.2))
    S.append(world_uvs(box("ceil", (W, 0.1, Z0 - Z1), (0, HH + 0.05, (Z0 + Z1) / 2), M.ceil), 2.0))
    for z in (-2.45, -0.9, 0.65, 2.2):
        S.append(world_uvs(bbox("beam", (W, 0.2, 0.17), (0, HH - 0.1, z), M.dado, 0.012, 2), 1.3, offset=(z, 0.3)))
    for x in (-1.4, 1.4):
        S.append(world_uvs(bbox("joist", (0.1, 0.1, Z0 - Z1), (x, HH - 0.05, (Z0 + Z1) / 2), M.dado, 0.008, 1), 1.3))

    # panelling below, on the two long walls and the near one
    def panels(a, b, put, n):
        st = (b - a) / n
        for h, y, d in ((0.16, 0.08, 0.035), (0.09, 0.2, 0.022), (0.1, DADO - 0.09, 0.022)):
            put((a + b) / 2, y, b - a, h, d)
        put((a + b) / 2, DADO, b - a, 0.045, 0.06)
        for k in range(n + 1):
            put(min(max(a + k * st, a + 0.045), b - 0.045), 0.52, 0.09, 0.72, 0.019)
        for k in range(n):
            put(a + (k + 0.5) * st, 0.54, st - 0.16, 0.5, 0.014)
    for s in (-1, 1):
        panels(Z1, Z0, lambda c, y, w, h, d, s=s: S.append(world_uvs(bbox("dado", (d, h, w), (s * (W / 2 - d / 2), y, c), M.dado, 0.005, 2), 1.1, offset=(c, y))), 9)
    panels(-W / 2, W / 2, lambda c, y, w, h, d: S.append(world_uvs(bbox("dado", (w, h, d), (c, y, Z0 - d / 2), M.dado, 0.005, 2), 1.1, offset=(c, y))), 9)
    for x0, x1 in ((-W / 2, -1.62), (1.62, W / 2)):
        panels(x0, x1, lambda c, y, w, h, d: S.append(world_uvs(bbox("dado", (w, h, d), (c, y, Z1 + d / 2), M.dado, 0.005, 2), 1.1, offset=(c, y))), 2)
    for s in (-1, 1):                               # a rail under the beams
        S.append(world_uvs(bbox("rail", (0.03, 0.07, Z0 - Z1), (s * (W / 2 - 0.015), HH - 0.24, (Z0 + Z1) / 2), M.dado, 0.008, 2), 1.1))
    S.append(world_uvs(bbox("rail", (W, 0.07, 0.03), (0, HH - 0.24, Z1 + 0.015), M.dado, 0.008, 2), 1.1))
    # the way out, behind you
    for x, w, y, h in ((-0.56, 0.12, 1.08, 2.16), (0.56, 0.12, 1.08, 2.16), (0, 1.24, 2.2, 0.12)):
        S.append(world_uvs(bbox("frame", (w, h, 0.12), (x, y, Z0 - 0.06), M.wood, 0.012, 2), 1.1))
    S.append(world_uvs(bbox("leaf", (1.0, 2.12, 0.05), (0, 1.06, Z0 - 0.06), M.wood, 0.006, 1), 0.9, offset=(0.2, 0.5)))
    for x in (-0.25, 0.25):
        for y, h in ((0.55, 0.75), (1.5, 0.85)):
            S.append(world_uvs(bbox("leafpanel", (0.38, h, 0.02), (x, y, Z0 - 0.09), M.drawer, 0.009, 2), 0.9))
    S.append(lathe("leafknob", [(0.012, 0), (0.012, -0.03), (0.03, -0.045), (0.03, -0.06), (0, -0.07)], (0.42, 1.02, Z0 - 0.085), M.brass, 20, axis="z"))
    return S


def drawer_front(c, r, at, L):
    """One drawer's face: a raised field, a brass holder with the address on a card, a turned pull."""
    x, y, z = at
    u = (c * 1.7 + r * 0.37, r * 1.3 + c * 0.21)
    P = [world_uvs(bbox("df", (CW - 0.022, CH - 0.022, 0.022), (x, y, z - 0.003), M.drawer, 0.004, 2), 0.9, offset=u),
         world_uvs(bbox("df_in", (CW - 0.06, CH - 0.06, 0.01), (x, y, z + 0.011), M.drawer, 0.0045, 2), 0.9, offset=u)]
    ly = y + 0.032
    for dx, dy, w, h in ((0, 0.034, 0.19, 0.008), (0, -0.034, 0.19, 0.008), (-0.092, 0, 0.008, 0.074), (0.092, 0, 0.008, 0.074)):
        P.append(bbox("df_hold", (w, h, 0.006), (x + dx, ly + dy, z + 0.0185), M.brass, 0.0018, 1))
    for s in (-1, 1):
        P.append(cylinder("df_screw", 0.0035, 0.004, (x + s * 0.104, ly, z + 0.018), M.brass, axis="z", verts=8))
    name = f"0x{0x1A00 + (ROWS - 1 - r) * 0x40 + c * 4:X}"
    hot = (c, r) == OPEN
    card = L.face(f"card{c}{r}", 0.178, 0.062, (x, ly, z + 0.0172), [Line(name, MONO, 0.043, 0, 0)], bg=(0.56, 0.47, 0.31) if hot else (0.43, 0.36, 0.245), ink=(0.012, 0.008, 0.006), grime=0.2 if hot else 0.4)
    P.append(lathe("df_pull", [(0.013, 0.0), (0.011, 0.004), (0.006, 0.009), (0.006, 0.014), (0.013, 0.02), (0.015, 0.026), (0.011, 0.031), (0, 0.033)], (x, y - 0.058, z + 0.015), M.brass, 18, axis="z"))
    return P, card


def cabinet(L):
    S, cards = [], []
    w, h = COLS * CW, ROWS * CH
    cy, d = Y0 + h / 2, 0.5
    zc = Z1 + d / 2 - 0.006
    S.append(world_uvs(bbox("cab_base", (w + 0.16, Y0 - 0.02, d + 0.03), (0, (Y0 - 0.02) / 2, zc + 0.01), M.wood, 0.01, 2), 1.2))
    S.append(world_uvs(bbox("cab_foot", (w + 0.2, 0.09, d + 0.06), (0, 0.045, zc + 0.02), M.wood, 0.018, 3), 1.2))
    for s in (-1, 1):
        S.append(world_uvs(bbox("cab_side", (0.07, h + 0.05, d + 0.02), (s * (w / 2 + 0.035), cy, zc + 0.005), M.wood, 0.008, 2), 1.2))
        S.append(lathe("cab_column", [(0.022, 0), (0.026, 0.02), (0.016, 0.045), (0.014, h * 0.5), (0.016, h - 0.06), (0.026, h - 0.03), (0.022, h)], (s * (w / 2 + 0.035), Y0, FRONT + 0.012), M.wood, 16))
    S.append(box("cab_back", (w, h, 0.02), (0, cy, Z1 + 0.06), M.dark))
    for k in range(COLS + 1):
        S.append(world_uvs(bbox("cab_stile", (0.016, h, d - 0.02), (X0 + k * CW, cy, zc), M.wood, 0.003, 1), 1.2, offset=(k * 0.3, 0)))
    for k in range(ROWS + 1):
        S.append(world_uvs(bbox("cab_shelf", (w, 0.016, d - 0.02), (0, Y0 + k * CH, zc), M.wood, 0.003, 1), 1.2, offset=(0, k * 0.3)))
    top = Y0 + h
    for ww, hh, dd, y in ((w + 0.18, 0.03, d + 0.05, top + 0.02), (w + 0.24, 0.02, d + 0.08, top + 0.045), (w + 0.3, 0.035, d + 0.11, top + 0.072)):
        S.append(world_uvs(bbox("cab_top", (ww, hh, dd), (0, y, Z1 + dd / 2), M.wood, 0.008, 3), 1.2))
    moving = []
    for r in range(ROWS):
        for c in range(COLS):
            at = (X0 + (c + 0.5) * CW, Y0 + (r + 0.5) * CH, FRONT)
            if (c, r) == OPEN:                      # at its own zero point: the game moves it
                P, card = drawer_front(c, r, (0, 0, 0), L)
                for s in (-1, 1):
                    P.append(world_uvs(box("dr_side", (0.01, CH - 0.06, 0.4), (s * (CW / 2 - 0.02), -0.008, -0.21), M.wood), 0.8))
                P += [world_uvs(box("dr_floor", (CW - 0.04, 0.008, 0.4), (0, -CH / 2 + 0.026, -0.21), M.wood), 0.8), world_uvs(box("dr_back", (CW - 0.04, CH - 0.06, 0.01), (0, -0.008, -0.41), M.wood), 0.8), box("dr_lining", (CW - 0.05, 0.002, 0.38), (0, -CH / 2 + 0.031, -0.205), M.cloth)]
                moving = P + [card]
                continue
            P, card = drawer_front(c, r, at, L)
            S += P
            cards.append(card)
    return S, cards, moving, top + 0.09


def key():
    """The key in the drawer: a pierced bow, a collar, a long shank and a bit with two wards."""
    P = []
    for k in range(3):
        a = math.pi / 2 + k * math.tau / 3
        P.append(tube("bow", [(math.cos(a) * 0.016 + math.cos(q) * 0.013, 0.068 + math.sin(a) * 0.016 + math.sin(q) * 0.013, 0) for q in [math.tau * j / 20 for j in range(21)]], 0.0032, M.c_brass, 8))
    P += [lathe("shank", [(0, 0.05), (0.006, 0.049), (0.0085, 0.044), (0.0055, 0.039), (0.0085, 0.034), (0.0048, 0.029), (0.0045, -0.05), (0.0055, -0.053), (0.004, -0.06), (0, -0.06)], (0, 0, 0), M.c_brass, 16),
          bbox("bit", (0.02, 0.026, 0.004), (0.013, -0.04, 0), M.c_brass, 0.0006, 1), bbox("bit2", (0.008, 0.007, 0.004), (0.026, -0.032, 0), M.c_brass, 0.0006, 1), bbox("bit3", (0.008, 0.009, 0.004), (0.026, -0.0475, 0), M.c_brass, 0.0006, 1)]
    return P


# ------------------------------------------------------------------ the bench of the clockmaker, left; shelves, right

def bench_side():
    D = []
    x, z0, z1, y = -W / 2 + 0.36, 0.05, 1.95, 0.84
    c = (z0 + z1) / 2
    D.append(world_uvs(bbox("bench", (0.68, 0.055, z1 - z0), (x, y, c), M.wood, 0.008, 2), 1.0, offset=(0.4, 0.1)))
    D.append(world_uvs(bbox("bench_lip", (0.02, 0.1, z1 - z0), (-W / 2 + 0.07, y + 0.07, c), M.wood, 0.004, 1), 1.0))
    for zz in (z0 + 0.09, z1 - 0.09):
        for xx in (x - 0.27, x + 0.27):
            D.append(lathe("bench_leg", [(0.03, 0), (0.036, 0.03), (0.024, 0.07), (0.034, 0.2), (0.036, 0.3), (0.026, 0.36), (0.038, 0.4), (0.038, 0.81)], (xx, 0, zz), M.wood, 18))
    D.append(world_uvs(bbox("bench_rail", (0.03, 0.13, z1 - z0 - 0.16), (x + 0.28, y - 0.1, c), M.wood, 0.004, 1), 1.0))
    for k in range(3):
        q = z0 + 0.42 + k * 0.53
        D.append(world_uvs(bbox("bench_dr", (0.016, 0.1, 0.46), (x + 0.3, y - 0.1, q), M.drawer, 0.004, 2), 0.9, offset=(k, 0.2)))
        D.append(lathe("bench_pull", [(0.01, 0), (0.005, 0.008), (0.005, 0.014), (0.012, 0.022), (0, 0.028)], (x + 0.305, y - 0.1, q), M.brass, 14, axis="x"))
    t = y + 0.0285
    D.append(box("mat", (0.42, 0.004, 0.62), (x + 0.07, t + 0.001, 0.86), M.cloth))
    # an open movement, its plates and wheels
    for dz, yy in ((0, 0), (0, 0.055)):
        D.append(group([slab("plate", [(-0.07, -0.085), (0.07, -0.085), (0.07, 0.06), (0.04, 0.09), (-0.04, 0.09), (-0.07, 0.06)], 0, 0.003, M.brass, 0.0008)], (x + 0.02, t + 0.02 + yy, 0.78), "y", 0.35))
    for dx, dz in ((-0.055, -0.07), (0.055, -0.07), (-0.05, 0.05), (0.05, 0.05)):
        D.append(cylinder("post", 0.004, 0.072, (x + 0.02 + dx, t + 0.045, 0.78 + dz), M.steel, verts=10))
    for k, (dx, dz, r, n) in enumerate(((0.02, 0.02, 0.048, 48), (-0.035, -0.03, 0.03, 32), (0.03, -0.05, 0.022, 24))):
        D += [gear("gear", r, n, 0.003, (x + 0.02 + dx, t + 0.035 + k * 0.01, 0.78 + dz), M.brass, axis="y")]
    for k in range(9):
        r = rnd.uniform(0.012, 0.042)
        D.append(gear("gear", r, int(r * 800), 0.0025, (x + rnd.uniform(-0.1, 0.22), t + 0.005 + k * 0.0004, rnd.uniform(0.96, 1.16)), M.brass if k % 4 else M.steel, axis="y"))
    for k in range(7):                              # files, screwdrivers, tweezers in a row
        q = 1.3 + k * 0.034
        D.append(cylinder("tool_h", 0.007, 0.07, (x + 0.2, t + 0.008, q), M.wood if k % 2 else M.brass, axis="x", verts=12))
        D.append(cylinder("tool_b", 0.0025, rnd.uniform(0.07, 0.13), (x + 0.11, t + 0.008, q), M.steel, axis="x", verts=8))
    D += [lathe("oil", [(0.022, 0), (0.024, 0.004), (0.024, 0.045), (0.01, 0.058), (0.01, 0.07), (0.013, 0.072), (0.013, 0.08), (0, 0.084)], (x - 0.18, t, 1.2), M.enamel, 18),
          lathe("loupe", [(0.013, 0), (0.015, 0.002), (0.018, 0.022), (0.016, 0.022), (0.012, 0.004)], (x + 0.16, t, 0.6), M.dark, 20),
          lathe("pot", [(0.03, 0), (0.036, 0.004), (0.034, 0.08), (0.037, 0.085), (0.033, 0.085), (0.03, 0.01)], (x - 0.2, t, 0.42), M.brass, 22)]
    for k in range(6):
        a = k * 1.05
        o = cylinder("brush", 0.0035, 0.17, (x - 0.2 + math.cos(a) * 0.016, t + 0.1, 0.42 + math.sin(a) * 0.016), M.wood if k % 2 else M.steel, verts=8)
        o.rotation_euler = (math.sin(a) * 0.14, math.cos(a) * 0.14, 0)
        D.append(o)
    for k in range(4):                              # a book of accounts and letters
        D.append(bbox("book", (0.17 - k * 0.006, 0.024, 0.24 - k * 0.01), (x - 0.12, t + 0.013 + k * 0.0245, 1.72), (M.cloth, M.wood, M.enamel, M.wood)[k], 0.003, 1, rnd.uniform(-0.2, 0.2)))
    D.append(box("sheet", (0.15, 0.001, 0.21), (x + 0.14, t + 0.001, 1.72), M.paper, 0.3))
    # a round stool
    D.append(lathe("stool", [(0, 0.5), (0.15, 0.5), (0.165, 0.515), (0.165, 0.535), (0.15, 0.55), (0, 0.55)], (x + 0.62, 0, 0.75), M.wood, 30))
    for k in range(4):
        a = k * math.pi / 2 + 0.4
        D.append(tube("stool_leg", [(x + 0.62 + math.cos(a) * 0.1, 0.5, 0.75 + math.sin(a) * 0.1), (x + 0.62 + math.cos(a) * 0.17, 0.0, 0.75 + math.sin(a) * 0.17)], 0.014, M.wood, 10))
    D.append(lathe("stool_ring", [(0.13, 0.2), (0.14, 0.21), (0.13, 0.22), (0.12, 0.21), (0.13, 0.2)], (x + 0.62, 0, 0.75), M.iron, 28))
    # right: two shelves on iron brackets with spare cases, boxes and coils
    X = W / 2 - 0.17
    for yy in (0.42, 0.8):
        D.append(world_uvs(bbox("shelf", (0.32, 0.028, 1.9), (X, yy, 1.0), M.wood, 0.005, 1), 1.0, offset=(yy, 0.4)))
        for q in (0.2, 1.0, 1.8):
            D.append(tube("bracket", [(W / 2 - 0.03, yy - 0.2, q), (W / 2 - 0.08, yy - 0.1, q), (W / 2 - 0.2, yy - 0.03, q), (W / 2 - 0.3, yy - 0.018, q)], 0.008, M.iron, 8))
    q = 0.12
    while q < 1.8:
        w, hh = rnd.uniform(0.14, 0.3), rnd.uniform(0.1, 0.24)
        D.append(world_uvs(bbox("crate", (0.24, hh, w), (X, 0.434 + hh / 2, q + w / 2), rnd.choice((M.wood, M.drawer, M.cloth, M.paper)), 0.006, 1, rnd.uniform(-0.06, 0.06)), 0.8, offset=(q, 1)))
        q += w + rnd.uniform(0.02, 0.07)
    for k in range(3):
        D.append(gear("wheel", 0.1 - k * 0.02, 60 - k * 12, 0.008, (W / 2 - 0.2, 0.06 + 0.004, 0.5 + k * 0.5), M.brass, axis="y"))
    return D


# ------------------------------------------------------------------ the clocks: each kind once, facing +z, its dial's radius 1

def face(r, z, kind, n=40):
    """The dial, the two hands at 23:59 and the glass."""
    D = cylinder("dial", r, 0.02, (0, 0, z - 0.01), M.dials[kind], axis="z", verts=n)
    me = D.data
    uv = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        for li in p.loop_indices:
            co = D.matrix_basis @ me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (0.5 + co.x / r / 2, 0.5 + co.z / r / 2)
    P = [D]
    ink = M.c_steel if kind != 2 else M.c_brass
    for a, ln, w, zz in ((-0.5, 0.52, 0.055, 0.03), (-6.0, 0.8, 0.034, 0.05)):
        o = slab("hand", [(-w * 0.6, -0.14), (w * 0.6, -0.14), (w, ln * 0.62), (w * 2.1, ln * 0.7), (0, ln), (-w * 2.1, ln * 0.7), (-w, ln * 0.62)], 0, 0.014, ink)
        o.data.transform(__import__("mathutils").Matrix.Scale(r, 4))
        o.location = T(0, 0, z + zz * 0.6)
        o.rotation_euler.y = math.radians(a)
        P.append(o)
    P.append(cylinder("boss", 0.05 * r, 0.05, (0, 0, z + 0.04), ink, axis="z", verts=12))
    P.append(lathe("glass", [(r * 1.0, 0.05), (r * 0.8, 0.095), (r * 0.5, 0.125), (0, 0.14)], (0, 0, z), M.glass, n, axis="z"))
    return P


def kinds():
    """name -> (objects, half width, half height down, half height up) in units of the dial's radius."""
    K = {}
    K["ship"] = (face(1, 0.2, 0) + [lathe("case", [(1.0, 0.18), (1.04, 0.25), (1.1, 0.29), (1.17, 0.26), (1.2, 0.17), (1.24, 0.1), (1.34, 0.07), (1.36, 0.03), (1.34, 0.0)], (0, 0, 0), M.c_brass, 40, axis="z")], 1.36, 1.36, 1.36)
    K["school"] = (face(1, 0.24, 1) + [lathe("case", [(1.0, 0.22), (1.03, 0.3), (1.08, 0.31), (1.1, 0.26)], (0, 0, 0), M.c_brass, 40, axis="z"),
                                       lathe("wood", [(1.1, 0.24), (1.18, 0.3), (1.3, 0.3), (1.42, 0.2), (1.46, 0.08), (1.44, 0.0)], (0, 0, 0), M.c_wood, 40, axis="z"),
                                       slab("drop", [(-0.72, -1.15), (0.72, -1.15), (0.62, -2.0), (0.36, -2.3), (-0.36, -2.3), (-0.62, -2.0)], 0, 0.22, M.c_wood, 0.04),
                                       slab("drop_in", [(-0.42, -1.5), (0.42, -1.5), (0.36, -1.94), (-0.36, -1.94)], 0.21, 0.235, M.c_pit), cylinder("bob", 0.17, 0.03, (0, -1.72, 0.25), M.c_brass, axis="z", verts=24)], 1.46, 2.3, 1.46)
    oct_ = [(math.cos(math.pi / 8 + k * math.pi / 4) * 1.5, math.sin(math.pi / 8 + k * math.pi / 4) * 1.5) for k in range(8)]
    K["octagon"] = (face(1, 0.26, 0) + [slab("wood", oct_, 0, 0.22, M.c_dark, 0.07), lathe("case", [(1.0, 0.24), (1.04, 0.32), (1.12, 0.33), (1.18, 0.22)], (0, 0, 0), M.c_brass, 40, axis="z")], 1.42, 1.42, 1.42)
    K["black"] = (face(1, 0.2, 2) + [lathe("case", [(1.0, 0.18), (1.03, 0.27), (1.12, 0.3), (1.22, 0.24), (1.25, 0.1), (1.24, 0.0)], (0, 0, 0), M.c_dark, 40, axis="z"), lathe("line", [(1.0, 0.2), (1.015, 0.275), (1.045, 0.28), (1.05, 0.2)], (0, 0, 0), M.c_brass, 40, axis="z")], 1.25, 1.25, 1.25)
    house = [(-1.25, -1.45), (1.25, -1.45), (1.25, 1.0), (0, 2.0), (-1.25, 1.0)]
    C = face(0.82, 0.5, 3) + [slab("house", house, 0, 0.45, M.c_wood, 0.03), lathe("case", [(0.82, 0.48), (0.86, 0.54), (0.94, 0.54), (0.97, 0.45)], (0, 0, 0), M.c_brass, 36, axis="z")]
    for s in (-1, 1):
        C.append(slab("eave", [(0, 2.28), (s * 1.62, 0.98), (s * 1.52, 0.8), (0, 2.02)], -0.0, 0.72, M.c_dark, 0.03))
        C.append(lathe("weight", [(0, 0), (0.1, 0.04), (0.13, 0.2), (0.1, 0.42), (0.03, 0.52), (0.012, 0.54), (0.012, 1.0)], (s * 0.45, -2.45, 0.25), M.c_brass, 14))
    C.append(slab("sill", [(-1.45, -1.62), (1.45, -1.62), (1.45, -1.42), (-1.45, -1.42)], 0, 0.6, M.c_dark, 0.03))
    C += [slab("hatch", [(-0.24, 1.0), (0.24, 1.0), (0.24, 1.42), (0, 1.6), (-0.24, 1.42)], 0.44, 0.48, M.c_pit)]
    K["cuckoo"] = (C, 1.62, 2.45, 2.28)
    # standing ones, for the shelf: their foot is at y 0, the dial's radius is 1
    up = lambda obs, dy: [setattr(o, "location", o.location + __import__("mathutils").Vector(T(0, dy, 0))) or o for o in obs]  # noqa: E731
    arch = [(-1.35, 0.3), (1.35, 0.3), (1.35, 1.75)] + circle(1.35, 14, (0, 1.75), 0, math.pi)[1:-1] + [(-1.35, 1.75)]
    K["mantel"] = (up(face(1, 0.56, 1), 1.75) + [slab("body", arch, -0.5, 0.5, M.c_wood, 0.05), slab("foot", [(-1.6, 0), (1.6, 0), (1.6, 0.3), (-1.6, 0.3)], -0.62, 0.62, M.c_dark, 0.05), lathe("case", [(1.0, 0.5), (1.02, 0.6), (1.1, 0.62), (1.15, 0.5)], (0, 1.75, 0), M.c_brass, 40, axis="z")], 1.6, 0, 3.1)
    G = up(face(0.8, 0.62, 0), 1.75)
    for y0, y1, w in ((0, 0.18, 1.2), (0.18, 0.28, 1.1), (2.85, 2.95, 1.1), (2.95, 3.12, 1.2)):
        G.append(slab("cb", [(-w, y0), (w, y0), (w, y1), (-w, y1)], -w * 0.8, w * 0.8, M.c_brass, 0.03))
    for sx in (-1, 1):
        for sz in (-1, 1):
            G.append(cylinder("cp", 0.09, 2.6, (sx * 0.95, 1.55, sz * 0.7), M.c_brass, verts=12))
    G += [slab("cf", [(-0.88, 0.28), (0.88, 0.28), (0.88, 2.85), (-0.88, 2.85)], -0.55, 0.58, M.c_pit), tube("ch", [(-0.7, 3.1, 0), (-0.7, 3.55, 0), (-0.45, 3.75, 0), (0.45, 3.75, 0), (0.7, 3.55, 0), (0.7, 3.1, 0)], 0.06, M.c_brass, 8)]
    K["carriage"] = (G, 1.2, 0, 3.8)
    return K


def regulator():
    """A tall wall clock in metres, its zero point where the pendulum hangs. The pendulum is drawn by the game."""
    P = [slab("rg_back", [(-0.17, -0.72), (0.17, -0.72), (0.17, 0.36), (-0.17, 0.36)], -0.1, -0.085, M.c_dark, 0.003)]
    for s in (-1, 1):
        P.append(bbox("rg_side", (0.018, 1.08, 0.12), (s * 0.176, -0.18, -0.04), M.c_wood, 0.004, 1))
        P.append(lathe("rg_col", [(0.016, -0.6), (0.02, -0.58), (0.011, -0.55), (0.012, 0.0), (0.011, 0.22), (0.02, 0.25), (0.016, 0.27)], (s * 0.172, 0, 0.028), M.c_dark, 14))
    for y, w, h, d in ((-0.73, 0.4, 0.03, 0.16), (-0.765, 0.34, 0.045, 0.13), (-0.81, 0.24, 0.05, 0.1), (0.37, 0.42, 0.03, 0.17), (0.4, 0.46, 0.028, 0.19)):
        P.append(bbox("rg_m", (w, h, d), (0, y, -0.1 + d / 2), M.c_wood, 0.008, 2))
    P.append(slab("rg_crest", [(-0.2, 0.41), (0.2, 0.41), (0.17, 0.47), (0.08, 0.5), (0.05, 0.56), (0, 0.585), (-0.05, 0.56), (-0.08, 0.5), (-0.17, 0.47)], -0.08, -0.03, M.c_dark, 0.006))
    P.append(lathe("rg_drop", [(0, -0.055), (0.018, -0.04), (0.026, -0.015), (0.012, 0.0)], (0, -0.835, -0.05), M.c_wood, 16))
    F = face(1, 0.0, 1)
    import mathutils
    for o in F:
        o.matrix_world = mathutils.Matrix.Translation(T(0, 0.2, 0.0)) @ mathutils.Matrix.Scale(0.128, 4) @ o.matrix_basis
    P += F + [lathe("rg_bezel", [(0.126, -0.01), (0.13, 0.012), (0.138, 0.014), (0.144, 0.0), (0.144, -0.07)], (0, 0.2, 0), M.c_brass, 44, axis="z")]
    return P


def pendulum():
    return [cylinder("pd_rod", 0.0045, 0.5, (0, -0.25, -0.045), M.c_brass, verts=8), lathe("pd_bob", [(0, 0.016), (0.03, 0.014), (0.05, 0.007), (0.056, 0), (0.05, -0.007), (0, -0.012)], (0, -0.5, -0.045), M.c_brass, 32, axis="z"), cylinder("pd_nut", 0.008, 0.03, (0, -0.565, -0.045), M.c_brass, verts=10)]


def longcase():
    """A grandfather clock, 2.3 m, standing with its back at z 0."""
    P = []
    for y, w, h, d in ((0.06, 0.56, 0.12, 0.32), (0.3, 0.5, 0.38, 0.28), (0.5, 0.54, 0.03, 0.31), (1.02, 0.38, 1.04, 0.22), (1.55, 0.52, 0.035, 0.3), (1.82, 0.5, 0.52, 0.27), (2.09, 0.58, 0.04, 0.33), (2.13, 0.54, 0.04, 0.3)):
        P.append(world_uvs(bbox("lc", (w, h, d), (0, y, d / 2 + 0.01), M.wood, 0.01, 2), 1.2, offset=(y, 0.4)))
    P.append(world_uvs(bbox("lc_door", (0.28, 0.86, 0.02), (0, 1.03, 0.235), M.drawer, 0.006, 2), 1.2))
    P.append(bbox("lc_win", (0.14, 0.4, 0.012), (0, 0.98, 0.245), M.dark, 0.002, 1))
    P.append(cylinder("lc_bob", 0.055, 0.012, (0.02, 0.9, 0.255), M.brass, axis="z", verts=30))
    P.append(slab("lc_crest", [(-0.27, 2.14), (0.27, 2.14), (0.27, 2.18), (0.12, 2.32), (0.07, 2.3), (0.04, 2.22), (-0.04, 2.22), (-0.07, 2.3), (-0.12, 2.32), (-0.27, 2.18)], 0.16, 0.2, M.wood, 0.005))
    P.append(lathe("lc_ball", [(0, 0), (0.02, 0.02), (0.012, 0.03), (0.026, 0.05), (0.026, 0.07), (0.01, 0.095), (0, 0.12)], (0, 2.22, 0.18), M.brass, 18))
    for s in (-1, 1):
        P.append(lathe("lc_col", [(0.02, 1.58), (0.013, 1.6), (0.013, 2.04), (0.02, 2.07)], (s * 0.225, 0, 0.275), M.wood, 14))
    P.append(lathe("lc_ring", [(0.17, 0.0), (0.175, 0.015), (0.19, 0.015), (0.195, 0)], (0, 1.82, 0.28), M.brass, 44, axis="z"))
    return P


# ------------------------------------------------------------------ where they hang

def hang(K):
    """[(kind, x, y, z, turn, size, tilt)]. Big ones first, then smaller and smaller ones in what is left."""
    out, taken = [], {"l": [], "r": [], "b": []}

    def free(w, u0, u1, v0, v1, gap=0.006):
        return all(u1 + gap < a or u0 - gap > b or v1 + gap < c or v0 - gap > d for a, b, c, d in taken[w])
    for s, z in PEND:
        taken["l" if s < 0 else "r"].append((z - 0.24, z + 0.24, 1.05, 2.6))
    taken["l"].append((Z1, Z1 + 0.62, 0, 2.5))
    taken["r"].append((Z1, Z1 + 0.62, 0, 2.5))
    wall = ["ship", "school", "octagon", "black", "cuckoo"]
    for size, tries in ((0.17, 260), (0.13, 900), (0.1, 4000), (0.078, 9000), (0.06, 16000), (0.046, 24000), (0.036, 30000)):
        for _ in range(tries):
            k = rnd.choice(wall if size > 0.06 else ["ship", "black", "octagon", "ship"])
            s = size * rnd.uniform(0.88, 1.12)
            _, hw, dn, up = K[k]
            w = rnd.choice("llrrb")
            lo, hi = (Z1 + 0.06, Z0 - 0.1) if w != "b" else (-W / 2 + 0.06, W / 2 - 0.06)
            u, v = rnd.uniform(lo + hw * s, hi - hw * s), rnd.uniform(1.06 + dn * s, HH - 0.29 - up * s)
            if w == "l" and 0.0 < u < 2.0 and v - dn * s < 1.16:
                continue
            if w == "b" and abs(u) < 1.75 and v - dn * s < 2.32:
                continue
            q = (u - hw * s, u + hw * s, v - dn * s, v + up * s)
            if not free(w, *q):
                continue
            taken[w].append(q)
            tilt = rnd.uniform(-0.035, 0.035)
            out.append((k, *((-W / 2 + 0.002, v, u, math.pi / 2) if w == "l" else (W / 2 - 0.002, v, u, -math.pi / 2) if w == "r" else (u, v, Z1 + 0.002, 0.0)), s, tilt))
    return out


def stand(K, top):
    """The ones that stand on the cabinet, the right-hand shelf and the bench."""
    out = []

    def row(a, b, put, sizes):
        u = a
        while True:
            k = rnd.choice(("mantel", "carriage", "mantel"))
            s = rnd.uniform(*sizes)
            hw = K[k][1] * s
            if u + 2 * hw > b:
                break
            out.append((k, *put(u + hw), s, 0.0))
            u += 2 * hw + rnd.uniform(0.012, 0.06)
    row(-1.68, 1.68, lambda u: (u, top, Z1 + 0.33, rnd.uniform(-0.12, 0.12)), (0.055, 0.1))
    row(0.1, 1.9, lambda u: (W / 2 - 0.17, 0.815, u, -math.pi / 2 + rnd.uniform(-0.12, 0.12)), (0.05, 0.085))
    out.append(("carriage", -W / 2 + 0.2, 0.869, 1.45, math.pi / 2 - 0.2, 0.05, 0.0))
    out.append(("mantel", -W / 2 + 0.22, 0.869, 0.24, math.pi / 2 - 0.15, 0.075, 0.0))
    return out


# ------------------------------------------------------------------ light, pictures, baking

def lamp(U, D):
    x, y, z = LAMP
    D += [cylinder("lp_rose", 0.05, 0.03, (x, HH - 0.215, z), M.brass, verts=24), cylinder("lp_flex", 0.005, HH - 0.2 - y - 0.1, (x, (HH - 0.2 + y + 0.1) / 2, z), M.iron, verts=8),
          lathe("lp_shade", [(0.03, 0.12), (0.045, 0.1), (0.1, 0.06), (0.2, -0.01), (0.215, -0.02), (0.21, -0.024)], (x, y, z), M.enamel, 40), lathe("lp_inside", [(0.21, -0.024), (0.2, -0.018), (0.1, 0.05), (0.035, 0.09), (0, 0.095)], (x, y, z), M.paper, 40), lathe("lp_cap", [(0, 0.15), (0.02, 0.145), (0.03, 0.12), (0.03, 0.07), (0.02, 0.06)], (x, y, z), M.brass, 20)]
    U.append(lathe("bulb", [(0, -0.055), (0.022, -0.05), (0.036, -0.03), (0.036, -0.008), (0.018, 0.03), (0.014, 0.055), (0, 0.055)], (x, y, z), M.bulb, 20))
    li = bpy.data.lights.new("lamp", "POINT")
    li.energy, li.color, li.shadow_soft_size = 190, (1, 0.8, 0.58), 0.05
    ob = geo.link(bpy.data.objects.new("lamp", li))
    ob.location = T(x, y - 0.06, z)
    fill = bpy.data.lights.new("fill", "AREA")       # what comes back from a hundred glasses and brass rims
    fill.shape, fill.size, fill.size_y, fill.energy, fill.color = "RECTANGLE", 4.5, 4.5, 26, (1.0, 0.9, 0.78)
    f = geo.link(bpy.data.objects.new("fill", fill))
    f.location = T(0, HH - 0.3, 0.2)
    return [ob, f]


LOOK = {"front": ((0, 1.55, 0.95), 0, -0.04), "left": ((0, 1.55, 0.95), 0.9, -0.04), "right": ((0, 1.55, 0.95), -0.9, -0.04), "wide": ((0, 1.6, 2.4), 0, -0.06), "drawers": ((0.1, 1.5, -1.2), -0.15, -0.25), "bench": ((-1.1, 1.5, 0.95), 1.5, -0.42)}


def look(which, out):
    cam = geo.link(bpy.data.objects.new("cam", bpy.data.cameras.new("cam")))
    cam.data.sensor_fit, cam.data.angle_y = "VERTICAL", math.radians(62)
    at, yaw, pitch = LOOK[which]
    cam.location, cam.rotation_euler = T(*at), (math.pi / 2 + pitch, 0, yaw)
    sc = bpy.context.scene
    sc.camera = cam
    LB.use_gpu(sc)
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 64, True, 6
    sc.render.resolution_x, sc.render.resolution_y = 1366, 768
    sc.view_settings.view_transform, sc.view_settings.exposure = "Standard", 0.5
    sc.render.filepath = os.path.join(out, f"look-{which}.png")
    bpy.ops.render.render(write_still=True)


def model(objs, name):
    """One kind of clock as one mesh at the zero point."""
    for o in objs:
        if not o.data.uv_layers:
            world_uvs(o, 1.6)
    bpy.context.view_layer.update()
    ob = geo.join(objs, name)
    ob.data.transform(ob.matrix_world)
    ob.matrix_world.identity()
    return ob


def copy(ob, x, y, z, turn, s, tilt=0.0):
    import mathutils
    c = geo.link(bpy.data.objects.new("copy", ob.data))
    c.matrix_world = mathutils.Matrix.Translation(T(x, y, z)) @ mathutils.Matrix.Rotation(turn, 4, "Z") @ mathutils.Matrix.Rotation(tilt, 4, "Y") @ mathutils.Matrix.Scale(s, 4)
    return c


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=256)
    ap.add_argument("--px", type=int, default=4096)
    ap.add_argument("--look", default="")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out = os.path.join(os.path.abspath(a.out), "store")
    tex = os.path.join(out, "tex")
    os.makedirs(tex, exist_ok=True)
    geo.reset()
    markers.reset()
    atmos.reset()
    materials(tex)
    L = Lettering("store")
    S = shell()
    cab, cards, moving, top = cabinet(L)
    D, U = bench_side(), []
    lights = lamp(U, D)
    for s in (-1, 1):                               # a grandfather clock in each far corner
        D += [group(longcase(), (s * (W / 2 - 0.02 - 0.27), 0, Z1 + 0.03), yaw=0.0, name="longcase")]
    L.finish(tex, px=2048)
    K = kinds()
    places = hang(K) + stand(K, top)
    for s in (-1, 1):                               # their faces
        places.append(("ship", s * (W / 2 - 0.29), 1.82, Z1 + 0.29, 0.0, 0.135, 0.0))
    models = {k: model(v[0], f"clock_{k}") for k, v in K.items()}
    models["regulator"] = model(regulator(), "clock_regulator")
    models["pendulum"] = model(pendulum(), "clock_pendulum")
    models["key"] = model(key(), "clock_key")
    for s, z in PEND:
        places.append(("regulator", s * (W / 2 - 0.104), 2.0, z, -s * math.pi / 2, 1.0, 0.0))
    copies = [copy(models[k], x, y, z, turn, size, tilt) for k, x, y, z, turn, size, tilt in places]
    pend = [copy(models["pendulum"], s * (W / 2 - 0.104), 2.0, z, -s * math.pi / 2, 1.0) for s, z in PEND]
    for o in models.values():
        o.hide_render = True
    print("CLOCKS", len(places), {k: sum(p[0] == k for p in places) for k in models})
    for m in bpy.data.materials:
        n = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.node_tree else None
        if n and "gloss" not in m:
            m["gloss"] = round(float(n.inputs["Roughness"].default_value), 3)
    at = (X0 + (OPEN[0] + 0.5) * CW, Y0 + (OPEN[1] + 0.5) * CH, FRONT)
    for o in moving:
        if not o.data.uv_layers:
            world_uvs(o, 1.0)
        o.location = o.location + __import__("mathutils").Vector(T(*at))
    for o in S + cab + D + cards:
        if not o.data.uv_layers:
            world_uvs(o, 1.0)
    w = bpy.context.scene.world or bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0
    if a.look:
        for q in a.look.split(","):
            look(q, out)
        return
    atmos.configure(bounds=(-W / 2, W / 2, Z1, Z0), grime=0.7, wet=0.0, bounces=5, ao=(0.35, 0.6), paths=[(0, 2.6, 0, -2.0, 0.6)])
    A = geo.join(S, "store_room")
    B = geo.join(cab + cards, "store_cabinet")
    C = geo.join(D, "store_things")
    E = geo.join(moving, "store_drawer_open")
    r, t = LB.cull_hidden([A, B, C])
    print(f"CULL {r} of {t}")
    LB._split_materials([B, E], "_b")
    LB._split_materials([C], "_c")
    for o in U:
        o.hide_render = True
    LB.lightmap_uvs([A], 0.0015)
    LB.lightmap_uvs([B, E], 0.0015)
    LB.lightmap_uvs([C], 0.0015)
    import station
    for obs, nm in (([A], "store_room"), ([B, E], "store_cabinet"), ([C], "store_things")):
        f = station.dust(obs, a.px, a.samples, nm != "store_room")
        im = LB.denoise(LB._bake_array(obs, nm, a.px, "DIFFUSE", a.samples, {"DIRECT", "INDIRECT"}))[..., :3] * f[..., None]
        LB.attach_lightmap(obs, LB._save_lightmap(im, f"{nm}_lightmap", out))
        print(f"TIME baked {nm}, 99% {float(np.percentile(im, 99)):.2f}", flush=True)
    with open(os.path.join(out, "store.json"), "w") as f:
        json.dump([[k, *[round(v, 4) for v in q]] for k, *q in places], f)
    E.data.transform(E.matrix_world)
    E.matrix_world.identity()
    import mathutils
    E.data.transform(mathutils.Matrix.Translation(-mathutils.Vector(T(*at))))     # back to its own zero point
    for o in copies + pend + lights:
        bpy.data.objects.remove(o)
    for o in [*models.values(), *U]:
        o.hide_render = False
    for o in [A, B, C, E, *models.values()]:
        print("PART", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "triangles")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "store.blend"), compress=True)
    LB.export(os.path.join(out, "store.glb"), os.path.join(out, "store.stats.json"))


if __name__ == "__main__":
    main()

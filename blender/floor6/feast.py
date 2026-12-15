# feast.py  -  Floor 6's ending: the family's table in the snow, 00:01, at 孟 house (Gongxian, winter solstice 1936).
# The court, the opera stage, the roofs and the cliff come from Floor 5's kit and room 5; the table, the food, the chairs,
# the lanterns over it and the footprints are made here. Run by scripts/assets/floor6-feast.sh:
#   Blender -b --factory-startup --python blender/floor6/feast.py -- --out blender/out/floor6 [--samples 256] [--px 4096]
# Game axes, metres. The table stands at AT; SEATS are the angles of feast() in src/floors/floor6/feast.js (0 = towards the
# player). The people are the game's. The family is made of light: only Felix and you leave footprints.
import argparse
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402

import classroom as room  # noqa: E402
import bake5  # noqa: E402
import kit  # noqa: E402
import props  # noqa: E402
import room5  # noqa: E402
from lib import atmos, bake as LB, geo  # noqa: E402
from lib.geo import T, bbox, box, cylinder, lathe, material  # noqa: E402

AT = (0.0, -1.2)
TOP = 0.805
SEATS = (0, 78, 121, 161, 199, 239, 282)
CHAIR_R, MINE_R, STAND_R = 1.5, 1.78, 1.98
tube = room.tube
rnd = random.Random(7)


def polar(a, r):
    a = math.radians(a)
    return AT[0] + math.sin(a) * r, AT[1] + math.cos(a) * r


# ------------------------------------------------------------------ the snow, walked on

def steps_between(x0, z0, x1, z1, pace=0.36, wide=0.09):
    n = max(2, int(math.hypot(x1 - x0, z1 - z0) / pace))
    yaw = math.atan2(x1 - x0, z1 - z0)
    out = []
    for i in range(n + 1):
        k, s = i / n, (-1) ** i
        out.append((x0 + (x1 - x0) * k + math.cos(yaw) * s * wide + rnd.uniform(-0.02, 0.02),
                    z0 + (z1 - z0) * k - math.sin(yaw) * s * wide + rnd.uniform(-0.02, 0.02), yaw + s * 0.12))
    return out


def prints():
    P = []
    P += steps_between(-5.2, 1.4, -3.2, -2.4, pace=0.3, wide=0.07) + steps_between(-3.2, -2.4, *polar(199, 2.15), pace=0.3, wide=0.07)   # Felix
    P += steps_between(1.5, 4.3, *polar(4, 2.35))                                              # and yours
    return P


def carver():
    from lib.atmos import fbm
    import numpy as np
    marks = [(x, z, math.sin(a), math.cos(a)) for x, z, a in prints()]

    def carve(x, z):
        y = 0.0
        d = math.hypot(x - AT[0], z - AT[1])
        k = max(0.0, min(1.0, (2.45 - d) / 0.5))
        if k:                                       # trodden flat round the table
            n = float(fbm(np.array([x * 5.0]), np.array([3.0]), np.array([z * 5.0]), 3, 11)[0]) - 0.5
            y += k * (-0.03 + n * 0.03)
        for px, pz, s, c in marks:
            dx, dz = x - px, z - pz
            if abs(dx) > 0.24 or abs(dz) > 0.24:
                continue
            u, v = (dx * s + dz * c) / 0.135, (dx * c - dz * s) / (0.052 + 0.008 * (dx * s + dz * c > 0))
            q = math.sqrt(u * u + v * v)
            y += -0.066 / (1 + math.exp((q - 0.95) * 14)) + 0.016 * math.exp(-((q - 1.3) / 0.2) ** 2)
        return y
    return carve


def ground(K):
    r5 = room5
    X0, X1, ZB, ZF, s = r5.X0, r5.X1, r5.ZB, r5.ZF, r5.STAGE
    drift = [("x", X0, ZB, ZF, 0.12, 0.5), ("x", X1, ZB, ZF, 0.14, 0.5), ("z", ZB, X0, X1, 0.12, 0.5), ("z", ZF, X0, X1, 0.15, 0.6),
             ("z", s["z1"], s["x0"], s["x1"], 0.14, 0.5)]
    kw = dict(drift=drift, carve=carver())
    fx0, fx1, fz0, fz1 = -3.7, 2.7, -3.7, 4.3
    fine, gh = kit.snow_ground(K, "snow", fx0, fx1, fz0, fz1, step=0.031, **kw)
    out = [fine]
    for k, (a, b, c, d) in enumerate(((X0, fx0 + 0.1, ZB, ZF), (fx1 - 0.1, X1, ZB, ZF), (fx0, fx1, ZB, fz0 + 0.1), (fx0, fx1, fz1 - 0.1, ZF))):
        g, _ = kit.snow_ground(K, f"snow{k}", a, b, c, d, step=0.25, **kw)
        g.location.z -= 0.012
        out.append(g)
    return out, gh


# ------------------------------------------------------------------ the table and what is on it

def table(M):
    P = []
    x, z = AT
    P.append(lathe("top", [(0, TOP), (1.2, TOP), (1.21, TOP - 0.003), (1.215, TOP + 0.002), (1.24, TOP + 0.002), (1.25, TOP - 0.006),
                           (1.25, TOP - 0.02), (1.238, TOP - 0.03), (1.225, TOP - 0.036), (1.215, TOP - 0.05), (0, TOP - 0.05)], (x, 0, z), M.red, 120))
    P.append(lathe("apron", [(1.06, TOP - 0.05), (1.08, TOP - 0.05), (1.08, TOP - 0.135), (1.092, TOP - 0.142), (1.08, TOP - 0.15), (1.06, TOP - 0.15)], (x, 0, z), M.red, 96))
    P.append(lathe("apron_gold", [(1.0805, TOP - 0.066), (1.083, TOP - 0.069), (1.0805, TOP - 0.072)], (x, 0, z), M.gold, 96))
    for i in range(6):
        a = 30 + i * 60
        pts = [(1.06, TOP - 0.06), (1.075, 0.64), (1.05, 0.5), (0.99, 0.3), (0.97, 0.15), (1.0, 0.05), (1.03, 0.0)]
        s, c = math.sin(math.radians(a)), math.cos(math.radians(a))
        P.append(tube("leg", [(x + s * r, y, z + c * r) for r, y in pts], 0.032, M.red, 3, True))
        P.append(lathe("foot", [(0, 0), (0.05, 0), (0.055, 0.02), (0.04, 0.045), (0, 0.05)], (x + s * 1.02, -0.012, z + c * 1.02), M.red, 18))
    P.append(lathe("stretcher", [(0.955, 0.16), (0.985, 0.16), (0.985, 0.195), (0.955, 0.195), (0.955, 0.16)], (x, 0, z), M.red, 72))
    return P


def jiaozi(name, at, yaw, M, L=0.034, tilt=0.0):
    """One dumpling: a fat crescent standing on its belly, the pleated seam along the top."""
    nu, nv = 20, 14
    v, f = [], []
    for i in range(nu + 1):
        u = -1 + 2 * i / nu
        k = max(0.0, 1 - abs(u) ** 2.4) ** 0.62
        bend = 0.011 * u * u
        for j in range(nv):
            a = math.tau * j / nv
            y, z = -math.cos(a), math.sin(a)
            up = max(0.0, y)
            w = 0.0195 * k * (1 - 0.74 * up ** 1.5)
            h = 0.0165 * k * (max(y, -0.72) + 0.72) + 0.0035 * (1 - k)
            if j == nv // 2:                        # the seam, pinched into pleats
                h += 0.0085 * (1 - 0.5 * abs(u))
                z += 0.3 * math.sin(i * math.pi * 0.95) * (1 - abs(u))
                w = 0.012
            X = u * L
            Z = z * w + bend
            v.append((X, h * math.cos(tilt) - Z * math.sin(tilt), Z * math.cos(tilt) + h * math.sin(tilt)))
    for i in range(nu):
        for j in range(nv):
            a, b = i * nv + j, i * nv + (j + 1) % nv
            f.append((a, b, b + nv, a + nv))
    f += [tuple(range(nv)), tuple(range(nu * nv, nu * nv + nv))]
    c, s = math.cos(yaw), math.sin(yaw)
    v = [(at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c) for x, y, z in v]
    ob = kit.mesh(name, v, f, M.dough, smooth=True)
    room.fix_normals(ob)
    return ob


def plate(name, x, z, r, M, deep=0.02, y=TOP):
    """White porcelain with two cobalt lines."""
    P = [lathe(name, [(0, 0.004), (r * 0.55, 0.004), (r * 0.58, 0), (r * 0.62, 0.0), (r * 0.64, 0.005), (r * 0.97, deep), (r, deep + 0.002), (r * 0.985, deep + 0.005),
                      (r * 0.62, 0.0105), (r * 0.5, 0.008), (0, 0.008)], (x, y, z), M.china, 48)]
    for k in (0.93, 0.7):
        h = 0.0105 + (deep + 0.005 - 0.0105) * (k - 0.62) / 0.365
        P.append(lathe(name + "_line", [(r * k - 0.0016, h + 0.0002), (r * k, h + 0.0009), (r * k + 0.0016, h + 0.0005)], (x, y, z), M.cobalt, 48))
    return P


def bowl(name, x, z, r, h, M, y=TOP, fill=None):
    P = [lathe(name, [(0, 0.003), (r * 0.42, 0.003), (r * 0.42, 0), (r * 0.48, 0), (r * 0.5, 0.008), (r * 0.82, h * 0.45), (r * 0.98, h), (r, h + 0.002), (r * 0.965, h + 0.002),
                      (r * 0.78, h * 0.5), (r * 0.45, 0.012), (0, 0.009)], (x, y, z), M.china, 36)]
    for k, w in ((0.9, 0.0018), (0.8, 0.0007), (0.22, 0.0012)):
        q = r * (0.82 + 0.16 * (k - 0.45) / 0.55) if k > 0.45 else r * (0.5 + 0.32 * (k * h - 0.008) / (h * 0.45 - 0.008))
        P.append(lathe(name + "_line", [(q + 0.0003, h * k - w), (q + 0.0011, h * k), (q + 0.0006, h * k + w)], (x, y, z), M.cobalt, 36))
    if fill:
        P.append(cylinder(name + "_fill", r * 0.86, 0.002, (x, y + h * 0.68, z), fill, verts=32))
    return P


def place(M, a):
    """One place: bowl on a small plate, chopsticks on a rest, a spoon, a wine cup, a dish of vinegar."""
    P = []
    s, c = math.sin(math.radians(a)), math.cos(math.radians(a))
    at = lambda out, side: (AT[0] + s * out + c * side, AT[1] + c * out - s * side)  # noqa: E731
    x, z = at(1.03, 0)
    P += plate("pl", x, z, 0.083, M, 0.012)
    P += bowl("bo", x, z, 0.056, 0.05, M, TOP + 0.009)
    for k in (0, 1):
        (x0, z0), (x1, z1) = at(1.15, 0.118 + k * 0.011), at(0.92, 0.113 + k * 0.007)
        P.append(tube("stick", [(x0, TOP + 0.005, z0), (x1, TOP + 0.015, z1)], 0.0032, M.dark, 1))
        P.append(tube("stick_tip", [(x0, TOP + 0.005, z0), (x0 * 0.97 + x1 * 0.03, TOP + 0.0054, z0 * 0.97 + z1 * 0.03)], 0.0036, M.gold, 1))
    x, z = at(0.955, 0.117)
    P.append(bbox("rest", (0.042, 0.011, 0.013), (x, TOP + 0.0055, z), M.china, 0.004, 2, math.radians(a)))
    x, z = at(0.89, 0.02)
    P.append(lathe("cup", [(0, 0.002), (0.012, 0.002), (0.013, 0), (0.016, 0.004), (0.023, 0.03), (0.0215, 0.03), (0.014, 0.006), (0, 0.005)], (x, TOP, z), M.china, 24))
    P.append(cylinder("wine", 0.019, 0.001, (x, TOP + 0.022, z), M.wine, verts=20))
    x, z = at(0.91, -0.105)
    P.append(lathe("dish", [(0, 0.002), (0.02, 0), (0.037, 0.013), (0.0355, 0.0145), (0.02, 0.005), (0, 0.004)], (x, TOP, z), M.china, 28))
    P.append(cylinder("vinegar", 0.029, 0.001, (x, TOP + 0.009, z), M.vinegar, verts=24))
    return P


def food(M):
    P = []
    for p in range(3):                              # three big plates of dumplings
        a = math.degrees(0.5) + p * 120
        x, z = polar(a, 0.53)
        P += plate("dish", x, z, 0.225, M, 0.022)
        for lvl, (n, r) in enumerate(((13, 0.15), (9, 0.098), (4, 0.045), (9, 0.112), (5, 0.056), (4, 0.06), (1, 0.0))):
            y = TOP + 0.0165 + (0.0, 0.0, 0.0, 0.021, 0.023, 0.043, 0.064)[lvl]
            for i in range(n):
                t = math.tau * i / n + rnd.uniform(-0.12, 0.12) + lvl
                P.append(jiaozi("jz", (x + math.sin(t) * r, y, z + math.cos(t) * r), t + rnd.uniform(-0.35, 0.35), M, rnd.uniform(0.032, 0.037), rnd.uniform(-0.15, 0.15)))
    # red-cooked pork with scallions
    x, z = polar(math.degrees(0.5) + 60, 0.6)
    P += bowl("pork", x, z, 0.125, 0.06, M, fill=M.sauce)
    for i in range(22):
        t, r = rnd.uniform(0, 6.28), math.sqrt(rnd.random()) * 0.085
        y = TOP + 0.05 + (0.085 - r) * 0.28
        P.append(bbox("cube", (0.028, 0.013, 0.027), (x + math.sin(t) * r, y, z + math.cos(t) * r), M.pork, 0.005, 2, rnd.uniform(0, 3)))
        P.append(bbox("fat", (0.0275, 0.008, 0.0265), (x + math.sin(t) * r, y + 0.0095, z + math.cos(t) * r), M.fat, 0.004, 2, rnd.uniform(0, 3)))
    for i in range(26):
        t, r = rnd.uniform(0, 6.28), math.sqrt(rnd.random()) * 0.08
        P.append(cylinder("scallion", 0.003, 0.004, (x + math.sin(t) * r, TOP + 0.066 + (0.085 - r) * 0.28, z + math.cos(t) * r), M.green, verts=8))
    # jujube buns, the New Year bread of Henan: white domes with red dates
    x, z = polar(math.degrees(0.5) + 180, 0.6)
    P += plate("bunplate", x, z, 0.17, M, 0.02)
    for i in range(6):
        t, r, y = (i * math.tau / 5, 0.085, TOP + 0.01) if i < 5 else (0, 0, TOP + 0.052)
        bx, bz = x + math.sin(t) * r, z + math.cos(t) * r
        P.append(lathe("bun", [(0, 0), (0.037, 0.0), (0.045, 0.012), (0.044, 0.028), (0.034, 0.044), (0.018, 0.052), (0, 0.054)], (bx, y, bz), M.dough, 28))
        for k in range(4):
            q = k * math.pi / 2 + i
            e = lathe("date", [(0, -0.008), (0.006, -0.005), (0.0078, 0), (0.006, 0.005), (0, 0.008)], (bx + math.sin(q) * 0.027, y + 0.047, bz + math.cos(q) * 0.027), M.date, 10)
            e.scale = (1.35, 0.9, 0.7)
            P.append(e)
    # peanuts
    x, z = polar(math.degrees(0.5) + 300, 0.6)
    P += plate("nutplate", x, z, 0.12, M, 0.018)
    for i in range(80):
        t, r = rnd.uniform(0, 6.28), math.sqrt(rnd.random()) * 0.072
        e = lathe("nut", [(0, -0.0075), (0.0045, -0.005), (0.0056, 0), (0.0045, 0.005), (0, 0.0075)], (x + math.sin(t) * r, TOP + 0.013 + (0.074 - r) * 0.34 + rnd.uniform(0, 0.004), z + math.cos(t) * r), M.nut, 8)
        e.rotation_euler = (1.3, rnd.uniform(0, 6), rnd.uniform(0, 6))
        P.append(e)
    # a tureen in the middle, its lid on
    x, z = AT
    P.append(lathe("tureen", [(0, 0.004), (0.06, 0.004), (0.062, 0), (0.07, 0), (0.072, 0.012), (0.115, 0.045), (0.128, 0.08), (0.124, 0.104), (0.128, 0.108), (0.128, 0.113), (0.118, 0.113),
                              (0.11, 0.135), (0.08, 0.158), (0.04, 0.17), (0.014, 0.173), (0.01, 0.182), (0.019, 0.192), (0.016, 0.203), (0, 0.207)], (x, TOP, z), M.china, 56))
    for y, r, w in ((0.066, 0.1235, 0.002), (0.095, 0.1265, 0.0012), (0.126, 0.1145, 0.0012), (0.15, 0.0935, 0.002)):
        P.append(lathe("tureen_line", [(r + 0.0005, y - w), (r + 0.0016, y), (r + 0.0002, y + w)], (x, TOP, z), M.cobalt, 56))
    for s in (-1, 1):
        P.append(tube("ear", [(x + s * 0.122, TOP + 0.088, z - 0.022), (x + s * 0.15, TOP + 0.092, z - 0.018), (x + s * 0.15, TOP + 0.092, z + 0.018), (x + s * 0.122, TOP + 0.088, z + 0.022)], 0.006, M.china, 2, True))
    # a wine pot between two places
    x, z = polar(140, 0.98)
    P.append(lathe("pot", [(0, 0), (0.045, 0), (0.048, 0.008), (0.066, 0.04), (0.062, 0.075), (0.036, 0.1), (0.032, 0.108), (0.036, 0.112), (0.02, 0.122), (0.006, 0.126), (0.009, 0.136), (0, 0.142)], (x, TOP, z), M.china, 36))
    P.append(lathe("pot_line", [(0.0665, 0.036), (0.0675, 0.04), (0.0665, 0.046)], (x, TOP, z), M.cobalt, 36))
    P.append(tube("spout", [(x + 0.055, TOP + 0.04, z), (x + 0.088, TOP + 0.05, z), (x + 0.094, TOP + 0.088, z), (x + 0.112, TOP + 0.102, z)], 0.0075, M.china, 2, True))
    P.append(tube("handle", [(x - 0.052, TOP + 0.085, z), (x - 0.1, TOP + 0.1, z), (x - 0.105, TOP + 0.04, z), (x - 0.058, TOP + 0.028, z)], 0.005, M.china, 2, True))
    return P


def chair(M):
    """A lamp-hanger chair (灯挂椅) facing -z, towards the table; the back is at +z."""
    P = [bbox("seat", (0.48, 0.035, 0.42), (0, 0.4475, 0), M.wood, 0.01, 3), bbox("cushion", (0.43, 0.035, 0.37), (0, 0.48, -0.005), M.silk, 0.016, 3)]
    for s in (-1, 1):
        x = s * 0.2
        P.append(tube("front", [(x, 0.44, -0.175), (x * 1.06, 0, -0.185)], 0.0165, M.wood, 2))
        P.append(tube("back", [(x * 1.06, 0, 0.19), (x, 0.44, 0.175), (x * 0.97, 0.75, 0.19), (x * 0.95, 1.02, 0.225)], 0.0165, M.wood, 2, True))
        P.append(tube("side", [(x * 1.04, 0.17, -0.18), (x * 1.04, 0.17, 0.185)], 0.0095, M.wood, 1))
        P.append(bbox("apron_s", (0.016, 0.045, 0.33), (x, 0.408, 0), M.wood, 0.004, 1))
    P.append(bbox("apron_f", (0.38, 0.05, 0.016), (0, 0.405, -0.178), M.wood, 0.004, 1))
    P.append(bbox("tread", (0.4, 0.028, 0.03), (0, 0.11, -0.183), M.wood, 0.005, 1))
    P.append(tube("rail_b", [(-0.205, 0.21, 0.186), (0.205, 0.21, 0.186)], 0.0095, M.wood, 1))
    P.append(tube("crest", [(-0.285, 1.032, 0.2), (-0.2, 1.018, 0.222), (-0.1, 1.034, 0.236), (0, 1.042, 0.24), (0.1, 1.034, 0.236), (0.2, 1.018, 0.222), (0.285, 1.032, 0.2)], 0.0185, M.wood, 3, True))
    n, v, f = 12, [], []
    for i in range(n + 1):
        k = i / n
        y, z = 0.46 + 0.57 * k, 0.178 + 0.06 * k * k - 0.028 * math.sin(k * math.pi)
        w = 0.074 + 0.012 * math.cos(k * math.tau)
        v += [(-w, y, z - 0.005), (w, y, z - 0.005), (w, y, z + 0.005), (-w, y, z + 0.005)]
    for i in range(n):
        b = i * 4
        f += [(b + j, b + (j + 1) % 4, b + 4 + (j + 1) % 4, b + 4 + j) for j in range(4)]
    sp = kit.mesh("splat", v, f, M.wood)
    room.fix_normals(sp)
    P.append(sp)
    return P


def chairs(M):
    P = []
    for a in SEATS:
        C = chair(M)
        r, turn = (MINE_R, 0.0) if a == 0 else (CHAIR_R, math.radians(rnd.uniform(-5, 5)))
        if a == 0:                                  # a brass plate on a red cord: the game writes your name on it
            C.append(bbox("plate", (0.4, 0.125, 0.006), (0, 0.9, 0.262), M.brass, 0.002, 2))
            for s in (-1, 1):
                C.append(tube("cord", [(s * 0.17, 0.955, 0.264), (s * 0.15, 1.05, 0.258), (s * 0.15, 1.062, 0.236)], 0.003, M.cord, 1))
        x, z = polar(a, r)
        P.append(room.group(C, f"chair{a}", (x, -0.02, z), math.radians(a) + turn))
    return P


# ------------------------------------------------------------------ over and round the table

def frame(K, M):
    """Two poles and a beam with the family's lanterns, and couplets on the stage."""
    P = kit.Parts()
    x, z = AT
    for s in (-1, 1):
        P.detail.append(cylinder("pole", 0.05, 3.2, (x + s * 2.75, 1.58, z), K.brown, verts=18, r2=0.042))
        P.detail.append(lathe("pole_snow", [(0, 0.05), (0.03, 0.045), (0.048, 0.015), (0.046, 0)], (x + s * 2.75, 3.18, z), K.snow, 16))
        P.detail.append(lathe("pole_heap", [(0, 0.12), (0.07, 0.11), (0.2, 0.04), (0.36, -0.03)], (x + s * 2.75, 0, z), K.snow, 20))
        for k in range(5):
            P.detail.append(lathe("lash", [(0.052, -0.008), (0.058, 0), (0.052, 0.008)], (x + s * 2.75, 2.98 + k * 0.016, z), M.cord, 14))
    P.detail.append(tube("beam", [(x - 3.0, 3.06, z + 0.06), (x - 1.0, 3.035, z + 0.06), (x + 1.0, 3.03, z + 0.06), (x + 3.0, 3.06, z + 0.06)], 0.036, K.brown, 3, True))
    P.detail.append(tube("beam_snow", [(x - 2.95, 3.092, z + 0.06), (x - 1.0, 3.066, z + 0.06), (x + 1.0, 3.061, z + 0.06), (x + 2.95, 3.092, z + 0.06)], 0.024, K.snow, 2, True))
    silk = props.lantern_silk_material(K, "feast_silk")
    for k, (dx, r, h, w) in enumerate(((-1.0, 0.23, 0.48, 55.0), (1.0, 0.23, 0.48, 55.0), (-2.2, 0.15, 0.33, 14.0), (2.2, 0.15, 0.33, 14.0))):
        hook = (x + dx, 2.78 if r > 0.2 else 2.86, z + 0.06)
        P += kit.hanging_lantern(K, f"feast_lantern{k}", hook, silk, r=r, h=h, watts=w, color=(1.0, 0.52, 0.24))
        P.detail.append(tube("hang", [(hook[0], hook[1] - 0.02, hook[2]), (hook[0], 3.04, hook[2])], 0.005, M.cord, 1))
    s = room5.STAGE
    for side, text in ((1.6, "和順滿門添百福"), (-1.6, "平安二字値千金")):
        P.detail.append(props.couplet(K, f"couplet{side}", text, (side, s["y"] + 1.95, s["z1"] - 0.045), cell=0.33, w=0.36))
    return P


def stand_ins(K):
    """The clock is the game's own model; here is only its shadow. The family is made of light and throws none."""
    x, z = polar(161, 0.95)
    box("st_clock", (0.26, 0.4, 0.12), (x, TOP + 0.2, z), K.brown)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=256)
    ap.add_argument("--px", type=int, default=4096)
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out = os.path.join(os.path.abspath(a.out), "feast")
    geo.reset()
    atmos.reset()
    K = kit.setup(out, "feast")
    M = room.Mats()
    M.red = material("fs_lacquer", (0.105, 0.009, 0.007), rough=0.2, gloss=0.16)
    M.wood = K.brown
    M.gold = material("fs_gold", (0.5, 0.33, 0.1), gloss=0.3, shine=0.5)
    M.brass = material("fs_brass", (0.46, 0.3, 0.1), gloss=0.3, shine=0.5)
    M.china = material("fs_china", (0.60, 0.63, 0.64), rough=0.15, gloss=0.12)
    M.cobalt = material("fs_cobalt", (0.02, 0.05, 0.24), gloss=0.15)
    M.dough = material("fs_dough", (0.72, 0.60, 0.41), gloss=0.3)
    M.dark = material("fs_stick", (0.06, 0.02, 0.012), gloss=0.35)
    M.wine = material("fs_wine", (0.5, 0.36, 0.16), gloss=0.05)
    M.vinegar = material("fs_vinegar", (0.03, 0.012, 0.006), gloss=0.05)
    M.sauce = material("fs_sauce", (0.09, 0.025, 0.008), gloss=0.1)
    M.pork = material("fs_pork", (0.2, 0.05, 0.016), gloss=0.16)
    M.fat = material("fs_fat", (0.42, 0.17, 0.06), gloss=0.14)
    M.green = material("fs_green", (0.1, 0.28, 0.04), gloss=0.4)
    M.date = material("fs_date", (0.16, 0.014, 0.01), gloss=0.25)
    M.nut = material("fs_nut", (0.36, 0.1, 0.045), gloss=0.5)
    M.silk = material("fs_cushion", (0.17, 0.02, 0.02), gloss=0.7)
    M.cord = K.cord

    P = kit.Parts()
    g, gh = ground(K)
    P.static += g
    P += room5.walls(K)
    P += room5.stage(K)
    P += room5.lanterns(K, gh)
    P += room5.backdrop(K)
    P += props.water_vat(K, "vat", -6.0, -8.9)
    P.detail.append(kit.bare_tree(K, "yard_tree", (-5.8, 0.0, 3.6), height=6.5, seed=37))
    P += frame(K, M)
    P += props.brazier(K, "brazier", -2.75, 0.75, r=0.26, watts=7.0)
    for k, s in enumerate((-1, 1)):
        P += props.candlestick(K, f"candle{k}", f"c{k}", AT[0] + s * 0.25, TOP, AT[1] - s * 0.07, h=0.24, watts=2.6)
    x, z = polar(199, STAND_R)                      # Felix stands on a stool to see over the table
    P.detail.append(bbox("stool", (0.46, 0.035, 0.34), (x, 0.1, z), K.brown, 0.008, 2, math.radians(199)))
    for s in (-1, 1):
        P.detail.append(bbox("stool_leg", (0.03, 0.1, 0.28), (x + s * 0.17, 0.04, z + s * 0.055), K.brown, 0.004, 1, math.radians(199)))
    T1 = table(M) + food(M)
    for b in SEATS:
        if b != 161:
            T1 += place(M, b)
    for o in T1:                                    # rounded things keep their own texture scale
        if not o.data.uv_layers:
            geo.world_uvs(o, 1.0)
    P.detail += T1 + chairs(M)
    stand_ins(K)
    silk = bpy.data.materials["feast_silk"]
    for o in P.unbaked:                             # every lantern in the court wears the family's silk
        if o.name.startswith("lantern_l"):
            o.data.materials.clear()
            o.data.materials.append(silk)
    K.letters.finish(K.tex_dir)
    for o in [o for o in bpy.data.objects if o.name.startswith("_model_")]:
        bpy.data.objects.remove(o)
    for m in bpy.data.materials:                    # gloss: the roughness the game uses
        n = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.node_tree else None
        if n and "gloss" not in m:
            m["gloss"] = round(float(n.inputs["Roughness"].default_value), 3)
    glow = [o for o in P.unbaked if o.name.startswith("glow_")]
    for o in glow:                                  # the light on the snow is in the bake
        P.unbaked.remove(o)
        bpy.data.objects.remove(o)
    kit.world(color=(0.05, 0.066, 0.115), strength=1.0)
    kit.moon((-0.45, -0.6, -0.66), strength=0.75)
    atmos.configure(bounds=(room5.X0, room5.X1, room5.ZB, room5.ZF), grime=0.7, ao=(0.5, 0.45), bounces=6, cam=(0.25, 1.62, 2.2))
    parts = bake5.finish(P.static, P.detail, P.dynamic, P.unbaked, out, "feast", px=a.px, samples=a.samples, detail_px=a.px)
    keep = set(parts) | set(P.unbaked)
    bpy.context.view_layer.update()
    for o in keep:
        w = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = w
    for o in [o for o in bpy.data.objects if o not in keep]:
        bpy.data.objects.remove(o)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "feast.blend"), compress=True)
    LB.export(os.path.join(out, "feast.glb"), os.path.join(out, "feast.stats.json"))


if __name__ == "__main__":
    main()

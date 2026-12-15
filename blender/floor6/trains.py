# trains.py  -  the two trains of Floor 6's platform (used by station.py).
#   ghost_train(): eight small dark carriages on the second track, numbered 1..8. The game lights them one by one.
#   last_train():  the real one, 1936: a steam engine, its tender and two carriages, the door open where the father steps out.
# Game axes, metres. The platform's top is y 0, the rails' top RAIL. A train stands along z, its engine towards +z.
import math
import random

import bmesh
import bpy

from lib import geo
from lib.geo import T, bbox, box, cylinder, lathe

RAIL = -0.95
rnd = random.Random(1936)


class Mats:
    pass


def poly(name, v, f, mat, smooth=False):
    """A mesh from game points; the normals are made to look outwards."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([T(*p) for p in v], [], f)
    me.materials.append(mat)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(40))
    return geo.link(bpy.data.objects.new(name, me))


def tube(name, pts, r, mat, n=10, smooth=True):
    """A rail, a pipe or a rod through game points."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = max(0, n // 4 - 1)
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for q, p in zip(sp.points, pts):
        q.co = (*T(*p), 1)
    ob = geo.link(bpy.data.objects.new(name + "_c", cu))
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    me.materials.clear()
    me.materials.append(mat)
    for f in me.polygons:
        f.material_index = 0
        f.use_smooth = smooth
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    return geo.link(bpy.data.objects.new(name, me))


def arch(x0, x1, y, rise, n=18, power=2.3):
    """The outline of a carriage roof from x0 to x1."""
    c, w = (x0 + x1) / 2, (x1 - x0) / 2
    return [(c - w * math.cos(math.pi * i / n), y + rise * max(0.0, 1 - abs(math.cos(math.pi * i / n)) ** power) ** (1 / power)) for i in range(n + 1)]


def roof(name, x0, x1, y, rise, z0, z1, mat, t=0.04):
    """A curved roof with a thickness, along z."""
    a, b = arch(x0, x1, y, rise), arch(x0 + t, x1 - t, y - t * 0.4, rise - t)
    n = len(a)
    v = [(x, yy, z) for z in (z0, z1) for x, yy in a + b]
    m = 2 * n
    f = []
    for i in range(n - 1):
        f += [(i, i + 1, m + i + 1, m + i), (n + i, n + i + 1, m + n + i + 1, m + n + i)]
        f += [(i, i + 1, n + i + 1, n + i), (m + i, m + i + 1, m + n + i + 1, m + n + i)]
    f += [(0, n, m + n, m), (n - 1, 2 * n - 1, m + 2 * n - 1, m + n - 1)]
    return poly(name, v, f, mat, True)


def gable(name, x0, x1, y0, y, rise, z, t, mat):
    """The end wall of a carriage, up under the roof."""
    out = [(x0, y0), (x1, y0)] + arch(x0, x1, y, rise)[::-1]
    n = len(out)
    return poly(name, [(a, b, z - t / 2) for a, b in out] + [(a, b, z + t / 2) for a, b in out],
                [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat)


def side(name, x, t, z0, z1, y0, y1, holes, mat):
    """A long wall facing x with window holes [(z0, z1, y0, y1)]."""
    out, zs = [], sorted({z0, z1, *[h[0] for h in holes], *[h[1] for h in holes]})
    for a, b in zip(zs, zs[1:]):
        cut = sorted([h for h in holes if h[0] < (a + b) / 2 < h[1]], key=lambda h: h[2])
        lo = y0
        for h in cut + [(0, 0, y1, y1)]:
            if h[2] - lo > 1e-3:
                out.append(box(name, (t, h[2] - lo, b - a), (x, (lo + h[2]) / 2, (a + b) / 2), mat))
            lo = h[3]
    return out


def frame(name, x, out, h, mat, w=0.035, d=0.03):
    """A raised frame round a window hole; out = -1 or 1, the side it stands out to."""
    a, b, lo, hi = h
    X = x + out * d / 2
    return [bbox(name, (d, w, b - a + 2 * w), (X, lo - w / 2, (a + b) / 2), mat, 0.006, 1), bbox(name, (d, w, b - a + 2 * w), (X, hi + w / 2, (a + b) / 2), mat, 0.006, 1),
            bbox(name, (d, hi - lo, w), (X, (lo + hi) / 2, a - w / 2), mat, 0.006, 1), bbox(name, (d, hi - lo, w), (X, (lo + hi) / 2, b + w / 2), mat, 0.006, 1)]


def rivets(name, pts, r, mat, axis="x", out=-1):
    """Rows of round heads, one mesh."""
    v, f = [], []
    for p in pts:
        b = len(v)
        for k in range(6):
            a = k * math.tau / 6
            q = (0, math.cos(a) * r, math.sin(a) * r) if axis == "x" else (math.cos(a) * r, math.sin(a) * r, 0)
            v.append((p[0] + q[0], p[1] + q[1], p[2] + q[2]))
        v.append((p[0] + (out * r * 0.6 if axis == "x" else 0), p[1], p[2] + (out * r * 0.6 if axis == "z" else 0)))
        f += [(b + k, b + (k + 1) % 6, b + 6) for k in range(6)]
    return poly(name, v, f, mat) if v else None


def wheel(name, x, y, z, r, M, spokes=9, w=0.11, mat=None):
    """A spoked wheel standing across x."""
    P = [lathe(name, [(r - 0.09, -w / 2), (r, -w / 2), (r, w / 2 - 0.02), (r + 0.028, w / 2 - 0.015), (r + 0.028, w / 2), (r - 0.09, w / 2), (r - 0.09, -w / 2)], (x, y, z), M.steel, 32, axis="x"),
         cylinder(name + "_hub", r * 0.2, w * 1.3, (x, y, z), mat or M.iron, axis="x", verts=16)]
    for k in range(spokes):
        a = k * math.tau / spokes
        s = box(name + "_s", (w * 0.4, r - 0.12, 0.045), (x, y + math.cos(a) * r * 0.52, z + math.sin(a) * r * 0.52), mat or M.iron)
        s.rotation_euler.x = a
        P.append(s)
    return P


# ------------------------------------------------------------------ the dark train, carriages 1 to 8

GX, GW = 6.75, 2.6                                  # the middle of the second track, the width of a carriage
PITCH, LEN = 3.0, 2.82
FIRST = -0.7


def ghost_car(M, K, i):
    """Returns (outside, inside, lamps). Windows look at the platform (-x)."""
    z = FIRST - i * PITCH
    x0, x1, z0, z1 = GX - GW / 2, GX + GW / 2, z - LEN / 2, z + LEN / 2
    y0, y1 = 0.06, 2.42
    P, inside = [], []
    wins = [(z + d - 0.31, z + d + 0.31, 1.2, 1.98) for d in (-0.88, 0.0, 0.88)]
    P += side("gc_side", x0 + 0.03, 0.06, z0, z1, y0, y1, wins, M.green)
    P += side("gc_far", x1 - 0.03, 0.06, z0, z1, y0, y1, [], M.green)
    for e in (z0 + 0.03, z1 - 0.03):
        P.append(gable("gc_end", x0, x1, y0, y1, 0.48, e, 0.06, M.green))
    P.append(roof("gc_roof", x0 - 0.07, x1 + 0.07, y1, 0.52, z0 - 0.05, z1 + 0.05, M.roof))
    P.append(bbox("gc_gutter", (0.05, 0.05, LEN + 0.12), (x0 - 0.05, y1 + 0.005, z), M.trim, 0.012, 1))
    for y, h in ((1.06, 0.045), (2.12, 0.045)):
        P.append(bbox("gc_line", (0.014, h, LEN - 0.04), (x0 - 0.005, y, z), M.gold, 0.004, 1))
    P.append(bbox("gc_sill", (0.05, 0.06, LEN), (x0 - 0.01, y0 + 0.03, z), M.trim, 0.01, 1))
    for h in wins:
        P += frame("gc_frame", x0, -1, h, M.wood)
        P.append(box("gc_bar", (0.02, 0.022, h[1] - h[0]), (x0 + 0.01, 1.69, (h[0] + h[1]) / 2), M.wood))
    for d in (-1.33, -0.44, 0.44, 1.33):            # upright strips with their rivets
        P.append(box("gc_strip", (0.012, y1 - y0, 0.05), (x0 - 0.004, (y0 + y1) / 2, z + d), M.green))
    P.append(rivets("gc_riv", [(x0 - 0.011, y0 + 0.12 + k * 0.105, z + d) for d in (-1.33, -0.44, 0.44, 1.33) for k in range(22) if abs(y0 + 0.12 + k * 0.105 - 1.06) > 0.04 and abs(y0 + 0.12 + k * 0.105 - 2.12) > 0.04], 0.009, M.green))
    P.append(bbox("gc_plate", (0.02, 0.42, 0.56), (x0 - 0.012, 0.64, z), M.trim, 0.006, 1))
    P.append(K.letters.face(f"gc_no{i}", 0.5, 0.36, (x0 - 0.0235, 0.64, z), [M.Line(str(i + 1), M.font, 0.3, 0, -0.005)], bg=(0.8, 0.78, 0.7), ink=(0.05, 0.05, 0.06), grime=0.35, rot_y=-math.pi / 2))
    for k in (-0.6, 0.6):                           # ventilators on the roof
        P.append(lathe("gc_vent", [(0.06, 0), (0.06, 0.1), (0.11, 0.11), (0.11, 0.15), (0.0, 0.19)], (GX - 0.15, y1 + 0.5, z + k), M.roof, 14))
    # under it: frame, springs, two axles, the step
    P.append(box("gc_frame_u", (0.1, 0.2, LEN), (x0 + 0.25, y0 - 0.1, z), M.iron))
    P.append(box("gc_floor_u", (GW - 0.2, 0.06, LEN), (GX, y0 + 0.02, z), M.iron))
    for s in (-0.85, 0.85):
        for X in (GX - 0.7175, GX + 0.7175):
            P += wheel("gc_wheel", X, RAIL + 0.43, z + s, 0.43, M, 8)
        P.append(cylinder("gc_axle", 0.06, 1.5, (GX, RAIL + 0.43, z + s), M.iron, axis="x", verts=10))
        P.append(bbox("gc_box", (0.16, 0.22, 0.2), (x0 + 0.36, RAIL + 0.45, z + s), M.iron, 0.02, 1))
        for k in range(4):
            P.append(box("gc_leaf", (0.07, 0.018, 0.72 - k * 0.14), (x0 + 0.34, RAIL + 0.62 + k * 0.02, z + s), M.iron))
    P.append(bbox("gc_step", (0.22, 0.035, LEN - 0.5), (x0 - 0.02, -0.32, z), M.wood_old, 0.008, 1))
    for s in (-1, 1):
        P.append(box("gc_hang", (0.02, 0.36, 0.05), (x0 + 0.05, -0.15, z + s * 0.9), M.iron))
        P.append(cylinder("gc_buf", 0.1, (PITCH - LEN) / 2 + 0.02, (GX + 0.85 * s, -0.1, z0 - (PITCH - LEN) / 4), M.iron, axis="z", verts=12))
        P.append(tube("gc_rail", [(x0 - 0.02, 0.75, z + s * 1.375), (x0 - 0.06, 0.78, z + s * 1.375), (x0 - 0.06, 1.5, z + s * 1.375), (x0 - 0.02, 1.53, z + s * 1.375)], 0.011, M.brass, 6))
    # inside: a narrow warm room. It is baked apart, with its own lamps
    X = x0 + 1.55
    inside.append(box("in_back", (0.03, y1 - y0, LEN - 0.14), (X, (y0 + y1) / 2, z), M.cream))
    inside.append(box("in_rail", (0.03, 0.05, LEN - 0.14), (X - 0.02, 1.12, z), M.wood_in))
    inside.append(box("in_top", (1.5, 0.03, LEN - 0.14), (x0 + 0.8, 2.38, z), M.cream))
    inside.append(box("in_floor", (1.5, 0.03, LEN - 0.14), (x0 + 0.8, 0.14, z), M.wood_in))
    for e in (z0 + 0.075, z1 - 0.075):
        inside.append(box("in_end", (1.5, y1 - y0, 0.02), (x0 + 0.8, (y0 + y1) / 2, e), M.cream))
    for d in (-0.44, 0.44):                         # seat backs between the windows, a rack with things on it
        inside.append(bbox("in_seat", (1.05, 0.95, 0.09), (x0 + 0.95, 0.75, z + d), M.seat, 0.03, 2))
    for k in range(3):
        inside.append(tube("in_rack", [(X - 0.06 - k * 0.13, 1.98, z0 + 0.1), (X - 0.06 - k * 0.13, 1.98, z1 - 0.1)], 0.009, M.brass, 6))
    for k in range(4):
        w, hh = rnd.uniform(0.3, 0.5), rnd.uniform(0.14, 0.24)
        inside.append(bbox("in_case", (0.28, hh, w), (X - 0.2, 2.0 + hh / 2, z - 1.0 + k * 0.66), (M.leather, M.cloth, M.leather, M.seat)[(k + i) % 4], 0.03, 2))
    lamps = [(x0 + 0.85, 2.2, z - 0.7), (x0 + 0.85, 2.2, z + 0.7)]
    return P, inside, lamps


def tender_end(M):
    """What stands before carriage 1: the back of a tender, dark."""
    z = FIRST + LEN / 2 + 0.2
    return [bbox("gt_tank", (GW - 0.1, 1.9, 2.6), (GX, 0.95, z + 1.3), M.black, 0.04, 2), bbox("gt_sill", (GW, 0.2, 2.7), (GX, -0.08, z + 1.3), M.iron, 0.02, 1)]


# ------------------------------------------------------------------ the last train

CX, HALF = 3.75, 1.32                               # the near track; half the width
DOOR = -3.4                                         # where the father steps out
A0, A1 = -17.0, -2.75                               # the first carriage, its two ends
B0, B1 = -31.6, -17.35                              # the second


def carriage(M, K, z0, z1, door=None, seats=True):
    """A passenger carriage, dark green, the platform at -x. Returns (parts, lamps)."""
    x0, x1, z, L = CX - HALF, CX + HALF, (z0 + z1) / 2, z1 - z0
    y0, y1 = 0.05, 2.72
    P, lamps = [], []
    start = z1 - 2.35 if door is not None else z1 - 1.2
    wins = []
    while start - 0.95 > z0 + 0.5:
        wins.append((start - 0.92, start, 1.12, 2.04))
        start -= 1.38
    holes = list(wins)
    if door is not None:
        holes.append((door - 0.42, door + 0.42, 0.12, 2.12))
    P += side("lc_side", x0 + 0.04, 0.08, z0, z1, y0, y1, holes, M.green)
    P += side("lc_far", x1 - 0.04, 0.08, z0, z1, y0, y1, [], M.green)
    P += [gable("lc_end", x0, x1, y0, y1, 0.52, z0 + 0.04, 0.08, M.green), gable("lc_end", x0, x1, y0, y1, 0.52, z1 - 0.04, 0.08, M.green)]
    P.append(roof("lc_roof", x0 - 0.08, x1 + 0.08, y1, 0.58, z0 - 0.06, z1 + 0.06, M.roof))
    P.append(bbox("lc_gutter", (0.06, 0.06, L + 0.1), (x0 - 0.06, y1, z), M.trim, 0.015, 2))
    segs = [(z0 + 0.02, z1 - 0.02)] if door is None else [(z0 + 0.02, door - 0.47), (door + 0.47, z1 - 0.02)]
    for a, b in segs:
        for y, h in ((0.98, 0.06), (2.2, 0.05)):
            P.append(bbox("lc_line", (0.016, h, b - a), (x0 - 0.006, y, (a + b) / 2), M.gold, 0.005, 1))
        P.append(bbox("lc_belt", (0.03, 0.05, b - a), (x0 - 0.01, 1.05, (a + b) / 2), M.green, 0.012, 2))
    P.append(bbox("lc_sill", (0.07, 0.1, L), (x0 - 0.01, 0.05, z), M.trim, 0.015, 1))
    for h in wins:
        P += frame("lc_frame", x0, -1, h, M.wood, 0.045, 0.035)
        c = (h[0] + h[1]) / 2
        P.append(box("lc_bar", (0.03, 0.03, 0.92), (x0 + 0.02, 1.62, c), M.wood))
        P.append(bbox("lc_catch", (0.02, 0.03, 0.05), (x0 - 0.02, 1.645, c), M.brass, 0.006, 1))
        for s in (-1, 1):                           # curtains, tied back
            n, v, f = 12, [], []
            for j in range(9):
                yy = 2.02 - j * 0.11
                wide = 0.17 + 0.1 * (j / 8 - 0.62) ** 2 * 4 if j > 2 else 0.26 - 0.02 * j
                for k in range(n + 1):
                    v.append((x0 + 0.12 + 0.016 * math.sin(k * 2.1), yy, c + s * (0.455 - wide * k / n)))
            for j in range(8):
                f += [(j * (n + 1) + k, j * (n + 1) + k + 1, (j + 1) * (n + 1) + k + 1, (j + 1) * (n + 1) + k) for k in range(n)]
            P.append(poly("lc_curtain", v, f, M.curtain, True))
    strips = sorted({round(h[0] - 0.23, 2) for h in wins})
    P.append(rivets("lc_riv", [(x0 - 0.001, 0.2 + k * 0.085, q) for q in strips if door is None or abs(q - door) > 0.55 for k in range(9)] +
                    [(x0 - 0.001, 2.4, z0 + 0.1 + k * 0.12) for k in range(int(L / 0.12))], 0.0085, M.green))
    # inside
    X = x1 - 0.1
    P += [box("li_back", (0.03, 1.05, L - 0.2), (X, 0.58, z), M.panel), box("li_wall2", (0.03, y1 - 1.1, L - 0.2), (X, (1.1 + y1) / 2, z), M.cream), box("li_top", (2 * HALF - 0.2, 0.03, L - 0.2), (CX, y1 - 0.05, z), M.cream),
          box("li_floor", (2 * HALF - 0.16, 0.04, L - 0.2), (CX, 0.1, z), M.wood_in), box("li_dado", (0.04, 0.05, L - 0.2), (X - 0.02, 1.1, z), M.wood_in)]
    if seats:
        for h in wins:
            c = h[0] - 0.23
            for X0 in (x0 + 0.62, x1 - 0.72):
                P.append(bbox("li_seat", (0.95, 0.1, 0.8), (X0, 0.52, c), M.seat, 0.04, 2))
                P.append(bbox("li_back2", (0.95, 0.85, 0.09), (X0, 0.95, c), M.seat, 0.04, 2))
                P.append(bbox("li_top2", (1.0, 0.05, 0.12), (X0, 1.39, c), M.wood_in, 0.015, 2))
        for k in range(4):
            P.append(tube("li_rack", [(X - 0.08 - k * 0.11, 2.14, z0 + 0.2), (X - 0.08 - k * 0.11, 2.14, z1 - 2.2)], 0.011, M.brass, 6))
        q = z0 + 0.6
        while q < z1 - 2.6:
            w, hh = rnd.uniform(0.4, 0.75), rnd.uniform(0.18, 0.3)
            P.append(bbox("li_case", (0.36, hh, w), (X - 0.25, 2.155 + hh / 2, q + w / 2), rnd.choice((M.leather, M.cloth, M.leather, M.seat)), 0.04, 2))
            q += w + rnd.uniform(0.1, 0.9)
    for k in range(max(2, int(L / 2.8))):
        q = z1 - 1.0 - k * 2.8
        P.append(lathe("li_rose", [(0.0, 0.06), (0.07, 0.06), (0.06, 0.02), (0.025, 0.0), (0.02, -0.04), (0.06, -0.05), (0.06, -0.06)], (CX - 0.2, y1 - 0.12, q), M.brass, 16))
        P.append(lathe("li_globe", [(0.045, 0.0), (0.085, -0.05), (0.08, -0.11), (0.04, -0.15), (0, -0.155)], (CX - 0.2, y1 - 0.18, q), M.globe, 16))
        lamps.append((CX - 0.2, y1 - 0.45, q))
    if door is not None:
        a, b = door - 0.42, door + 0.42
        P += frame("lc_dframe", x0, -1, (a, b, 0.12, 2.12), M.trim, 0.05, 0.04)
        P.append(box("li_wall", (1.9, y1 - 0.1, 0.05), (CX + 0.3, y1 / 2, a - 0.28), M.panel))    # the vestibule's inner wall
        leaf = [bbox("lc_leaf", (0.82, 1.98, 0.045), (x0 + 0.5, 1.11, b + 0.05), M.green, 0.01, 1), bbox("lc_leafglass", (0.44, 0.62, 0.05), (x0 + 0.5, 1.62, b + 0.05), M.cream, 0.01, 1)]
        P += leaf + [cylinder("lc_knob", 0.03, 0.12, (x0 + 0.84, 1.05, b + 0.05), M.brass, axis="z", verts=14)]
        P.append(bbox("lc_bridge", (0.42, 0.03, 0.84), (x0 - 0.17, 0.045, door), M.tread, 0.008, 1))
        for k in range(7):
            P.append(box("lc_tread", (0.012, 0.008, 0.78), (x0 - 0.34 + k * 0.055, 0.063, door), M.brass))
        for s in (-1, 1):
            q = door + s * 0.53
            P.append(tube("lc_grab", [(x0 - 0.01, 0.82, q), (x0 - 0.07, 0.86, q), (x0 - 0.07, 1.72, q), (x0 - 0.01, 1.76, q)], 0.016, M.brass, 10))
        P.append(K.letters.face(f"lc_no{z0}", 0.34, 0.2, (x0 - 0.006, 1.62, door - 0.86), [M.Line("1", M.font, 0.15, 0, 0)], bg=(0.78, 0.74, 0.62), ink=(0.07, 0.06, 0.05), grime=0.25, rot_y=-math.pi / 2))
    mid = (wins[0][0] + wins[min(3, len(wins) - 1)][0]) / 2
    P.append(bbox("lc_board", (0.02, 0.26, 2.0), (x0 - 0.012, 2.44, mid), M.trim, 0.006, 1))
    P.append(K.letters.face(f"lc_route{z0}", 1.94, 0.21, (x0 - 0.0235, 2.44, mid), [M.Line("郑 州  —  巩 县", M.zh, 0.14, 0, 0)], bg=(0.79, 0.76, 0.66), ink=(0.35, 0.03, 0.025), grime=0.25, rot_y=-math.pi / 2))
    k, q = 0, z0 + 1.0
    while q < z1 - 0.5:
        P.append(lathe("lc_vent", [(0.08, 0), (0.08, 0.12), (0.15, 0.13), (0.15, 0.18), (0, 0.23)], (CX, y1 + 0.56, q), M.roof, 16))
        q += 1.9
    # under it
    P.append(box("lc_under", (2 * HALF - 0.3, 0.35, L - 0.2), (CX, -0.14, z), M.iron))
    for q in (z0 + 2.0, z1 - 2.0):
        P.append(bbox("lc_bogie", (2.2, 0.4, 2.3), (CX, RAIL + 0.45, q), M.iron, 0.05, 1))
        for s in (-0.75, 0.75):
            P += wheel("lc_wheel", CX - 0.7175, RAIL + 0.45, q + s, 0.45, M, 9)
    for e, o in ((z0, -1), (z1, 1)):                # the soft passage between carriages
        for k in range(3):
            P.append(bbox("lc_bellow", (1.2, 2.1, 0.05), (CX, 1.15, e + o * (0.04 + k * 0.06)), M.rubber, 0.02, 1))
    return P, lamps


def engine(M, K):
    """A steam engine of the 1930s and its tender, black and red, its nose at z = NOSE."""
    P = []
    t0, t1 = A1 + 0.35, A1 + 4.35                   # tender
    P += [bbox("te_tank", (2.5, 1.75, t1 - t0), (CX, 0.9, (t0 + t1) / 2), M.black, 0.05, 2), bbox("te_rim", (2.56, 0.06, t1 - t0 + 0.06), (CX, 1.8, (t0 + t1) / 2), M.black, 0.02, 2),
          bbox("te_line", (2.53, 0.035, t1 - t0 - 0.2), (CX, 1.5, (t0 + t1) / 2), M.red, 0.005, 1), bbox("te_frame", (2.45, 0.28, t1 - t0 + 0.2), (CX, -0.1, (t0 + t1) / 2), M.red, 0.02, 1)]
    P.append(rivets("te_riv", [(CX - 1.252, y, t0 + 0.1 + k * 0.11) for y in (0.12, 0.85, 1.68) for k in range(int((t1 - t0) / 0.11))], 0.011, M.black))
    for k in range(120):
        r = rnd.uniform(0.09, 0.2)
        x, q = CX + rnd.uniform(-1.05, 1.05), rnd.uniform(t0 + 0.3, t1 - 0.3)
        c = bbox("te_coal", (r, r * 0.8, r * 1.1), (x, 1.78 + 0.35 * (1 - abs(x - CX) / 1.2) + rnd.uniform(0, 0.08), q), M.coal, 0.02, 1, rnd.uniform(0, 3))
        c.rotation_euler.x = rnd.uniform(-0.6, 0.6)
        P.append(c)
    c0, c1 = t1 + 0.12, t1 + 2.0                    # cab
    P += side("cab_side", CX - 1.3, 0.05, c0, c1, 0.05, 2.5, [(c0 + 0.35, c0 + 0.95, 1.25, 1.95), (c0 + 1.1, c0 + 1.6, 1.25, 1.95)], M.black)
    P += side("cab_far", CX + 1.3, 0.05, c0, c1, 0.05, 2.5, [], M.black)
    P += [box("cab_front", (2.6, 2.4, 0.05), (CX, 1.25, c1), M.black), roof("cab_roof", CX - 1.42, CX + 1.42, 2.48, 0.42, c0 - 0.35, c1 + 0.1, M.black)]
    for h in ((c0 + 0.35, c0 + 0.95, 1.25, 1.95), (c0 + 1.1, c0 + 1.6, 1.25, 1.95)):
        P += frame("cab_frame", CX - 1.325, -1, h, M.brass, 0.03, 0.025)
    P.append(bbox("cab_plate", (0.02, 0.28, 0.9), (CX - 1.335, 0.82, c0 + 1.0), M.brass, 0.01, 1))
    P.append(K.letters.face("cab_no", 0.82, 0.21, (CX - 1.3465, 0.82, c0 + 1.0), [M.Line("1221", M.font, 0.19, 0, 0)], bg=(0.3, 0.02, 0.02), ink=(0.85, 0.65, 0.25), grime=0.2, rot_y=-math.pi / 2))
    y = 1.42                                        # boiler
    b0, b1, s1 = c1, c1 + 4.9, c1 + 6.4
    P += [cylinder("boiler", 0.8, b1 - b0, (CX, y, (b0 + b1) / 2), M.black, axis="z", verts=48), cylinder("smokebox", 0.84, s1 - b1, (CX, y, (b1 + s1) / 2), M.soot, axis="z", verts=48)]
    for k in range(6):
        P.append(lathe("band", [(0.8, -0.03), (0.815, -0.03), (0.815, 0.03), (0.8, 0.03)], (CX, y, b0 + 0.3 + k * 0.88), M.brass if k in (0, 5) else M.black, 48, axis="z"))
    # its face: the ring, the round door, hinges, the wheel, the number and the star of rivets
    P.append(lathe("ring", [(0.6, 0.0), (0.84, 0.0), (0.865, 0.02), (0.865, 0.06), (0.84, 0.08), (0.62, 0.085), (0.6, 0.06)], (CX, y, s1 - 0.03), M.soot, 56, axis="z"))
    P.append(lathe("sdoor", [(0.63, 0.0), (0.63, 0.04), (0.6, 0.07), (0.45, 0.13), (0.25, 0.165), (0.0, 0.175)], (CX, y, s1 + 0.03), M.soot, 56, axis="z"))
    P.append(rivets("rr", [(CX + math.cos(k * math.tau / 40) * 0.735, y + math.sin(k * math.tau / 40) * 0.735, s1 + 0.053) for k in range(40)], 0.016, M.black, "z", 1))
    for s in (-0.27, 0.27):
        P.append(tube("hinge", [(CX - 0.66, y + s, s1 + 0.09), (CX - 0.45, y + s, s1 + 0.145), (CX - 0.1, y + s, s1 + 0.2), (CX + 0.35, y + s, s1 + 0.175)], 0.026, M.black, 8))
    P.append(lathe("handle", [(0.15, -0.013), (0.165, 0), (0.15, 0.013), (0.135, 0), (0.15, -0.013)], (CX, y, s1 + 0.27), M.steel, 28, axis="z"))
    for k in range(3):
        a = k * math.pi / 3
        P.append(tube("hspoke", [(CX - math.cos(a) * 0.15, y - math.sin(a) * 0.15, s1 + 0.27), (CX + math.cos(a) * 0.15, y + math.sin(a) * 0.15, s1 + 0.27)], 0.011, M.steel, 6))
    P.append(cylinder("hhub", 0.035, 0.16, (CX, y, s1 + 0.23), M.steel, axis="z", verts=14))
    P.append(bbox("no_plate", (0.72, 0.2, 0.025), (CX, y + 0.46, s1 + 0.18), M.red, 0.01, 1))
    P.append(K.letters.face("nose_no", 0.68, 0.17, (CX, y + 0.46, s1 + 0.1935), [M.Line("1221", M.font, 0.17, 0, 0)], bg=(0.36, 0.02, 0.015), ink=(0.9, 0.72, 0.32), grime=0.15))
    # chimney, domes, the big lamp
    P.append(lathe("chimney", [(0.3, 0.0), (0.24, 0.06), (0.2, 0.14), (0.19, 0.42), (0.24, 0.48), (0.25, 0.54), (0.2, 0.56), (0.17, 0.54), (0.17, 0.2)], (CX, y + 0.8, s1 - 0.55), M.soot, 32))
    for q, r in ((b0 + 1.5, 0.3), (b0 + 3.3, 0.27)):
        P.append(lathe("dome", [(r + 0.08, 0.0), (r + 0.02, 0.05), (r, 0.12), (r, 0.32), (r * 0.85, 0.46), (r * 0.5, 0.54), (0, 0.56)], (CX, y + 0.74, q), M.black, 32))
    P.append(lathe("lampcase", [(0.0, -0.3), (0.2, -0.28), (0.235, -0.2), (0.235, 0.04), (0.255, 0.05), (0.255, 0.085), (0.22, 0.085)], (CX, y + 1.02, s1 + 0.05), M.black, 36, axis="z"))
    P.append(bbox("lampfoot", (0.2, 0.2, 0.24), (CX, y + 0.78, s1 - 0.08), M.black, 0.02, 1))
    # running boards, deflectors, rails, pipes, the red beam with its buffers
    for s in (-1, 1):
        P.append(bbox("board", (0.5, 0.05, s1 - b0), (CX + s * 1.1, 0.55, (b0 + s1) / 2), M.black, 0.01, 1))
        P.append(bbox("board_e", (0.02, 0.1, s1 - b0), (CX + s * 1.355, 0.54, (b0 + s1) / 2), M.red, 0.005, 1))
        P.append(bbox("deflect", (0.03, 1.35, 1.5), (CX + s * 1.2, 1.35, s1 - 0.6), M.black, 0.01, 1))
        P.append(tube("hrail", [(CX + s * 0.86, y + 0.32, b0 + 0.1), (CX + s * 0.9, y + 0.32, s1 - 0.1)], 0.016, M.steel, 8))
        P.append(tube("pipe", [(CX + s * 0.9, 0.95, b0 + 0.2), (CX + s * 0.9, 0.95, s1 - 1.6), (CX + s * 0.85, 0.7, s1 - 1.3)], 0.04, M.brass, 10))
        P.append(bbox("cyl", (0.55, 0.62, 1.15), (CX + s * 1.05, -0.12, s1 - 0.75), M.black, 0.1, 3))
        P.append(cylinder("cylcap", 0.24, 0.06, (CX + s * 1.05, -0.12, s1 - 0.15), M.steel, axis="z", verts=24))
        P += [cylinder("buffer", 0.21, 0.06, (CX + s * 0.87, -0.12, s1 + 0.95), M.steel, axis="z", verts=28), cylinder("bufrod", 0.09, 0.35, (CX + s * 0.87, -0.12, s1 + 0.76), M.black, axis="z", verts=16)]
        P += [lathe("slamp", [(0.0, -0.14), (0.09, -0.13), (0.1, 0.0), (0.11, 0.02), (0.09, 0.02)], (CX + s * 0.95, 0.35, s1 + 0.6), M.black, 20, axis="z")]
        for k in range(3):
            P += wheel("drive", CX + s * 0.7175, RAIL + 0.68, b0 + 0.9 + k * 1.5, 0.68, M, 13, mat=M.red)
        P.append(tube("rod", [(CX + s * 0.86, RAIL + 0.5, b0 + 0.9), (CX + s * 0.86, RAIL + 0.5, b0 + 3.9)], 0.05, M.steel, 8))
        P.append(tube("rod2", [(CX + s * 0.93, RAIL + 0.5, b0 + 2.4), (CX + s * 0.97, -0.14, s1 - 1.4)], 0.045, M.steel, 8))
    P += [bbox("beam", (2.6, 0.42, 0.1), (CX, -0.12, s1 + 0.55), M.red, 0.02, 2), bbox("deck", (2.5, 0.05, 0.75), (CX, 0.12, s1 + 0.25), M.black, 0.01, 1),
          bbox("couple", (0.16, 0.24, 0.3), (CX, -0.15, s1 + 0.7), M.steel, 0.03, 2), bbox("lframe", (1.6, 0.5, s1 - b0 + 0.4), (CX, -0.2, (b0 + s1) / 2), M.black, 0.02, 1)]
    for k in range(9):                              # the fan of bars under the beam
        a = (k - 4) / 4
        P.append(tube("catcher", [(CX + a * 1.05, -0.34, s1 + 0.6), (CX + a * 0.75, RAIL + 0.12, s1 + 1.0 - abs(a) * 0.3)], 0.028, M.red, 6))
    P.append(tube("steps", [(CX - 0.55, 0.14, s1 + 0.3), (CX - 0.62, y - 0.55, s1 + 0.12)], 0.02, M.steel, 6))
    glow = [cylinder("glass_head", 0.215, 0.02, (CX, y + 1.02, s1 + 0.11), M.headlight, axis="z", verts=32)]
    for s in (-1, 1):
        glow.append(cylinder("glass_side", 0.085, 0.015, (CX + s * 0.95, 0.35, s1 + 0.612), M.headlight, axis="z", verts=20))
    return P, glow, s1 + 1.0, (CX, y + 1.02, s1 + 0.15)


def last_train(M, K):
    P, lamps = carriage(M, K, A0, A1, DOOR)
    Q, more = carriage(M, K, B0, B1)
    E, glow, nose, head = engine(M, K)
    print(f"NOSE {nose:.2f} HEAD {head}")
    return P + Q + E, glow, lamps, more

# props.py  -  the dressing that gives each tower room its own job (instead of one shared crate pile).
# Simple, low-poly shapes: they are seen from a few metres away in a dark room and baked into the lightmap.
# Every function returns a list of static objects (game coordinates: x right, y up, z towards the player).
import math
import random

import bmesh
import bpy
from mathutils import Vector

from tower import BRASS, IRON, OAK, CREAM, DARK, T, box, cylinder, link, material, sphere

ROPE = material("rope", color=(0.5, 0.4, 0.26), rough=0.95)
CANVAS = material("canvas", color=(0.42, 0.34, 0.22), rough=0.95)
CROCK = material("crock", color=(0.62, 0.55, 0.42), rough=0.45)
TIN = material("tin", color=(0.35, 0.36, 0.37), rough=0.4, metal=0.7)
PAPER = material("paper", color=(0.78, 0.72, 0.58), rough=0.9)
GREEN = material("painted_green", color=(0.2, 0.28, 0.22), rough=0.6)
BOOKS = [material(f"book_{k}", color=c, rough=0.7) for k, c in enumerate([(0.35, 0.08, 0.06), (0.1, 0.2, 0.12), (0.12, 0.13, 0.25), (0.3, 0.2, 0.1), (0.2, 0.12, 0.08)])]


def ring(name, major, minor, at, mat, facing="y", segs=(12, 5)):
    """A low-poly torus. facing y: lying flat; z: facing the player; x: facing sideways."""
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=segs[0], minor_segments=segs[1])
    ob = bpy.context.active_object
    ob.name = name
    ob.location = T(*at)
    if facing == "z":
        ob.rotation_euler.x = math.pi / 2
    elif facing == "x":
        ob.rotation_euler.y = math.pi / 2
    ob.data.materials.append(mat)
    return ob


def chain(name, top, length, turn_axis="z"):
    """A hanging chain of small links from `top` straight down."""
    out = []
    n = int(length / 0.03)                               # big links, few polygons: about 36 triangles each
    for j in range(n):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.016, minor_radius=0.0045, major_segments=6, minor_segments=3)
        ob = bpy.context.active_object
        ob.name = f"{name}_{j}"
        ob.location = T(top[0], top[1] - j * 0.03, top[2])
        ob.scale = (1, 1, 1.5)
        ob.rotation_euler = (math.pi / 2, 0, math.pi / 2 if j % 2 else 0)
        ob.data.materials.append(IRON)
        out.append(ob)
    return out


# ------------------------------------------------------------------ room 1: the bell room

def ladder(at, top_y, foot_out, width=0.42):
    """A wooden ladder leaning on the back wall: foot `foot_out` metres out from the wall at `at` (x, z of the wall)."""
    x, zw = at
    lean = math.atan2(foot_out, top_y)
    length = math.hypot(foot_out, top_y)
    out = []
    for side in (-1, 1):
        r = box(f"ladder_rail_{side}", (0.05, length, 0.04), (x + side * width / 2, top_y / 2, zw + foot_out / 2), OAK)
        r.rotation_euler.x = -lean
        out.append(r)
    for k in range(1, int(length / 0.3)):
        t = k * 0.3 / length
        rung = cylinder(f"ladder_rung_{k}", 0.016, width, (x, top_y * t, zw + foot_out * (1 - t)), OAK, axis="x", verts=8)
        out.append(rung)
    return out


def rope_coil(at, turns=5):
    x, z = at
    return [ring(f"rope_coil_{k}", 0.2 - k * 0.012, 0.022, (x, 0.022 + k * 0.035, z), ROPE, segs=(16, 6)) for k in range(turns)]


def bucket(at):
    x, z = at
    out = [cylinder("bucket", 0.15, 0.28, (x, 0.14, z), OAK, verts=16, r2=0.18)]
    for k, y in enumerate((0.06, 0.22)):
        out.append(ring(f"bucket_band_{k}", 0.155 + y * 0.1, 0.008, (x, y, z), IRON, segs=(16, 4)))
    return out


# ------------------------------------------------------------------ room 2: the pendulum room

def drawer_cabinet(at, w, h, d, cols, rows):
    """The clockmaker's parts cabinet: dozens of little drawers with brass knobs."""
    x, z = at
    out = [box("parts_cabinet", (w, h, d), (x, h / 2, z), OAK),
           box("parts_cabinet_top", (w + 0.04, 0.03, d + 0.04), (x, h + 0.015, z), OAK)]
    dw, dh = (w - 0.06) / cols, (h - 0.1) / rows
    for c in range(cols):
        for r in range(rows):
            cx = x - w / 2 + 0.03 + dw * (c + 0.5)
            cy = 0.07 + dh * (r + 0.5)
            out.append(box(f"drawer_{c}_{r}", (dw - 0.012, dh - 0.012, 0.012), (cx, cy, z + d / 2 + 0.006), OAK))
            out.append(sphere(f"knob_{c}_{r}", 0.009, (cx, cy, z + d / 2 + 0.02), BRASS, 6))
            out.append(box(f"label_{c}_{r}", (dw * 0.45, dh * 0.18, 0.003), (cx, cy + dh * 0.25, z + d / 2 + 0.013), PAPER))
    return out


def spare_pendulums(at, n=3):
    """Spare pendulums hanging on pegs on the right-hand wall (x = wall)."""
    xw, z0 = at
    out = [box("pendulum_board", (0.03, 0.12, 0.9), (xw - 0.015, 2.15, z0), OAK)]
    for k in range(n):
        z = z0 - 0.3 + k * 0.3
        length = 0.9 + k * 0.15
        out.append(cylinder(f"spare_peg_{k}", 0.012, 0.08, (xw - 0.06, 2.12, z), BRASS, axis="x", verts=8))
        out.append(box(f"spare_rod_{k}", (0.012, length, 0.012), (xw - 0.09, 2.12 - length / 2, z), BRASS))
        out.append(cylinder(f"spare_bob_{k}", 0.07 + k * 0.01, 0.025, (xw - 0.09, 2.12 - length, z), BRASS, axis="x", verts=20))
    return out


# ------------------------------------------------------------------ room 3: the coin room

def shelf(name, at, w, y, d=0.24):
    x, zw = at
    out = [box(name, (w, 0.03, d), (x, y, zw + d / 2), OAK)]
    for side in (-1, 1):
        out.append(box(f"{name}_bracket_{side}", (0.03, 0.18, 0.03), (x + side * (w / 2 - 0.08), y - 0.1, zw + 0.03), IRON))
    return out


def crocks(at, y, n, seed=3):
    """Stoneware crocks and coin tins along a shelf."""
    random.seed(seed)
    x0, zw = at
    out = []
    x = x0
    for k in range(n):
        if k % 3 == 2:
            out.append(cylinder(f"tin_{y}_{k}", 0.06, 0.1, (x, y + 0.05, zw + 0.12), TIN, verts=14))
            out.append(cylinder(f"tin_lid_{y}_{k}", 0.063, 0.015, (x, y + 0.105, zw + 0.12), TIN, verts=14))
            x += 0.16
        else:
            h = 0.16 + random.random() * 0.08
            out.append(cylinder(f"crock_{y}_{k}", 0.065, h, (x, y + h / 2, zw + 0.12), CROCK, verts=14, r2=0.055))
            out.append(cylinder(f"crock_lid_{y}_{k}", 0.05, 0.02, (x, y + h + 0.01, zw + 0.12), DARK, verts=12))
            x += 0.17
    return out


def sack(name, at, size=0.22):
    x, z = at
    s = sphere(name, size, (x, size * 0.75, z), CANVAS, 12)
    s.scale = (1.0, 0.9, 0.85)                           # Blender axes: a little squashed
    neck = cylinder(f"{name}_neck", size * 0.22, size * 0.4, (x, size * 1.55, z), CANVAS, verts=8, r2=size * 0.3)
    tie = ring(f"{name}_tie", size * 0.24, 0.012, (x, size * 1.45, z), ROPE, segs=(10, 4))
    return [s, neck, tie]


def strongbox(at):
    x, z = at
    out = [box("strongbox", (0.42, 0.3, 0.3), (x, 0.15, z), IRON, rot_y=0.3)]
    out.append(box("strongbox_lid", (0.44, 0.04, 0.32), (x, 0.31, z), IRON, rot_y=0.3))
    out.append(box("strongbox_plate", (0.08, 0.1, 0.01), (x + 0.05, 0.18, z + 0.155), BRASS, rot_y=0.3))
    return out


# ------------------------------------------------------------------ room 4: almost empty

def stool(at):
    x, z = at
    out = [cylinder("stool_seat", 0.17, 0.04, (x, 0.5, z), OAK, verts=16)]
    for k in range(3):
        a = k * math.tau / 3
        leg = cylinder(f"stool_leg_{k}", 0.018, 0.5, (x + math.cos(a) * 0.11, 0.25, z + math.sin(a) * 0.11), OAK, verts=6)
        out.append(leg)
    return out


def oil_can(at):
    x, z = at
    return [cylinder("oilcan", 0.07, 0.12, (x, 0.06, z), TIN, verts=14, r2=0.05),
            cylinder("oilcan_spout", 0.008, 0.2, (x + 0.07, 0.17, z), TIN, verts=6, r2=0.003)]


# ------------------------------------------------------------------ room 5: chains and pulleys

def chain_hoist(at, ceiling=3.0):
    """A pulley block under a ceiling beam, its chain hanging down to a hook, the loose end heaped on the floor."""
    x, z = at
    out = [box("hoist_beam", (0.16, 0.14, 1.6), (x, ceiling - 0.07, z), OAK),
           box("hoist_block", (0.06, 0.32, 0.12), (x, ceiling - 0.3, z), IRON),
           ring("hoist_wheel", 0.13, 0.025, (x, ceiling - 0.38, z), IRON, facing="x", segs=(20, 6)),
           cylinder("hoist_axle", 0.02, 0.1, (x, ceiling - 0.38, z), BRASS, axis="x", verts=8)]
    out += chain("hoist_chain_a", (x, ceiling - 0.4, z - 0.13), 1.6)
    out += chain("hoist_chain_b", (x, ceiling - 0.4, z + 0.13), 1.2)
    hook_y = ceiling - 0.4 - 1.6
    out.append(ring("hoist_hook", 0.05, 0.012, (x, hook_y - 0.05, z - 0.13), IRON, facing="x", segs=(12, 5)))
    for k in range(4):                                   # the heaped chain on the floor
        out.append(ring(f"chain_heap_{k}", 0.12 - k * 0.02, 0.014, (x - 0.05 + k * 0.02, 0.015 + k * 0.022, z + 0.25), IRON, segs=(14, 4)))
    return out


# ------------------------------------------------------------------ room 6: the clockmaker's study

def desk(at, w=1.0, d=0.55, h=0.76):
    x, z = at
    out = [box("desk_top", (w, 0.04, d), (x, h, z), OAK)]
    for sx in (-1, 1):
        out.append(box(f"desk_side_{sx}", (0.04, h, d - 0.04), (x + sx * (w / 2 - 0.02), h / 2, z), OAK))
    out.append(box("desk_drawer", (w * 0.5, 0.12, 0.02), (x, h - 0.1, z + d / 2 - 0.01), OAK))
    out.append(sphere("desk_knob", 0.012, (x, h - 0.1, z + d / 2 + 0.005), BRASS, 6))
    # on the desk: scattered papers, an open book, the ink pot and quill, a candle in a brass stick
    for k, (dx, dz, r) in enumerate([(-0.25, 0.05, 0.2), (-0.15, 0.1, -0.25), (0.25, -0.05, 0.4)]):
        out.append(box(f"paper_{k}", (0.21, 0.003, 0.29), (x + dx, h + 0.022 + k * 0.002, z + dz), PAPER, rot_y=r))
    for side in (-1, 1):
        page = box(f"book_page_{side}", (0.15, 0.025, 0.22), (x + 0.12 + side * 0.075, h + 0.035, z + 0.02), PAPER, rot_y=0.15)
        page.rotation_euler.y = side * 0.08
        out.append(page)
    out.append(cylinder("inkpot", 0.035, 0.05, (x + 0.38, h + 0.045, z - 0.12), DARK, verts=10))
    quill = cylinder("quill", 0.004, 0.25, (x + 0.38, h + 0.13, z - 0.12), CREAM, verts=5, r2=0.012)
    quill.rotation_euler.y = 0.5
    out.append(quill)
    out.append(cylinder("candlestick_base", 0.05, 0.015, (x - 0.38, h + 0.028, z - 0.12), BRASS, verts=14))
    out.append(cylinder("candlestick", 0.012, 0.1, (x - 0.38, h + 0.085, z - 0.12), BRASS, verts=8))
    out.append(cylinder("candle", 0.016, 0.12, (x - 0.38, h + 0.195, z - 0.12), CREAM, verts=10))
    return out


def chair(at, turn=0.0):
    x, z = at
    out = [box("chair_seat", (0.42, 0.04, 0.4), (x, 0.46, z), OAK, rot_y=turn)]
    c, s = math.cos(turn), math.sin(turn)
    for k, (dx, dz) in enumerate([(-0.18, -0.17), (0.18, -0.17), (-0.18, 0.17), (0.18, 0.17)]):
        rx, rz = dx * c + dz * s, -dx * s + dz * c
        out.append(box(f"chair_leg_{k}", (0.035, 0.46, 0.035), (x + rx, 0.23, z + rz), OAK, rot_y=turn))
    bx, bz = 0.19 * s, 0.19 * c                          # the back is on the side away from the desk
    out.append(box("chair_back", (0.42, 0.45, 0.03), (x + bx, 0.7, z + bz), OAK, rot_y=turn))
    return out


def bookshelf(at, w=0.8, h=1.8, d=0.28):
    """Against the right-hand wall (x = wall), facing into the room."""
    xw, z = at
    x = xw - d / 2
    out = [box("bookshelf_back", (0.02, h, w), (xw - 0.01, h / 2, z), OAK)]
    for sz in (-1, 1):
        out.append(box(f"bookshelf_side_{sz}", (d, h, 0.03), (x, h / 2, z + sz * w / 2), OAK))
    random.seed(7)
    for k in range(5):
        y = 0.05 + k * (h - 0.1) / 4
        out.append(box(f"bookshelf_board_{k}", (d, 0.025, w), (x, y, z), OAK))
        if k == 4:
            continue
        zz = z - w / 2 + 0.04
        j = 0
        while zz < z + w / 2 - 0.06:                      # a row of books of different sizes
            bw = 0.03 + random.random() * 0.03
            bh = 0.22 + random.random() * 0.12
            out.append(box(f"book_{k}_{j}", (d * 0.8, bh, bw), (x + 0.01, y + 0.012 + bh / 2, zz + bw / 2), BOOKS[(j + k) % len(BOOKS)]))
            zz += bw + 0.004
            j += 1
    return out

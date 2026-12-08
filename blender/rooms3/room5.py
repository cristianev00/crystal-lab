# Floor 3 · Room 5 · the bells: a row of seven hand bells on a velvet-covered table.
# Moving parts: bell_0 … bell_6 (the game rings them, and tips the out-of-tune ones over).
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from music import *

DOOR_X = -1.6
TX, TZ = 0.55, BACK + 0.75
static = hall(DOOR_X)
static += table("btable", TX, TZ, w=1.9, d=0.7)
TOP = 0.78
static.append(box("cloth", (1.94, 0.012, 0.74), (TX, TOP + 0.006, TZ), VELVET))
static.append(box("cloth_hang", (1.94, 0.2, 0.012), (TX, TOP - 0.09, TZ + 0.37), VELVET))


TALL = 4.0                      # a real hand bell is a little taller than it is wide


def bell_mesh(name, r):
    """A small hand bell, turned on a lathe: a flared bronze cup."""
    prof = [(0.001, 0.0), (0.35, 0.0), (0.42, 0.05), (0.5, 0.16), (0.62, 0.26), (0.85, 0.36), (1.0, 0.4), (0.97, 0.42), (0.9, 0.4), (0.78, 0.34), (0.55, 0.22), (0.4, 0.08), (0.3, 0.04)]   # open mouth, a thick lip, hollow inside
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    prev, edges = None, []
    for rr, y in prof:
        v = bm.verts.new((rr * r, 0, (0.42 - y) * r * TALL))
        if prev:
            edges.append(bm.edges.new((prev, v)))
        prev = v
    bmesh.ops.spin(bm, geom=list(bm.verts) + edges, angle=math.tau, steps=40, axis=(0, 0, 1), cent=(0, 0, 0))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(BRASS)
    return link(bpy.data.objects.new(name, me))


for k in range(7):
    x = TX - 0.78 + k * 0.26
    node = empty(f"bell_{k}", (x, TOP + 0.012, TZ))
    child(bell_mesh(f"bell_{k}_cup", 0.085 - k * 0.004), node, (0, 0, 0))
    # the clapper inside: hangs from a hinge near the crown, swings and strikes the lip when the bell is rung
    r = 0.085 - k * 0.004
    bh = 0.42 * TALL * r                                    # the height of the cup
    clap = empty(f"bell_{k}_clapper", (0, 0, 0))
    child(clap, node, (0, bh * 0.88, 0))
    child(cylinder(f"bell_{k}_clap_rod", 0.0025, bh * 0.66, (0, 0, 0), IRON, verts=6), clap, (0, -bh * 0.33, 0))
    child(sphere(f"bell_{k}_clap_ball", r * 0.16, (0, 0, 0), IRON, 10), clap, (0, -bh * 0.72, 0))
    # a turned ebony handle on a brass collar, like a real hand bell
    child(lathe(f"bell_{k}_collar", [(0.022, 0), (0.026, 0.008), (0.014, 0.02), (0.012, 0.045), (0.02, 0.05), (0.016, 0.058)], (0, 0, 0), BRASS, 20), node, (0, bh - 0.004, 0))
    child(lathe(f"bell_{k}_handle", [(0.014, 0), (0.019, 0.02), (0.014, 0.05), (0.016, 0.1), (0.021, 0.125), (0.014, 0.14), (0.003, 0.145)], (0, 0, 0), EBONY, 20), node, (0, bh + 0.05, 0))

# a music stand with a sheet beside the table, curtains, sconces, chandelier
static += [cylinder("stand_pole", 0.012, 1.1, (-0.75, 0.55, BACK + 0.9), IRON, verts=8),
           box("stand_desk", (0.42, 0.32, 0.02), (-0.75, 1.15, BACK + 0.92), IRON),
           box("stand_sheet", (0.36, 0.26, 0.005), (-0.75, 1.16, BACK + 0.935), PAPER)]
for k in range(3):
    a = k * math.tau / 3
    leg = cylinder(f"stand_leg{k}", 0.008, 0.3, (-0.75 + math.cos(a) * 0.1, 0.09, BACK + 0.9 + math.sin(a) * 0.1), IRON, verts=6)
    static.append(leg)
static += curtains("drape", 2.55, 0.8)
static.append(prop("ornate_mirror_01", (1.45, 1.3, BACK + 0.02), 1.0))
s, flames = sconce("sconce_a", 0.55, 1.95)
static += s
c, f = chandelier(0.4, -1.1)
static += c; flames += f

wood_door(DOOR_X)
room_lights((0.4, 2.3, -2.1), DOOR_X)
candle_lights(flames)
finish("room5", static)

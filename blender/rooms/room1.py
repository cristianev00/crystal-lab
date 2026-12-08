# Room 1 · the bell: a big bronze bell on an oak frame. It rang and never stopped.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from tower import *
from props import *

DOOR_X = 1.2
static = shell(DOOR_X)
# the bell room: a ladder up to the bell, a coil of spare bell rope, the bucket for the grease
static += ladder((-2.75, -3.97), 2.35, 0.55)
static += rope_coil((-1.95, -3.55))
static += bucket((-2.3, -3.6))
FX, FZ = -0.6, -2.6
static += [
    box("frame_post_l", (0.14, 2.45, 0.14), (FX - 0.62, 1.225, FZ), OAK),
    box("frame_post_r", (0.14, 2.45, 0.14), (FX + 0.62, 1.225, FZ), OAK),
    box("frame_beam", (1.5, 0.16, 0.18), (FX, 2.45, FZ), OAK),
    box("frame_base", (1.4, 0.06, 0.5), (FX, 0.03, FZ), OAK),
    cylinder("bell_mount", 0.05, 0.1, (FX, 2.38, FZ), IRON),
    box("clock_frame", (0.72, 0.32, 0.05), (DOOR_X, 2.5, BACK + 0.03), BRASS),
]
pivot = empty("bell_pivot", (FX, 2.36, FZ))
profile = [(0.001, 0.02), (0.1, 0.015), (0.17, -0.03), (0.19, -0.1), (0.2, -0.22), (0.22, -0.36),
           (0.27, -0.48), (0.33, -0.56), (0.36, -0.6), (0.35, -0.62), (0.31, -0.6), (0.18, -0.5), (0.16, -0.2), (0.08, -0.02)]
me = bpy.data.meshes.new("bell")
bm = bmesh.new()
prev, edges = None, []
for rad, y in profile:
    v = bm.verts.new((rad, 0, y))
    if prev:
        edges.append(bm.edges.new((prev, v)))
    prev = v
bmesh.ops.spin(bm, geom=list(bm.verts) + edges, angle=math.tau, steps=48, axis=(0, 0, 1), cent=(0, 0, 0))
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
bm.to_mesh(me)
bm.free()
for p in me.polygons:
    p.use_smooth = True
me.materials.append(BRONZE)
bell = link(bpy.data.objects.new("bell", me))
bell.parent = pivot
child(sphere("clapper", 0.06, (0, 0, 0), IRON), pivot, (0, -0.6, 0))
child(cylinder("clapper_rod", 0.01, 0.55, (0, 0, 0), IRON, verts=6), pivot, (0, -0.3, 0))
# the bell wheel behind the bell, as in a real tower: the rope runs off its rim, and it swings with the bell
WZ = -0.24
child(torus("wheel_rim", 0.5, 0.022, (0, 0, 0), OAK), pivot, (0, 0, WZ))
child(torus("wheel_rim_in", 0.44, 0.014, (0, 0, 0), OAK), pivot, (0, 0, WZ))
for k in range(4):
    sp = child(box(f"wheel_spoke_{k}", (0.94, 0.03, 0.03), (0, 0, 0), OAK), pivot, (0, 0, WZ))
    sp.rotation_euler = (0, k * math.pi / 4, 0)
child(cylinder("wheel_axle", 0.035, 0.36, (0, 0, 0), IRON, axis="z", verts=12), pivot, (0, 0, WZ / 2))
child(box("headstock", (0.46, 0.09, 0.2), (0, 0, 0), OAK), pivot, (0, -0.02, 0))
door(DOOR_X)
standard_lights((0.7, 2.33, -1.5), corridor_x=DOOR_X)
point("bell_glow", (FX, 1.2, FZ + 0.9), 10, (1.0, 0.7, 0.45), 0.4)
ghost((-1.75, -2.25), 0.5)
finish("room1", static)

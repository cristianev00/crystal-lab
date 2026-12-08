# Room 6 · the top room: the cuckoo clock, the tower's voice. The clockmaker waits here.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from tower import *
from props import *

DOOR_X = 0.9
static = shell(DOOR_X)
# the clockmaker's study: his desk and chair under the big clock, a bookshelf on the side wall
static += desk((2.25, -3.65))
static += chair((2.15, -3.0), 0.25)
static += bookshelf((3.0, -2.2))
CX, CY, CZ = -1.0, 1.75, -3.9
S = 1.4                                   # a big Black Forest clock: the tower's voice and the finale of the floor
WOOD = OAK                                # the case is real wood grain (the shared oak texture)
LEAF = material("leaf_carving", color=(0.42, 0.24, 0.11), rough=0.5)   # lighter than the case, so the carving reads
SHINGLE = material("shingle", color=(0.3, 0.17, 0.08), rough=0.7)


def P(dx, dy, dz=0.0):
    """A point on the clock, in clock units (scaled), as game coordinates."""
    return (CX + dx * S, CY + dy * S, CZ + dz * S)


def maple(name, size, at, rot, mat=LEAF):
    lobes = [(0, 1.0), (0.35, 0.55), (0.62, 0.78), (0.78, 0.35), (1.0, 0.42), (0.7, 0.05), (0.15, -0.05)]
    pts = [(x * size, y * size) for x, y in lobes] + [(-x * size, y * size) for x, y in reversed(lobes[:-1])]
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, 0, y)) for x, y in pts])
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, -0.014, 0), verts=[v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)])
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = link(bpy.data.objects.new(name, me))
    ob.location = T(*at)
    ob.rotation_euler.y = rot
    return ob


def chain_link(name, at, turn):
    """One small brass chain link (few polygons: the chain has many)."""
    bpy.ops.mesh.primitive_torus_add(major_radius=0.011, minor_radius=0.003, major_segments=8, minor_segments=4)
    ob = bpy.context.active_object
    ob.name = name
    ob.location = T(*at)
    ob.scale = (1, 1, 1.5)                          # long links
    ob.rotation_euler = (math.pi / 2, 0, math.pi / 2 if turn else 0)
    ob.data.materials.append(BRASS)
    return ob


# the case, a plinth shelf under it and a carved crest
static += [
    box("cuckoo_case", (0.62 * S, 0.62 * S, 0.22 * S), P(0, 0, 0.11), WOOD),
    box("cuckoo_trim", (0.72 * S, 0.05 * S, 0.27 * S), P(0, -0.335, 0.12), WOOD),
    box("cuckoo_trim_top", (0.66 * S, 0.035 * S, 0.25 * S), P(0, 0.31, 0.12), WOOD),
    cylinder("cuckoo_dial", 0.16 * S, 0.01, P(0, -0.08, 0.225), CREAM, axis="z", verts=48),
    torus("cuckoo_dial_ring", 0.16 * S, 0.012 * S, P(0, -0.08, 0.228), BRASS),
    box("cuckoo_hole", (0.14 * S, 0.14 * S, 0.01), P(0, 0.18, 0.218), DARK),
]
for k in range(12):                                   # the hour marks on the dial
    an = k / 12 * math.tau
    t = box(f"dial_mark_{k}", (0.012 * S, 0.035 * S, 0.004), P(math.sin(an) * 0.125, -0.08 + math.cos(an) * 0.125, 0.232), DARK)
    t.rotation_euler.y = an
    static.append(t)
# the roof: two boards, rows of shingles on them, and fretwork teeth along the eaves
for side in (-1, 1):
    c = (side * 0.17, 0.4)
    d = (side * math.cos(0.62), -math.sin(0.62))       # down the slope
    n = (side * math.sin(0.62), math.cos(0.62))        # out of the roof
    r = box(f"cuckoo_roof_{side}", (0.46 * S, 0.035 * S, 0.34 * S), P(c[0], c[1], 0.12), WOOD)
    r.rotation_euler.y = side * 0.62
    static.append(r)
    for j in range(5):                                 # overlapping shingle rows
        t = -0.2 + j * 0.1
        sh = box(f"shingle_{side}_{j}", (0.1 * S, 0.022 * S, 0.36 * S), P(c[0] + d[0] * t + n[0] * 0.03, c[1] + d[1] * t + n[1] * 0.03, 0.12), SHINGLE)
        sh.rotation_euler.y = side * 0.62 + side * 0.08
        static.append(sh)
    for j in range(8):                                 # carved teeth hanging under the front edge of the roof
        t = -0.19 + j * 0.055
        tooth = box(f"eave_tooth_{side}_{j}", (0.03 * S, 0.03 * S, 0.012 * S), P(c[0] + d[0] * t - n[0] * 0.035, c[1] + d[1] * t - n[1] * 0.035, 0.29), WOOD)
        tooth.rotation_euler.y = math.pi / 4 + side * 0.62
        static.append(tooth)
# carved maple leaves round the case, and a big leaf crest below it
for k, (dx, dy, rot, sz) in enumerate([(0, 0.55, 0, 0.12), (-0.24, 0.43, 0.7, 0.1), (0.24, 0.43, -0.7, 0.1),
                                       (-0.36, 0.12, 1.4, 0.09), (0.36, 0.12, -1.4, 0.09), (-0.37, -0.15, 1.9, 0.08),
                                       (0.37, -0.15, -1.9, 0.08), (0, -0.37, math.pi, 0.11), (-0.16, -0.36, 2.6, 0.08),
                                       (0.16, -0.36, -2.6, 0.08)]):
    static.append(maple(f"cuckoo_leaf_{k}", sz * S, P(dx, dy, 0.24), rot))
# the carved eagle on the roof peak, wings spread
static.append(sphere("roof_bird_body", 0.045 * S, P(0, 0.68, 0.14), LEAF))
static.append(sphere("roof_bird_head", 0.027 * S, P(0, 0.75, 0.16), LEAF))
static.append(cylinder("roof_bird_beak", 0.01 * S, 0.03 * S, P(0, 0.75, 0.19), LEAF, axis="z", verts=6, r2=0.001))
for side in (-1, 1):
    static.append(maple(f"roof_bird_wing_{side}", 0.09 * S, P(side * 0.08, 0.7, 0.15), -side * 1.2))
# the weights: brass chains of real links down to pinecone weights
for side in (-1, 1):
    x = side * 0.12
    for j in range(30):
        static.append(chain_link(f"chain_{side}_{j}", P(x, -0.36 - j * 0.0205, 0.1), j % 2))
    py = -0.36 - 30 * 0.0205 - 0.03
    for j in range(7):
        static.append(ring(f"cone_scale_{side}_{j}", (0.045 - j * 0.005) * S, 0.013 * S, P(x, py - j * 0.032, 0.1), BRASS, segs=(12, 5)))
    static.append(cylinder(f"cone_tip_{side}", 0.012 * S, 0.05 * S, P(x, py - 7 * 0.032, 0.1), BRASS, verts=8, r2=0.001))
# moving parts (the game drives them): leaf pendulum, the little door, the cuckoo, the hand
pend = empty("cuckoo_pendulum", P(0, -0.33, 0.16))
child(cylinder("pend_rod", 0.005, 0.52 * S, (0, 0, 0), BRASS, verts=6), pend, (0, -0.26 * S, 0))
child(maple("pend_leaf", 0.09 * S, (0, 0, 0), 0), pend, (0, -0.6 * S, 0.01))
flap = empty("cuckoo_door", P(-0.07, 0.18, 0.225))
child(box("flap_panel", (0.14 * S, 0.14 * S, 0.015), (0, 0, 0), WOOD), flap, (0.07 * S, 0, 0))
bird = empty("cuckoo_bird", P(0, 0.18, 0.12))
feathers = material("feathers", color=(0.75, 0.5, 0.15), rough=0.5)
child(sphere("bird_body", 0.05 * S, (0, 0, 0), feathers), bird, (0, 0, 0))
child(sphere("bird_head", 0.035 * S, (0, 0, 0), feathers), bird, (0, 0.04 * S, 0.03 * S))
child(cylinder("bird_beak", 0.012 * S, 0.04 * S, (0, 0, 0), material("beak", color=(0.85, 0.3, 0.1)), axis="z", verts=8, r2=0.001), bird, (0, 0.04 * S, 0.075 * S))
hand = empty("cuckoo_hand", P(0, -0.08, 0.235))
child(box("hand_bar", (0.014, 0.12 * S, 0.005), (0, 0, 0), IRON), hand, (0, 0.05 * S, 0))
child(box("hand_hour", (0.02, 0.075 * S, 0.005), (0, 0, 0), IRON), hand, (0, 0.03 * S, 0.004))
door(DOOR_X)
standard_lights((0.2, 2.25, -1.6), corridor_x=DOOR_X)
point("clock_light", (CX + 0.45, 2.45, CZ + 1.1), 70, (1.0, 0.82, 0.58), 0.3)   # a warm light on the carved clock
ghost((1.45, -3.2), -0.4)        # he waits beside his desk, where his notebook lies open (the clue of this room)
finish("room6", static)

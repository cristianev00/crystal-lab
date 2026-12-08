# Room 3 · the coin jar: the clockmaker's savings on a scale; beside it a locked box with the clock's last gear.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from tower import *
from props import *

DOOR_X = 1.5
static = shell(DOOR_X)
# the coin room: a shelf of crocks and coin tins, coin sacks and an iron strongbox in the corner
static += shelf("coin_shelf", (-2.45, -4.0), 0.95, 1.35)
static += crocks((-2.83, -4.0), 1.365, 5)
static += sack("coin_sack_a", (-2.55, -3.55))
static += sack("coin_sack_b", (-2.15, -3.4), 0.17)
static += strongbox((-2.6, -2.95))
static.append(table((-0.5, 0, -3.45), (2.2, 0.94, 0.7)))
TOP = 1.04                                           # the cabinet's top surface
static.append(box("scale_base", (0.5, 0.08, 0.4), (-0.3, TOP + 0.04, -3.35), IRON))
BX, BY, BZ = 0.5, TOP, -3.35
static.append(box("prize_box", (0.36, 0.18, 0.3), (BX, BY + 0.09, BZ), OAK))
static.append(box("prize_lock", (0.06, 0.08, 0.02), (BX, BY + 0.12, BZ + 0.16), BRASS))
lid = empty("box_lid", (BX, BY + 0.18, BZ - 0.15))
child(box("lid_panel", (0.38, 0.03, 0.31), (0, 0, 0), OAK), lid, (0, 0.015, 0.15))
gear = empty("prize_gear", (BX, BY + 0.12, BZ))
me = bpy.data.meshes.new("gear")
bm = bmesh.new()
teeth, r, ri = 12, 0.09, 0.075
pts = []
for k in range(teeth):
    for a, rr in [(0, ri), (0.18, r), (0.32, r), (0.5, ri)]:
        ang = (k + a) / teeth * math.tau
        pts.append(bm.verts.new((math.cos(ang) * rr, math.sin(ang) * rr, 0)))
face = bm.faces.new(pts)
geom = bmesh.ops.extrude_face_region(bm, geom=[face])
bmesh.ops.translate(bm, vec=(0, 0, 0.02), verts=[v for v in geom["geom"] if isinstance(v, bmesh.types.BMVert)])
bm.to_mesh(me)
bm.free()
me.materials.append(BRASS)
g = link(bpy.data.objects.new("gear_mesh", me))
g.parent = gear
g.location = Vector((0, 0, 0))
g.rotation_euler.x = math.pi / 2
clip("box_open", [(lid, "rotation_euler", 0, [(1, 0.0), (18, 1.9)]),
                  (gear, "location", 2, [(1, gear.location.z), (12, gear.location.z), (36, gear.location.z + 0.22)])])
door(DOOR_X)
standard_lights((-0.3, 2.2, -2.7), corridor_x=DOOR_X)
ghost((-1.65, -2.6), 0.6)
finish("room3", static)

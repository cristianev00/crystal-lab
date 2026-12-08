# Room 4 · the clock face: inside the tower, behind the giant glass dial. The hour marks are lamps, numbered from 1.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from tower import *
from props import *

DOOR_X = 2.1
FX, FY, FR = -0.55, 1.55, 1.15
static = shell(DOOR_X, holes=[("circle", FX, FY, FR)], rails=False)   # no rail across the clock face
# almost empty: only the stool and the oil can of whoever tends the clock face
static += stool((-2.3, -3.1))
static += oil_can((-2.0, -3.35))
static.append(torus("face_rim", FR, 0.05, (FX, FY, BACK + 0.02), BRASS))
# the recess behind the dial, and the town's glow far behind it
static.append(box("recess_back", (2.6, 2.6, 0.04), (FX, FY, BACK - 0.55), DARK))
glow = material("town_glow", color=(0.02, 0.02, 0.03), emit=((0.45, 0.6, 1.0), 3.0))
static.append(box("town_glow", (2.4, 2.4, 0.02), (FX, FY, BACK - 0.5), glow))
# the giant hands, seen from behind (stuck at 11:59, so mirrored they point just past twelve)
static.append(box("hand_min", (0.06, 1.0, 0.02), (FX + 0.02, FY + 0.45, BACK - 0.1), IRON))
static.append(box("hand_hour", (0.09, 0.65, 0.02), (FX + 0.05, FY + 0.28, BACK - 0.11), IRON))
static.append(cylinder("hand_axle", 0.06, 0.05, (FX, FY, BACK - 0.1), BRASS, axis="z"))
face = cylinder("face_glass", FR - 0.02, 0.01, (FX, FY, BACK - 0.03), material("face_glass", color=(0.7, 0.8, 0.9)), axis="z", verts=64)
for k in range(1, 13):                      # mirrored dial: from behind, the numbers run the other way round
    a = math.radians(90 + k * 30)
    x, y = FX + math.cos(a) * (FR - 0.17), FY + math.sin(a) * (FR - 0.17)
    static.append(box(f"lamp_bracket_{k}", (0.03, 0.03, 0.08), (x, y, BACK + 0.05), IRON))
    sphere(f"hour_lamp_{k}", 0.055, (x, y, BACK + 0.1), material(f"hour_lamp_{k}", color=(0.25, 0.18, 0.1), rough=0.3))
door(DOOR_X)
area("moon", (FX, FY, BACK - 0.35), 40, 2.0, (0.6, 0.75, 1.0), tilt_deg=90)
area("stairs_fill", (0, 2.2, 0.9), 90, 2.5)
point("corridor", (DOOR_X, 2.0, BACK - 1.2), 50, (1.0, 0.8, 0.55), 0.2)
wd = bpy.data.worlds.new("world")
wd.use_nodes = True
wd.node_tree.nodes["Background"].inputs["Color"].default_value = (0.03, 0.03, 0.05, 1)
wd.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.4
scene.world = wd
ghost((1.05, -3.25), -0.5)
finish("room4", static)

# Room 2 · the pendulum: the tower's great pendulum, held still by an iron latch that waits for a countdown.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from tower import *
from props import *

DOOR_X = -1.6
static = shell(DOOR_X)
# the pendulum room: the clockmaker's parts cabinet, and spare pendulums hung on the side wall
static += drawer_cabinet((2.4, -3.72), 0.9, 1.3, 0.45, 5, 6)
static += spare_pendulums((3.0, -2.45))
PX, PZ = 0.6, -3.35
# A real longcase ("grandfather") clock, after references: plinth, a tall trunk with a glass window
# (pendulum and two weights inside), and a hood with a brass break-arch dial, pillars and finials.
W_T, D_T = 0.5, 0.32                 # trunk width and depth
FRONT = PZ + D_T / 2
static += [
    box("plinth", (0.66, 0.4, 0.42), (PX, 0.2, PZ), OAK),
    box("plinth_moulding", (0.7, 0.05, 0.45), (PX, 0.42, PZ), OAK),
    box("trunk_back", (W_T, 1.35, 0.03), (PX, 1.1, PZ - D_T / 2 + 0.015), DARK),
    box("trunk_side_l", (0.03, 1.35, D_T), (PX - W_T / 2 + 0.015, 1.1, PZ), OAK),
    box("trunk_side_r", (0.03, 1.35, D_T), (PX + W_T / 2 - 0.015, 1.1, PZ), OAK),
    box("door_stile_l", (0.07, 1.35, 0.03), (PX - W_T / 2 + 0.035, 1.1, FRONT), OAK),
    box("door_stile_r", (0.07, 1.35, 0.03), (PX + W_T / 2 - 0.035, 1.1, FRONT), OAK),
    box("door_rail_b", (W_T, 0.12, 0.03), (PX, 0.48, FRONT), OAK),
    box("door_rail_t", (W_T, 0.1, 0.03), (PX, 1.72, FRONT), OAK),
    box("waist_moulding", (0.6, 0.05, 0.38), (PX, 1.79, PZ), OAK),
    box("hood", (0.62, 0.6, 0.38), (PX, 2.1, PZ - 0.02), OAK),
    box("hood_cornice", (0.68, 0.06, 0.42), (PX, 2.42, PZ - 0.02), OAK),
    box("dial_plate", (0.42, 0.42, 0.01), (PX, 2.05, PZ + 0.175), BRASS),
    cylinder("dial_arch", 0.21, 0.01, (PX, 2.26, PZ + 0.172), BRASS, axis="z", verts=40),
    box("lock_plate", (0.03, 0.05, 0.01), (PX + W_T / 2 - 0.035, 1.1, FRONT + 0.02), BRASS),
]
for side in (-1, 1):
    static.append(cylinder(f"hood_pillar_{side}", 0.022, 0.56, (PX + side * 0.28, 2.1, PZ + 0.16), BRASS, verts=14))
for fx in (-0.28, 0.0, 0.28):                            # brass finials on the crown
    static.append(cylinder(f"finial_stem_{fx}", 0.012, 0.06, (PX + fx, 2.48, PZ - 0.02), BRASS, verts=10))
    static.append(sphere(f"finial_ball_{fx}", 0.03, (PX + fx, 2.53, PZ - 0.02), BRASS, 12))
for side in (-1, 1):                                    # the two driving weights on their chains, inside the trunk
    static.append(cylinder(f"chain_{side}", 0.004, 0.45, (PX + side * 0.13, 1.5, PZ - 0.06), BRASS, verts=6))
    static.append(cylinder(f"weight_{side}", 0.04, 0.24, (PX + side * 0.13, 1.16, PZ - 0.06), BRASS, verts=20))
for k in range(9):                                      # the beat scale under the bob
    a = math.radians(-12 + k * 3)
    static.append(box(f"beat_tick_{k}", (0.006, 0.03, 0.006), (PX + math.sin(a) * 1.08, 1.85 - math.cos(a) * 1.08 - 0.06, PZ - 0.1), BRASS))
pend = empty("pendulum", (PX, 1.85, PZ))
child(cylinder("pend_rod", 0.007, 0.95, (0, 0, 0), BRASS, verts=8), pend, (0, -0.475, 0))
child(cylinder("pend_bob", 0.1, 0.035, (0, 0, 0), BRASS, axis="z", verts=40), pend, (0, -1.0, 0.0))
child(torus("pend_ring", 0.1, 0.008, (0, 0, 0), BRASS), pend, (0, -1.0, 0.0))
latch = empty("latch", (PX + 0.2, 0.85, PZ + 0.05))
child(box("latch_bar", (0.16, 0.025, 0.025), (0, 0, 0), IRON), latch, (-0.07, 0, 0))
child(sphere("latch_knob", 0.018, (0, 0, 0), BRASS, 10), latch, (0, 0, 0))
clip("latch_open", [(latch, "rotation_euler", 1, [(1, 0.0), (10, 1.3)])])
door(DOOR_X)
standard_lights((-0.2, 2.3, -2.4), corridor_x=DOOR_X)
ghost((2.0, -2.75), -0.6)
finish("room2", static)

# Room 5 · the crank lift: the key to the top room hangs from a hook in the ceiling. A scissor lift starts 1 cm high
# and doubles its height with every turn of the crank. The game poses the scissor arms for each height.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from tower import *
from props import *

DOOR_X = 1.6
LX, LZ = -1.2, -3.0                 # the lift stands here
static = shell(DOOR_X)
# chains and pulleys: a chain hoist hangs by the right-hand wall, clear of the door's swing
static += chain_hoist((2.55, -2.9))
static.append(table((0.1, 0, -3.45), (1.1, 0.94, 0.7)))   # between the lift and the door, clear of the open door
static.append(import_glb(os.path.join(ASSETS, "bench_vice_01.glb"), "bench_vice", (0.3, 0.94, -3.4), 0.3, 0.3))   # Poly Haven
# the base frame of the lift
static += [
    box("lift_base", (0.9, 0.1, 0.62), (LX, 0.05, LZ), IRON),
    box("lift_rail_f", (0.9, 0.04, 0.04), (LX, 0.12, LZ + 0.26), IRON),
    box("lift_rail_b", (0.9, 0.04, 0.04), (LX, 0.12, LZ - 0.26), IRON),
    box("crank_post", (0.06, 0.45, 0.06), (LX + 0.52, 0.32, LZ + 0.2), IRON),
]
# the hook in the ceiling, with a short chain
static += [
    cylinder("hook_plate", 0.08, 0.02, (LX, 2.98, LZ), BRASS),
    cylinder("hook_chain", 0.008, 0.45, (LX, 2.75, LZ), IRON, verts=6),
]
static.append(torus("hook", 0.035, 0.008, (LX, 2.5, LZ), BRASS, facing="x"))
# moving parts
crank = empty("crank", (LX + 0.52, 0.52, LZ + 0.25))
child(torus("crank_wheel", 0.12, 0.012, (0, 0, 0), IRON), crank, (0, 0, 0))
for k in range(3):
    s = box(f"crank_spoke_{k}", (0.24, 0.015, 0.015), (0, 0, 0), IRON)
    s.parent = crank
    s.location = Vector((0, 0, 0))
    s.rotation_euler = (0, k * math.pi / 3, 0)
child(cylinder("crank_handle", 0.012, 0.08, (0, 0, 0), OAK, axis="z", verts=8), crank, (0.12, 0, 0.04))
L = 0.52                             # length of one scissor arm
for k in range(4):
    for side in ("a", "b"):
        node = empty(f"arm_{k}_{side}", (LX, 0.2 + k * 0.1, LZ))
        for zs in (-1, 1):
            child(box(f"arm_{k}_{side}_bar{zs}", (L, 0.035, 0.025), (0, 0, 0), IRON), node, (0, 0, zs * 0.24))
            child(cylinder(f"arm_{k}_{side}_bolt{zs}", 0.018, 0.04, (0, 0, 0), BRASS, axis="z", verts=10), node, (0, 0, zs * 0.265))
plat = empty("lift_platform", (LX, 0.25, LZ))
child(box("plat_top", (0.8, 0.05, 0.58), (0, 0, 0), OAK), plat, (0, 0.025, 0))
child(box("plat_rail", (0.8, 0.12, 0.03), (0, 0, 0), IRON), plat, (0, 0.11, -0.28))
key = empty("key", (LX, 2.43, LZ))
child(torus("key_ring", 0.035, 0.009, (0, 0, 0), BRASS), key, (0, 0.04, 0))
child(box("key_shaft", (0.016, 0.13, 0.012), (0, 0, 0), BRASS), key, (0, -0.06, 0))
child(box("key_bit", (0.035, 0.016, 0.012), (0, 0, 0), BRASS), key, (0.015, -0.11, 0))
door(DOOR_X)
standard_lights((0.3, 2.3, -2.4), corridor_x=DOOR_X)
point("hook_glow", (LX + 0.3, 2.3, LZ + 0.6), 25, (1.0, 0.85, 0.6), 0.2)   # a little light on the key so it can be seen
ghost((-2.45, -2.4), 0.5)
finish("room5", static)

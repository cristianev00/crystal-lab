# Floor 5 · Room 2 · 账房 The counting house (structs: walk an array of records, total a field).
# 冬至 night, 1936. The counting house in the warehouse wing: lime-washed walls over a dark dado, a floor of square grey
# bricks, beams overhead. The head clerk's desk in the middle: tonight's ledger (流水账) open, its amounts in 苏州码子,
# an abacus beside it with a brass strip nailed to its frame (0-9 over 〇〡〢〣〤〥〦〧〨〩), an oil lamp, ink and brush.
# A second clerk's desk on the left under the moonlit paper windows; shelves of stitched ledgers along the back wall
# under a black-and-gold plaque 和氣生財; the strongbox on the floor by the right wall; a red lantern still lit over
# the room. The door to the ancestral hall (door.room3) at the back right. Nobody here; the chair pushed back.
#
# Spec: artifacts/floor5-rooms-spec.md (room 2). Markers: blender/floor5/markers.json (room2).
import math

import kit
import props
from bake5 import shot
from kit import Parts
from lib import atmos
from lib.markers import marker

LIGHTMAP = 2048
DETAIL_LIGHTMAP = 2048
CULL = True

X0, X1, Z0, Z1, H = -4.2, 4.2, -3.4, 2.9, 3.3
DOOR3 = dict(xc=2.75, w=1.2, h=2.2)
WINDOWS = [(-1.7, 1.75), (1.2, 1.75)]           # (z, y) of the moonlit windows in the left wall
DESK = (-0.15, -0.75)                           # the head clerk's desk
CAM = (0.95, 1.5, 2.35)
CAM_LOOK = (-0.5, 1.05, -3.0)
CAM_FOV = 50.0


def shell(K):
    P = Parts()
    holes = {"back": [(DOOR3["xc"] - DOOR3["w"] / 2, DOOR3["xc"] + DOOR3["w"] / 2, -0.1, DOOR3["h"])],
             "left": [(z - 0.6, z + 0.6, y - 0.55, y + 0.55) for z, y in WINDOWS]}
    P += kit.interior(K, "room", X0, X1, Z0, Z1, h=H, holes=holes, dado=0.85, beams=4)
    for k, (z, y) in enumerate(WINDOWS):
        P += kit.paper_window(K, f"win{k}", "left", z, y, 1.2, 1.1, X0, watts=40.0, moon_dir=(0.75, -0.45, -0.2))
    P += kit.wall_door(K, "door3", DOOR3["xc"], Z0, w=DOOR3["w"], h=DOOR3["h"], to=3, indoor=True, hood=False)
    return P


def head_desk(K):
    """The head clerk's desk: a long 条案 facing the room, the ledger open towards the reader (+z), the abacus to its
    right with the brass strip, the oil lamp at the back left, ink stone and brush; the chair pushed back."""
    P = Parts()
    dx, dz = DESK
    h = 0.82
    P += kit.table(K, "desk", dx, dz, w=1.7, d=0.72, h=h)
    top = h
    lp, li = props.register(K, "ledger", dx - 0.28, top, dz + 0.06, rot_y=0.0, page_w=0.2, page_h=0.29, title="流水賬",
                            sub="民國廿五年冬月立", seal="孟記")
    P += lp
    ap, ai = props.abacus(K, "abacus", dx + 0.45, top, dz + 0.08, rot_y=0.0)
    P += ap
    sq, nails = props.suzhou_strip(K, "strip", ai["strip"], ai["W"] - 0.04, ai["near_w"] - 0.008, rot_y=0.0)
    P.detail.append(sq)
    P.detail += nails
    P += kit.oil_lamp(K, "lamp", dx - 0.72, top, dz - 0.22, watts=22.0, stand=0.36)
    P += props.brush_and_ink(K, "ink", dx + 0.05, top, dz - 0.25)
    P.detail += props.chair(K, "chair", dx + 0.95, 0.0, dz + 0.85, rot_y=math.radians(-35))
    # papers: a pile of chits and a weight
    for k in range(3):
        P.detail.append(kit.box(f"chit{k}", (0.12, 0.003, 0.18), (dx + 0.72 - k * 0.01, top + 0.0015 + k * 0.003, dz - 0.18 + k * 0.01),
                                K.paper, 0.15 * k))
    rc = li["right_page"]
    marker("display", "ledger", rc, node="display_ledger", w=li["w"], h=li["h"], writing="vertical", order="right_to_left",
           normal=[0.0, 1.0, 0.0], up=[round(v, 4) for v in li["up"]], right=[round(v, 4) for v in li["right"]],
           numerals="suzhou",
           uv="0..1 over the page: u along `right` (the reader's left to right), v along `up` (towards the book's top)",
           note="tonight's page: item, qty and price per row in 苏州码子, the total at the foot, the stamp 孟記 and the "
                "hidden line 少爷 are drawn here; baked blank")
    marker("pickable", "ledger", (dx - 0.28, top + 0.04, dz + 0.06), node="display_ledger", w=0.45, h=0.12, d=0.35)
    marker("focus", "ledger", (dx - 0.2, top + 0.62, dz + 0.6), look_at=(rc[0] - 0.1, top, rc[2] - 0.02), focus_fov=34.0)
    ax, ay, az = dx + 0.45, top, dz + 0.08
    marker("pickable", "abacus", (ax, ay + 0.03, az), nodes=[f"abacus_{r}" for r in ai["rods"]], w=ai["W"], h=0.08, d=ai["D"])
    marker("focus", "abacus", (ax + 0.05, ay + 0.55, az + 0.52), look_at=(ax + 0.05, ay, az - 0.02), focus_fov=34.0)
    sc = ai["strip"]
    marker("pickable", "strip", sc, node="strip", w=ai["W"] - 0.04, h=0.03, d=ai["near_w"])
    marker("focus", "strip", (sc[0], sc[1] + 0.3, sc[2] + 0.2), look_at=(sc[0], sc[1], sc[2] - 0.005), focus_fov=30.0,
           note="the brass strip: 0-9 over 〇〡〢〣〤〥〦〧〨〩, baked")
    return P, (dx, top, dz), ai


def side_desk(K):
    P = Parts()
    x, z = -2.95, 0.4
    P += kit.table(K, "desk2", x, z, w=1.4, d=0.65, h=0.8, rot_y=math.pi / 2)
    top = 0.8
    P += props.abacus(K, "abacus2", x + 0.05, top, z + 0.35, rot_y=math.pi / 2, rods=9, live=0)[0]
    P += props.register(K, "daybook", x - 0.05, top, z - 0.25, rot_y=math.pi / 2, title="進出", sub="冬月", seal=None,
                        display_prefix="page_")[0]
    P.detail += props.chair(K, "chair2", x + 0.62, 0.0, z - 0.1, rot_y=-math.pi / 2 + 0.3)
    P.detail.append(kit.lathe("desk2_lamp", [(0.0, 0.0), (0.06, 0.0), (0.04, 0.03), (0.015, 0.05), (0.015, 0.28), (0.045, 0.3),
                                             (0.0, 0.3)], (x - 0.15, top, z + 0.05), K.brown, 12))
    return P


def back_wall(K):
    P = Parts()
    for k, x in enumerate((-3.25, -1.85, -0.45)):
        P += props.shelf(K, f"shelf{k}", x, Z0 + 0.2, w=1.3, d=0.36, h=2.1, rows=4, seed=11 + k)
    P += kit.plaque(K, "plaque", "和氣生財", (-1.85, 2.75, Z0 + 0.06), cell=0.3)
    # a row of ledgers hanging on nails by the door (账本 strung on cords)
    for k in range(4):
        P.detail.append(kit.bbox(f"hung{k}", (0.16, 0.24, 0.025), (1.2 + k * 0.22, 1.55, Z0 + 0.03), K.paper, 0.004, 1))
        P.detail.append(kit.cylinder(f"hungnail{k}", 0.004, 0.02, (1.2 + k * 0.22, 1.72, Z0 + 0.02), K.iron, axis="z", verts=5))
    return P


def right_wall(K):
    P = Parts()
    P += props.strongbox_simple(K, "strongbox", X1 - 0.5, -0.5, rot_y=-math.pi / 2)
    # a payment counter with a grille (the window where money came in) along the right wall's front part
    P.detail.append(kit.bbox("counter", (0.55, 1.0, 1.8), (X1 - 0.3, 0.5, 1.7), K.brown, 0.01, 1))
    P.detail.append(kit.bbox("counter_top", (0.65, 0.05, 1.9), (X1 - 0.32, 1.02, 1.7), K.brown, 0.008, 1))
    for k in range(9):
        P.detail.append(kit.cylinder(f"grille{k}", 0.012, 0.9, (X1 - 0.52, 1.5, 0.9 + k * 0.2), K.brown, verts=6))
    P.detail.append(kit.bbox("grille_top", (0.06, 0.06, 1.85), (X1 - 0.52, 1.97, 1.7), K.brown, 0.006, 1))
    P.detail.append(kit.lathe("jar", [(0.0, 0.0), (0.12, 0.0), (0.16, 0.18), (0.14, 0.32), (0.08, 0.36), (0.0, 0.36)],
                              (X1 - 0.5, 0.0, -1.2), K.clay, 14))
    P.detail.append(kit.bbox("coalbox", (0.5, 0.35, 0.4), (X1 - 0.35, 0.175, -2.4), K.wood, 0.01, 1))
    return P


def floor_dress(K):
    """The floor before and beside the head desk (the rest view's lower third): a worn rug under the desk, the clerk's
    brazier with the last coals of the night, a chest of old ledgers with two tied bundles beside it, a basket of
    spoiled pages."""
    P = Parts()
    rug = kit.mat(K, "rug", color=(0.2, 0.07, 0.05), rough=1.0)
    P.detail.append(kit.bbox("rug", (2.6, 0.01, 1.9), (DESK[0] - 0.1, 0.005, DESK[1] + 0.45), rug, 0.003, 1))
    P.detail.append(kit.bbox("rug_border", (2.4, 0.012, 1.7), (DESK[0] - 0.1, 0.006, DESK[1] + 0.45),
                             kit.mat(K, "rug_field", color=(0.11, 0.05, 0.045), rough=1.0), 0.003, 1))
    P += props.brazier(K, "brazier", DESK[0] - 0.9, DESK[1] + 0.75, watts=5.0)
    P += props.ledger_chest(K, "ledger_chest", -1.75, -1.25, rot_y=0.35)
    P += props.paper_basket(K, "basket", DESK[0] + 0.45, DESK[1] + 1.1)
    return P


def build(K):
    P = Parts()
    P += shell(K)
    hp, desk, ai = head_desk(K)
    P += hp
    P += side_desk(K)
    P += back_wall(K)
    P += right_wall(K)
    silk = props.lantern_silk_material(K, "lantern_silk")
    P += kit.hanging_lantern(K, "room_lantern", (-1.6, H - 0.55, -1.0), silk, r=0.17, h=0.4, watts=26.0)
    P.detail.append(kit.cylinder("room_lantern_cord", 0.004, 0.55, (-1.6, H - 0.275, -1.0), K.cord, verts=5))
    P += floor_dress(K)

    kit.world(color=(0.02, 0.024, 0.035), strength=1.0)
    atmos.configure(bounds=(X0, X1, Z0, Z1), grime=0.6, ao=(0.6, 0.6), bounces=3, cam=CAM)

    marker("camera", "rest", CAM, look_at=CAM_LOOK, fov=CAM_FOV)
    marker("character", "felix", (1.6, 0.0, 1.0), look_at=(desk[0], 0.0, desk[2]), who="felix", height=1.45,
           note="by the head clerk's desk, a step back from it, looking at the ledger")

    shots = [("camera", "rest", "room2-rest.png"), ("focus", "ledger", "room2-focus-ledger.png"),
             ("focus", "abacus", "room2-focus-abacus.png"), ("focus", "strip", "room2-focus-strip.png")]
    dx, top, dz = desk
    shot("page", (dx - 0.36, top + 0.45, dz + 0.08), (dx - 0.37, top, dz + 0.06), 32.0)
    shot("plaque", (-1.85, 2.0, 0.4), (-1.85, 2.7, Z0), 40.0)
    shot("strip", (ai["strip"][0], ai["strip"][1] + 0.22, ai["strip"][2] + 0.05), ai["strip"], 30.0)
    shots += [("shot", "page", "room2-text-ledger.png"), ("shot", "plaque", "room2-text-plaque.png"),
              ("shot", "strip", "room2-text-strip.png")]
    return P, shots

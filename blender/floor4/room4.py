# Floor 4 · Room 4 · 失物招领 Lost property (change characters, and count them).
# The real device: steel shelves of luggage behind a counter; three pieces carry manila luggage labels whose letters
# are handwritten cells (display.lab0 .. lab2, 8 cells, '#' is an ink blot). When the repair is right the blots fade
# and the labels read clearly. The clue: the clerk's note on the counter, half under the base of the lit desk lamp
# (clue.note; pickable.desklamp moves the lamp aside). Moving parts: the desk lamp (slides aside), the school bag on
# the top shelf (part.schoolbag, slides down when solved) and the suitcase that falls in the fright (part.suitcase).
#
# Nothing a part leaves behind: the Cycles bake treats every object as a fixed occluder, so a part the game moves would
# print its shadow (and a black footprint where it stands) into the lightmap of whatever it stands on, and the print stays
# when the part leaves. These three parts therefore cast no shadow and block no bounced light (no_baked_shadow); they are
# still baked themselves. The lamp's warm pool on the counter stays: it is the lamp's own light, a spot that does what
# the shade did (shade_as_spot). Its bulb hangs from the lamp node so it travels with the lamp (hang_from).
import math

import bpy

import dressing
import kit
import props
from kit import FONT_EN, FONT_ZH, Parts
from lib import atmos
from lib.geo import T, bbox, cylinder, lathe
from lib.lettering import Line, quad
from lib.markers import marker

LIGHTMAP = 2048

X0, X1, Z0, Z1 = -4.5, 4.5, -5.4, 2.0
DOOR_X, DOOR_W, DOOR_H = 3.4, 1.1, 2.3
SH_X0, SH_X1, SH_D = -4.3, 2.3, 0.55
LEVELS = (0.12, 0.6, 1.08, 1.56, 2.04)
COUNTER_Z = -2.6                              # the counter's front face
LAMP = (0.85, -2.92)                          # the desk lamp on the counter (x, z)
LAMP_TURN = 0.5                               # turned about the vertical by this much (rad)
SHADE_TILT = 0.45                             # props.desk_lamp tilts the shade forward by this much (rad)
SHADE_CUT = math.radians(150.0)               # the shade's opening seen from the bulb: a cone this wide (full angle)


def shelf_top(i):
    return LEVELS[i] + 0.0125


def no_baked_shadow(*objs):
    """Parts the game moves must leave nothing in the lightmaps: no shadow, no blocked bounce light (they are still
    baked themselves, so they are lit like everything else)."""
    for o in objs:
        o.visible_shadow = False
        o.visible_diffuse = False


def hang_from(child, parent):
    """Parent child to parent without moving it: in the GLB it becomes the parent's child node, so the game moving
    the parent (the lamp slides aside) takes it along."""
    bpy.context.view_layer.update()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()


def shade_as_spot(light_name, turn=LAMP_TURN, tilt=SHADE_TILT, cut=SHADE_CUT, blend=0.3):
    """props.desk_lamp bakes its warm light as a point light inside the shade, and the shade used to block what went up
    and sideways. The lamp now casts no shadow (no_baked_shadow), so the shade's cut-off is a spot instead: same power,
    same place, a cone that opens down and forward like the shade (tilted forward by `tilt`, turned by `turn`)."""
    ob = bpy.data.objects[light_name]
    ob.data.type = "SPOT"
    ld = bpy.data.lights[ob.data.name]
    ld.spot_size = cut
    ld.spot_blend = blend
    aim = T(math.sin(turn) * math.sin(tilt), -math.cos(tilt), math.cos(turn) * math.sin(tilt))   # game axes: forward is +z
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = aim.to_track_quat("-Z", "Y")
    return ob


def luggage(K):
    """What is on the shelves. Returns Parts; the labelled pieces carry display rows."""
    P = Parts()
    zf = Z0 + SH_D                               # the shelves' front edge
    zc = Z0 + 0.32
    pieces = []
    # bottom: a crate, sacks, a big suitcase on end
    pieces += [bbox("crate", (0.7, 0.42, 0.5), (-3.7, shelf_top(0) + 0.21, zc), K.wood_dark, 0.01, 1),
               bbox("sack_a", (0.6, 0.4, 0.45), (-2.8, shelf_top(0) + 0.2, zc), K.canvas, 0.12, 3),
               bbox("sack_b", (0.5, 0.34, 0.42), (-2.2, shelf_top(0) + 0.17, zc + 0.02), K.canvas, 0.1, 3, 0.2)]
    pieces += props.suitcase(K, "big", 0.9, shelf_top(0), zc, 0.7, 0.45, 0.24, K.leather, standing=True)
    pieces += props.holdall(K, "hold_low", 1.7, shelf_top(0), zc, 0.55, 0.3, 0.3, K.cloth)
    pieces += props.suitcase(K, "low_a", -1.35, shelf_top(0), zc, 0.62, 0.42, 0.2, K.leather_blue)
    pieces += props.suitcase(K, "low_b", -1.3, shelf_top(0) + 0.2, zc, 0.56, 0.38, 0.18, K.leather)
    pieces += props.holdall(K, "low_c", -0.45, shelf_top(0), zc, 0.5, 0.3, 0.28)
    # shelf 1
    pieces += props.suitcase(K, "s1a", -3.7, shelf_top(1), zc, 0.55, 0.38, 0.18, K.leather_red, standing=True)
    pieces += props.bedroll(K, "roll1", -2.9, shelf_top(1), zc, 0.6, 0.14)
    pieces += props.suitcase(K, "lab0_case", -1.45, shelf_top(1), zc, 0.62, 0.4, 0.2, K.leather, standing=True)
    pieces += props.thermos(K, "thermos_a", -0.55, shelf_top(1), zc + 0.05, K.cloth)
    pieces += props.thermos(K, "thermos_b", -0.38, shelf_top(1), zc - 0.08, K.leather_red)
    pieces += props.holdall(K, "hold1", 0.6, shelf_top(1), zc, 0.6, 0.3, 0.3)
    pieces.append(lathe("basin", [(0.0, 0.0), (0.12, 0.0), (0.2, 0.08), (0.21, 0.09), (0.19, 0.09), (0.11, 0.012),
                                  (0.0, 0.012)], (1.6, shelf_top(1), zc), K.enamel_white, 22))
    # shelf 2
    pieces += props.holdall(K, "hold2", -3.5, shelf_top(2), zc, 0.65, 0.32, 0.3, K.cloth)
    pieces += props.suitcase(K, "lab1_case", -1.2, shelf_top(2), zc, 0.58, 0.36, 0.18, K.leather_blue, standing=True)
    pieces += props.suitcase(K, "s2b", 0.0, shelf_top(2), zc, 0.6, 0.4, 0.18, K.leather, standing=False)
    pieces += props.suitcase(K, "s2c", 0.02, shelf_top(2) + 0.18, zc, 0.55, 0.36, 0.16, K.leather_red, standing=False)
    pieces += props.bedroll(K, "roll2", 1.2, shelf_top(2), zc, 0.7, 0.15, 0.1)
    pieces += props.suitcase(K, "s2d", -2.45, shelf_top(2), zc, 0.5, 0.34, 0.17, K.leather_red, standing=True)
    pieces.append(bbox("box2", (0.4, 0.3, 0.38), (1.95, shelf_top(2) + 0.15, zc), K.manila, 0.008, 1, -0.1))
    # shelf 3
    pieces += props.suitcase(K, "s3a", -3.6, shelf_top(3), zc, 0.5, 0.34, 0.17, K.leather_blue, standing=True)
    pieces += props.suitcase(K, "lab2_case", -1.35, shelf_top(3), zc, 0.6, 0.38, 0.2, K.leather_red, standing=True)
    pieces += props.holdall(K, "hold3", -0.2, shelf_top(3), zc, 0.5, 0.26, 0.28)
    pieces.append(bbox("box3", (0.5, 0.3, 0.4), (1.0, shelf_top(3) + 0.15, zc), K.manila, 0.008, 1))
    pieces += props.bedroll(K, "roll3", -2.55, shelf_top(3), zc, 0.6, 0.13, 0.15)
    pieces.append(bbox("box3b", (0.4, 0.24, 0.35), (1.6, shelf_top(3) + 0.12, zc), K.manila, 0.008, 1, 0.15))
    # top: boxes and a bedroll (the school bag and the falling suitcase are separate, below)
    pieces.append(bbox("box4", (0.6, 0.28, 0.42), (-3.6, shelf_top(4) + 0.14, zc), K.manila, 0.008, 1))
    pieces += props.bedroll(K, "roll4", -2.6, shelf_top(4), zc, 0.65, 0.13, -0.1)
    pieces.append(bbox("box4b", (0.45, 0.2, 0.4), (1.5, shelf_top(4) + 0.1, zc), K.manila, 0.008, 1))
    pieces.append(bbox("box4c", (0.42, 0.18, 0.36), (-0.45, shelf_top(4) + 0.09, zc), K.manila, 0.008, 1, 0.1))
    pieces += props.holdall(K, "hold4", 2.0, shelf_top(4), zc, 0.4, 0.22, 0.26, K.cloth)
    P.detail.append(props.merged(pieces, "luggage"))

    # the three labels, hung from the handles of the labelled cases, facing the counter
    texts = ["DON##UAN", "#UIYAN#", "S#ZHO#"]
    for k, (case_x, lvl, case_h) in enumerate(((-1.45, 1, 0.4), (-1.2, 2, 0.36), (-1.35, 3, 0.38))):
        tie = (case_x + 0.05, shelf_top(lvl) + case_h + 0.012, zc)
        at = (case_x + 0.02, shelf_top(lvl) + case_h * 0.55, zc + 0.115)
        P += props.label_tag(K, f"lab{k}", K.atlas_label, at, texts[k], count=8, rot_y=0.04 * (k - 1), string_to=tie)

    # the school bag on the top shelf (slides down at the end) and the suitcase that falls in the fright
    bag = [bbox("schoolbag_body", (0.3, 0.34, 0.13), (-1.2, shelf_top(4) + 0.17, zf - 0.12), K.leather_red, 0.04, 3),
           bbox("schoolbag_flap", (0.28, 0.16, 0.02), (-1.2, shelf_top(4) + 0.25, zf - 0.05), K.leather_red, 0.015, 2),
           bbox("schoolbag_buckle", (0.04, 0.03, 0.01), (-1.2, shelf_top(4) + 0.18, zf - 0.039), K.brass, 0.004, 1)]
    schoolbag = props.merged(bag, "schoolbag")
    P.dynamic.append(schoolbag)
    props.part("schoolbag", "schoolbag", (-1.2, shelf_top(4), zf - 0.12), slide_to=[-1.2, 1.02, COUNTER_Z - 0.3])
    fall = props.suitcase(K, "suitcase_fall", 0.25, shelf_top(4), zf - 0.2, 0.6, 0.4, 0.2, K.leather, standing=False)
    suitcase_fall = props.merged(fall, "suitcase_fall")
    P.dynamic.append(suitcase_fall)
    props.part("suitcase", "suitcase_fall", (0.25, shelf_top(4), zf - 0.2), fall_to=[0.25, 0.0, Z0 + 1.2])
    no_baked_shadow(schoolbag, suitcase_fall)       # both leave the top shelf: no footprint on it, no shadow on the wall
    return P


def counter_top_things(K):
    """On the counter: the ledger, the stamp and its pad, a bell, a mug; the lamp and the note under it."""
    P = Parts()
    y = 1.0
    zc = COUNTER_Z - 0.3
    P.detail += [
        bbox("ledger_cover", (0.5, 0.012, 0.34), (-0.7, y + 0.006, zc), K.leather_blue, 0.004, 1),
        quad("ledger_l", 0.235, 0.32, (-0.82, y + 0.014, zc), K.paper, rot_y=0.0, tilt=-math.pi / 2),
        quad("ledger_r", 0.235, 0.32, (-0.58, y + 0.014, zc), K.paper, rot_y=0.0, tilt=-math.pi / 2),
        cylinder("pen", 0.005, 0.14, (-0.45, y + 0.02, zc + 0.05), K.black, axis="x", verts=6),
        bbox("stamp_pad", (0.12, 0.02, 0.08), (-0.1, y + 0.01, zc - 0.05), K.leather_red, 0.004, 1),
        cylinder("stamp", 0.022, 0.08, (0.05, y + 0.04, zc - 0.06), K.wood_dark, verts=10),
        lathe("bell", [(0.0, 0.0), (0.05, 0.0), (0.05, 0.01), (0.045, 0.035), (0.02, 0.05), (0.008, 0.06), (0.0, 0.062)],
              (1.7, y, zc + 0.12), K.brass, 16),
        cylinder("mug", 0.04, 0.09, (1.35, y + 0.045, zc - 0.1), K.enamel_navy, verts=14),   # white clips in the lamp's pool
    ]
    # the desk lamp (lit, warm; moves aside when clicked) and the clerk's note half under its base
    lx, lz = LAMP
    lamp = props.desk_lamp(K, "desklamp", lx, y, lz, rot_y=LAMP_TURN, watts=100.0, dynamic=True)
    body, bulb = lamp.dynamic[0], lamp.unbaked[0]
    no_baked_shadow(body)                           # the lamp slides aside: no footprint, no shadow stays on the counter
    shade_as_spot("bake_desklamp")                  # its warm pool on the counter stays
    hang_from(bulb, body)                           # the glowing bulb goes with the lamp
    P += lamp
    marker("pickable", "desklamp", (lx, y + 0.2, lz), node="desklamp", w=0.25, h=0.45, move_to=[lx + 0.35, y, lz - 0.05])
    marker("lamp", "desk", (lx, y + 0.34, lz + 0.2), mesh="desklamp_bulb", flicker=0, state="on", kind="bulb", w=0.1)
    note = (lx - 0.02, y + 0.0015, lz + 0.07)           # a corner sticks out in front of the base
    P += props.clue(K, "note", 0.15, 0.1, note, kind="paper", rot_y=0.12, tilt=-math.pi / 2, nudge_after=60,
                    under="desklamp")
    return P


def dress(K):
    """Lost property after hours: a bucket of unclaimed umbrellas, a clerk's coat on its hook, a ladder against the wall,
    a stack of boxes, a child's red shoe on the counter with a tag, the tear-off calendar, pipes and speakers."""
    dressing.materials(K)
    P = Parts()
    P += dressing.umbrella_stand(K, "umbrellas", 4.0, -3.45, n=8, seed=3)
    P += dressing.coat_on_hook(K, "coat", X1 - 0.01, 1.75, -5.0, rot_y=-math.pi / 2)
    P += dressing.ladder(K, "ladder", -1.6, 2.05, X1 - 0.08, X1 - 0.8, along_x=True)
    P += dressing.boxes_stack(K, "boxes", -3.85, -1.9, rot_y=0.3)
    P += dressing.boxes_stack(K, "boxes_b", 3.75, 1.05, rot_y=-0.5)
    # on the counter: the red shoe from the waiting room, tagged
    P += dressing.child_shoe(K, "shoe", -3.1, -2.93, rot_y=0.5, y=1.0)
    P.detail.append(quad("shoe_tag", 0.055, 0.085, (-3.02, 1.012, -2.82), K.manila, 0.7, tilt=-math.pi / 2))
    P += dressing.litter(K, "litter", 6, 22, (X0 + 0.4, X1 - 0.4, -2.3, Z1 - 0.4), [(-4.08, -0.2, 0.8), (4.1, -2.6, 0.3), (-3.85, -1.9, 0.5)])
    P += dressing.cable_run(K, "cable_floor", [(X0 + 0.3, 0.008, -1.6), (X0 + 1.0, 0.008, -1.5), (X0 + 1.4, 0.008, -1.0), (X0 + 1.2, 0.008, -0.2)], 0.01)
    # walls
    P.detail.append(K.letters.face("calendar", 0.24, 0.34, (X1 - 0.004, 1.85, -4.35), [
        Line("1996", FONT_EN, 0.045, 0, 0.12), Line("9月", FONT_ZH, 0.05, 0, 0.06), Line("27", FONT_EN, 0.12, 0, -0.04),
        Line("星期五", FONT_ZH, 0.03, 0, -0.14)], bg=(0.82, 0.8, 0.72), ink=(0.5, 0.08, 0.06), rot_y=-math.pi / 2, grime=0.4, tex="paper"))
    P += dressing.board_with_notes(K, "board_rules", X1 - 0.025, 1.8, -3.5, 0.6, 0.8, [
        (0.4, 0.52, 0.0, 0.0, 0.02, [Line("保管须知", FONT_ZH, 0.055, 0, 0.19), Line("无人认领的物品", FONT_ZH, 0.026, 0, 0.1),
                                      Line("三十天后处理", FONT_ZH, 0.026, 0, 0.04), Line("贵重物品请交公安", FONT_ZH, 0.026, 0, -0.04),
                                      Line("郑州站 · 失物招领处", FONT_ZH, 0.02, 0, -0.18)]),
    ], rot_y=-math.pi / 2)
    P += dressing.fuse_box(K, "fuse", X1, 1.15, -0.4, rot_y=-math.pi / 2, open_door=0.5)
    P += dressing.extinguisher(K, "ext", X0 + 0.07, 0.85, 1.2, rot_y=math.pi / 2)
    # overhead
    P += dressing.ceiling_fan(K, "fan", -1.0, -1.9, rod=0.55, blade=0.6)
    P += dressing.horn_speaker(K, "horn_a", X0 + 0.1, 3.6, -3.4, aim=(1.0, -0.25, 0.2))
    P += dressing.horn_speaker(K, "horn_b", X1 - 0.1, 3.6, 0.2, aim=(-1.0, -0.25, 0.1))
    P += dressing.cctv(K, "cctv_a", X1 - 0.3, 3.5, Z1 - 0.3, aim=(-0.7, -0.45, -0.9))
    P += dressing.pipes_along(K, "pipe_back", [(X0 + 0.1, 3.9, Z0 + 0.12), (X1 - 0.1, 3.9, Z0 + 0.12)], 0.035)
    P += dressing.pipes_along(K, "pipe_left", [(X0 + 0.12, 3.85, Z0 + 0.12), (X0 + 0.12, 3.85, Z1 - 0.1)], 0.03)
    P += dressing.cable_run(K, "cable_sag", [(-4.0, 3.72, -2.0), (-2.6, 3.5, -2.0), (-1.2, 3.46, -2.1), (0.2, 3.5, -2.0), (1.6, 3.72, -2.0)], 0.008)
    return dressing.consolidate(K, P)


def build(K):
    props.materials(K)
    dressing.materials(K)
    K.atlas_label = props.label_atlas(K)
    P = Parts()
    P += kit.hall(K, X0, X1, Z0, Z1, back_holes=[(DOOR_X - DOOR_W / 2, DOOR_X + DOOR_W / 2, 0.0, DOOR_H)])
    P += props.shelving(K, "shelves", SH_X0, SH_X1, Z0, depth=SH_D, levels=LEVELS, top=2.25, bays=3)
    P += luggage(K)
    P += props.counter(K, "counter", X0, 2.3, COUNTER_Z, height=1.0, depth=0.6, front_mat=K.steel, top_mat=K.counter_top)
    P += counter_top_things(K)
    P += props.chair(K, "clerk_chair", -0.3, -3.6, rot_y=math.pi + 0.3)

    marker("focus", "labels", (-1.0, 1.32, -1.5), look_at=(-1.3, 1.22, Z0 + 0.45), focus_fov=26.0)
    marker("focus", "counter", (LAMP[0] - 0.25, 1.65, LAMP[1] + 0.95), look_at=(LAMP[0] - 0.02, 1.0, LAMP[1] + 0.02),
           focus_fov=34.0)

    # the door to the platform, its sign, the clock; the lost-property sign over the shelves; the claim notice
    P += kit.doorway(K, DOOR_X, Z0, to=5, w=DOOR_W, h=DOOR_H)
    P += kit.sign(K, "sign_platform", DOOR_X, 2.76, Z0 + 0.03, 1.3, 0.34, "站台", "PLATFORM  →")
    P += kit.station_clock(K, DOOR_X, 3.48, Z0, r=0.28, cid="lost")
    P += kit.sign(K, "sign_lost", -1.0, 2.95, Z0 + 0.03, 3.0, 0.5, "失 物 招 领", "LOST PROPERTY")
    P.detail.append(K.letters.face("claim_notice", 0.6, 0.8, (X0 + 0.004, 1.95, -0.9), [
        Line("认领须知", FONT_ZH, 0.07, 0, 0.3),
        Line("CLAIMS", FONT_EN, 0.035, 0, 0.22),
        Line("一、凭车票认领。", FONT_ZH, 0.035, -0.25, 0.1, "LEFT"),
        Line("二、请说明物品特征。", FONT_ZH, 0.035, -0.25, 0.03, "LEFT"),
        Line("三、保管期三十天。", FONT_ZH, 0.035, -0.25, -0.04, "LEFT"),
        Line("郑州站 · 失物招领处", FONT_ZH, 0.03, 0, -0.3),
    ], bg=(0.82, 0.8, 0.72), ink=(0.14, 0.12, 0.12), rot_y=math.pi / 2, grime=0.35, tex="paper"))
    P.detail += props.tape_strips(K, "claim", 0.6, 0.8, (X0 + 0.004, 1.95, -0.9), rot_y=math.pi / 2)
    P += kit.bench(K, "bench_wall", X0 + 0.42, -0.2, 1.8, rot_y=math.pi / 2)
    P += kit.litter_bin(K, "bin_a", X1 - 0.4, -2.6)

    # light: four fittings, one flickering, one dead; the desk lamp is the warm one
    grid = [(-2.2, -4.0), (1.4, -4.0), (-2.2, -0.8), (1.4, -0.8)]
    for k, (x, z) in enumerate(grid):
        lid = f"L{k + 1}"
        P += kit.fluorescent(K, lid, x, z, flicker=lid == "L4", off=lid == "L2", rot_y=math.pi / 2, watts=120.0, spread=125.0, up=0.3)
    kit.world(0.25)
    atmos.configure(bounds=(X0, X1, Z0, Z1), grime=1.2, wet=0.35, bounces=3, ao=(0.6, 0.6),
                    paths=[(0.9, 1.8, 0.5, -2.2, 0.9), (-3.5, -2.0, 2.0, -2.0, 0.5), (3.2, -2.3, DOOR_X, -5.0, 0.6)],
                    puddles=[(3.75, -3.1, 0.38, 0.9)],
                    drips=[("z", Z0, DOOR_X - 1.1, 2.4, 1.0, 0.06, 0.5), ("z", Z0, -4.2, 3.2, 1.6, 0.06, 0.4),
                           ("x", X0, -0.9, 2.5, 1.2, 0.06, 0.45), ("x", X1, -4.35, 2.2, 1.0, 0.06, 0.5), ("x", X1, -0.5, 3.0, 1.5, 0.06, 0.4)])
    P += dress(K)

    marker("camera", "rest", (0.9, 1.6, 1.0), look_at=(-0.6, 1.3, Z0), fov=55.0)
    # where Felix may stand when nobody looks: in the dark clerk's aisle under the dead tube, at the shelves' left end and
    # in the doorway of the platform door
    marker("scare", "dark_aisle", (1.0, 0.0, -4.55), look_at=(1.0, 0.0, Z0), note="behind the counter, under the dead tube L2, facing the shelves")
    marker("scare", "shelf_end", (-3.2, 0.0, -2.0), look_at=(-3.2, 0.0, Z0), note="at the left end of the counter, beside the boxes, facing the shelves")
    marker("scare", "umbrellas", (3.4, 0.0, -2.6), look_at=(4.0, 0.0, -3.45), note="by the bucket of umbrellas, facing it")
    marker("fx", "umbrella_drip", (3.85, 0.5, -3.1), kind="drip", radius=0.1, note="water running off the umbrellas into the puddle")
    marker("fx", "lamp_dust", (LAMP[0], 1.45, LAMP[1]), kind="dust", radius=0.5, note="dust in the desk lamp's cone")
    return P, [("camera", "rest", "room4-rest.png"), ("focus", "labels", "room4-focus.png"),
               ("focus", "counter", "room4-counter.png")]



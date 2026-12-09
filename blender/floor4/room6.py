# Floor 4 · Bonus · 检票口 The ticket gate and the station master's office (compare two strings).
# The concourse in front of the gate to the platform. The real device: the ticket gate, two steel booths with a pair
# of chrome swing gates between them (part.gate: gate_l_hinge / gate_r_hinge) and, on the left booth, a small
# split-flap screen under a painted 密码 PASSWORD plate (flapRow.pw, 5 flaps). A roller shutter is rolled up in its box
# over the gate opening (part.shutter; comes down for 15 s after three wrong passwords). Beyond the gate a passage
# runs to the platform edge, where Felix waits facing the track; the train comes in from the dark on the right
# (path.train0 -> path.train1). On the left, the station master's office behind a glazed partition: on its back
# wall hangs the codebook (clue.codebook, a blank card the game draws the five rows on).
import math

import dressing
import kit
import props
from kit import FONT_EN, FONT_ZH, Parts
from lib import atmos
from lib.geo import bbox, box, cylinder, empty, lathe, world_uvs
from lib.lettering import Line, quad
from lib.markers import marker

LIGHTMAP = 2048

X0, X1, Z0, Z1 = -5.2, 5.0, -6.0, 2.0
GATE_X, GATE_W, GATE_H = 0.9, 2.6, 2.6
WIN = (-4.7, -2.9, 0.85, 2.25)                # the office window: x0, x1, y0, y1
ODOOR_X, ODOOR_W, ODOOR_H = -2.2, 0.9, 2.15   # the office door
OFFICE = (-5.2, -1.4, Z0 - 0.1, Z0 - 3.6)     # x0, x1, z front, z back
PF_EDGE = -12.6                               # the platform edge beyond the passage


def gate(K):
    """The two booths, the swing gates, the flap screen and its plate, the shutter and its box."""
    P = Parts()
    zg = Z0 + 0.35                                    # the gate line, a little in front of the wall
    bx_l, bx_r = GATE_X - 1.05, GATE_X + 1.05
    for nm, bx in (("l", bx_l), ("r", bx_r)):
        P.detail.append(bbox(f"booth_{nm}", (0.42, 1.0, 0.9), (bx, 0.5, zg), K.steel, 0.02, 2))
        P.detail.append(bbox(f"booth_{nm}_top", (0.46, 0.04, 0.94), (bx, 1.02, zg), K.wood_dark, 0.01, 1))
        P.detail.append(box(f"booth_{nm}_kick", (0.4, 0.08, 0.86), (bx, 0.04, zg), K.black))
    # the swing gates: chrome tube frames, hinged on the booths, meeting in the middle
    span = (bx_r - 0.21) - (bx_l + 0.21)
    lw = span / 2 - 0.01
    for nm, hx, sgn in (("l", bx_l + 0.21, 1), ("r", bx_r - 0.21, -1)):
        hinge = empty(f"gate_{nm}_hinge", (hx, 0.0, zg))
        tubes = []
        for y in (0.35, 0.95):
            tubes.append(cylinder(f"gate_{nm}_rail{y}", 0.018, lw, (sgn * lw / 2, y, 0), K.chrome, axis="x", verts=8))
        for k in range(4):
            tubes.append(cylinder(f"gate_{nm}_bar{k}", 0.012, 0.6, (sgn * (0.03 + k * (lw - 0.06) / 3), 0.65, 0), K.chrome, verts=6))
        leaf = props.merged(tubes, f"gate_{nm}_leaf")
        leaf.visible_shadow = False                    # the gates swing: no shadow or footprint in the lightmaps
        leaf.visible_diffuse = False
        leaf.parent = hinge
        P.dynamic.append(leaf)
    props.part("gate", "gate_l_hinge", (GATE_X, 0.0, zg), right="gate_r_hinge", axis="y", open=1.4, w=span, h=0.95)
    # the flap screen on a stand on the left booth, facing the concourse, and its plate
    sx, sy, sz = bx_l, 1.42, zg + 0.3
    pitch, cell = 0.13, (0.11, 0.147)
    P.detail.append(bbox("pw_case", (5 * pitch + 0.14, 0.26, 0.14), (sx, sy, sz - 0.07), K.steel, 0.012, 2))
    P.detail.append(box("pw_face", (5 * pitch + 0.08, 0.2, 0.01), (sx, sy, sz + 0.002), K.flap_case))
    P.detail.append(cylinder("pw_stand", 0.025, 0.3, (sx, 1.17, sz - 0.07), K.iron, verts=8))
    P.detail.append(bbox("pw_plate", (5 * pitch + 0.14, 0.12, 0.02), (sx, sy + 0.2, sz - 0.07), K.board, 0.004, 1))
    P.detail.append(K.letters.face("pw_plate_face", 5 * pitch + 0.12, 0.1, (sx, sy + 0.2, sz - 0.059),
                                   [Line("密码  PASSWORD", FONT_ZH, 0.05, 0, 0.0)], bg=kit.SIGN_BG, ink=kit.SIGN_INK))
    P += props.flap_row(K, "pw", K.atlas_flap, sx - 2 * pitch, sy, sz + 0.007, 5, "", cell=cell, pitch=pitch)
    # the roller shutter rolled up in its box over the opening; the game brings it down
    sh_h = GATE_H
    slats = []
    for s in range(int(sh_h / 0.08)):
        sl = bbox(f"gsh_slat{s}", (GATE_W + 0.1, 0.075, 0.016), (GATE_X, GATE_H + 0.06 + s * 0.08, Z0 - 0.16), K.grey, 0.006, 1)
        slats.append(sl)
    sh = props.merged(slats, "gate_shutter")
    sh.visible_shadow = False                          # it comes down in the fright: no shadow in the lightmaps
    sh.visible_diffuse = False
    P.dynamic.append(sh)
    # rolled up behind the wall over the opening (hidden); it comes down just behind the opening
    props.part("shutter", "gate_shutter", (GATE_X, GATE_H + sh_h / 2, Z0 - 0.16), axis="y", down=-sh_h, w=GATE_W, h=sh_h)
    P.static.append(bbox("shutter_box", (GATE_W + 0.3, 0.36, 0.34), (GATE_X, GATE_H + 0.2, Z0 + 0.17), K.steel, 0.015, 2))
    for k, gx in enumerate((GATE_X - GATE_W / 2 - 0.05, GATE_X + GATE_W / 2 + 0.05)):
        P.static.append(box(f"shutter_guide{k}", (0.06, GATE_H, 0.08), (gx, GATE_H / 2, Z0 - 0.16), K.iron))
    return P, (sx, sy, sz)


def passage(K):
    """Beyond the gate: a tiled passage to the platform edge, the track across, the far wall; dim and cold."""
    P = Parts()
    x0, x1 = GATE_X - 1.6, GATE_X + 1.6
    za, zb = Z0 - 0.1, PF_EDGE + 2.5
    fl = box("pas_floor", (x1 - x0, 0.1, za - zb), ((x0 + x1) / 2, -0.05, (za + zb) / 2), K.terrazzo)
    world_uvs(fl, 1.0)
    ce = box("pas_ceil", (x1 - x0, 0.1, za - zb), ((x0 + x1) / 2, 3.2, (za + zb) / 2), K.ceiling)
    world_uvs(ce, 2.0)
    P.static += [fl, ce]
    P += kit.wall(K, "pas_l", "left", x0, (zb, za))
    P += kit.wall(K, "pas_r", "right", x1, (zb, za))
    # the platform: a strip along the edge, the track bed below, a tiled wall far across
    px0, px1 = -9.0, 12.0
    pf = box("pf2_floor", (px1 - px0, 0.1, zb - PF_EDGE), ((px0 + px1) / 2, -0.05, (zb + PF_EDGE) / 2), K.terrazzo)
    world_uvs(pf, 1.0)
    P.static.append(pf)
    P.static.append(box("pf2_line", (px1 - px0, 0.006, 0.1), ((px0 + px1) / 2, 0.003, PF_EDGE + 1.0), K.yellow))
    P.static.append(box("pf2_wall", (px1 - px0, 0.95, 0.1), ((px0 + px1) / 2, -0.475, PF_EDGE - 0.05), K.concrete))
    tz = PF_EDGE - 1.8
    bed = box("ballast2", (px1 - px0, 0.3, 4.0), ((px0 + px1) / 2, -1.32, tz), K.ballast)
    world_uvs(bed, 1.0)
    P.static.append(bed)
    for side in (-1, 1):
        P.static.append(box(f"rail2{side}", (px1 - px0, 0.14, 0.07), ((px0 + px1) / 2, -1.02, tz + side * 0.7175), K.rail))
    P += kit.wall(K, "far2", "back", PF_EDGE - 4.2, (px0, px1))
    P += kit.wall(K, "pf2_front", "front", zb, (px0, px1), holes=[(x0, x1, 0.0, 3.2)])
    ceil2 = box("pf2_ceil", (px1 - px0, 0.1, 4.3 + (zb - PF_EDGE)), ((px0 + px1) / 2, kit.H + 0.05, (zb + PF_EDGE - 4.2) / 2), K.ceiling)
    world_uvs(ceil2, 2.0)
    P.static.append(ceil2)
    P.static.append(box("pf2_wl", (0.1, kit.H + 1.0, 4.3 + (zb - PF_EDGE)), (px0, kit.H / 2 - 0.5, (zb + PF_EDGE - 4.2) / 2), K.dark))
    # the right end stays open: the dark the train comes out of
    # the passage front wall above the gate's passage ceiling is part of the back wall; dim fittings beyond
    P += kit.fluorescent(K, "P0", GATE_X - 0.3, Z0 - 1.3, drop=kit.H - 3.0, rot_y=0.0, watts=48.0, spread=120.0, up=0.3)
    P += kit.fluorescent(K, "P1", GATE_X, Z0 - 3.4, drop=kit.H - 3.0, rot_y=0.0, watts=62.0, spread=122.0, up=0.3)
    P += kit.fluorescent(K, "P2", GATE_X + 0.5, PF_EDGE + 0.6, rot_y=0.0, watts=70.0, spread=124.0, flicker=True)
    marker("path", "train0", (13.0, 1.4, tz), index=0, t=0.0)
    marker("path", "train1", (GATE_X, 1.4, tz), index=1, t=1.0)
    return P


def office(K):
    """The station master's office behind the glazed partition: desk, lamp (off), phone, cap, cabinet, the codebook."""
    P = Parts()
    ox0, ox1, oz0, oz1 = OFFICE
    hh = 3.0
    P.static.append(box("off_floor", (ox1 - ox0, 0.1, oz0 - oz1), ((ox0 + ox1) / 2, -0.05, (oz0 + oz1) / 2), K.wood_dark))
    world_uvs(P.static[-1], 1.2)
    P.static.append(box("off_ceil", (ox1 - ox0, 0.1, oz0 - oz1), ((ox0 + ox1) / 2, hh + 0.05, (oz0 + oz1) / 2), K.ceiling))
    world_uvs(P.static[-1], 2.0)
    for nm, size, at in [("back", (ox1 - ox0, hh, 0.1), ((ox0 + ox1) / 2, hh / 2, oz1 - 0.05)),
                         ("l", (0.1, hh, oz0 - oz1), (ox0 - 0.05, hh / 2, (oz0 + oz1) / 2)),
                         ("r", (0.1, hh, oz0 - oz1), (ox1 + 0.05, hh / 2, (oz0 + oz1) / 2))]:
        ob = box(f"off_{nm}", size, at, K.cream)
        world_uvs(ob, 1.0)
        P.static.append(ob)
    for nm, size, at in [("back", (ox1 - ox0, 1.0, 0.012), ((ox0 + ox1) / 2, 0.5, oz1 + 0.006)),
                         ("l", (0.012, 1.0, oz0 - oz1), (ox0 + 0.006, 0.5, (oz0 + oz1) / 2)),
                         ("r", (0.012, 1.0, oz0 - oz1), (ox1 - 0.006, 0.5, (oz0 + oz1) / 2))]:
        ob = box(f"off_dado_{nm}", size, at, K.steel)
        world_uvs(ob, 1.0)
        P.static.append(ob)
    # the codebook on the back wall: a card in a thin wooden frame (the clue the game draws on)
    cb = (-3.4, 1.6, oz1 + 0.027)
    P.detail.append(bbox("codebook_frame", (0.78, 0.98, 0.025), (cb[0], cb[1], oz1 + 0.0125), K.wood_dark, 0.006, 1))
    P += props.clue(K, "codebook", 0.7, 0.9, cb, kind="card", nudge_after=0)
    P.detail.append(cylinder("codebook_nail", 0.006, 0.03, (cb[0], cb[1] + 0.52, oz1 + 0.02), K.iron, axis="z", verts=6))
    P.detail.append(box("codebook_string", (0.004, 0.06, 0.004), (cb[0], cb[1] + 0.5, oz1 + 0.022), K.paper))
    # desk, chair, phone, the station master's cap, a cabinet, a framed certificate, a coat stand
    P += props.counter(K, "off_desk", -4.3, -2.7, oz1 + 1.95, height=0.78, depth=0.75, front_mat=K.wood_dark)
    P += props.chair(K, "off_chair", -3.5, oz1 + 0.9, rot_y=0.0)
    things = [
        bbox("phone_base", (0.2, 0.07, 0.22), (-3.0, 0.815, oz1 + 1.6), K.black, 0.02, 2),
        bbox("phone_hand", (0.22, 0.04, 0.05), (-3.0, 0.87, oz1 + 1.55), K.black, 0.015, 2),
        lathe("cap_crown", [(0.0, 0.0), (0.12, 0.0), (0.13, 0.05), (0.14, 0.09), (0.0, 0.1)], (-3.8, 0.78, oz1 + 1.62), K.board, 18),
        box("cap_peak", (0.16, 0.01, 0.08), (-3.8, 0.79, oz1 + 1.76), K.black),
        lathe("cap_badge", [(0.0, 0.0), (0.025, 0.0), (0.0, 0.004)], (-3.8, 0.835, oz1 + 1.755), K.brass, 10),
        bbox("ledger6", (0.3, 0.05, 0.22), (-4.1, 0.805, oz1 + 1.5), K.leather_red, 0.006, 1),
    ]
    things[4].rotation_euler.x = math.pi / 2
    P.detail.append(props.merged(things, "office_desk_things"))
    P.detail.append(bbox("cabinet", (0.9, 1.9, 0.45), (-1.95, 0.95, oz1 + 0.25), K.grey, 0.01, 2))
    P.detail.append(box("cabinet_seam", (0.006, 1.8, 0.01), (-1.95, 0.95, oz1 + 0.475), K.black))
    P.detail.append(bbox("certificate", (0.45, 0.34, 0.02), (-4.7, 1.9, oz1 + 0.01), K.wood_dark, 0.004, 1))
    P.detail.append(quad("certificate_paper", 0.39, 0.28, (-4.7, 1.9, oz1 + 0.021), K.paper))
    stand = [cylinder("coat_pole", 0.018, 1.75, (-4.85, 0.875, oz0 - 0.5), K.wood_dark, verts=8),
             cylinder("coat_foot", 0.2, 0.03, (-4.85, 0.015, oz0 - 0.5), K.wood_dark, verts=12),
             bbox("coat", (0.4, 0.9, 0.16), (-4.85, 1.2, oz0 - 0.5), K.board, 0.06, 3)]
    P.detail.append(props.merged(stand, "coat_stand"))
    P += kit.fluorescent(K, "O1", -3.3, (oz0 + oz1) / 2, drop=kit.H - 2.75, rot_y=0.0, watts=30.0)
    return P, cb


def partition(K):
    """The glazed timber partition of the office in the back wall: window frame, glass, the open door, its plate."""
    P = Parts()
    x0, x1, y0, y1 = WIN
    z = Z0 - 0.05
    P.detail.append(box("pt_glass", (x1 - x0, y1 - y0, 0.008), ((x0 + x1) / 2, (y0 + y1) / 2, z), K.glass_clear))
    fr = [bbox("pt_sill", (x1 - x0 + 0.12, 0.06, 0.2), ((x0 + x1) / 2, y0 - 0.03, z + 0.03), K.wood_dark, 0.01, 1),
          bbox("pt_head", (x1 - x0 + 0.12, 0.07, 0.14), ((x0 + x1) / 2, y1 + 0.035, z), K.wood_dark, 0.01, 1),
          bbox("pt_jl", (0.07, y1 - y0, 0.14), (x0 - 0.035, (y0 + y1) / 2, z), K.wood_dark, 0.01, 1),
          bbox("pt_jr", (0.07, y1 - y0, 0.14), (x1 + 0.035, (y0 + y1) / 2, z), K.wood_dark, 0.01, 1)]
    for k in range(1, 3):
        fr.append(box(f"pt_mullion{k}", (0.04, y1 - y0, 0.06), (x0 + (x1 - x0) * k / 3, (y0 + y1) / 2, z), K.wood_dark))
    fr.append(box("pt_transom", (x1 - x0, 0.04, 0.06), ((x0 + x1) / 2, y0 + (y1 - y0) * 0.62, z), K.wood_dark))
    P.detail.append(props.merged(fr, "partition"))
    # the office door, wooden, standing open into the office
    dl, dr = ODOOR_X - ODOOR_W / 2, ODOOR_X + ODOOR_W / 2
    P.detail += [bbox("od_frame_t", (ODOOR_W + 0.12, 0.06, 0.14), (ODOOR_X, ODOOR_H + 0.03, z), K.wood_dark, 0.01, 1),
                 bbox("od_frame_l", (0.06, ODOOR_H, 0.14), (dl - 0.03, ODOOR_H / 2, z), K.wood_dark, 0.01, 1),
                 bbox("od_frame_r", (0.06, ODOOR_H, 0.14), (dr + 0.03, ODOOR_H / 2, z), K.wood_dark, 0.01, 1)]
    leaf = bbox("od_leaf", (ODOOR_W - 0.02, ODOOR_H - 0.02, 0.04), (dr - 0.01 - (ODOOR_W - 0.02) / 2 * math.cos(1.2),
                                                                     ODOOR_H / 2, z - 0.05 - (ODOOR_W - 0.02) / 2 * math.sin(1.2)),
                K.wood_dark, 0.006, 1, rot_y=-1.2)
    P.detail.append(leaf)
    P.detail.append(bbox("od_plate", (0.5, 0.14, 0.015), (ODOOR_X, ODOOR_H + 0.25, Z0 + 0.01), K.board, 0.004, 1))
    P.detail.append(K.letters.face("od_plate_face", 0.48, 0.12, (ODOOR_X, ODOOR_H + 0.25, Z0 + 0.019),
                                   [Line("站长室", FONT_ZH, 0.055, 0, 0.018), Line("STATION MASTER", FONT_EN, 0.026, 0, -0.035)],
                                   bg=kit.SIGN_BG, ink=kit.SIGN_INK))
    return P


def dress(K):
    """The concourse after the last train was called: tickets and litter by the gate, a thermos on the booth, notices and a
    route map, a station-name sign far across the track, pipes, speakers, a dead fan, cables."""
    dressing.materials(K)
    P = Parts()
    P += dressing.thermos_on(K, "thermos", -0.2, 1.04, Z0 + 0.11, K.cloth)
    P += dressing.umbrella(K, "umbrella", X1 - 0.3, -4.55, lean=(0.14, 0.0), y=0.0, length=0.86, mat=K.black)
    P += dressing.child_shoe(K, "shoe", 2.4, -3.2, rot_y=2.0)
    P += dressing.wet_sign(K, "wetsign", -1.8, -1.6, rot_y=-0.3)
    P += dressing.cable_run(K, "cable_floor", [(X0 + 0.3, 0.008, -2.0), (X0 + 1.0, 0.008, -2.6), (X0 + 1.8, 0.008, -3.4), (X0 + 2.2, 0.008, -4.6)], 0.01)
    avoid = [(-0.15, -5.65, 0.6), (1.95, -5.65, 0.6), (X1 - 0.42, -2.6, 1.4), (GATE_X + 1.9, Z0 + 0.45, 0.4)]
    P += dressing.litter(K, "litter", 15, 34, (X0 + 0.4, X1 - 0.4, Z0 + 0.5, Z1 - 0.4), avoid)
    P += dressing.litter(K, "litter_gate", 16, 16, (-1.2, 3.0, -5.3, -3.2), avoid)
    # walls
    # the route map: three stops on one track, each name centred under its dot. The dots are 9 dashes apart, which at this
    # size (FONT_EN 0.04) is 0.201 m centre to centre (measured in Blender; 8 dashes give 0.181 m, 10 give 0.222 m)
    track = "●" + "─" * 9 + "●" + "─" * 9 + "●"
    stop_dx = 0.201
    P.detail.append(K.letters.face("poster_map", 1.0, 0.7, (X1 - 0.008, 1.9, -4.6), [
        Line("全国铁路线路示意图", FONT_ZH, 0.07, 0, 0.25), Line("郑 州 — 巩 县", FONT_ZH, 0.055, 0, 0.1),
        Line(track, FONT_EN, 0.04, 0, -0.04),
        Line("郑州", FONT_ZH, 0.03, -stop_dx, -0.12), Line("荥阳", FONT_ZH, 0.03, 0, -0.12), Line("巩县", FONT_ZH, 0.03, stop_dx, -0.12),
        Line("末班车 23:59", FONT_ZH, 0.045, 0, -0.26, "CENTER", (0.5, 0.08, 0.06))], bg=(0.8, 0.78, 0.68), ink=(0.12, 0.12, 0.14),
        rot_y=-math.pi / 2, grime=0.55, tex="paper"))
    P += dressing.board_with_notes(K, "board_left", X0 + 0.025, 1.8, 0.2, 0.8, 0.6, [
        (0.3, 0.4, -0.16, 0.0, 0.04, [Line("乘车须知", FONT_ZH, 0.05, 0, 0.14), Line("请提前检票", FONT_ZH, 0.03, 0, 0.05),
                                       Line("停止检票后", FONT_ZH, 0.03, 0, -0.01), Line("不得进站", FONT_ZH, 0.03, 0, -0.07)]),
        (0.22, 0.3, 0.22, 0.05, -0.06, [Line("停运", FONT_ZH, 0.08, 0, 0.04), Line("今晚", FONT_ZH, 0.03, 0, -0.08)]),
    ], rot_y=math.pi / 2)
    P += dressing.fuse_box(K, "fuse", X1, 1.2, -0.6, rot_y=-math.pi / 2, open_door=0.5)
    P += dressing.extinguisher(K, "ext", X0 + 0.07, 0.85, -0.9, rot_y=math.pi / 2)
    P += kit.sign(K, "sign_far", 1.0, 2.3, PF_EDGE - 4.2 + 0.03, 2.4, 0.5, "郑 州", "ZHENGZHOU")
    # overhead
    P += dressing.ceiling_fan(K, "fan", -1.0, -2.8, rod=0.55, blade=0.62)
    P += dressing.horn_speaker(K, "horn_a", X0 + 0.1, 3.6, -2.8, aim=(1.0, -0.25, 0.2))
    P += dressing.horn_speaker(K, "horn_b", X1 - 0.1, 3.6, -0.3, aim=(-1.0, -0.25, 0.1))
    P += dressing.cctv(K, "cctv_a", X1 - 0.3, 3.5, Z0 + 0.3, aim=(-0.7, -0.4, 0.9))
    P += dressing.cctv(K, "cctv_b", X0 + 0.3, 3.5, Z1 - 0.3, aim=(0.6, -0.4, -0.9))
    P += dressing.pipes_along(K, "pipe_left", [(X0 + 0.12, 3.85, Z0 + 0.12), (X0 + 0.12, 3.85, Z1 - 0.1)], 0.035)
    P += dressing.pipes_along(K, "pipe_back", [(X0 + 0.1, 3.9, Z0 + 0.12), (X1 - 0.1, 3.9, Z0 + 0.12)], 0.03)
    P += dressing.cable_run(K, "cable_sag", [(-3.4, 3.7, -3.6), (-2.2, 3.5, -3.6), (-0.8, 3.45, -3.7), (0.6, 3.5, -3.6), (2.0, 3.7, -3.6)], 0.008)
    # beyond the gate: a signal in the dark on the far side of the track, where the train comes from
    P += dressing.signal(K, "signal", 9.2, 2.0, -16.1)
    return dressing.consolidate(K, P)


def build(K):
    props.materials(K)
    K.atlas_flap = props.flap_atlas(K)
    P = Parts()
    holes = [(GATE_X - GATE_W / 2, GATE_X + GATE_W / 2, 0.0, GATE_H),
             (WIN[0], WIN[1], WIN[2], WIN[3]),
             (ODOOR_X - ODOOR_W / 2, ODOOR_X + ODOOR_W / 2, 0.0, ODOOR_H)]
    P += kit.hall(K, X0, X1, Z0, Z1, back_holes=holes)
    gp, (fx, fy, fz) = gate(K)
    P += gp
    P += passage(K)
    op, cb = office(K)
    P += op
    P += partition(K)

    marker("focus", "gate", (fx + 0.55, 1.55, fz + 1.55), look_at=(fx + 0.2, fy - 0.05, fz), focus_fov=34.0)
    marker("focus", "codebook", (cb[0] + 0.25, 1.6, Z0 + 0.6), look_at=(cb[0], cb[1], cb[2]), focus_fov=22.0)

    # the clock over the gate (23:59 -> 00:00 at the end), the gate sign, a bench, a bin
    P += kit.station_clock(K, GATE_X + 2.3, 3.3, Z0, r=0.3, cid="gate")
    P += kit.sign(K, "sign_gate", GATE_X, 3.3, Z0 + 0.03, 1.9, 0.44, "检 票 口", "TICKET GATE · PLATFORM 1")
    P += kit.sign(K, "sign_exit", X1 - 0.03, 3.3, -2.0, 1.8, 0.4, "出站口", "WAY OUT", facing="-x")
    P += kit.bench(K, "bench_r", X1 - 0.42, -2.6, 2.4, rot_y=-math.pi / 2)
    P += kit.litter_bin(K, "bin_a", GATE_X + 1.9, Z0 + 0.45)
    P.detail.append(props.notice(K, "notice_gate", 0.42, 0.56, (GATE_X + 1.9, 1.75, Z0 + 0.004), [
        Line("检票须知", FONT_ZH, 0.05, 0, 0.2), Line("凭票进站", FONT_ZH, 0.036, 0, 0.09), Line("一人一票", FONT_ZH, 0.036, 0, 0.02),
        Line("末班车 23:59", FONT_ZH, 0.04, 0, -0.1, "CENTER", (0.5, 0.08, 0.06)), Line("ONE TICKET EACH", FONT_EN, 0.022, 0, -0.2)]))

    # light: four fittings in the concourse (one flickers); the office's own fitting; two dim ones beyond the gate
    grid = [(-2.6, -4.2), (1.6, -4.2), (-2.6, -0.8), (1.6, -0.8)]
    for k, (x, z) in enumerate(grid):
        lid = f"L{k + 1}"
        P += kit.fluorescent(K, lid, x, z, flicker=lid == "L3", rot_y=math.pi / 2, watts=84.0, spread=118.0, up=0.28)
    kit.world(0.2)
    atmos.configure(bounds=(X0, X1, Z0, Z1), grime=1.15, wet=0.55, bounces=2,
                    paths=[(0.3, 1.8, 0.9, -5.4, 1.2), (0.9, -5.6, 0.9, -11.0, 0.9)],
                    puddles=[(0.5, -3.0, 0.6, 0.9), (2.6, -0.9, 0.4, 0.8)],
                    drips=[("z", Z0, 3.2, 2.9, 1.2, 0.07, 0.5), ("z", Z0, -0.9, 3.4, 1.0, 0.06, 0.4), ("x", X1, -2.6, 3.0, 1.6, 0.07, 0.5),
                           ("x", X0, -2.2, 2.9, 1.4, 0.06, 0.45), ("z", Z0, 4.5, 2.2, 1.2, 0.05, 0.4)])
    P += dress(K)

    marker("character", "felix", (GATE_X + 0.2, 0.0, PF_EDGE + 0.55), look_at=(GATE_X + 0.2, 0.0, PF_EDGE - 6.0),
           who="felix", height=1.45)
    marker("camera", "rest", (0.3, 1.6, 1.4), look_at=(-0.9, 1.55, Z0), fov=55.0)
    # where Felix may stand when nobody looks: at the desk inside the dark glazed office, down the passage beyond the gate, and
    # in the dark corner right of the gate
    marker("scare", "office", (-4.0, 0.0, -6.85), look_at=(-3.8, 0.0, -9.6), note="at the desk behind the glazed partition, his back to the window")
    marker("scare", "passage", (GATE_X, 0.0, -8.6), look_at=(GATE_X, 0.0, PF_EDGE), note="in the passage beyond the gate, facing the platform")
    marker("scare", "corner", (4.4, 0.0, -5.3), look_at=(X1, 0.0, Z0), note="in the dark right-hand corner by the gate, facing the corner")
    marker("fx", "shutter_dust", (GATE_X, GATE_H + 0.15, Z0 + 0.2), kind="dust", radius=0.8, note="dust shaken loose as the roller shutter comes down")
    marker("fx", "draft", (GATE_X, 0.15, -9.0), kind="draft", radius=0.6, note="a draught from the track side stirring the litter in the passage")
    return P, [("camera", "rest", "room6-rest.png"), ("focus", "gate", "room6-focus.png"),
               ("focus", "codebook", "room6-codebook.png")]

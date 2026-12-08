# Floor 4 · Room 2 · 售票窗口 The ticket window (walk to '\0', fare = letters x price).
# The real device: three ticket windows in the booth wall, each with a counter ledge, a glass pane with a speaking
# grille, a brass grille and a brass money tray under the glass. Windows 1 and 3 are shuttered; window 2 is open,
# nobody there, the clerk's desk lamp on (the only warm light). On the clerk's desk: the ticket printer, whose ticket
# (part.ticket, two display rows: the name and the fare) slides out through the tray. The rate card (clue.ratecard)
# is taped to the inside of window 2's glass, low on the right, next to the lamp. Window 2's roller shutter
# (part.shutter) is rolled up behind the wall; the fright drops it.
import math

import dressing
import kit
import props
from kit import FONT_EN, FONT_ZH, Parts
from lib import atmos
from lib.geo import bbox, box, cylinder, empty, world_uvs
from lib.lettering import Line, quad
from lib.markers import marker

LIGHTMAP = 2048

X0, X1, Z0, Z1 = -5.0, 5.0, -5.5, 2.0
WIN_XS = (-2.4, 0.0, 2.4)
WIN_W, WIN_Y0, WIN_Y1 = 1.0, 0.95, 2.05
DOOR_X, DOOR_W, DOOR_H = 4.05, 1.1, 2.3
BOOTH = (-3.4, 2.95, Z0 - 0.1, Z0 - 2.6)      # x0, x1, z front (wall back face), z back


def window(K, k, wx, open_=False):
    """One ticket window at x = wx in the back wall."""
    P = Parts()
    zf = Z0                                      # the wall's front face (the hall side)
    # the counter ledge on the passenger side and the clerk's desk behind
    P.static.append(bbox(f"win{k}_ledge", (WIN_W + 0.3, 0.05, 0.36), (wx, WIN_Y0 - 0.025, zf + 0.17), K.terrazzo, 0.008, 2))
    world_uvs(P.static[-1], 1.0)
    P.static.append(box(f"win{k}_ledge_front", (WIN_W + 0.3, 0.12, 0.02), (wx, WIN_Y0 - 0.1, zf + 0.34), K.cap))
    P.static.append(box(f"win{k}_sill_in", (WIN_W, 0.03, 0.12), (wx, WIN_Y0 - 0.015, zf - 0.05), K.terrazzo))
    # steel surround
    for nm, size, at in [("top", (WIN_W + 0.12, 0.06, 0.06), (wx, WIN_Y1 + 0.03, zf + 0.02)),
                         ("l", (0.06, WIN_Y1 - WIN_Y0, 0.06), (wx - WIN_W / 2 - 0.03, (WIN_Y0 + WIN_Y1) / 2, zf + 0.02)),
                         ("r", (0.06, WIN_Y1 - WIN_Y0, 0.06), (wx + WIN_W / 2 + 0.03, (WIN_Y0 + WIN_Y1) / 2, zf + 0.02))]:
        P.static.append(bbox(f"win{k}_frame_{nm}", size, at, K.steel, 0.008, 1))
    # the glass, a gap at the bottom for money and tickets, a round speaking grille
    gy0 = WIN_Y0 + 0.06
    P.detail.append(box(f"win{k}_glass", (WIN_W, WIN_Y1 - gy0, 0.008), (wx, (gy0 + WIN_Y1) / 2, zf - 0.05), K.glass_clear))
    P.detail.append(box(f"win{k}_glass_rail", (WIN_W, 0.03, 0.03), (wx, gy0 - 0.005, zf - 0.05), K.brass))
    P.detail.append(cylinder(f"win{k}_speak", 0.075, 0.012, (wx - 0.18, 1.5, zf - 0.044), K.brass, axis="z", verts=20))
    P.detail.append(cylinder(f"win{k}_speak_in", 0.06, 0.014, (wx - 0.18, 1.5, zf - 0.044), K.black, axis="z", verts=16))
    # the brass grille over the lower half of the glass (passenger side), the money tray under the glass
    bars = []
    for b in range(11):
        bx = wx - WIN_W / 2 + 0.05 + b * (WIN_W - 0.1) / 10
        if abs(bx - wx) < 0.16:                  # the arch over the tray is left open
            bars.append(cylinder(f"win{k}_bar{b}", 0.005, 0.62 - 0.16, (bx, gy0 + 0.16 + (0.62 - 0.16) / 2, zf + 0.012), K.brass, verts=6))
        else:
            bars.append(cylinder(f"win{k}_bar{b}", 0.005, 0.62, (bx, gy0 + 0.31, zf + 0.012), K.brass, verts=6))
    bars.append(box(f"win{k}_grille_top", (WIN_W - 0.06, 0.02, 0.012), (wx, gy0 + 0.62, zf + 0.012), K.brass))
    bars.append(box(f"win{k}_grille_mid", (WIN_W - 0.06, 0.012, 0.012), (wx, gy0 + 0.3, zf + 0.012), K.brass))
    P.detail += bars
    P.detail.append(bbox(f"win{k}_tray", (0.34, 0.018, 0.36), (wx, WIN_Y0 + 0.006, zf - 0.02), K.brass, 0.008, 1))
    P.detail.append(box(f"win{k}_tray_in", (0.3, 0.004, 0.32), (wx, WIN_Y0 + 0.014, zf - 0.02), K.iron))
    # the window number plate above
    P.detail.append(bbox(f"win{k}_plate", (0.5, 0.2, 0.02), (wx, WIN_Y1 + 0.2, zf + 0.01), K.board, 0.004, 1))
    P.detail.append(K.letters.face(f"win{k}_plate_face", 0.48, 0.18, (wx, WIN_Y1 + 0.2, zf + 0.021),
                                   [Line(f"{k + 1} 号窗口", FONT_ZH, 0.075, 0, 0.03), Line(f"WINDOW {k + 1}", FONT_EN, 0.04, 0, -0.05)],
                                   bg=kit.SIGN_BG, ink=kit.SIGN_INK))
    # the roller shutter: down on the closed windows, rolled up behind the wall on the open one
    slats = []
    sh_h = WIN_Y1 - gy0 + 0.02
    for s in range(int(sh_h / 0.06) + 1):
        slats.append(bbox(f"win{k}_slat{s}", (WIN_W + 0.04, 0.056, 0.012), (0, 0, 0), K.grey, 0.006, 1))
    name = f"win{k}_shutter" if not open_ else "window_shutter"
    for s, sl in enumerate(slats):
        sl.location = kit.T(wx, gy0 + 0.03 + s * 0.06, zf - 0.075)
    bpy_join = props.merged(slats, name)
    if open_:
        bpy_join.location.z += sh_h                 # rolled up into the wall above the window
        bpy_join.visible_shadow = False             # it drops in the fright: no shadow in the lightmap
        bpy_join.visible_diffuse = False
        P.dynamic.append(bpy_join)
        props.part("shutter", name, (wx, WIN_Y1 + sh_h / 2, zf - 0.075), axis="y", down=-sh_h, w=WIN_W, h=sh_h)
    else:
        P.detail.append(bpy_join)
        P.detail.append(K.letters.face(f"win{k}_closed", 0.42, 0.13, (wx, 1.55, zf - 0.068),
                                       [Line("暂停售票", FONT_ZH, 0.06, 0, 0.02), Line("CLOSED", FONT_EN, 0.03, 0, -0.04)],
                                       bg=(0.78, 0.76, 0.7), ink=(0.5, 0.08, 0.06), grime=0.3, tex="paper"))
    return P


def booth(K):
    """The clerk's booth behind the windows: cream walls, a long desk, the printer, the ticket case, a chair."""
    P = Parts()
    bx0, bx1, bz0, bz1 = BOOTH
    hh = 2.9
    P.static.append(box("booth_floor", (bx1 - bx0, 0.1, bz0 - bz1), ((bx0 + bx1) / 2, -0.05, (bz0 + bz1) / 2), K.terrazzo))
    world_uvs(P.static[-1], 1.0)
    P.static.append(box("booth_ceil", (bx1 - bx0, 0.1, bz0 - bz1), ((bx0 + bx1) / 2, hh + 0.05, (bz0 + bz1) / 2), K.ceiling))
    world_uvs(P.static[-1], 2.0)
    for nm, size, at in [("back", (bx1 - bx0, hh, 0.1), ((bx0 + bx1) / 2, hh / 2, bz1 - 0.05)),
                         ("l", (0.1, hh, bz0 - bz1), (bx0 - 0.05, hh / 2, (bz0 + bz1) / 2)),
                         ("r", (0.1, hh, bz0 - bz1), (bx1 + 0.05, hh / 2, (bz0 + bz1) / 2))]:
        ob = box(f"booth_{nm}", size, at, K.cream)
        world_uvs(ob, 1.0)
        P.static.append(ob)
    # a green dado on the booth walls
    for nm, size, at in [("back", (bx1 - bx0, 1.1, 0.01), ((bx0 + bx1) / 2, 0.55, bz1 + 0.005)),
                         ("l", (0.01, 1.1, bz0 - bz1), (bx0 + 0.005, 0.55, (bz0 + bz1) / 2)),
                         ("r", (0.01, 1.1, bz0 - bz1), (bx1 - 0.005, 0.55, (bz0 + bz1) / 2))]:
        ob = box(f"booth_dado_{nm}", size, at, K.steel)
        world_uvs(ob, 1.0)
        P.static.append(ob)
    # the clerk's desk along the window wall
    P.detail.append(bbox("booth_desk", (bx1 - bx0 - 0.1, 0.04, 0.7), ((bx0 + bx1) / 2, 0.8, bz0 - 0.36), K.wood_dark, 0.008, 2))
    for k, dx in enumerate((-3.2, -1.2, 1.2, 2.8)):
        P.detail.append(box(f"booth_desk_leg{k}", (0.04, 0.78, 0.6), (dx, 0.39, bz0 - 0.38), K.cream))
    # the ticket printer on window 2's desk (beige, a dark slot towards the window)
    px, pz = -0.26, bz0 - 0.34
    P.detail += [
        bbox("printer_body", (0.34, 0.15, 0.3), (px, 0.895, pz), K.beige, 0.015, 2),
        bbox("printer_top", (0.28, 0.04, 0.2), (px, 0.985, pz - 0.03), K.beige, 0.01, 2),
        box("printer_slot", (0.2, 0.012, 0.01), (px, 0.9, pz + 0.152), K.black),
        box("printer_roll", (0.22, 0.07, 0.07), (px, 1.02, pz - 0.1), K.ticket_card),
        box("printer_key", (0.12, 0.012, 0.06), (px + 0.08, 0.975, pz + 0.11), K.iron),
    ]
    # the dating press and an enamel mug, a stack of ledgers on window 1's desk
    P.detail += [
        bbox("press_body", (0.12, 0.16, 0.18), (0.75, 0.9, bz0 - 0.45), K.iron, 0.01, 1),
        bbox("press_lever", (0.03, 0.03, 0.16), (0.75, 1.0, bz0 - 0.35), K.iron, 0.008, 1),
        cylinder("mug", 0.04, 0.09, (0.6, 0.865, bz0 - 0.2), K.enamel_white, verts=14),
        bbox("ledgers", (0.3, 0.08, 0.22), (-2.5, 0.86, bz0 - 0.4), K.leather_blue, 0.01, 1),
    ]
    # the ticket case on the booth's back wall: a wooden cabinet of pigeonholes with ticket stock
    cx, cy = -0.3, 1.55
    P.detail.append(bbox("case_body", (1.4, 0.9, 0.22), (cx, cy, bz1 + 0.11), K.wood_dark, 0.01, 2))
    P.detail.append(box("case_face", (1.32, 0.82, 0.01), (cx, cy, bz1 + 0.215), K.black))
    for r in range(5):
        P.detail.append(box(f"case_shelf{r}", (1.32, 0.012, 0.02), (cx, cy - 0.41 + r * 0.205, bz1 + 0.22), K.wood_dark))
    for c in range(9):
        P.detail.append(box(f"case_div{c}", (0.012, 0.82, 0.02), (cx - 0.66 + c * 0.165, cy, bz1 + 0.22), K.wood_dark))
    stacks = []
    for r in range(4):
        for c in range(8):
            if (r * 3 + c * 5) % 7 in (0, 3):
                continue
            stacks.append(box(f"case_stock{r}_{c}", (0.12, 0.05 + ((r + c) % 3) * 0.02, 0.02),
                              (cx - 0.58 + c * 0.165, cy - 0.38 + r * 0.205 + 0.03, bz1 + 0.205), K.ticket_card))
    P.detail.append(props.merged(stacks, "case_stock"))
    P += props.chair(K, "booth_chair", 0.05, bz0 - 1.1, rot_y=math.pi)
    P += props.chair(K, "booth_chair_b", -2.3, bz0 - 1.3, rot_y=math.pi + 0.5)
    # a wall calendar and the booth's own fitting, off
    P.detail.append(quad("booth_calendar", 0.3, 0.42, (2.1, 1.7, bz1 + 0.006), K.paper))
    P += kit.fluorescent(K, "B1", 0.0, (bz0 + bz1) / 2, off=True, drop=kit.H - 2.75, rot_y=0.0)
    return P


def dress(K):
    """The ticket hall at midnight: a hooked umbrella, litter along the queues, a wet-floor sign, pipes, speakers, notices."""
    dressing.materials(K)
    P = Parts()
    P += dressing.umbrella(K, "umbrella", 2.82, Z0 + 1.05, lean=(0.0, 0.0), y=0.1, roll=math.pi / 2)
    P += dressing.child_shoe(K, "shoe", -3.1, -3.35, rot_y=2.4)
    P += dressing.wet_sign(K, "wetsign", -1.05, Z0 + 2.9, rot_y=-0.4)
    P += dressing.mop_bucket(K, "mop", -4.45, 0.4, rot_y=0.7)
    P += dressing.extinguisher(K, "ext", X1 - 0.07, 0.85, -0.4, rot_y=-math.pi / 2)
    P += dressing.cable_run(K, "cable_floor", [(X0 + 0.3, 0.008, -5.0), (X0 + 0.9, 0.008, -4.2), (X0 + 1.1, 0.008, -2.9), (X0 + 0.8, 0.008, -1.6)], 0.01)
    avoid = [(wx + sd, Z0 + pz, 0.18) for wx in WIN_XS for sd in (-0.42, 0.42) for pz in (0.55, 1.55, 2.55)]
    avoid += [(X0 + 0.42, -3.6, 1.3), (X0 + 0.35, -0.9, 0.4), (3.3, Z0 + 0.4, 0.4)]
    P += dressing.litter(K, "litter", 14, 40, (X0 + 0.4, X1 - 0.4, Z0 + 0.5, Z1 - 0.3), avoid)
    P += dressing.litter(K, "litter_q", 15, 22, (-3.0, 3.0, Z0 + 0.4, Z0 + 3.2), avoid)
    P += dressing.newspaper(K, "news", -2.38, WIN_Y0 + 0.003, Z0 + 0.22, rot_y=0.2, w=0.3, d=0.22)
    # the booth: a thermos and a telephone behind the glass
    P += dressing.thermos_on(K, "thermos", -2.0, 0.82, Z0 - 0.45, K.leather_red)
    # walls
    P.detail.append(K.letters.face("poster_safe", 0.7, 0.95, (-4.0, 1.75, Z0 + 0.008), [
        Line("文明乘车", FONT_ZH, 0.12, 0, 0.28), Line("CIVILISED TRAVEL", FONT_EN, 0.04, 0, 0.12),
        Line("排队购票", FONT_ZH, 0.08, 0, -0.04), Line("请勿拥挤", FONT_ZH, 0.08, 0, -0.18),
        Line("郑州站 · 1996", FONT_ZH, 0.035, 0, -0.38)], bg=(0.1, 0.34, 0.3), ink=(0.9, 0.86, 0.74), grime=0.6, tex="paper"))
    P += dressing.board_with_notes(K, "board_side", X1 - 0.025, 1.8, -4.1, 0.9, 0.7, [
        (0.34, 0.46, -0.2, 0.0, 0.03, [Line("通 知", FONT_ZH, 0.07, 0, 0.16), Line("NOTICE", FONT_EN, 0.03, 0, 0.09),
                                       Line("末班车晚点", FONT_ZH, 0.035, 0, 0.0), Line("时间另行通知", FONT_ZH, 0.03, 0, -0.07)]),
        (0.26, 0.34, 0.24, 0.06, -0.05, [Line("失物招领", FONT_ZH, 0.045, 0, 0.04), Line("请到失物招领处", FONT_ZH, 0.025, 0, -0.04)]),
        (0.3, 0.2, 0.27, -0.235, 0.04, [Line("末班车 23:59", FONT_ZH, 0.035, 0, 0.04), Line("郑州 → 巩义南", FONT_ZH, 0.03, 0, -0.03)]),
    ], rot_y=-math.pi / 2)
    P += dressing.horn_speaker(K, "horn_a", -4.5, 3.6, Z0 + 0.1, aim=(0.2, -0.25, 1.0))
    P += dressing.horn_speaker(K, "horn_b", 4.5, 3.6, Z0 + 0.1, aim=(-0.2, -0.25, 1.0))
    P += dressing.cctv(K, "cctv_a", X1 - 0.3, 3.4, Z0 + 0.25, aim=(-0.7, -0.4, 0.8))
    P += dressing.cctv(K, "cctv_b", X0 + 0.3, 3.4, Z1 - 0.3, aim=(0.6, -0.4, -0.9))
    P += dressing.pipes_along(K, "pipe_left", [(X0 + 0.12, 3.85, Z0 + 0.12), (X0 + 0.12, 3.85, Z1 - 0.1)], 0.035)
    P += dressing.pipes_along(K, "pipe_right", [(X1 - 0.12, 3.85, Z0 + 0.12), (X1 - 0.12, 3.85, Z1 - 0.1)], 0.03)
    P += dressing.cable_run(K, "cable_sag", [(-2.4, 3.7, -3.8), (-1.2, 3.5, -3.8), (0.0, 3.46, -3.7), (1.2, 3.5, -3.8), (2.4, 3.7, -3.8)], 0.008)
    return dressing.consolidate(K, P)


def build(K):
    props.materials(K)
    K.atlas_ticket = props.ticket_atlas(K)
    P = Parts()
    holes = [(wx - WIN_W / 2, wx + WIN_W / 2, WIN_Y0, WIN_Y1) for wx in WIN_XS]
    holes.append((DOOR_X - DOOR_W / 2, DOOR_X + DOOR_W / 2, 0.0, DOOR_H))
    P += kit.hall(K, X0, X1, Z0, Z1, back_holes=holes)
    for k, wx in enumerate(WIN_XS):
        P += window(K, k, wx, open_=(k == 1))
    P += booth(K)

    # the desk lamp behind window 2, on, warm: the only warm light in the room
    P += props.desk_lamp(K, "desklamp", 0.42, 0.82, Z0 - 0.42, rot_y=-0.4, watts=85.0)
    marker("lamp", "desk", (0.42, 1.15, Z0 - 0.42), mesh="desklamp_bulb", flicker=0, state="on", kind="bulb", w=0.1)

    # the rate card, taped to the inside of window 2's glass, low on the right, next to the lamp
    rc = (0.33, 1.17, Z0 - 0.058)
    P += props.clue(K, "ratecard", 0.15, 0.1, rc, kind="card", nudge_after=60)
    P.detail += props.tape_strips(K, "ratecard", 0.15, 0.1, (rc[0], rc[1], rc[2] + 0.001))

    # the ticket: lies in the printer's slot; the game slides it out through the tray, printing the name and the fare
    t_from = (-0.26, 0.902, Z0 - 0.1 - 0.34 + 0.16)
    t_to = (0.0, WIN_Y0 + 0.018, Z0 + 0.12)
    tk = empty("ticket", t_from)
    card = quad("ticket_card", 0.16, 0.08, (0, 0, 0), K.ticket_even, tilt=-math.pi / 2)
    card.parent = tk
    P.unbaked.append(card)
    pitch = 0.0165
    P += props.display_row(K, "ticket_name", K.atlas_ticket, 8, (0.015, 0.024), pitch, (t_from[0] - 0.068, t_from[1] + 0.0015, t_from[2] - 0.012),
                           "", tilt=-math.pi / 2, parent=tk)
    P += props.display_row(K, "ticket_fare", K.atlas_ticket, 3, (0.015, 0.024), pitch, (t_from[0] + 0.03, t_from[1] + 0.0015, t_from[2] + 0.022),
                           "", tilt=-math.pi / 2, parent=tk)
    props.part("ticket", "ticket", t_from, to=list(t_to), slide=1, w=0.16, h=0.08)

    # the door to the waiting room, its sign, the clock over window 2
    P += kit.doorway(K, DOOR_X, Z0, to=3, w=DOOR_W, h=DOOR_H)
    P += kit.sign(K, "sign_waiting", DOOR_X, 2.76, Z0 + 0.03, 1.4, 0.34, "候车室", "WAITING ROOM  →")
    P += kit.sign(K, "sign_tickets", 0.0, 3.0, Z0 + 0.03, 3.4, 0.5, "售  票  处", "TICKET OFFICE")
    P += kit.station_clock(K, -2.4 - 1.25, 3.1, Z0, r=0.28, cid="tickets")

    # the queue rails in front of each window
    for k, wx in enumerate(WIN_XS):
        rails = []
        for side in (-0.42, 0.42):
            for pz in (Z0 + 0.55, Z0 + 1.55, Z0 + 2.55):
                rails.append(cylinder(f"q{k}_post{side}_{pz:.1f}", 0.022, 1.0, (wx + side, 0.5, pz), K.chrome, verts=8))
                rails.append(cylinder(f"q{k}_foot{side}_{pz:.1f}", 0.07, 0.02, (wx + side, 0.01, pz), K.iron, verts=10))
            rails.append(cylinder(f"q{k}_rail{side}", 0.018, 2.0, (wx + side, 0.98, Z0 + 1.55), K.chrome, axis="z", verts=8))
            rails.append(cylinder(f"q{k}_rail_lo{side}", 0.012, 2.0, (wx + side, 0.55, Z0 + 1.55), K.chrome, axis="z", verts=6))
        P.detail.append(props.merged(rails, f"queue{k}"))

    # the passengers' notice on the left wall, a bench under it, a bin, the way-in sign
    P.detail.append(bbox("notice_board", (1.5, 1.0, 0.03), (X0 + 0.02, 2.05, -1.6), K.board, 0.008, 2, math.pi / 2))
    P.detail.append(K.letters.face("notice_text", 1.4, 0.92, (X0 + 0.04, 2.05, -1.6), [
        Line("旅 客 须 知", FONT_ZH, 0.09, 0, 0.36),
        Line("NOTICE TO PASSENGERS", FONT_EN, 0.04, 0, 0.27),
        Line("一、请排队购票，按顺序进站。", FONT_ZH, 0.048, -0.62, 0.15, "LEFT"),
        Line("二、车票当日当次有效。", FONT_ZH, 0.048, -0.62, 0.06, "LEFT"),
        Line("三、站内禁止吸烟。", FONT_ZH, 0.048, -0.62, -0.03, "LEFT"),
        Line("四、末班车 23:59 开出。", FONT_ZH, 0.048, -0.62, -0.12, "LEFT"),
        Line("PLEASE QUEUE  ·  NO SMOKING  ·  LAST TRAIN 23:59", FONT_EN, 0.03, 0, -0.32),
    ], bg=(0.8, 0.79, 0.72), ink=(0.14, 0.12, 0.12), rot_y=math.pi / 2, grime=0.3, tex="paper"))
    P += kit.bench(K, "bench_wall", X0 + 0.42, -3.6, 2.2, rot_y=math.pi / 2)
    P += kit.litter_bin(K, "bin_a", X0 + 0.35, -0.9)
    P += kit.litter_bin(K, "bin_b", 3.3, Z0 + 0.4)
    P += kit.sign(K, "sign_nosmoke", X1 - 0.03, 1.95, -2.5, 0.46, 0.22, "禁止吸烟", "NO SMOKING", facing="-x")

    # light: four fittings, one flickering; the window 2 lamp is the warm one
    grid = [(-2.4, -3.8), (2.4, -3.8), (-2.4, -0.6), (2.4, -0.6)]
    for k, (x, z) in enumerate(grid):
        lid = f"L{k + 1}"
        P += kit.fluorescent(K, lid, x, z, flicker=lid == "L2", rot_y=math.pi / 2, watts=62.0, spread=100.0)
    kit.world(0.25)
    atmos.configure(bounds=(X0, X1, Z0, Z1), grime=1.15, wet=0.6, bounces=2,
                    paths=[(0.0, 1.8, 0.0, -4.2, 1.2), (4.05, -4.8, 3.0, -1.0, 0.7)],
                    drips=[("z", Z0, -2.4, 2.1, 1.2, 0.07, 0.5), ("z", Z0, 2.4, 2.1, 1.2, 0.07, 0.5), ("z", Z0, 0.0, 2.1, 1.0, 0.06, 0.4),
                           ("z", Z0, -4.1, 1.5, 0.9, 0.05, 0.4), ("x", X0, -1.6, 2.5, 1.4, 0.08, 0.45)])
    P += dress(K)

    marker("camera", "rest", (0.7, 1.6, 1.3), look_at=(-0.25, 1.7, Z0), fov=55.0)
    marker("focus", "window", (0.05, 1.42, Z0 + 1.05), look_at=(0.08, 1.33, Z0 - 0.1), focus_fov=42.0)
    # where Felix may stand when nobody looks: in the queue at the shuttered window 1 with his back to the hall, behind the clerk's
    # empty chair in the dark of the booth, and at the door to the waiting room
    marker("scare", "queue", (-2.4, 0.0, -2.9), look_at=(-2.4, 0.0, Z0), note="in the queue at the shuttered window 1, facing it, back to the hall")
    marker("scare", "clerk", (0.05, 0.0, -7.35), look_at=(0.05, 0.0, -8.1), note="behind the clerk's empty chair in the dark booth, his back to the open window")
    marker("scare", "door", (DOOR_X - 0.4, 0.0, -4.5), look_at=(DOOR_X, 0.0, Z0), note="beside the door to the waiting room")
    marker("fx", "lamp_dust", (0.42, 1.25, Z0 - 0.42), kind="dust", radius=0.4, note="dust in the clerk's desk lamp cone")
    marker("fx", "drip", (X0 + 0.1, 1.1, -1.6), kind="drip", radius=0.05, note="water running off the stain on the left wall")
    return P, [("camera", "rest", "room2-rest.png"), ("focus", "window", "room2-focus.png")]

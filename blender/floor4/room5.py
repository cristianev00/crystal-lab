# Floor 4 · Room 5 · 站台 The platform (copy a string from src[K], then '\0').
# A covered platform at night: the station building's tiled wall on the left, the canopy's plaster ceiling and its
# fittings in one line down the platform, tiled columns, the platform edge with its yellow line, the track, and
# beyond it the dark. The last carriage of the train stands at the platform, its rear end towards the player, one
# window lit (warm, curtains drawn). The real device: the route box over the carriage's end door, 11 split flaps
# (flapRow.sign) still showing the old '#' flaps. The clue: a notice on the first column, under the platform clock
# (clue.notice). Felix's ticket lies on the bench (pickable.ticket, display.ticket: 10 printed cells).
# Felix stands near the carriage at the edge of the light.
import math

import kit
import props
from kit import FONT_EN, FONT_ZH, Parts
from lib.geo import bbox, box, cylinder, world_uvs
from lib.lettering import Line, quad
from lib.markers import marker

XW, XE = -3.5, 2.0              # the building wall, the platform edge
Z1, ZE = 2.0, -26.0             # the near end wall, the platform's far end
TRACK_X = 3.75                  # the track's centre line (standard gauge, rails at +- 0.7175)
RAIL_Y = -0.95                  # top of the rails (the platform is 0.95 m above them)
CAR_Z = -7.0                    # the carriage's rear end
CAR_X0, CAR_X1 = 2.25, 5.25     # its sides
COLS = (-4.0, -11.0, -18.0)     # canopy columns (z), on x = COL_X
COL_X = -0.4
SIGN_CELLS = 11


def platform(K):
    """Floor slab, edge stones, yellow line, the platform wall, the track bed, rails and sleepers, the canopy."""
    P = Parts()
    L = Z1 - ZE
    zc = (Z1 + ZE) / 2
    fl = box("pf_floor", (XE - XW + 0.1, 0.1, L), ((XW + XE) / 2 - 0.05, -0.05, zc), K.terrazzo)
    world_uvs(fl, 1.0)
    P.static.append(fl)
    P.static.append(box("pf_edge", (0.35, 0.06, L), (XE - 0.175, 0.005, zc), K.concrete))
    world_uvs(P.static[-1], 2.0)
    P.static.append(box("pf_line", (0.1, 0.006, L), (XE - 1.0, 0.003, zc), K.yellow))
    P.static.append(box("pf_wall", (0.1, 1.0, L), (XE - 0.05, -0.5, zc), K.concrete))
    world_uvs(P.static[-1], 2.0)
    # the far end: a ramp down to the track and the dark
    P.static.append(box("pf_end", (XE - XW, 1.0, 0.1), ((XW + XE) / 2, -0.5, ZE - 0.05), K.concrete))
    # track bed, rails, sleepers (out past the platform's end into the dark)
    tz0, tz1 = Z1, -46.0
    bed = box("ballast", (5.0, 0.3, tz0 - tz1), (TRACK_X + 0.6, RAIL_Y - 0.37, (tz0 + tz1) / 2), K.ballast)
    world_uvs(bed, 1.0)
    P.static.append(bed)
    sleepers = []
    for k in range(int((tz0 - tz1) / 0.6)):
        sleepers.append(box(f"sleeper{k}", (2.5, 0.12, 0.24), (TRACK_X, RAIL_Y - 0.21, tz0 - 0.3 - k * 0.6), K.concrete))
    P.static.append(props.merged(sleepers, "sleepers"))
    for side in (-1, 1):
        rx = TRACK_X + side * 0.7175
        P.static.append(box(f"rail{side}", (0.07, 0.14, tz0 - tz1), (rx, RAIL_Y - 0.07, (tz0 + tz1) / 2), K.rail))
        P.static.append(box(f"rail_top{side}", (0.06, 0.012, tz0 - tz1), (rx, RAIL_Y + 0.004, (tz0 + tz1) / 2), K.rail_top))
    # the far side: a low retaining wall at the edge of the light, then nothing
    P.static.append(box("far_wall", (0.3, 1.6, tz0 - tz1), (7.0, RAIL_Y + 0.5, (tz0 + tz1) / 2), K.concrete))
    world_uvs(P.static[-1], 2.0)
    # the building wall (tiled, as every room), the near end wall, the canopy ceiling over the platform and track
    P += kit.wall(K, "bwall", "left", XW, (ZE, Z1), holes=[(-2.0 - 0.55, -2.0 + 0.55, 0.0, 2.3)])
    P += kit.wall(K, "endwall", "front", Z1, (XW, XE))
    ce = box("canopy", (XE - XW + 2.6, 0.12, L), ((XW + XE) / 2 + 1.3, kit.H + 0.06, zc), K.ceiling)
    world_uvs(ce, 2.0)
    P.static.append(ce)
    P.static.append(bbox("canopy_fascia", (0.12, 0.45, L), (XE + 2.55, kit.H - 0.2, zc), K.steel, 0.01, 1))
    P.static.append(bbox("cornice_l", (0.08, 0.12, L), (XW + 0.04, kit.H - 0.06, zc), K.paint, 0.02, 2))
    for k, z in enumerate(COLS):
        P += kit.pillar(K, f"col{k}", COL_X, z, w=0.5)
    return P


def carriage(K):
    """The last carriage: green body with yellow stripes, rounded roof, rear end with the end door, gangway
    bellows, handrails, tail lamps, the route box (flaps), buffers; side windows (one lit), a vestibule door."""
    P = Parts()
    x0, x1 = CAR_X0, CAR_X1
    xc = (x0 + x1) / 2
    zr = CAR_Z
    zf = zr - 25.0
    y0, y1 = 0.15, 3.15
    body = [bbox("car_body", (x1 - x0, y1 - y0, zr - zf), (xc, (y0 + y1) / 2, (zr + zf) / 2), K.carriage, 0.04, 2)]
    roof = cylinder("car_roof", 1.55, zr - zf - 0.1, (xc, y1 - 0.1, (zr + zf) / 2), K.roof, axis="z", verts=24, smooth=True)
    roof.scale = (0.98, 0.22, 1.0)                        # local y is up after the turn: a flat arch
    body.append(roof)
    for y in (0.95, 2.02):
        body.append(box(f"car_stripe{y}", (0.012, 0.06, zr - zf - 0.1), (x0 - 0.004, y, (zr + zf) / 2), K.stripe))
    body.append(box("car_skirt", (x1 - x0 - 0.2, 0.35, zr - zf - 4.0), (xc, y0 - 0.1, (zr + zf) / 2), K.iron))
    P.detail += body
    # bogies and wheels under the rear end
    bog = []
    for bz in (zr - 2.2,):
        bog.append(box("bogie", (2.2, 0.5, 2.6), (TRACK_X, RAIL_Y + 0.42, bz), K.iron))
        for dz in (-1.2, 1.2):
            for side in (-1, 1):
                bog.append(cylinder(f"wheel{dz}{side}", 0.42, 0.12, (TRACK_X + side * 0.72, RAIL_Y + 0.42, bz + dz * 0.0 + dz * 0.95), K.rail,
                                    axis="x", verts=18))
    P.detail.append(props.merged(bog, "bogie"))
    # the rear end: door, door window, bellows frame, handrails, tail lamps, buffers and coupler
    ze = zr + 0.005
    end = [
        bbox("end_door", (0.72, 1.95, 0.04), (xc, y0 + 0.08 + 0.975, ze + 0.02), K.carriage, 0.01, 1),
        box("end_door_win", (0.46, 0.55, 0.01), (xc, 1.62, ze + 0.045), K.window_dark),
        bbox("bellows_l", (0.14, 2.3, 0.3), (xc - 0.55, 1.3, ze + 0.15), K.rubber, 0.03, 2),
        bbox("bellows_r", (0.14, 2.3, 0.3), (xc + 0.55, 1.3, ze + 0.15), K.rubber, 0.03, 2),
        bbox("bellows_t", (1.24, 0.14, 0.3), (xc, 2.45, ze + 0.15), K.rubber, 0.03, 2),
        bbox("buffer_beam", (x1 - x0, 0.28, 0.16), (xc, -0.02, ze + 0.08), K.iron, 0.01, 1),
        bbox("coupler", (0.3, 0.2, 0.5), (xc, -0.05, ze + 0.35), K.iron, 0.02, 2),
    ]
    for side in (-1, 1):
        end.append(cylinder(f"handrail{side}", 0.015, 1.4, (xc + side * 0.75, 1.2, ze + 0.06), K.chrome, verts=8))
        end.append(cylinder(f"buffer{side}", 0.17, 0.35, (xc + side * 1.0, -0.02, ze + 0.25), K.iron, axis="z", verts=16))
        end.append(cylinder(f"tail_lamp{side}", 0.09, 0.08, (xc + side * 1.15, 0.45, ze + 0.04), K.black, axis="z", verts=16))
        end.append(cylinder(f"tail_lens{side}", 0.07, 0.02, (xc + side * 1.15, 0.45, ze + 0.085), K.tail_lens, axis="z", verts=16))
    P.detail.append(props.merged(end, "car_end"))
    # the route box over the end door: a steel case, black face, 11 flaps showing the old '#'
    pitch, cell = 0.125, (0.105, 0.14)
    bw = SIGN_CELLS * pitch + 0.16
    by = 2.78
    P.detail.append(bbox("route_box", (bw, 0.28, 0.1), (xc, by, ze + 0.05), K.steel, 0.01, 2))
    P.detail.append(box("route_face", (bw - 0.06, 0.22, 0.01), (xc, by, ze + 0.1), K.flap_case))
    x_first = xc - (SIGN_CELLS - 1) / 2 * pitch
    P += props.flap_row(K, "sign", K.atlas_flap, x_first, by, ze + 0.105, SIGN_CELLS, "#" * SIGN_CELLS, cell=cell, pitch=pitch)
    # the side towards the platform: windows (dark, one lit with its curtain), the vestibule door, the car plate
    xs = x0 - 0.006
    wins, lit = [], None
    for k in range(9):
        wz = zr - 3.0 - k * 2.3
        q = quad(f"car_win{k}", 1.1, 0.85, (xs, 1.5, wz), None, rot_y=-math.pi / 2)
        if k == 1:
            q.data.materials.append(K.window_lit)
            q.name = "car_window_lit"
            lit = q
        else:
            q.data.materials.append(K.window_dark)
            wins.append(q)
        P.detail.append(box(f"car_winframe{k}", (0.004, 0.95, 1.2), (x0 - 0.002, 1.5, wz), K.iron))
    P.unbaked.append(props.merged(wins, "car_windows"))
    P.unbaked.append(lit)
    marker("lamp", "carwin", (xs, 1.5, zr - 5.3), mesh="car_window_lit", flicker=0, state="on", kind="window", w=1.1)
    marker("lamp", "carriage", (xs, 1.5, zr - 12.0), mesh="car_windows", flicker=0, state="on", kind="windows", w=20.0,
           level=0.05)
    # the warm light from the lit window onto the platform (bake only)
    ld = kit.bpy.data.lights.new("bake_carwin", "AREA")
    ld.shape = "RECTANGLE"
    ld.size, ld.size_y = 1.0, 0.75
    ld.energy = 70.0
    ld.color = (1.0, 0.7, 0.42)
    lo = kit.bpy.data.objects.new("bake_carwin", ld)
    lo.location = kit.T(xs - 0.05, 1.5, zr - 5.3)
    lo.rotation_euler = (0.0, -math.pi / 2, 0.0)          # facing -x, out of the window
    kit.link(lo)
    # the vestibule door near the rear end (slides open at the end), with its step
    dz = zr - 0.9
    door = [bbox("car_door", (0.04, 1.9, 0.78), (xs - 0.015, 1.12, dz), K.carriage, 0.01, 1),
            box("car_door_win", (0.01, 0.5, 0.45), (xs - 0.038, 1.65, dz), K.window_dark)]
    P.dynamic.append(props.merged(door, "car_door"))
    props.part("cardoor", "car_door", (xs, 0.0, dz), slide=[0.0, 0.0, -0.8], w=0.78, h=1.9)
    P.detail.append(box("car_step", (0.3, 0.04, 0.8), (x0 - 0.05, 0.1, dz), K.iron))
    P.detail.append(K.letters.face("car_plate", 1.3, 0.3, (xs - 0.002, 2.4, zr - 2.6), [
        Line("钟楼 — 北京", FONT_ZH, 0.11, 0, 0.05), Line("YZ 25B  345678  硬座车", FONT_EN, 0.06, 0, -0.08)],
        bg=(0.07, 0.19, 0.12), ink=(0.72, 0.62, 0.28), rot_y=-math.pi / 2, grime=0.35))
    return P, (xc, by, ze + 0.11)


def build(K):
    props.materials(K)
    K.atlas_flap = props.flap_atlas(K)
    K.atlas_ticket = props.ticket_atlas(K)
    K.tail_lens = kit.material("tail_lens", color=(0.25, 0.03, 0.02), rough=0.2)
    P = Parts()
    P += platform(K)
    cp, (sx, sy, sz) = carriage(K)
    P += cp
    marker("focus", "sign", (sx - 0.9, 1.75, sz + 3.6), look_at=(sx, sy - 0.15, sz), focus_fov=30.0)

    # the platform clock on the first column, and the notice under it (the clue), with two ordinary notices
    cz = COLS[0] + 0.25
    P += kit.station_clock(K, COL_X, 2.7, cz, r=0.24, cid="platform")
    P.detail.append(box("clock_bracket", (0.06, 0.06, 0.08), (COL_X, 3.0, cz + 0.03), K.iron))
    note = (COL_X + 0.02, 1.86, cz + 0.031)
    P += props.clue(K, "notice", 0.26, 0.19, note, kind="paper", nudge_after=60)
    P.detail += props.tape_strips(K, "notice", 0.26, 0.19, (note[0], note[1], note[2] + 0.001))
    P.detail.append(props.notice(K, "notice_safety", 0.3, 0.42, (COL_X - 0.25 - 0.031, 1.85, COLS[0]), [
        Line("注意安全", FONT_ZH, 0.055, 0, 0.14), Line("请勿越过", FONT_ZH, 0.04, 0, 0.04), Line("黄色安全线", FONT_ZH, 0.04, 0, -0.03),
        Line("KEEP BEHIND THE YELLOW LINE", FONT_EN, 0.018, 0, -0.14)], rot_y=-math.pi / 2))
    P.detail.append(props.notice(K, "notice_col2", 0.3, 0.42, (COL_X, 1.9, COLS[1] + 0.251), [
        Line("旅客须知", FONT_ZH, 0.05, 0, 0.15), Line("列车进站时", FONT_ZH, 0.035, 0, 0.05), Line("请站在安全线以内", FONT_ZH, 0.035, 0, -0.02),
        Line("末班车 23:59", FONT_ZH, 0.04, 0, -0.12, "CENTER", (0.5, 0.08, 0.06))]))

    # the station name board hanging over the platform, the platform number on the wall
    # the station name board stands along the platform edge on two posts, lettered on both sides
    NX, NZ = 1.25, -9.4
    for k, dz in enumerate((-0.95, 0.95)):
        P.detail.append(cylinder(f"name_post{k}", 0.035, 2.9, (NX, 1.45, NZ + dz), K.grey, verts=8))
    P.detail.append(bbox("name_board", (0.05, 0.62, 2.3), (NX, 3.15, NZ), K.enamel_white, 0.01, 2))
    for side, sgn in (("w", -1), ("e", 1)):
        P.detail.append(K.letters.face(f"name_face_{side}", 2.24, 0.56, (NX + sgn * 0.026, 3.15, NZ), [
            Line("钟 楼", FONT_ZH, 0.24, 0, 0.08), Line("ZHONGLOU", FONT_EN, 0.08, 0, -0.17),
            Line("← 末站", FONT_ZH, 0.06, -0.9, -0.17), Line("北京 →", FONT_ZH, 0.06, 0.9, -0.17)],
            bg=(0.82, 0.82, 0.78), ink=(0.08, 0.08, 0.1), grime=0.3, rot_y=sgn * math.pi / 2))
    P += kit.sign(K, "sign_pf", XW + 0.03, 3.3, -7.0, 2.0, 0.44, "1 站台", "PLATFORM 1", facing="x")

    # the door to the ticket gate (in the building wall), its sign
    P += props.doorway_side(K, "left", XW, -2.0, to=6, w=1.1, h=2.3)
    P += kit.sign(K, "sign_gate", XW + 0.03, 2.76, -2.0, 1.3, 0.34, "检票口", "TICKET GATE", facing="x")

    # the bench by the wall, Felix's ticket on it, a bin
    P += kit.bench(K, "bench_pf", XW + 0.42, -5.5, 2.2, rot_y=math.pi / 2)
    P += kit.litter_bin(K, "bin_pf", XW + 0.35, -8.2)
    t_at = (XW + 0.52, 0.452, -5.2)
    tk = kit.empty("ticket", t_at)
    card = quad("ticket_card", 0.16, 0.08, (0, 0, 0), K.ticket_even, tilt=-math.pi / 2)
    card.parent = tk
    P.unbaked.append(card)
    P += props.display_row(K, "ticket", K.atlas_ticket, 10, (0.013, 0.022), 0.0142,
                           (t_at[0] - 0.064, t_at[1] + 0.0015, t_at[2]), "KQLANSHAN", tilt=-math.pi / 2, parent=tk)
    tk.rotation_euler.z = 0.35                          # lying a little askew
    marker("pickable", "ticket", t_at, node="ticket", w=0.16, h=0.08)
    marker("focus", "ticket", (t_at[0] + 0.55, 1.15, t_at[2] + 0.35), look_at=t_at, focus_fov=26.0)

    # light: six fittings down the canopy, L1 nearest; the fright puts them out from the far end towards you
    for k in range(6):
        lid = f"L{k + 1}"
        P += kit.fluorescent(K, lid, COL_X + 1.3, -0.6 - k * 4.4, flicker=lid == "L5", rot_y=math.pi / 2, watts=50.0)
        kit.bpy.data.objects[f"M.lamp.{lid}"]["order"] = k
    # one more over the track, lighting the carriage's end and its route box
    P += kit.fluorescent(K, "L7", TRACK_X - 0.6, CAR_Z + 1.6, rot_y=0.0, watts=40.0)
    kit.bpy.data.objects["M.lamp.L7"]["order"] = 2
    kit.world(0.18)

    marker("character", "felix", (1.25, 0.0, -12.2), look_at=(CAR_X0, 0.0, -12.0), who="felix", height=1.45)
    marker("camera", "rest", (-1.3, 1.6, 0.9), look_at=(0.9, 1.45, -16.0), fov=55.0)
    return P, [("camera", "rest", "room5-rest.png"), ("focus", "sign", "room5-focus.png"),
               ("focus", "ticket", "room5-ticket.png")]

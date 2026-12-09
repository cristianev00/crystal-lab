# yard.py  -  room 5's view across the tracks: the station yard of 郑州站 at night, 1996, between the platform and the city.
#
# Beyond the platform's own track (x = 3.75) the yard opens out to a boundary wall at x = WALL_X:
#   track 2, an island platform (concrete, a concrete canopy on columns with a white-tiled fascia and its own tubes),
#   track 3, a siding (track 4) with an old boxcar, ballast and concrete sleepers everywhere;
#   concrete catenary masts with steel cantilevers and the contact wires over tracks 2-4;
#   three tall lamps (two sodium, one mercury) throwing pools of light on the rails and ballast, dark between;
#   a starting signal at red and a dwarf shunting signal at blue;
#   the boundary wall with an iron railing on it, a railway workshop, and behind it three 1980s blocks (tiled or a
#   washed render, flat roofs, water tanks); their windows are the game's (kit/yard.ts), laid out from the empties
#   yard_face_<k> (one per face anyone can see).
#
# Everything baked goes in Parts.yard: one mesh, its own lightmap atlas (bake.finish(yard=...)), culled to what the
# room's cameras can see. The self-lit bits share ONE material (yard_glow: a small palette texture, shown at an even
# light level), the wires and railing bars another (yard_wire). Empties yard_halo_<k> mark where the game draws a soft
# halo (extras: color, size).
# Game axes: x right, y up, z towards the player. Sizes are real.
import math
import os

import bmesh
import bpy
import numpy as np

from kit import Parts
from lib import textures
from lib.geo import T, _mesh_object, box, cylinder, empty, material, world_uvs
from lib.lettering import quad

RAIL_Y = -0.95                  # top of the rails, as room5.py
GROUND = -1.24                  # the yard's formation (the old track bed's top is -1.17)
T2, T3, T4 = 9.0, 19.0, 24.0    # the tracks' centre lines
ISL = (10.75, 17.25)            # the island platform, top at y = 0 (0.95 m above the rails, like platform 1)
WALL_X = 27.6                   # the boundary wall's face
ZN, ZS = 6.0, -48.0             # how far the yard runs (the carriage hides everything far down on the left)
GAUGE = 0.7175

# the palette of the self-lit bits (one 8-cell texture, cell k = column k)
PALETTE = [
    ("sodium", (1.0, 0.62, 0.26)),
    ("mercury", (0.8, 0.92, 1.0)),
    ("tube", (0.86, 0.94, 1.0)),
    ("red", (1.0, 0.1, 0.05)),
    ("blue", (0.25, 0.42, 1.0)),
    ("warm", (0.62, 0.42, 0.22)),        # a window: a bulb behind a curtain
    ("cool", (0.36, 0.46, 0.6)),         # a television, a stairwell tube
    ("dim", (0.3, 0.2, 0.11)),
]
CELL = {n: k for k, (n, _c) in enumerate(PALETTE)}


# ------------------------------------------------------------------ textures and materials

def _facade(path, base, seed, px=512, tiled=True):
    """A 1990s block's wall, 6 x 6 m per repeat (two storeys of 3 m): small glazed tiles (or a plain wash), the slab
    edge at every storey, rain streaks and damp patches. No windows: the game draws them over the wall (kit/yard.ts,
    from the yard_face_<k> empties below), each block with its own."""
    rng = np.random.default_rng(seed)
    m = px / 6.0
    yy, xx = np.mgrid[0:px, 0:px].astype(np.float32)
    u, v = xx / m, yy / m                                  # metres, v UP (flipped at the end)
    col = np.ones((px, px, 3), np.float32) * np.array(base, np.float32)
    n1 = textures.noise(px, px / 12, rng)
    n2 = textures.noise(px, px / 40, rng)
    col *= (1.0 + 0.07 * n1[..., None] + 0.04 * n2[..., None])
    if tiled:
        tile = 0.15
        gu, gv = np.abs(((u / tile) % 1.0) - 0.5), np.abs(((v / tile) % 1.0) - 0.5)
        grout = (np.maximum(gu, gv) > 0.44).astype(np.float32)
        col *= (1.0 - 0.18 * grout[..., None])
    else:
        # a sprayed wash: coarse grain and the joints of the render every 1.5 m
        grain = textures.noise(px, 2.0, rng)
        col *= (1.0 + 0.05 * grain[..., None])
        joint = (np.abs((v % 1.5) - 0.75) > 0.735).astype(np.float32)
        col *= (1.0 - 0.12 * joint[..., None])
    bv = v % 3.0
    # rain streaks running down the whole wall, darker under each slab edge
    streak = np.clip(textures.noise(px, px / 60, rng), 0, 1) * np.clip(np.sin(u * 2.3 + 1.7 * n1) * 0.5 + 0.5, 0, 1)
    col *= (1.0 - 0.28 * streak * (1.0 - bv / 3.0))[..., None]
    damp = np.clip(textures.noise(px, px / 8, rng) - 0.35, 0, 1)
    col *= (1.0 - 0.35 * damp)[..., None]
    # the slab edge of every storey: a projecting concrete band, sooty under it
    slab = (bv > 2.82)
    col[slab] = col[slab] * 0.6 + np.array([0.3, 0.3, 0.29], np.float32) * 0.4
    under = (bv < 0.18)
    col[under] *= 0.78
    return textures.save(np.clip(col[::-1], 0, 1), path)


def _palette(path):
    a = np.zeros((16, 64, 3), np.float32)
    for k, (_n, c) in enumerate(PALETTE):
        a[:, k * 8:(k + 1) * 8] = c
    return textures.save(a, path)


def materials(K):
    p = K._tex
    _facade(p("facade_a"), (0.68, 0.66, 0.6), 91)                  # white-beige tiles
    _facade(p("facade_b"), (0.58, 0.49, 0.45), 92, tiled=False)    # a pinkish grey wash
    _palette(p("yard_palette"))
    K.facade_a = material("facade_a", tex=p("facade_a"), rough=0.6)
    K.facade_b = material("facade_b", tex=p("facade_b"), rough=0.8)
    # self-lit: lamp heads, the island's tubes, signal lenses, lit windows; shown at an even light level (no lightmap)
    K.yard_glow = material("yard_glow", tex=p("yard_palette"), rough=0.5, unbaked=1, light=1.6, yard=1)
    # wires and railing bars: too thin for a lightmap, a dark even grey
    K.yard_wire = material("yard_wire", color=(0.2, 0.19, 0.18), rough=0.6, unbaked=1, light=0.55, yard=1)
    return K


def _glow_uv(ob, name):
    """Every UV of ob at the centre of palette cell `name` (one flat colour)."""
    k = CELL[name]
    uvl = ob.data.uv_layers.get("UVMap") or ob.data.uv_layers.new(name="UVMap")
    for d in uvl.data:
        d.uv = ((k + 0.5) / 8.0, 0.5)
    return ob


def glow(name, w, h, at, cell, rot_y=0.0, tilt=0.0, mat=None):
    q = quad(name, w, h, at, mat, rot_y=rot_y, tilt=tilt)
    return _glow_uv(q, cell)


def halo(k, at, color, size):
    e = empty(f"yard_halo_{k}", at)
    e["color"] = list(PALETTE[CELL[color]][1])
    e["size"] = size
    return e


def _bake_light(name, at, kind, energy, color, size=0.2, spot=None, aim=(0.0, -1.0, 0.0)):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy
    ld.color = color
    if kind == "AREA":
        ld.shape = "RECTANGLE"
        ld.size, ld.size_y = size
    else:
        ld.shadow_soft_size = size
    if kind == "SPOT" and spot:
        ld.spot_size = math.radians(spot[0])
        ld.spot_blend = spot[1]
    lo = bpy.data.objects.new(name, ld)
    lo.location = T(*at)
    from mathutils import Vector
    lo.rotation_mode = "QUATERNION"
    lo.rotation_quaternion = Vector(T(*aim)).to_track_quat("-Z", "Y")
    from lib.geo import link
    link(lo)
    return lo


# ------------------------------------------------------------------ pieces

def _track(K, P, x, z0, z1, sleep_to=None, bed=True):
    """Ballast bed (slightly raised), two rails with their running tops, concrete sleepers every 0.6 m."""
    if bed:
        b = box(f"bed_{x}", (3.6, 0.09, z0 - z1), (x, GROUND + 0.045, (z0 + z1) / 2), K.ballast)
        world_uvs(b, 1.0)
        P.yard.append(b)
    for side in (-1, 1):
        rx = x + side * GAUGE
        P.yard.append(box(f"yrail_{x}_{side}", (0.07, 0.14, z0 - z1), (rx, RAIL_Y - 0.07, (z0 + z1) / 2), K.rail))
        P.yard.append(box(f"yrailtop_{x}_{side}", (0.06, 0.012, z0 - z1), (rx, RAIL_Y + 0.004, (z0 + z1) / 2), K.rail_top))
    zs = sleep_to if sleep_to is not None else z1
    bm = bmesh.new()
    k = 0
    z = z0 - 0.3
    while z > zs:
        bmesh.ops.create_cube(bm, size=1.0, matrix=_mat(x, RAIL_Y - 0.21, z, (2.5, 0.12, 0.24)))
        z -= 0.6
        k += 1
    ob = _mesh_object(f"sleepers_{x}", bm, K.concrete)
    world_uvs(ob, 2.0)
    P.yard.append(ob)


def _mat(x, y, z, size):
    from mathutils import Matrix
    return Matrix.LocRotScale(T(x, y, z), None, (size[0], size[2], size[1]))


def _mast(K, P, x, z, base_y, wire_x, name):
    """A round concrete catenary mast (tapering), a steel cantilever out to the contact wire over wire_x."""
    import dressing
    top = 7.75
    h = top - base_y
    P.yard.append(cylinder(f"{name}", 0.17, h, (x, base_y + h / 2, z), K.concrete, verts=10, r2=0.12))
    s = 1 if wire_x > x else -1
    P.yard.append(dressing.tube_path(f"{name}_arm", [(x, 6.55, z), (wire_x + s * 0.3, 6.55, z)], 0.035, K.iron, seg=6))
    P.yard.append(dressing.tube_path(f"{name}_brace", [(x, 5.3, z), (wire_x + s * 0.2, 5.25, z)], 0.03, K.iron, seg=6))
    P.yard.append(dressing.tube_path(f"{name}_tie", [(wire_x + s * 0.2, 5.25, z), (wire_x + s * 0.3, 6.55, z)], 0.02, K.iron, seg=5))
    P.yard.append(box(f"{name}_ins", (0.1, 0.1, 0.1), (x + s * 0.25, 6.55, z), K.tile_white))


def _wire(K, P, x, name):
    """Contact wire and messenger over a track, the full length of the yard (thick enough to read at 30 m)."""
    for y, w in ((RAIL_Y + 6.0, 0.035), (RAIL_Y + 7.3, 0.03)):
        P.unbaked.append(box(f"{name}_{y:.1f}", (w, w, ZN - ZS), (x, y, (ZN + ZS) / 2), K.yard_wire))
    # droppers between them every 9 m
    for k, z in enumerate(np.arange(ZN - 2.0, ZS, -9.0)):
        P.unbaked.append(box(f"{name}_drop{k}", (0.012, 1.3, 0.012), (x, RAIL_Y + 6.65, float(z)), K.yard_wire))


def _lamp_post(K, P, name, base, top_y, heads, kind, energy, halo_k, cone=110.0):
    """A steel lamp post at base (x, y, z), its heads [(x, z), ...] at top_y on short arms, each head a lens facing
    down (self-lit) and a spot light for the bake."""
    import dressing
    bx, by, bz = base
    P.yard.append(cylinder(f"{name}_post", 0.11, top_y - by, (bx, (top_y + by) / 2, bz), K.iron, verts=8, r2=0.07))
    color = (1.0, 0.58, 0.24) if kind == "sodium" else (0.78, 0.9, 1.0)
    for k, (hx, hz) in enumerate(heads):
        P.yard.append(dressing.tube_path(f"{name}_arm{k}", [(bx, top_y - 0.2, bz), (bx + (hx - bx) * 0.5, top_y + 0.05, bz + (hz - bz) * 0.5),
                                                          (hx, top_y, hz)], 0.04, K.iron, seg=6))
        P.yard.append(box(f"{name}_head{k}", (0.62, 0.16, 0.3), (hx, top_y + 0.02, hz), K.iron))
        P.unbaked.append(glow(f"{name}_lens{k}", 0.5, 0.22, (hx, top_y - 0.065, hz), kind, tilt=math.pi / 2, mat=K.yard_glow))
        halo(halo_k + k, (hx, top_y - 0.1, hz), kind, 2.6 if kind == "sodium" else 2.2)
        _bake_light(f"bake_{name}{k}", (hx, top_y - 0.12, hz), "SPOT", energy, color, size=0.18, spot=(cone, 0.4))
        LAMPS.append((hx, top_y - 0.1, hz, 1.0 if kind == "sodium" else 0.8, color))
    return len(heads)


# ------------------------------------------------------------------ the yard

LAMPS = []          # (x, y, z, power, colour) of the lamp heads: the bake's wet sheen (lib.atmos.yard)


def build(K):
    """The yard. Returns (Parts, lamps) with lamps for atmos.configure(yard_lamps=...)."""
    LAMPS.clear()
    P = Parts()
    materials(K)
    # the yard's ground: ballast and cinders from the platform's track bed to the wall
    g = box("yard_ground", (WALL_X - 6.35, 0.05, ZN - ZS), ((6.35 + WALL_X) / 2, GROUND - 0.025, (ZN + ZS) / 2), K.ballast)
    world_uvs(g, 1.0)
    P.yard.append(g)
    # tracks 2-4 (sleepers only as far as anyone can see them past the carriage)
    _track(K, P, T2, ZN, ZS, sleep_to=-20.0)
    _track(K, P, T3, ZN, ZS, sleep_to=-30.0)
    _track(K, P, T4, ZN, ZS, sleep_to=-36.0)

    # the island platform: a concrete body, edge stones, the yellow line, its canopy on a row of columns
    x0, x1 = ISL
    zi0, zi1 = 4.0, -46.0
    body = box("isl_body", (x1 - x0, -GROUND, zi0 - zi1), ((x0 + x1) / 2, GROUND / 2, (zi0 + zi1) / 2), K.concrete)
    world_uvs(body, 2.0)
    P.yard.append(body)
    for side, xe in ((-1, x0), (1, x1)):
        P.yard.append(box(f"isl_edge{side}", (0.35, 0.03, zi0 - zi1), (xe - side * 0.175, 0.015, (zi0 + zi1) / 2), K.concrete))
        P.yard.append(box(f"isl_line{side}", (0.1, 0.006, zi0 - zi1), (xe - side * 1.0, 0.003, (zi0 + zi1) / 2), K.yellow))
    cz0, cz1 = -7.0, -38.0
    cx = (x0 + x1) / 2
    can = box("isl_canopy", (5.0, 0.22, cz0 - cz1), (cx, 3.75, (cz0 + cz1) / 2), K.concrete)
    world_uvs(can, 2.0)
    P.yard.append(can)
    for side in (-1, 1):
        f = box(f"isl_fascia{side}", (0.08, 0.5, cz0 - cz1), (cx + side * 2.54, 3.62, (cz0 + cz1) / 2), K.tile_white)
        world_uvs(f, 1.2)
        P.yard.append(f)
    fe = box("isl_fascia_end", (5.16, 0.5, 0.08), (cx, 3.62, cz0 + 0.04), K.tile_white)
    world_uvs(fe, 1.2)
    P.yard.append(fe)
    for k, z in enumerate(np.arange(cz0 - 2.0, cz1, -7.0)):
        P.yard.append(box(f"isl_col{k}", (0.35, 3.64, 0.35), (cx, 1.82, float(z)), K.steel))
        P.yard.append(box(f"isl_cap{k}", (0.6, 0.2, 0.6), (cx, 3.55, float(z)), K.steel))
    # the island's own fluorescent tubes under the canopy (self-lit) and their light for the bake
    for k, z in enumerate((-9.5, -16.5, -23.5, -30.5)):
        P.yard.append(box(f"isl_fit{k}", (0.2, 0.06, 1.3), (cx, 3.6, z), K.iron))
        P.unbaked.append(glow(f"isl_tube{k}", 1.2, 0.07, (cx, 3.565, z), "tube", rot_y=math.pi / 2, tilt=math.pi / 2, mat=K.yard_glow))
        _bake_light(f"bake_isl{k}", (cx, 3.5, z), "AREA", 70.0, (0.78, 0.9, 1.0), size=(0.12, 1.2))
    # a bench and a station name board on the island, under the canopy's end
    P.yard.append(box("isl_bench_seat", (0.45, 0.06, 2.0), (cx - 1.0, 0.45, -10.5), K.concrete))
    P.yard.append(box("isl_bench_frame", (0.4, 0.42, 0.06), (cx - 1.0, 0.21, -9.7), K.iron))
    P.yard.append(box("isl_bench_frame2", (0.4, 0.42, 0.06), (cx - 1.0, 0.21, -11.3), K.iron))
    P.yard.append(box("isl_board", (0.06, 0.6, 2.2), (cx + 1.2, 2.6, -8.6), K.tile_white))
    for k, dz in enumerate((-0.9, 0.9)):
        P.yard.append(box(f"isl_board_post{k}", (0.06, 2.6, 0.06), (cx + 1.2, 1.3, -8.6 + dz), K.iron))

    # catenary: masts on the near side of track 2, on the island for track 3, by the wall for track 4; two rows
    for r, z in enumerate((-3.0, -48.0)):
        _mast(K, P, 6.5, z, GROUND, T2, f"mast_a{r}")
        _mast(K, P, x1 - 0.55, z, 0.0, T3, f"mast_b{r}")
        _mast(K, P, 26.6, z, GROUND, T4, f"mast_c{r}")
    for x in (T2, T3, T4):
        _wire(K, P, x, f"wire_{x}")

    # the lamps: sodium on the island's west edge over track 2; a tall double sodium between tracks 3 and 4;
    # a mercury lamp by the wall over the siding
    n = 0
    n += _lamp_post(K, P, "lampA", (x0 + 0.45, 0.0, -1.0), 4.8, [(x0 - 0.35, -1.0)], "sodium", 1500.0, n, cone=130.0)
    n += _lamp_post(K, P, "lampB", (21.5, GROUND, -15.0), 7.6, [(20.8, -15.0), (22.2, -15.0)], "sodium", 2600.0, n)
    n += _lamp_post(K, P, "lampC", (26.5, GROUND, -9.0), 7.4, [(25.7, -9.0)], "mercury", 3000.0, n)

    # the starting signal of track 2 at red (and its green dark), the dwarf shunting signal at blue
    sx, sz = 6.6, -6.8
    P.yard.append(cylinder("sig2_post", 0.08, 5.0, (sx, GROUND + 2.5, sz), K.iron, verts=8))
    P.yard.append(box("sig2_plate", (0.5, 1.0, 0.06), (sx, 3.35, sz), K.iron))
    P.yard.append(box("sig2_hood0", (0.26, 0.03, 0.18), (sx, 3.72, sz + 0.1), K.iron))
    P.yard.append(box("sig2_hood1", (0.26, 0.03, 0.18), (sx, 3.32, sz + 0.1), K.iron))
    P.unbaked.append(glow("sig2_red", 0.18, 0.18, (sx, 3.58, sz + 0.035), "red", mat=K.yard_glow))
    P.yard.append(cylinder("sig2_green", 0.09, 0.02, (sx, 3.18, sz + 0.035), K.iron, axis="z", verts=12))
    halo(n, (sx, 3.58, sz + 0.06), "red", 1.1)
    n += 1
    _bake_light("bake_sig2", (sx, 3.58, sz + 0.3), "POINT", 6.0, (1.0, 0.08, 0.04), size=0.05)
    dx, dz = 21.2, -6.0
    P.yard.append(box("dwarf_base", (0.5, 0.25, 0.4), (dx, GROUND + 0.125, dz), K.concrete))
    P.yard.append(box("dwarf_head", (0.36, 0.45, 0.28), (dx, GROUND + 0.47, dz), K.iron))
    P.unbaked.append(glow("dwarf_blue", 0.13, 0.13, (dx, GROUND + 0.5, dz + 0.145), "blue", mat=K.yard_glow))
    halo(n, (dx, GROUND + 0.5, dz + 0.17), "blue", 0.7)
    n += 1
    _bake_light("bake_dwarf", (dx, GROUND + 0.5, dz + 0.3), "POINT", 3.0, (0.25, 0.42, 1.0), size=0.05)

    # an old boxcar left on the siding (dark brown, its end towards you)
    bz0, bz1 = -22.0, -36.0
    P.yard.append(box("boxcar_body", (2.9, 2.8, bz0 - bz1), (T4, 0.25 + 1.4, (bz0 + bz1) / 2), K.roof))
    P.yard.append(box("boxcar_roof", (3.0, 0.12, bz0 - bz1 + 0.1), (T4, 3.1, (bz0 + bz1) / 2), K.iron))
    P.yard.append(box("boxcar_frame", (2.6, 0.3, bz0 - bz1 + 0.6), (T4, 0.05, (bz0 + bz1) / 2), K.iron))
    for k, bz in enumerate((bz0 - 2.0, bz1 + 2.0)):
        P.yard.append(box(f"boxcar_bogie{k}", (2.0, 0.6, 2.4), (T4, RAIL_Y + 0.35, bz), K.iron))
    for k, bxx in enumerate((-1.1, 1.1)):
        P.yard.append(cylinder(f"boxcar_buf{k}", 0.16, 0.4, (T4 + bxx, -0.05, bz0 + 0.2), K.iron, axis="z", verts=10))
    P.yard.append(box("boxcar_door", (0.04, 2.3, 2.8), (T4 - 1.47, 1.5, (bz0 + bz1) / 2), K.iron))

    # the boundary wall and the iron railing on it
    wall = box("yard_wall", (0.3, 0.75 - GROUND, ZN - ZS), (WALL_X + 0.15, (0.75 + GROUND) / 2, (ZN + ZS) / 2), K.concrete)
    world_uvs(wall, 2.0)
    P.yard.append(wall)
    P.yard.append(box("yard_wall_cap", (0.4, 0.08, ZN - ZS), (WALL_X + 0.15, 0.79, (ZN + ZS) / 2), K.concrete))
    for k, z in enumerate(np.arange(ZN, ZS, -3.0)):
        P.yard.append(box(f"rail_post{k}", (0.07, 1.5, 0.07), (WALL_X + 0.15, 1.58, float(z)), K.iron))
    bm = bmesh.new()
    for z in np.arange(ZN, -36.0, -0.3):
        bmesh.ops.create_cube(bm, size=1.0, matrix=_mat(WALL_X + 0.15, 1.55, float(z), (0.035, 1.5, 0.035)))
    bars = _mesh_object("rail_bars", bm, K.yard_wire)
    P.unbaked.append(bars)
    for y in (0.98, 2.24):
        P.unbaked.append(box(f"rail_bar_h{y}", (0.04, 0.04, ZN - ZS), (WALL_X + 0.15, y, (ZN + ZS) / 2), K.yard_wire))

    # a low railway workshop just over the wall, then the blocks of the city
    w = box("workshop", (4.5, 5.0, 12.0), (31.75, GROUND + 2.5, -30.0), K.concrete)
    world_uvs(w, 2.0)
    P.yard.append(w)
    P.yard.append(box("workshop_door", (0.04, 3.6, 4.0), (29.49, GROUND + 1.8, -28.0), K.steel))
    blocks = [
        # (name, x0, x1, z0, z1, storeys, facade): six-storey walk-ups and a five-storey dormitory, as built in the 1980s
        ("blk1", 38.0, 47.0, 3.0, -12.0, 6, K.facade_a),
        ("blk2", 37.0, 46.0, -21.0, -33.0, 5, K.facade_b),
        ("blk3", 35.0, 44.0, -36.0, -48.0, 6, K.facade_a),
    ]
    lit = []
    tops = {}
    for name, bx0, bx1, bz0_, bz1_, st, fac in blocks:
        h = st * 3.0
        b = box(name, (bx1 - bx0, h, bz0_ - bz1_), ((bx0 + bx1) / 2, GROUND + h / 2, (bz0_ + bz1_) / 2), fac)
        world_uvs(b, 6.0, offset=(0.0, -GROUND))
        P.yard.append(b)
        top = GROUND + h
        tops[name] = top
        P.yard.append(box(f"{name}_parapet", (bx1 - bx0 + 0.1, 0.6, bz0_ - bz1_ + 0.1), ((bx0 + bx1) / 2, top + 0.3, (bz0_ + bz1_) / 2), K.concrete))
        lit.append((name, bx0, bx1, bz0_, bz1_, st))
    # roofs: a stair hut and a water tank on each, the tank on its stand
    for name, tx, tz in (("blk1", 39.6, -9.5), ("blk2", 38.6, -24.0), ("blk3", 36.4, -40.0)):
        top = tops[name]
        P.yard.append(box(f"{name}_tank", (1.6, 1.3, 2.4), (tx, top + 1.9, tz), K.concrete))
        for k, (ox, oz) in enumerate(((-0.6, -1.0), (0.6, -1.0), (-0.6, 1.0), (0.6, 1.0))):
            P.yard.append(box(f"{name}_leg{k}", (0.1, 1.25, 0.1), (tx + ox, top + 0.625, tz + oz), K.iron))
        P.yard.append(box(f"{name}_hut", (2.4, 2.4, 3.0), (tx + 3.2, top + 1.2, tz - 3.0), K.concrete))

    # the street lamps of the road below the blocks light their lower floors (bake only), and a little of the city's
    # glow falls on their faces from the sky
    for name, bx0, _bx1, bz0_, bz1_, st in lit:
        for k in range(2):
            z = bz0_ + (bz1_ - bz0_) * (0.25 + 0.5 * k)
            _bake_light(f"bake_street_{name}{k}", (bx0 - 4.0, 4.5, z), "SPOT", 160.0, (1.0, 0.6, 0.26), size=0.2,
                        spot=(120.0, 0.6), aim=(0.8, -0.35, 0.0))
        _bake_light(f"bake_sky_{name}", (bx0 - 6.0, GROUND + st * 3.0 + 4.0, (bz0_ + bz1_) / 2), "AREA", 60.0,
                    (0.45, 0.5, 0.7), size=(10.0, 10.0), aim=(1.0, -0.5, 0.0))
    # the windows are the game's (kit/yard.ts): one empty per face the yard's views can see, at the face's left corner
    # on the ground (seen from outside), with what the game needs to lay its grid out: width, storeys, bays, the block's
    # style (0 tiled walk-up with balconies, 1 dormitory with strip windows and air conditioners, 2 older block with
    # small windows and iron grilles), the stair bay (its windows half a storey up; -1 none) and a seed. `lit` lists the
    # windows that are always lit (column, row, 1 warm / 2 a television): the bake spills their light on the wall.
    # A window's centre: the corner + along * (col + 0.5) * width / bays, GROUND + 3 * row + 1.6 up.
    faces = [
        # (block, corner x, corner z, along, normal, width, storeys, bays, style, stair, seed, lit)
        ("blk1", 38.0, -12.0, (0.0, 1.0), (-1.0, 0.0), 15.0, 6, 6, 0, 3, 11, [(1, 2, 1), (4, 4, 1), (0, 1, 2)]),
        ("blk2", 37.0, -33.0, (0.0, 1.0), (-1.0, 0.0), 12.0, 5, 5, 1, -1, 23, [(0, 1, 1), (3, 3, 2)]),
        ("blk2", 37.0, -21.0, (1.0, 0.0), (0.0, 1.0), 9.0, 5, 3, 1, -1, 31, [(1, 2, 1)]),
        ("blk3", 35.0, -48.0, (0.0, 1.0), (-1.0, 0.0), 12.0, 6, 5, 2, 2, 47, [(3, 1, 1), (0, 3, 1)]),
        ("blk3", 35.0, -36.0, (1.0, 0.0), (0.0, 1.0), 9.0, 6, 3, 2, -1, 53, [(2, 4, 1)]),
    ]
    spill = 0
    for k, (_bn, fx, fz, (ax, az), (nx, nz), w, st, bays, style, stair, seed, always) in enumerate(faces):
        e = empty(f"yard_face_{k}", (fx + nx * 0.02, GROUND, fz + nz * 0.02))
        for key, val in (("w", w), ("storeys", st), ("bays", bays), ("style", style), ("stair", stair), ("seed", seed),
                         ("ax", ax), ("az", az), ("nx", nx), ("nz", nz)):
            e[key] = val
        e["lit"] = [float(v) for c in always for v in c]
        # a soft spill from the always-lit windows onto the wall round them (bake only)
        for col, row, kind in always:
            d = (col + 0.5) * w / bays
            x, y, z = fx + ax * d + nx * 0.3, GROUND + 3.0 * row + 1.6, fz + az * d + nz * 0.3
            _bake_light(f"bake_win{spill}", (x, y, z), "AREA", 14.0, (1.0, 0.7, 0.4) if kind == 1 else (0.6, 0.75, 1.0),
                        size=(1.3, 1.3), aim=(nx, 0.0, nz))
            spill += 1
    # every self-lit bit in one mesh, every wire and railing bar in another (two draw calls)
    import props
    keep = []
    groups = [([o for o in P.unbaked if o not in keep and o.data.materials and o.data.materials[0] == mat], nm)
              for mat, nm in ((K.yard_glow, "yard_glow"), (K.yard_wire, "yard_wires"))]
    for objs, nm in groups:
        if objs:
            keep.append(props.merged(objs, nm))
    P.unbaked = keep
    for k in range(4):                       # the island's tubes glint in its wet concrete too
        LAMPS.append((cx, 3.5, (-9.5, -16.5, -23.5, -30.5)[k], 0.3, (0.78, 0.9, 1.0)))
    return P, list(LAMPS)

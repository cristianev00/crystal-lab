# atmos.py  -  what a lightmap gets after the Cycles bake: soft AO, world-space grime, wet sheen.
#
# Cycles gives the light (bounce included). Everything else a real 1990s station hall has and a bake does not is added
# here, per texel, from the texel's WORLD position and normal (baked once with an emission shader, see bake.aux_maps):
#   dirt     water stains on the ceiling, soot round the tubes, streaks running down the tiles, grime along the floor,
#            mould in the top corners, dust on every upward face. A multiplier on the light, brownish where it is dirt.
#   sheen    a polished, partly wet floor and glazed tiles: the tubes seen as streaks from the rest camera (Phong lobe on
#            the mirrored tube, Fresnel at grazing angles), added to the light (divided by the albedo it will be
#            multiplied with, so the streak reaches the screen as bright as it is drawn here).
# The game draws colour = albedo x lightmap, so both effects live in the lightmap: no extra draw calls, no seams.
import math

import numpy as np

H = 4.2

_FIXTURES = []
_CFG = {}
_TABLE = None


def reset():
    _FIXTURES.clear()
    _CFG.clear()
    _CFG.update(dict(bounds=None, grime=1.0, wet=0.55, drips=[], ao=(0.9, 0.75), shine=1.0, ceiling_stains=1.0, seed=1,
                     paths=[], cam=None, bounces=3, puddles=[]))


def fixture(x, y, z, rot_y, length, on=True, power=1.0):
    """A tube fitting (game axes): the sheen and the soot round it use this."""
    _FIXTURES.append(dict(x=x, y=y, z=z, rot=rot_y, len=length, on=on, power=power))


def configure(**kw):
    """bounds=(x0, x1, z0, z1) of the hall floor, grime 0..2, wet 0..1, shine 0..2, ceiling_stains 0..2,
    drips=[(wall_axis, depth, along, y_top, length, width, strength)], ao=(distance m, strength),
    paths=[(x0, z0, x1, z1, width)] trodden lines on the floor, puddles=[(x, z, radius, strength)] standing water,
    cam=(x, y, z) the view the sheen is drawn for."""
    _CFG.update(kw)


def cfg():
    return _CFG


reset()


# ------------------------------------------------------------------ noise

def _table():
    global _TABLE
    if _TABLE is None:
        _TABLE = np.random.default_rng(7).random((64, 64, 64), dtype=np.float32)
    return _TABLE


def vnoise(x, y, z):
    """Smooth value noise 0..1 at arrays x, y, z (lattice period 64, so no seams inside a room)."""
    t = _table()
    xi, yi, zi = np.floor(x), np.floor(y), np.floor(z)
    fx, fy, fz = (x - xi).astype(np.float32), (y - yi).astype(np.float32), (z - zi).astype(np.float32)
    fx, fy, fz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
    x0, y0, z0 = xi.astype(np.int64) & 63, yi.astype(np.int64) & 63, zi.astype(np.int64) & 63
    x1, y1, z1 = (x0 + 1) & 63, (y0 + 1) & 63, (z0 + 1) & 63
    c00 = t[x0, y0, z0] * (1 - fx) + t[x1, y0, z0] * fx
    c10 = t[x0, y1, z0] * (1 - fx) + t[x1, y1, z0] * fx
    c01 = t[x0, y0, z1] * (1 - fx) + t[x1, y0, z1] * fx
    c11 = t[x0, y1, z1] * (1 - fx) + t[x1, y1, z1] * fx
    return (c00 * (1 - fy) + c10 * fy) * (1 - fz) + (c01 * (1 - fy) + c11 * fy) * fz


def fbm(x, y, z, octaves=4, seed=0):
    """Fractal sum of vnoise, normalised to about 0..1 (mean 0.5)."""
    s = seed * 17.3
    total, amp, norm = 0.0, 1.0, 0.0
    for o in range(octaves):
        f = 2.0 ** o
        total = total + amp * vnoise(x * f + s + o * 5.1, y * f + s * 0.7 + o * 3.3, z * f + s * 1.3 + o * 7.7)
        norm += amp
        amp *= 0.5
    return total / norm


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ the surface at every texel

class Surface:
    """Flat arrays over the covered texels of an atlas (game axes)."""

    def __init__(self, pos, nrm):
        self.x, self.y, self.z = pos[:, 0], pos[:, 1], pos[:, 2]
        self.nx, self.ny, self.nz = nrm[:, 0], nrm[:, 1], nrm[:, 2]
        self.floor = (self.ny > 0.8) & (self.y < 0.06)
        self.ceil = (self.ny < -0.8) & (self.y > 2.2)
        self.wall = np.abs(self.ny) < 0.35
        self.up = self.ny > 0.7
        zface = np.abs(self.nz) >= np.abs(self.nx)
        self.u = np.where(zface, self.x, self.z)              # along the wall
        self.d = np.where(zface, self.z, self.x)              # depth of the wall (its own noise seed)
        self.axis = np.where(zface, 2, 0)                     # the wall faces +-z (2) or +-x (0)


def _wall_distance(s, bounds):
    if bounds is None:
        return np.full(len(s.x), 9.0, np.float32)
    x0, x1, z0, z1 = bounds
    return np.minimum(np.minimum(s.x - x0, x1 - s.x), np.minimum(s.z - z0, z1 - s.z))


BROWN = np.array([0.30, 0.38, 0.55], np.float32)        # how much red / green / blue a brown stain takes away
SOOT = np.array([0.40, 0.40, 0.40], np.float32)
MOULD = np.array([0.30, 0.18, 0.34], np.float32)


def dirt(s, detail=False):
    """(n, 3) multiplier on the light for the grime of a hall at midnight. Returns (mult, wet) where wet is a 0..1 mask
    of the damp patches on the floor (the sheen uses it)."""
    c = _CFG
    g = float(c["grime"])
    n = len(s.x)
    m = np.ones((n, 3), np.float32)

    def take(amount, colour=BROWN):
        m[:] *= (1.0 - np.clip(amount, 0, 0.95)[:, None] * colour[None, :]).astype(np.float32)

    wet = np.zeros(n, np.float32)
    # dust: every upward face greys a little, more where it is level and low
    dust = sstep(0.6, 1.0, s.ny) * (0.06 + 0.1 * np.exp(-s.y / 0.5)) * g
    take(dust, SOOT)
    if detail:
        take(np.exp(-s.y / 0.18) * 0.12 * g * (0.5 + fbm(s.x * 3, s.y * 3, s.z * 3, 3, 1)), BROWN)
        return m, wet
    # walls
    w = s.wall
    if w.any():
        wy, wu, wd = s.y[w], s.u[w], s.d[w]
        a = np.zeros(w.sum(), np.float32)
        # vertical streaks of water running down from the top (thin, uneven)
        st = fbm(wu * 6.5, wy * 0.45, wd * 1.0 + 13.0, 3, 2)
        streak = sstep(0.56, 0.78, st) * sstep(0.1, 1.2, wy) * (0.5 + 0.5 * np.clip(wy / 3.2, 0, 1))
        a += 0.34 * streak
        # soft damp patches
        blot = fbm(wu * 0.9, wy * 0.9, wd + 5.0, 3, 3)
        a += 0.30 * sstep(0.5, 0.78, blot)
        # grime along the foot of the wall
        a += 0.32 * np.exp(-wy / 0.45) * (0.6 + 0.8 * fbm(wu * 2.5, wy * 2.0, wd, 3, 4))
        take_w = np.clip(a * g, 0, 0.9)
        mw = m[w]
        mw *= (1.0 - take_w[:, None] * BROWN[None, :]).astype(np.float32)
        # mould where the wall meets the ceiling
        top = np.exp(-(H - wy) / 0.4) * sstep(0.42, 0.7, fbm(wu * 1.6, wy * 1.1, wd + 21.0, 3, 5))
        mw *= (1.0 - np.clip(top * 0.55 * g, 0, 0.9)[:, None] * MOULD[None, :]).astype(np.float32)
        m[w] = mw
        # drips below named sources
        for axis, depth, along, ytop, length, width, strength in c["drips"]:
            sel = (s.axis[w] == (2 if axis == "z" else 0)) & (np.abs(wd - depth) < 0.35) & (wy < ytop) & (wy > ytop - length)
            if not sel.any():
                continue
            t = (ytop - wy[sel]) / length
            prof = np.exp(-(((wu[sel] - along) / (width * (1 + 0.8 * t))) ** 2)) * (1 - t) ** 0.8
            prof *= 0.65 + 0.35 * vnoise(wy[sel] * 7.0, wu[sel] * 2.0, np.full(sel.sum(), 3.0))
            idx = np.flatnonzero(w)[sel]
            m[idx] *= (1.0 - np.clip(prof * strength * g, 0, 0.9)[:, None] * BROWN[None, :]).astype(np.float32)
    # floor
    f = s.floor
    if f.any():
        fx, fz = s.x[f], s.z[f]
        dw = _wall_distance(s, c["bounds"])[f]
        a = 0.34 * np.exp(-dw / 0.5) * (0.5 + 0.9 * fbm(fx * 1.4, 0.0 * fx, fz * 1.4, 3, 6))
        scuff = sstep(0.6, 0.78, fbm(fx * 1.1, 2.0 + 0 * fx, fz * 1.1, 4, 7))
        a += 0.30 * scuff
        # trodden lines are cleaner (polished by shoes)
        for (x0, z0, x1, z1, wd_) in c["paths"]:
            dx, dz = x1 - x0, z1 - z0
            L2 = dx * dx + dz * dz + 1e-9
            t = np.clip(((fx - x0) * dx + (fz - z0) * dz) / L2, 0, 1)
            dist = np.hypot(fx - (x0 + t * dx), fz - (z0 + t * dz))
            a *= 1 - 0.55 * np.exp(-((dist / wd_) ** 2))
        mf = m[f]
        mf *= (1.0 - np.clip(a * g, 0, 0.9)[:, None] * BROWN[None, :]).astype(np.float32)
        m[f] = mf
        wmask = sstep(0.52, 0.68, fbm(fx * 0.5 + 7.0, 3.0 + 0 * fx, fz * 0.5 + 2.0, 4, 8)) * float(c["wet"])
        for (px, pz, pr, ps) in c["puddles"]:                  # standing water: an uneven pool, dark and glossy
            rr = pr * (0.75 + 0.5 * fbm(fx * 2.5, 0.0 * fx, fz * 2.5, 3, 11))
            pool = sstep(rr, rr * 0.55, np.hypot(fx - px, fz - pz)) * float(ps)
            wmask = np.maximum(wmask, pool)
        wet[f] = wmask
        # a wet floor is darker
        idx = np.flatnonzero(f)
        m[idx] *= (1.0 - 0.28 * wmask)[:, None].astype(np.float32)
    # ceiling
    ce = s.ceil
    if ce.any():
        cx, cz = s.x[ce], s.z[ce]
        k = float(c["ceiling_stains"])
        wtr = fbm(cx * 0.42 + 3.0, 5.1 + 0 * cx, cz * 0.42, 4, 9)
        a = 0.55 * sstep(0.55, 0.66, wtr) + 0.40 * np.exp(-(((wtr - 0.585) / 0.014) ** 2))
        dw = _wall_distance(s, c["bounds"])[ce]
        a += 0.30 * np.exp(-dw / 0.4) * (0.4 + fbm(cx * 2, 0 * cx, cz * 2, 3, 10))
        for fx_ in _FIXTURES:
            d2 = (cx - fx_["x"]) ** 2 + (cz - fx_["z"]) ** 2
            a += 0.22 * np.exp(-d2 / 0.8)
        idx = np.flatnonzero(ce)
        m[idx] *= (1.0 - np.clip(a * k * g, 0, 0.92)[:, None] * BROWN[None, :]).astype(np.float32)
    return m, wet


# ------------------------------------------------------------------ the sheen

def _tube_points(fx, n=7):
    c, sn = math.cos(fx["rot"]), math.sin(fx["rot"])
    pts = []
    for k in range(n):
        t = (k / (n - 1) - 0.5) * (fx["len"] - 0.1)
        pts.append((fx["x"] + t * c, fx["y"] - 0.03, fx["z"] - t * sn))
    return pts


def sheen(s, wet):
    """(n, 3) light to add: the tubes mirrored in the floor and in the glazed tiles, as seen from the rest camera."""
    c = _CFG
    cam = c["cam"]
    n = len(s.x)
    out = np.zeros(n, np.float32)
    if cam is None or not _FIXTURES:
        return np.zeros((n, 3), np.float32)
    gloss_floor = s.floor
    gloss_wall = s.wall & (s.y > 0.05) & (s.y < 3.0)
    sel = np.flatnonzero(gloss_floor | gloss_wall)
    if len(sel) == 0:
        return np.zeros((n, 3), np.float32)
    P = np.stack([s.x[sel], s.y[sel], s.z[sel]], 1).astype(np.float32)
    N = np.stack([s.nx[sel], s.ny[sel], s.nz[sel]], 1).astype(np.float32)
    V = np.array(cam, np.float32)[None, :] - P
    V /= np.linalg.norm(V, axis=1, keepdims=True) + 1e-6
    nv = np.clip((N * V).sum(1), 0.02, 1.0)
    R = 2 * nv[:, None] * N - V                              # where the mirror sends the camera's ray
    fres = 0.04 + 0.96 * (1 - nv) ** 5
    isf = gloss_floor[sel]
    wm = wet[sel]
    # floor: a thin gloss over everything, a strong one on the damp patches; glazed wall tiles: a medium gloss
    shin = np.where(isf, 90.0 + 420.0 * wm, 70.0).astype(np.float32)
    weight = np.where(isf, 0.8 + 1.4 * wm, 0.45).astype(np.float32)
    acc = np.zeros(len(sel), np.float32)
    for fx in _FIXTURES:
        if not fx["on"]:
            continue
        for (tx, ty, tz) in _tube_points(fx):
            Ld = np.array([tx, ty, tz], np.float32)[None, :] - P
            dist2 = (Ld * Ld).sum(1) + 1e-3
            Ld /= np.sqrt(dist2)[:, None]
            cosr = np.clip((R * Ld).sum(1), 0, 1)
            facing = np.clip((N * Ld).sum(1), 0, 1)           # the tube must be in front of the surface
            acc += facing * (cosr ** shin) * (shin + 2) / (2 * math.pi) * (fx["power"] * 0.5) / (1.0 + dist2 * 0.18)
    val = acc * fres * weight * float(c["shine"]) * 0.45
    out[sel] = val
    return np.repeat(out[:, None], 3, 1) * np.array([0.9, 0.97, 1.0], np.float32)[None, :]


# ------------------------------------------------------------------ outdoors (room 5's yard)

def yard(s, L):
    """The yard's light (n, 3) after AO: soot and damp on the ground and walls (no indoor rules: no floor at y 0, no
    ceiling), and the wet sheen of the yard's lamps seen from the rest camera: long streaks down the polished rail
    tops, a broken glint on the wet ballast and on the island's concrete. Lamps: configure(yard_lamps=[(x, y, z,
    power, (r, g, b)), ...])."""
    c = _CFG
    g = float(c["grime"])
    n = len(s.x)
    m = np.ones((n, 3), np.float32)
    blot = fbm(s.x * 0.35, s.y * 0.35, s.z * 0.35, 4, 21)
    m *= (1.0 - np.clip(0.35 * sstep(0.45, 0.75, blot) * g, 0, 0.6)[:, None] * BROWN[None, :]).astype(np.float32)
    w = s.wall
    if w.any():
        st = fbm(s.u[w] * 5.0, s.y[w] * 0.4, s.d[w] + 31.0, 3, 22)
        a = 0.3 * sstep(0.55, 0.8, st) + 0.3 * np.exp(-(s.y[w] + 1.24) / 0.6)
        m[w] *= (1.0 - np.clip(a * g, 0, 0.8)[:, None] * BROWN[None, :]).astype(np.float32)
    L = L * m
    lamps = c.get("yard_lamps") or []
    cam = c["cam"]
    if not lamps or cam is None:
        return L
    rail = (s.ny > 0.9) & (s.y > -1.0) & (s.y < -0.9)
    ground = (s.ny > 0.8) & (s.y < -1.1)
    slab = (s.ny > 0.8) & (s.y > -0.05) & (s.y < 0.05)
    sel = np.flatnonzero(rail | ground | slab)
    if len(sel) == 0:
        return L
    P = np.stack([s.x[sel], s.y[sel], s.z[sel]], 1).astype(np.float32)
    N = np.stack([s.nx[sel], s.ny[sel], s.nz[sel]], 1).astype(np.float32)
    V = np.array(cam, np.float32)[None, :] - P
    V /= np.linalg.norm(V, axis=1, keepdims=True) + 1e-6
    nv = np.clip((N * V).sum(1), 0.02, 1.0)
    R = 2 * nv[:, None] * N - V
    fres = 0.04 + 0.96 * (1 - nv) ** 5
    wet = sstep(0.42, 0.62, fbm(P[:, 0] * 0.7 + 3.0, 1.0 + 0 * P[:, 0], P[:, 2] * 0.7, 4, 23))
    isr, isg = rail[sel], ground[sel]
    shin = np.where(isr, 220.0, np.where(isg, 45.0, 70.0)).astype(np.float32)
    weight = np.where(isr, 2.2, np.where(isg, 0.5 * wet, 0.6 * wet)).astype(np.float32)
    albedo = np.where(isr, 0.48, np.where(isg, 0.28, 0.6)).astype(np.float32)
    acc = np.zeros((len(sel), 3), np.float32)
    for (lx, ly, lz, power, col) in lamps:
        Ld = np.array([lx, ly, lz], np.float32)[None, :] - P
        d2 = (Ld * Ld).sum(1) + 1e-3
        Ld /= np.sqrt(d2)[:, None]
        cosr = np.clip((R * Ld).sum(1), 0, 1)
        facing = np.clip((N * Ld).sum(1), 0, 1)
        v = facing * (cosr ** shin) * (shin + 2) / (2 * math.pi) * power / (1.0 + d2 * 0.08)
        acc += v[:, None] * np.array(col, np.float32)[None, :]
    add = acc * (fres * weight * float(c["shine"]) * 0.3 / albedo)[:, None]
    L[sel] += add
    print(f"YARD sheen texels {len(sel)}, rail {int(rail.sum())}, max {float(add.max()):.3f} p99 {float(np.percentile(add.max(1), 99)):.3f}")
    return L

# tex5.py  -  Floor 5's surface textures, drawn with numpy like blender/lib/textures.py (no downloads, same pixels on
# every run). 巩县老宅 on 冬至 night 1936: grey brick on blue stone, loess, snow, black and oxblood lacquer, weathered
# wood, indigo quilted cotton, paper windows with red paper-cuts lit from inside, a night sky.
# Arrays are (h, w, 3) sRGB 0..1, row 0 at the TOP. Uses lib.textures.noise / save (unchanged); save_rgba is new here
# because lib.textures.save writes no alpha (the lantern glow decals need it).
import os

import bpy
import numpy as np

from lib.textures import noise, save


def save_rgba(arr, path):
    """Write an (h, w, 4) sRGB + alpha array as a PNG (row 0 at the top)."""
    h, w, _ = arr.shape
    rgba = np.clip(arr, 0, 1).astype(np.float32)[::-1]
    name = os.path.splitext(os.path.basename(path))[0]
    img = bpy.data.images.new(name + "_px", w, h, alpha=True)
    img.colorspace_settings.name = "sRGB"
    img.alpha_mode = "STRAIGHT"
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    return path


def _grid(px):
    y, x = np.mgrid[0:px, 0:px]
    return x, y


def brick(path, px=1024, seed=51, base=(0.34, 0.355, 0.37), mortar=(0.6, 0.59, 0.55), soot=0.35):
    """青砖: grey fired brick in running bond, lime mortar. One repeat = 1 m x 1 m: 4 bricks (0.24 + 0.01 joint) a row,
    16 courses (0.0525 + 0.01). Each brick its own grey (some bluer, some browner), soft worn arrises, pores, a little
    soot and lime bloom."""
    rng = np.random.default_rng(seed)
    x, y = _grid(px)
    course = px / 16.0
    blen = px / 4.0
    row = (y // course).astype(int)
    off = np.where(row % 2 == 0, 0.0, blen / 2)
    bx = ((x + off) % px) // blen
    lx = (x + off) % blen
    ly = y % course
    joint = px * 0.01                                  # 1 cm joint
    tint_v = rng.normal(0, 0.07, (16, 5))
    tint_b = rng.normal(0, 0.025, (16, 5))
    v = tint_v[row, bx.astype(int)]
    b = tint_b[row, bx.astype(int)]
    col = np.array(base)[None, None, :] * (1 + v[..., None]) + np.stack([-b, -b * 0.3, b], -1)
    pores = noise(px, 2.5, rng)
    blot = noise(px, px / 18, rng)
    col = col * (1 + pores[..., None] * 0.06 + blot[..., None] * 0.07)
    # worn arrises: a little darker and rounder at the brick edges
    e = np.minimum(np.minimum(lx - joint / 2, blen - joint / 2 - lx), np.minimum(ly - joint / 2, course - joint / 2 - ly))
    col = col * (1 - np.clip(1 - e / (px * 0.006), 0, 1)[..., None] * 0.18)
    m = e < 0
    mcol = np.array(mortar)[None, None, :] * (1 + noise(px, px / 40, rng)[..., None] * 0.08)
    col = np.where(m[..., None], mcol, col)
    # chipped bricks
    for _ in range(26):
        cx, cy = rng.uniform(0, px, 2)
        r = rng.uniform(px * 0.006, px * 0.016)
        d = ((x - cx) % px) ** 2 + ((y - cy) % px) ** 2
        col[d < r * r] *= 0.78
    s = np.clip(noise(px, px / 6, rng), 0, 1) ** 2 * soot
    col = col * (1 - s[..., None] * np.array([0.3, 0.3, 0.28]))
    bloom = np.clip(noise(px, px / 9, rng) - 0.5, 0, 1) * 0.5
    col = col + bloom[..., None] * 0.08
    return save(col, path)


def bluestone(path, px=1024, seed=52, base=(0.29, 0.315, 0.33)):
    """青石: dressed blue-grey limestone blocks (0.6 x 0.3 m in a 1.2 m repeat), fine diagonal chisel marks (錾纹),
    dark joints, a paler worn top edge."""
    rng = np.random.default_rng(seed)
    x, y = _grid(px)
    bw, bh = px / 2.0, px / 4.0
    row = (y // bh).astype(int)
    off = np.where(row % 2 == 0, 0.0, bw * 0.37)
    bi = ((x + off) % px) // bw
    lx = (x + off) % bw
    ly = y % bh
    tint = rng.normal(0, 0.06, (4, 3))[row, bi.astype(int)]
    col = np.array(base)[None, None, :] * (1 + tint[..., None])
    chisel = np.sin((x + y) * (2 * np.pi / (px * 0.012)) + noise(px, px / 30, rng) * 3.0)
    col = col * (1 + chisel[..., None] * 0.03 + noise(px, 3, rng)[..., None] * 0.05 + noise(px, px / 10, rng)[..., None] * 0.06)
    e = np.minimum(np.minimum(lx, bw - lx), np.minimum(ly, bh - ly))
    col = col * (1 - np.clip(1 - e / (px * 0.004), 0, 1)[..., None] * 0.55)
    col = col * (1 + np.clip(1 - ly / (px * 0.02), 0, 1)[..., None] * 0.08)
    return save(col, path)


def loess(path, px=1024, seed=53):
    """黄土: the cliff. Ochre with horizontal strata, vertical erosion runnels, root holes and dark damp. 4 m repeat."""
    return save(loess_array(px, seed), path)


def loess_array(px=1024, seed=53):
    """The loess texture as an (px, px, 3) array (kit.loess_cliff paints it into the cliff's own texture)."""
    rng = np.random.default_rng(seed)
    x, y = _grid(px)
    base = np.array([0.5, 0.39, 0.26])
    strata = noise(px, px / 3, rng)
    band = np.sin(y * (2 * np.pi / (px / 11.0)) + strata * 2.5) * 0.5 + 0.5
    col = base[None, None, :] * (0.9 + 0.12 * band[..., None])
    run = noise(px, px / 60, rng)
    # vertical runnels: stretch noise along y by sampling at y/8
    rv = np.roll(noise(px, px / 40, rng), 0, 0)
    streak = np.clip(np.abs(np.sin(x * (2 * np.pi / (px / 23.0)) + rv * 6.0)) - 0.86, 0, 1) * 6.0
    col = col * (1 - streak[..., None] * 0.18)
    col = col * (1 + run[..., None] * 0.04 + noise(px, 3, rng)[..., None] * 0.07)
    damp = np.clip(noise(px, px / 5, rng) - 0.3, 0, 1)
    col = col * (1 - damp[..., None] * np.array([0.25, 0.3, 0.32]))
    for _ in range(90):                                   # holes
        cx, cy = rng.uniform(0, px, 2)
        r = rng.uniform(1.5, 4.5)
        d = ((x - cx) % px) ** 2 + ((y - cy) % px) ** 2
        col[d < r * r] *= 0.45
    return col


def snow(path, px=512, seed=54):
    """Fresh snow, 2 m repeat: near white with a cold cast, soft undulation, a fine crystalline grain."""
    rng = np.random.default_rng(seed)
    v = 0.88 + 0.04 * noise(px, px / 8, rng) + 0.025 * noise(px, px / 40, rng) + 0.03 * noise(px, 1.2, rng)
    col = np.stack([v * 0.95, v * 0.97, v], -1)
    spark = rng.random((px, px)) > 0.9975
    col[spark] = 1.0
    return save(col, path)


def lacquer(path, base, px=512, seed=55, crackle=0.5, wear=0.4, under=(0.22, 0.12, 0.07)):
    """Old lacquer (black or oxblood) on wood: fine crackle network, rubbed patches showing the brown ground,
    a slow gloss variation. 0.5 m repeat."""
    rng = np.random.default_rng(seed)
    col = np.array(base)[None, None, :] * (1 + noise(px, px / 10, rng)[..., None] * 0.12)
    c1 = np.abs(noise(px, px / 16, rng))
    c2 = np.abs(noise(px, px / 7, rng))
    crack = ((c1 < 0.025) | (c2 < 0.02)).astype(float) * crackle
    col = col * (1 - crack[..., None] * 0.6)
    rub = np.clip(noise(px, px / 5, rng) - 0.45, 0, 1) * 2.0 * wear
    col = col * (1 - rub[..., None]) + np.array(under)[None, None, :] * rub[..., None]
    grain = np.sin(np.mgrid[0:px, 0:px][0] * 0.0 + np.mgrid[0:px, 0:px][1] * (2 * np.pi / 9.0) + noise(px, px / 20, rng) * 8) * 0.5 + 0.5
    col = col * (1 + (grain[..., None] - 0.5) * 0.06)
    return save(col, path)


def wood(path, px=512, seed=56, base=(0.3, 0.215, 0.14), boards=4, grey=0.35):
    """Weathered wood boards (grain along v), 1 m repeat: brown going grey at the surface, dark joints, knots."""
    rng = np.random.default_rng(seed)
    x, y = _grid(px)
    bw = px / boards
    bi = (x // bw).astype(int)
    tint = rng.normal(0, 0.08, boards)[bi]
    warp = noise(px, px / 12, rng) * 18
    g = np.sin((x + warp) * (2 * np.pi / 7.0)) * 0.5 + 0.5
    g2 = np.sin((x * 0.31 + warp * 0.6) * (2 * np.pi / 3.0)) * 0.5 + 0.5
    col = np.array(base)[None, None, :] * (1 + tint[..., None]) * (0.85 + 0.2 * g[..., None] + 0.06 * g2[..., None])
    gr = np.array([0.36, 0.35, 0.33])
    k = np.clip(noise(px, px / 8, rng) * 0.5 + 0.5, 0, 1) * grey
    col = col * (1 - k[..., None]) + gr[None, None, :] * k[..., None]
    lx = x % bw
    col[(lx < 2) | (lx > bw - 2)] *= 0.45
    for _ in range(6):
        cx, cy = rng.uniform(0, px, 2)
        d = (((x - cx) % px) / 1.0) ** 2 + (((y - cy) % px) / 2.2) ** 2
        col[d < 30] *= 0.55
    return save(col, path)


def quilt(path, px=512, seed=57):
    """棉门帘: a padded cotton door curtain in 蓝印花布 (indigo resist print): small white four-petal flowers on a
    diagonal grid, a printed border, quilting stitches every 15 cm, faded and soot-dark at the bottom.
    One texture = the whole curtain (u across, v up)."""
    rng = np.random.default_rng(seed)
    x, y = _grid(px)
    u, v = x / px, 1 - y / px
    base = np.array([0.075, 0.11, 0.21])
    col = base[None, None, :] * (1 + noise(px, px / 14, rng)[..., None] * 0.18 + noise(px, 2, rng)[..., None] * 0.08)
    # flowers on a diagonal lattice
    step = px / 9.0
    for k in range(2):
        gx = (x + k * step / 2) % step - step / 2
        gy = (y + k * step / 2) % step - step / 2
        r = np.hypot(gx, gy)
        ang = np.arctan2(gy, gx)
        petal = (r < step * (0.12 + 0.08 * np.abs(np.cos(2 * ang)))) & (r > step * 0.035)
        dot = r < step * 0.025
        m = petal | dot
        col[m] = np.array([0.7, 0.72, 0.72]) * (0.9 + 0.1 * rng.random())
    # border band near the edges
    e = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    band = (e > 0.03) & (e < 0.075)
    dots = ((x // 6 + y // 6) % 2 == 0) & band
    col[band] = base * 0.8
    col[dots] = np.array([0.66, 0.68, 0.68])
    col[e < 0.025] = base * 0.6
    # quilting: dashed light stitches on a 15 cm grid (the curtain is about 1.9 m tall: 13 rows)
    sy = (v * 13) % 1.0
    sx = (u * 6.5) % 1.0
    dash = ((y // 5) % 2 == 0)
    st = ((np.abs(sy - 0.5) < 0.012) & ((x // 5) % 2 == 0)) | ((np.abs(sx - 0.5) < 0.012) & dash)
    col[st] = col[st] * 0.55 + 0.25
    # padded: puffy cells shaded by the stitch grid
    puff = (np.sin(sy * np.pi) * np.sin(sx * np.pi)) ** 0.5
    col = col * (0.78 + 0.28 * puff[..., None])
    fade = np.clip(noise(px, px / 4, rng) * 0.5 + 0.5, 0, 1) * 0.25
    col = col * (1 - fade[..., None]) + np.array([0.3, 0.32, 0.36])[None, None, :] * fade[..., None]
    grime = np.clip(0.35 - v, 0, 1) * 1.4
    col = col * (1 - grime[..., None] * 0.45)
    return save(col, path)


def _papercut_mask(px, cx, cy, r, rng, petals=8):
    """A round 团花 paper-cut: a ring, petals, a cut-out star and pierced dots. Returns a bool mask (red paper)."""
    x, y = _grid(px)
    dx, dy = x - cx, y - cy
    rr = np.hypot(dx, dy) / r
    a = np.arctan2(dy, dx)
    ring = (rr > 0.86) & (rr < 1.0)
    pet = (rr < 0.82) & (rr > 0.3) & (rr < 0.55 + 0.27 * np.abs(np.cos(petals / 2 * a)))
    cut = (rr > 0.42) & (rr < 0.62) & (np.abs(np.sin(petals / 2 * a + 0.4)) < 0.18)
    inner = (rr < 0.26) & ~((rr < 0.16) & (np.abs(np.cos(2 * a)) > 0.5))
    teeth = (rr > 0.8) & (rr < 0.86) & (np.sin(a * petals * 4) > 0)
    return (ring | (pet & ~cut) | inner | teeth)


def window_glow(path, px=512, seed=58, lattice=True, cuts=True, moon=False):
    """A lattice window (方格窗棂) of paper lit from inside, with red paper-cuts (窗花): a round 团花 in the middle
    and quarter-flowers in the corners. Shown self-lit (unbaked, even light). Warm amber paper, brighter where the lamp
    inside is, dark brown lattice bars, deep red cuts glowing through. One texture = one window (u across, v up)."""
    rng = np.random.default_rng(seed)
    x, y = _grid(px)
    u, v = x / px, y / px
    lamp = np.exp(-(((u - 0.45) / 0.55) ** 2 + ((v - 0.62) / 0.6) ** 2))
    paper = 0.55 + 0.45 * lamp + 0.05 * noise(px, px / 30, rng) + 0.03 * noise(px, 2, rng)
    col = np.stack([paper * 0.98, paper * 0.66, paper * 0.33], -1)
    if moon:                                              # seen from inside: moonlight through the paper, cool
        col = np.stack([paper * 0.5, paper * 0.58, paper * 0.72], -1)
    # cut figures (red paper, lit from behind: deep warm red)
    m = _papercut_mask(px, px * 0.5, px * 0.5, px * 0.2, rng)
    for (cx, cy) in ((0, 0), (px, 0), (0, px), (px, px)):
        m |= _papercut_mask(px, cx, cy, px * 0.16, rng, petals=6)
    if not cuts:
        m[:] = False
    red = np.stack([paper * 0.62, paper * 0.12, paper * 0.06], -1)
    if moon:
        red = np.stack([paper * 0.22, paper * 0.06, paper * 0.05], -1)
    col = np.where(m[..., None], red, col)
    # lattice bars: an 8 x 8 grid of 2 cm bars, plus a heavier frame
    n = 8
    cell = px / n
    bar = px * 0.022
    lx, ly = x % cell, y % cell
    bars = (np.minimum(lx, cell - lx) < bar / 2) | (np.minimum(ly, cell - ly) < bar / 2)
    frame = np.minimum(np.minimum(x, px - 1 - x), np.minimum(y, px - 1 - y)) < px * 0.03
    if not lattice:                                       # plain lit paper (the transom: its lattice is geometry)
        bars[:] = False
        frame[:] = False
    wood = np.array([0.07, 0.045, 0.03]) * (1 + noise(px, px / 20, rng)[..., None] * 0.3)
    col = np.where((bars | frame)[..., None], wood, col)
    return save(col, path)


def sky(path, w=1024, h=512, seed=59):
    """The night sky after snow, as an equirect band for a hemisphere dome (u around, v from the horizon (0) to the
    zenith (1)): a low grey-blue overcast glow at the horizon, thin cloud, a hidden moon's glow to the upper left,
    darker towards the zenith. No stars (it is still snowing)."""
    rng = np.random.default_rng(seed)
    n = max(w, h)
    c1 = noise(n, n / 14, rng)[:h, :w]
    c2 = noise(n, n / 50, rng)[:h, :w]
    yy, xx = np.mgrid[0:h, 0:w]
    v = 1 - yy / (h - 1)                         # 0 horizon .. 1 zenith
    u = xx / w
    hor = np.array([0.105, 0.115, 0.15])
    zen = np.array([0.018, 0.022, 0.04])
    t = np.clip(v, 0, 1) ** 0.55
    col = hor[None, None, :] * (1 - t[..., None]) + zen[None, None, :] * t[..., None]
    cloud = np.clip(c1 * 0.7 + c2 * 0.3 + 0.1, 0, 1)
    col = col * (1 + cloud[..., None] * 0.35)
    # the moon behind cloud: azimuth u = 0.62, elevation v = 0.45 (the dome's u runs round from +x)
    du = np.minimum(np.abs(u - 0.62), 1 - np.abs(u - 0.62)) * 2 * np.pi * np.cos(v * np.pi / 2 * 0.5)
    dv = (v - 0.45) * np.pi / 2
    d = np.hypot(du, dv)
    glow = np.exp(-(d / 0.22) ** 2) * 0.16 + np.exp(-(d / 0.06) ** 2) * 0.12
    col = col + glow[..., None] * np.array([0.72, 0.78, 0.9]) * (0.7 + 0.3 * cloud[..., None])
    # snow haze at the very horizon
    col = col + np.exp(-v / 0.06)[..., None] * np.array([0.03, 0.033, 0.04])
    return save(col, path)


def glow(path, px=256, color=(1.0, 0.5, 0.22)):
    """A soft round glow for the lantern light decals: colour constant, alpha falls off like light from a small source
    (a little inverse-square, a long soft tail), zero at the edge so the quad never shows."""
    x, y = _grid(px)
    r = np.hypot(x - px / 2 + 0.5, y - px / 2 + 0.5) / (px / 2)
    a = 1.0 / (1.0 + (r / 0.22) ** 2) - 1.0 / (1.0 + (1 / 0.22) ** 2)
    a = a / a.max()
    a = a * np.clip((1 - r) / 0.25, 0, 1)
    out = np.zeros((px, px, 4))
    out[..., :3] = np.array(color)[None, None, :]
    out[..., 3] = np.clip(a, 0, 1) ** 1.15
    return save_rgba(out, path)


def lantern_silk(path, px=512, seed=60, base=(0.95, 0.3, 0.12), char_alpha=None):
    """The red silk of a round lantern (u round, v up), lit from inside: bright in the middle band, darker at the
    top and bottom, the bamboo ribs as darker lines, and (char_alpha) a black character painted on two sides."""
    rng = np.random.default_rng(seed)
    x, y = _grid(px)
    u, v = x / px, 1 - y / px
    lit = 0.55 + 0.45 * np.sin(np.clip(v, 0, 1) * np.pi) ** 0.8
    col = np.array(base)[None, None, :] * lit[..., None] * (1 + noise(px, px / 25, rng)[..., None] * 0.06)
    ribs = np.abs(((u * 16) % 1.0) - 0.5) > 0.46
    col[ribs] *= 0.62
    if char_alpha is not None:
        a = char_alpha[..., None]
        col = col * (1 - a * 0.92)
    return save(col, path)


def paper_sheet(path, base=(0.8, 0.76, 0.64), px=512, seed=61, edge=0.08):
    """Old 宣纸-like paper (one sheet, not tiling): fibres, faint foxing, edges a little darker."""
    rng = np.random.default_rng(seed)
    x, y = _grid(px)
    u, v = x / px, y / px
    col = np.array(base)[None, None, :] * (1 + noise(px, px / 90, rng)[..., None] * 0.035 + noise(px, px / 10, rng)[..., None] * 0.03)
    fib = np.clip(noise(px, 1.5, rng), 0.6, 1) - 0.6
    col = col * (1 - fib[..., None] * 0.15)
    d = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    col = col * (1 - np.clip(1 - d / 0.06, 0, 1)[..., None] * edge)
    return save(col, path)


def tile(path, px=256, seed=62, base=(0.17, 0.175, 0.18)):
    """Grey fired roof tile: uneven, a little lichen-dark."""
    rng = np.random.default_rng(seed)
    col = np.array(base)[None, None, :] * (1 + noise(px, px / 8, rng)[..., None] * 0.15 + noise(px, 2, rng)[..., None] * 0.06)
    return save(col, path)


def whitewash(path, px=512, seed=63):
    """The lime-washed vault inside a cave room: off-white, soot-grey toward the crown, flaking at the foot."""
    rng = np.random.default_rng(seed)
    col = np.array([0.74, 0.72, 0.66])[None, None, :] * (1 + noise(px, px / 10, rng)[..., None] * 0.05)
    s = np.clip(noise(px, px / 4, rng), 0, 1) * 0.25
    col = col * (1 - s[..., None] * np.array([0.3, 0.32, 0.36]))
    return save(col, path)


def quilt_red(path, px=256, seed=64):
    """A faded red cotton quilt with a darker print (on the 炕)."""
    rng = np.random.default_rng(seed)
    x, y = _grid(px)
    col = np.array([0.42, 0.1, 0.07])[None, None, :] * (1 + noise(px, px / 10, rng)[..., None] * 0.15)
    m = (np.sin(x * 0.2) * np.sin(y * 0.2)) > 0.6
    col[m] *= 0.7
    return save(col, path)


def char_alpha(text, px, font, size=0.6):
    """A (px, px) alpha array of one character centred (for the lantern silk), rendered with lib.lettering."""
    from lib.lettering import render_alpha
    return render_alpha(px, px, [dict(text=text, font=font, size=px * size, cx=px / 2, cy=px / 2, align="CENTER",
                                      maxw=px)], os.path.join(bpy.app.tempdir or "/tmp", f"ch_{abs(hash(text))}.png"))


def lantern_wrap(alpha_char, px=512):
    """Place a character twice round the lantern (u = 0.25 and 0.75), at the bright middle band."""
    out = np.zeros((px, px))
    cs = alpha_char.shape[0]
    for cu in (0.25, 0.75):
        x0 = int(cu * px - cs / 2)
        y0 = int(0.5 * px - cs / 2)
        out[y0:y0 + cs, x0:x0 + cs] = np.maximum(out[y0:y0 + cs, x0:x0 + cs], alpha_char)
    return out



def printed_page(path, w, h, lines, font, bg=(0.8, 0.76, 0.63), ink=(0.06, 0.05, 0.045), dens=3000.0, rules=(),
                 seed=65, rule_color=(0.55, 0.12, 0.08), hrules=(), edge=0.08, grain=1.0, fonts=None):
    """A printed page as its own texture at `dens` px per metre (lib.lettering's shared atlas tops out at 420 px/m,
    too coarse for 2 cm characters in a book). lines: (text, size m, x m, y m from the centre with y up, ink or None);
    rules: x (m from the centre) of red vertical rulings. Old paper underneath, edges a little darker."""
    from lib.lettering import render_alpha
    pw, ph = int(round(w * dens)), int(round(h * dens))
    n = max(pw, ph)
    rng = np.random.default_rng(seed)
    gr = (noise(n, n / 90, rng)[:ph, :pw] * 0.035 + noise(n, n / 10, rng)[:ph, :pw] * 0.03) * grain
    col = np.array(bg)[None, None, :] * (1 + gr[..., None])
    y, x = np.mgrid[0:ph, 0:pw]
    u, v = x / pw, y / ph
    d = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    col = col * (1 - np.clip(1 - d / 0.05, 0, 1)[..., None] * edge)
    for rx in rules:
        a = np.clip(1.6 - np.abs(x - (pw / 2 + rx * dens)), 0, 1) * ((v > 0.04) & (v < 0.96))
        col = col * (1 - a[..., None]) + a[..., None] * np.array(rule_color)
    for ry in hrules:
        a = np.clip(1.6 - np.abs(y - (ph / 2 - ry * dens)), 0, 1) * ((u > 0.03) & (u < 0.97))
        col = col * (1 - a[..., None]) + a[..., None] * np.array(rule_color)
    groups = {}
    for ln in lines:
        text, size, lx, ly, lk = ln[:5]
        fnt = ln[5] if len(ln) > 5 and ln[5] else font
        groups.setdefault(tuple(lk or ink), []).append(dict(text=text, font=fnt, size=size * dens, align="CENTER",
                                                           cx=pw / 2 + lx * dens, cy=ph / 2 - ly * dens, maxw=pw))
    for k, (lk, texts) in enumerate(groups.items()):          # one render per ink colour
        a = render_alpha(pw, ph, texts, path + f".a{k}.png")[..., None] * 0.94
        col = col * (1 - a) + np.array(lk)[None, None, :] * a
    return save(col, path)


def zhizha_atlas(path, px=512, seed=80):
    """The paper figures' (纸扎) atlas: 2 x 2 cells. (0, 0) top-left: a face of white paper on a round head, black
    painted hair, thin brows, two almond eye OUTLINES left blank (by custom the eyes are not dotted), a small red
    mouth, faint pink cheeks; (1, 0): faded indigo paper robe with fold lines; (0, 1): faded maroon robe; (1, 1): ash
    grey-green robe (desaturated). Row 0 is the top."""
    rng = np.random.default_rng(seed)
    h = px // 2
    out = np.zeros((px, px, 3))
    y, x = np.mgrid[0:h, 0:h]
    u, v = x / h, y / h
    # face cell: u around the head (0.25..0.75 = the front), v down
    face = np.ones((h, h, 3)) * np.array([0.86, 0.83, 0.76])
    face *= (1 + noise(h, h / 30, rng)[..., None] * 0.03)
    hair = v < 0.36 + 0.04 * np.cos((u - 0.5) * 6)
    hair |= (np.abs(u - 0.5) > 0.27) & (v < 0.62)
    face[hair] = np.array([0.05, 0.045, 0.045])
    for ex in (0.42, 0.58):                                   # eyes: almond outlines, blank inside
        d = ((u - ex) / 0.05) ** 2 + ((v - 0.47) / 0.018) ** 2
        face[(d > 0.62) & (d < 1.0)] = np.array([0.08, 0.07, 0.07])
        bd = np.abs(v - (0.425 - 0.25 * (u - ex) ** 2 * 0)) < 0.004
        face[bd & (np.abs(u - ex) < 0.045)] = np.array([0.1, 0.09, 0.09])
    cheek = np.exp(-(((u - 0.4) / 0.035) ** 2 + ((v - 0.53) / 0.03) ** 2)) + np.exp(-(((u - 0.6) / 0.035) ** 2 + ((v - 0.53) / 0.03) ** 2))
    face = face * (1 - cheek[..., None] * 0.25) + cheek[..., None] * 0.25 * np.array([0.8, 0.45, 0.45])
    mouth = (((u - 0.5) / 0.018) ** 2 + ((v - 0.585) / 0.008) ** 2) < 1
    face[mouth] = np.array([0.55, 0.1, 0.08])
    out[:h, :h] = face
    for (r0, c0), base in (((0, h), (0.24, 0.28, 0.36)), ((h, 0), (0.36, 0.17, 0.14)), ((h, h), (0.3, 0.32, 0.29))):
        cell = np.ones((h, h, 3)) * np.array(base)
        cell *= (1 + noise(h, h / 20, rng)[..., None] * 0.05)
        folds = np.abs(np.sin(u * np.pi * 9 + noise(h, h / 6, rng) * 1.5)) ** 8
        cell *= (1 - folds[..., None] * 0.18)
        trim = (v > 0.9) | (v < 0.06)
        cell[trim] = np.array([0.62, 0.55, 0.38])               # a paper band at the hem and the collar
        out[r0:r0 + h, c0:c0 + h] = cell
    return save(out, path)


def clock_dial(path, px=512, font=None):
    """A mantel clock's enamel dial: off-white, Roman numerals I-XII (real glyphs), a minute ring with ticks, a small
    maker's line (unreadable on purpose is not needed: none). Row 0 is the top; the dial fills the square."""
    from lib.lettering import render_alpha
    y, x = np.mgrid[0:px, 0:px]
    cx = cy = (px - 1) / 2
    r = np.hypot(x - cx, y - cy) / (px / 2)
    ang = np.arctan2(x - cx, -(y - cy))                         # 0 at 12 o'clock, clockwise
    col = np.ones((px, px, 3)) * np.array([0.86, 0.83, 0.74])
    col *= (1 - np.clip(r - 0.8, 0, 1)[..., None] * 0.4)
    ring = (np.abs(r - 0.9) < 0.004) | (np.abs(r - 0.82) < 0.003)
    m = (ang / (2 * np.pi) * 60) % 1.0
    tick = ((m < 0.06) | (m > 0.94)) & (r > 0.82) & (r < 0.9)
    h5 = (ang / (2 * np.pi) * 12) % 1.0
    tick5 = ((h5 < 0.012) | (h5 > 0.988)) & (r > 0.8) & (r < 0.92)
    col[ring | tick | tick5] = np.array([0.08, 0.07, 0.06])
    names = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
    texts = []
    for k, nm in enumerate(names):
        a = 2 * np.pi * k / 12
        texts.append(dict(text=nm, font=font, size=px * 0.1, cx=cx + np.sin(a) * px * 0.335, cy=cy - np.cos(a) * px * 0.335,
                          align="CENTER", maxw=px * 0.2))
    a = render_alpha(px, px, texts, path + ".a.png")[..., None]
    col = col * (1 - a) + np.array([0.06, 0.05, 0.05]) * a
    col[r > 1.0] = np.array([0.3, 0.22, 0.1])
    return save(col, path)


def fret(path, px=512, seed=90):
    """Carved fretwork (回纹 / 万字 lattice) on dark lacquered wood: a grid of raised square spirals, the grooves dark."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px]
    n = 8
    cs = px / n
    u, v = (x % cs) / cs, (y % cs) / cs
    # a square spiral: rings at 0.1, 0.3 offset, with a break
    d = np.maximum(np.abs(u - 0.5), np.abs(v - 0.5))
    groove = (np.abs(d - 0.44) < 0.035) | (np.abs(d - 0.28) < 0.035) | (np.abs(d - 0.12) < 0.035)
    groove &= ~((u > 0.5) & (np.abs(v - 0.5) < 0.06) & (d > 0.2) & (d < 0.4))
    base = np.ones((px, px, 3)) * np.array([0.26, 0.13, 0.07])
    base *= (1 + noise(px, px / 16, rng)[..., None] * 0.08)
    base[groove] = np.array([0.07, 0.035, 0.02])
    return save(base, path)

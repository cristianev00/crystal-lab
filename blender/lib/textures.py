# textures.py  -  seamless surface textures drawn with numpy (no downloads, same pixels on every run).
# Every texture tiles: noise is made periodic with an FFT blur, chips and stains wrap round the edges.
# Arrays are (h, w, 3) floats in sRGB 0..1, row 0 at the TOP; save() flips them for Blender.
import os

import bpy
import numpy as np


def noise(n, scale, rng):
    """Periodic smooth noise, about `scale` pixels per blob, normalised to -1..1."""
    w = rng.standard_normal((n, n))
    f = np.fft.fftfreq(n)
    fx, fy = np.meshgrid(f, f)
    g = np.exp(-((fx ** 2 + fy ** 2) * (scale ** 2)) * 2.0)
    out = np.real(np.fft.ifft2(np.fft.fft2(w) * g))
    out -= out.mean()
    return out / (np.abs(out).max() + 1e-9)


def save(arr, path):
    """Write an (h, w, 3) sRGB array as a PNG through Blender (keeps the build free of other Python packages)."""
    h, w, _ = arr.shape
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(arr, 0, 1)
    rgba = rgba[::-1]                              # Blender's rows start at the bottom
    name = os.path.splitext(os.path.basename(path))[0]
    img = bpy.data.images.new(name + "_px", w, h, alpha=False)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    return path


def tiles(path, base, grout, n_tiles=8, px=512, seed=1, grime=0.0, chips=0.0, gloss=0.08, vary=0.04, grime_bottom=0.0):
    """Glazed square ceramic tiles, n_tiles x n_tiles per repeat. base / grout: sRGB colours.
    Each tile: a slight colour shift, a soft bevel (light top-left edge, dark bottom-right), glaze ripples.
    grime: dirt in the grout and blotches; chips: share of tiles with a chipped corner; grime_bottom darkens the
    lower rows (for the band next to the floor)."""
    rng = np.random.default_rng(seed)
    t = px // n_tiles
    y, x = np.mgrid[0:px, 0:px]
    lx, ly = x % t, y % t
    ti, tj = x // t, y // t
    tint = rng.normal(0, vary * 0.12, (n_tiles, n_tiles, 3)) + rng.normal(0, vary, (n_tiles, n_tiles, 1))
    col = np.array(base)[None, None, :] * (1 + tint[tj, ti])
    # bevel: distance to the tile edge, glaze rounding over ~10% of the tile
    g = max(1, t // 32)                                       # grout half-width in px
    d_left, d_top = lx - g, ly - g
    d_right, d_bot = t - 1 - g - lx, t - 1 - g - ly
    bw = max(2.0, t * 0.10)
    shade = np.zeros((px, px))
    shade += np.clip(1 - d_left / bw, 0, 1) * 0.10 + np.clip(1 - d_top / bw, 0, 1) * 0.12
    shade -= np.clip(1 - d_right / bw, 0, 1) * 0.16 + np.clip(1 - d_bot / bw, 0, 1) * 0.20
    col = col * (1 + shade[..., None])
    ripple = noise(px, px / 40, rng) * gloss * 0.25 + noise(px, px / 9, rng) * gloss * 0.15
    col = col * (1 + ripple[..., None])
    gr = (d_left < 0) | (d_top < 0) | (d_right < 0) | (d_bot < 0)
    gcol = np.array(grout)[None, None, :] * (1 + noise(px, px / 30, rng)[..., None] * 0.15)
    if grime:
        gcol = gcol * (1 - grime * 0.45)
        blot = np.clip(noise(px, px / 14, rng), 0, 1) ** 2 * grime
        col = col * (1 - blot[..., None] * np.array([0.22, 0.23, 0.26]))
    col = np.where(gr[..., None], gcol, col)
    if chips:
        for _ in range(int(chips * n_tiles * n_tiles)):
            i, j = rng.integers(0, n_tiles, 2)
            cx, cy = i * t + rng.choice([g, t - g]), j * t + rng.choice([g, t - g])
            r = rng.uniform(t * 0.06, t * 0.14)
            m = ((x - cx) ** 2 + (y - cy) ** 2) < r * r
            col[m] = np.array(grout) * 0.85
    if grime_bottom:
        fall = (y / px) ** 3 * grime_bottom
        col = col * (1 - fall[..., None] * np.array([0.35, 0.38, 0.45]))
    return save(col, path)


def terrazzo(path, px=1024, seed=2, base=(0.55, 0.53, 0.5), panel=True, wear=0.25):
    """Grey cement terrazzo with marble chips; a brass-coloured divider strip round the repeat (one panel per repeat)
    and darker trodden patches."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px]
    col = np.array(base)[None, None, :] * (1 + noise(px, px / 20, rng)[..., None] * 0.05)
    palette = [((0.86, 0.84, 0.8), 0.45), ((0.2, 0.2, 0.2), 0.22), ((0.55, 0.36, 0.26), 0.12),
               ((0.72, 0.7, 0.66), 0.15), ((0.38, 0.4, 0.38), 0.06)]
    cols = np.array([c for c, _ in palette])
    probs = np.array([p for _, p in palette])
    probs /= probs.sum()
    n_chips = int(px * px / 90)
    cx = rng.uniform(0, px, n_chips)
    cy = rng.uniform(0, px, n_chips)
    rr = rng.gamma(2.0, 1.4, n_chips) + 0.8
    ci = rng.choice(len(cols), n_chips, p=probs)
    for k in range(n_chips):
        r = rr[k]
        x0, x1 = int(cx[k] - r - 1), int(cx[k] + r + 2)
        y0, y1 = int(cy[k] - r - 1), int(cy[k] + r + 2)
        xs = np.arange(x0, x1)
        ys = np.arange(y0, y1)
        gx, gy = np.meshgrid(xs, ys)
        ang = rng.uniform(0, np.pi)
        dx, dy = gx - cx[k], gy - cy[k]
        u = dx * np.cos(ang) + dy * np.sin(ang)
        v = -dx * np.sin(ang) + dy * np.cos(ang)
        m = (u / r) ** 2 + (v / (r * rng.uniform(0.55, 1.0))) ** 2 < 1
        c = cols[ci[k]] * rng.uniform(0.9, 1.08)
        col[gy[m] % px, gx[m] % px] = c
    col = col * (1 + noise(px, px / 3, rng)[..., None] * 0.03)
    if wear:
        dirt = np.clip(noise(px, px / 6, rng), -0.2, 1) * wear
        col = col * (1 - dirt[..., None] * np.array([0.3, 0.3, 0.33]))
    if panel:
        e = np.minimum(np.minimum(x, px - 1 - x), np.minimum(y, px - 1 - y))
        strip = e < max(1, px // 400)
        col[strip] = np.array([0.42, 0.36, 0.24])
    return save(col, path)


def plaster(path, px=512, seed=3, base=(0.78, 0.78, 0.74), stains=0.3):
    """Old painted plaster: soft unevenness and a few brownish water stains."""
    rng = np.random.default_rng(seed)
    col = np.array(base)[None, None, :] * (1 + noise(px, px / 10, rng)[..., None] * 0.03
                                          + noise(px, px / 60, rng)[..., None] * 0.02)
    if stains:
        s = np.clip(noise(px, px / 5, rng) - 0.35, 0, 1) * stains * 2.5
        col = col * (1 - s[..., None] * np.array([0.12, 0.2, 0.35]))
        ring = np.abs(noise(px, px / 5, rng) - 0.4) < 0.015
        col[ring] *= 0.9
    return save(col, path)


def painted(path, base, px=256, seed=4, grime=0.2):
    """Old gloss paint on steel or wood: a little uneven, a little dirty."""
    rng = np.random.default_rng(seed)
    col = np.array(base)[None, None, :] * (1 + noise(px, px / 8, rng)[..., None] * 0.05
                                          - np.clip(noise(px, px / 4, rng), 0, 1)[..., None] * grime)
    return save(col, path)


def tinted(src, path, tint, px=512):
    """A copy of an image file, multiplied by tint (sRGB) and scaled to px (e.g. a Poly Haven wood made lighter)."""
    img = bpy.data.images.load(src, check_existing=False)
    img.scale(px, px)
    a = np.empty(px * px * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(px, px, 4)[::-1, :, :3] * np.array(tint)[None, None, :]
    bpy.data.images.remove(img)
    return save(a, path)


def paper(path, base=(0.86, 0.84, 0.76), px=256, seed=5, foxing=0.3, fibres=0.04, edge=0.12):
    """Old paper or card: fibre grain, a few brown foxing spots, edges a little darker (one sheet per texture,
    not tiling: clue cards and notices are drawn on by the game, so the sheet must look blank)."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px] / px
    col = np.array(base)[None, None, :] * (1 + noise(px, px / 80, rng)[..., None] * fibres
                                          + noise(px, px / 12, rng)[..., None] * 0.03)
    if foxing:
        spots = np.clip(noise(px, px / 18, rng) - 0.45, 0, 1) * foxing * 3
        col = col * (1 - spots[..., None] * np.array([0.1, 0.18, 0.32]))
    d = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))
    col = col * (1 - np.clip(1 - d / 0.08, 0, 1)[..., None] * edge)
    return save(col, path)


def gravel(path, px=256, seed=6, base=(0.3, 0.29, 0.27)):
    """Track ballast: packed angular stones, dark gaps, rust-brown dust (tiles)."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px]
    n = int(px * px / 70)
    cx, cy = rng.uniform(0, px, n), rng.uniform(0, px, n)
    shade = rng.uniform(0.55, 1.35, n)
    # nearest stone per pixel: a Voronoi over the stones and their 8 wrapped copies, in blocks
    pts = np.stack([cx, cy], 1)
    allp = np.concatenate([pts + np.array([ox, oy]) for ox in (-px, 0, px) for oy in (-px, 0, px)])
    alls = np.tile(shade, 9)
    gx = np.stack([x.ravel(), y.ravel()], 1).astype(np.float32)
    best = np.full(len(gx), 1e9, dtype=np.float32)
    second = np.full(len(gx), 1e9, dtype=np.float32)
    idx = np.zeros(len(gx), dtype=np.int64)
    for s in range(0, len(allp), 64):
        chunk = allp[s:s + 64].astype(np.float32)
        d = ((gx[:, None, :] - chunk[None, :, :]) ** 2).sum(-1)
        m = d.argmin(1)
        dm = d[np.arange(len(gx)), m]
        d[np.arange(len(gx)), m] = 1e9
        d2 = d.min(1)
        newbest = dm < best
        second = np.where(newbest, np.minimum(best, d2), np.minimum(second, dm))
        idx = np.where(newbest, m + s, idx)
        best = np.where(newbest, dm, best)
    val = alls[idx].reshape(px, px)
    edge = (np.sqrt(second) - np.sqrt(best)).reshape(px, px)
    col = np.array(base)[None, None, :] * val[..., None]
    col = col * (0.35 + 0.65 * np.clip(edge / 3.0, 0, 1))[..., None]
    rust = np.clip(noise(px, px / 10, rng), 0, 1)
    col = col * (1 - rust[..., None] * 0.25) + rust[..., None] * np.array([0.09, 0.05, 0.03])
    return save(col, path)


def rust(path, base, px=512, seed=5, peel=0.0, rustiness=0.5):
    """Painted steel gone to rust: the base colour, orange-brown rust patches that spread from a few places, and with
    peel > 0 flakes of paint missing (bare primer showing)."""
    rng = np.random.default_rng(seed)
    col = np.array(base)[None, None, :] * (1 + noise(px, px / 8, rng)[..., None] * 0.08)
    field = noise(px, px / 22, rng) + 0.35 * noise(px, px / 6, rng) + 0.12 * noise(px, px / 2.2, rng)
    r = np.clip((field - (0.55 - rustiness * 0.5)) * 2.6, 0, 1)
    shade = 0.75 + 0.5 * (noise(px, px / 3, rng) * 0.5 + 0.5)
    rust_col = np.array([0.34, 0.15, 0.055])[None, None, :] * shade[..., None]
    col = col * (1 - r[..., None]) + rust_col * r[..., None]
    if peel:
        fl = noise(px, px / 5, rng) + 0.5 * noise(px, px / 1.6, rng)
        m = np.clip((fl - (0.62 - peel * 0.25)) * 6.0, 0, 1)
        primer = np.array([0.34, 0.31, 0.27])[None, None, :] * (0.8 + 0.4 * noise(px, px / 4, rng)[..., None])
        col = col * (1 - m[..., None]) + primer * m[..., None]
    return save(col, path)


def newsprint(path, px=256, seed=6):
    """A sheet of old newspaper: grey-yellow paper, a heavy headline, columns of small dark lines."""
    rng = np.random.default_rng(seed)
    col = np.array([0.74, 0.72, 0.64])[None, None, :] * (1 + noise(px, px / 40, rng)[..., None] * 0.05)
    ink = np.zeros((px, px))
    ncol = 4
    cw = px // ncol
    y = int(px * 0.28)
    ink[int(px * 0.06):int(px * 0.2), int(px * 0.06):int(px * 0.94)] = 0.85
    for c in range(ncol):
        x0 = c * cw + 4
        for yy in range(y, px - 6, 4):
            x = x0
            while x < x0 + cw - 8:
                ln = int(rng.integers(3, 14))
                ink[yy:yy + 2, x:min(x + ln, x0 + cw - 8)] = 0.7
                x += ln + int(rng.integers(2, 4))
    col = col * (1 - ink[..., None] * 0.62)
    return save(col, path)


def wired_glass(path, px=256, seed=7):
    """The window in a door at night: wired glass lit amber from the next room. Tiles at 1 m (one repeat is 256 px):
    a diamond lattice of wire (4 cm), uneven glow, dirt, a darker frame of fingerprints at the edges."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px]
    glow = 0.62 + 0.22 * noise(px, px / 30, rng) + 0.1 * noise(px, px / 7, rng)
    col = np.array([0.56, 0.4, 0.22])[None, None, :] * glow[..., None]
    step = px // 24
    wire = (((x + y) % step) < 2) | (((x - y) % step) < 2)
    col[wire] = np.array([0.16, 0.12, 0.08]) * 0.6
    grime = np.clip(noise(px, px / 9, rng), 0, 1) ** 1.5
    col = col * (1 - grime[..., None] * np.array([0.45, 0.5, 0.6]))
    return save(col, path)

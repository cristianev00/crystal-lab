# bake5.py  -  Floor 5's bake step: lib.bake's pipeline with an outdoor compose, and stills that show alpha decals.
#
# Why a copy and not lib.bake.finish: lib/atmos.dirt() is written for a 1990s station hall (brown grime on every floor
# texel below y 0.06, a ceiling, wet sheen from fluorescent tubes). Floor 5 is a snowy courtyard: snow must stay clean
# and there is no ceiling. Everything else is lib.bake, called as it is: lightmap_uvs, _bake_array, denoise,
# cull_hidden, attach_lightmap, _save_lightmap, camera_from_marker, export. blender/lib is not changed.
#
# Also different from lib.bake.finish: there is NO cache reuse (no F4_REUSE path): every run unwraps and bakes afresh.
# The preview material used for the stills honours a texture's alpha (the lantern glow decals), which lib.bake's
# _preview_material does not (it only knows a constant alpha).
import time

import bpy
import numpy as np

from lib import atmos
from lib import bake as LB
from lib.geo import base_color, join, world_uvs

_LIB_PREVIEW = LB._preview_material     # captured before render_stills swaps it

BROWN = np.array([0.30, 0.38, 0.55], np.float32)
SOOT = np.array([0.40, 0.40, 0.40], np.float32)


def compose(light, pos, nrm, ao, detail):
    """Cycles light x AO, plus outdoor weathering on walls (splash grime at the foot, streaks under the eaves). Snow and
    upward faces stay clean. Returns (px, px, 3) linear light."""
    cov = nrm[..., :3].sum(-1) > 1e-6
    idx = np.flatnonzero(cov.ravel())
    L = light[..., :3].reshape(-1, 3)[idx].astype(np.float32)
    P = LB._to_game(pos[..., :3].reshape(-1, 3)[idx])
    N = LB._to_game(nrm[..., :3].reshape(-1, 3)[idx] * 2.0 - 1.0)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    s = atmos.Surface(P, N)
    dist, k = atmos.cfg()["ao"]
    a = ao[..., 0].reshape(-1)[idx]
    L *= (1.0 - k + k * np.clip(a, 0, 1) ** 1.4)[:, None]
    g = float(atmos.cfg().get("grime", 1.0))
    w = s.wall
    if w.any() and g > 0:
        wy, wu, wd = s.y[w], s.u[w], s.d[w]
        st = atmos.fbm(wu * 5.0, wy * 0.35, wd + 41.0, 3, 32)
        amt = 0.22 * atmos.sstep(0.58, 0.8, st) + 0.25 * np.exp(-np.clip(wy, 0, None) / 0.35)
        if detail:
            amt *= 0.3
        L[w] *= (1.0 - np.clip(amt * g, 0, 0.7)[:, None] * BROWN[None, :]).astype(np.float32)
    out = np.zeros((light.shape[0] * light.shape[1], 3), np.float32)
    out[idx] = L
    return out.reshape(light.shape[0], light.shape[1], 3), cov


def bake(objs, name, px, samples, out_dir, detail=False):
    """One lightmap: Cycles diffuse (direct + indirect, no colour), denoised, AO, outdoor weathering. Always fresh."""
    t0 = time.time()
    light = LB._bake_array(objs, f"{name}_light", px, "DIFFUSE", samples, {"DIRECT", "INDIRECT"})
    print(f"TIME   {name} cycles {time.time() - t0:.0f} s")
    light = LB.denoise(light)
    pos = LB._bake_array(objs, f"{name}_pos", px, "EMIT", 1, swap=LB._aux_material("pos"))
    nrm = LB._bake_array(objs, f"{name}_nrm", px, "EMIT", 1, swap=LB._aux_material("nrm"))
    wd = bpy.context.scene.world
    if wd is not None:
        wd.light_settings.distance = float(atmos.cfg()["ao"][0])
    ao = LB._bake_array(objs, f"{name}_ao", px, "AO", max(32, samples // 3))
    ao = LB.denoise(ao)
    print(f"TIME   {name} aux {time.time() - t0:.0f} s")
    rgb, _cov = compose(light, pos, nrm, ao, detail)
    return LB._save_lightmap(rgb, name, out_dir)


def finish(static, detail, dynamic, unbaked, out_dir, name, px=2048, samples=256, detail_px=None, cull=True):
    """Join static -> room_static and detail -> room_detail, cull hidden faces, unwrap, bake two atlases (static: A,
    detail + dynamic: B), wire the lightmaps. Unbaked parts are hidden during the bake (no shadow from a lantern or the
    sky dome); hinged leaves are baked at rest 0 (ajar_rest, as in lib.bake)."""
    t0 = time.time()
    static = [o for o in static if o.type == "MESH"]
    detail = [o for o in detail if o.type == "MESH"]
    dynamic = [o for o in dynamic if o.type == "MESH"]
    for o in static + detail:
        if "UVMap" not in o.data.uv_layers:
            world_uvs(o, 1.0)
    bpy.context.view_layer.update()
    room = join(static, "room_static")
    parts = [join(detail, "room_detail")] if detail else []
    if cull:
        r, t = LB.cull_hidden([room] + parts)
        print(f"CULL {name}: {r} of {t} faces were hidden and are gone")
    parts += dynamic
    LB._split_materials(parts, "_d")
    LB.lightmap_uvs([room], 0.003)
    LB.lightmap_uvs(parts, 0.004)
    print(f"TIME  {name} unwrap {time.time() - t0:.0f} s")
    hidden = [o for o in unbaked if not o.hide_render]
    for o in hidden:
        o.hide_render = True
    hinges = [o for o in bpy.data.objects if o.type == "EMPTY" and "ajar_rest" in o]
    for h in hinges:
        h.rotation_euler.z -= h["ajar_rest"]
    bpy.context.view_layer.update()
    lm_a = bake([room], f"{name}_lightmap", px, samples, out_dir, detail=False)
    lm_b = bake(parts, f"{name}_detail_lightmap", detail_px or px, samples, out_dir, detail=True)
    for o in hidden:
        o.hide_render = False
    for h in hinges:
        h.rotation_euler.z += h["ajar_rest"]
    LB.attach_lightmap([room], lm_a)
    LB.attach_lightmap(parts, lm_b)
    print(f"TIME  {name} baked {time.time() - t0:.0f} s")
    return [room] + parts


# ------------------------------------------------------------------ stills (what the game shows)

def _preview_material(m):
    """lib.bake._preview_material, plus: a base texture whose alpha drives the material's alpha (decals) is shown
    blended by that alpha."""
    p = _LIB_PREVIEW(m)
    nt_src = m.node_tree
    bsdf = next(n for n in nt_src.nodes if n.type == "BSDF_PRINCIPLED")
    if not bsdf.inputs["Alpha"].is_linked:
        return p
    img, _tint = base_color(m)
    if img is None:
        return p
    nt = p.node_tree
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    em = next(n for n in nt.nodes if n.type == "EMISSION")
    for lk in list(out.inputs["Surface"].links):
        nt.links.remove(lk)
    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "UVMap"
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    nt.links.new(uv.outputs["UV"], t.inputs["Vector"])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(t.outputs["Alpha"], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    try:
        p.surface_render_method = "BLENDED"
    except (AttributeError, TypeError):
        pass
    return p


def render_stills(shots, size=(1366, 768), samples=32):
    """lib.bake.render_stills with the preview material above. shots = [(object with look_at / fov props, png path)]."""
    LB._preview_material = _preview_material
    try:
        LB.render_stills(shots, size=size, samples=samples)
    finally:
        LB._preview_material = _LIB_PREVIEW


def shot(name, at, look_at, fov):
    """A camera spot for a still only (not a marker: no role / id, deleted before the export)."""
    from lib.geo import T
    ob = bpy.data.objects.new(f"shot.{name}", None)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = T(*at)
    ob["look_at"] = [float(v) for v in look_at]
    ob["focus_fov"] = float(fov)
    return ob


def far_distance(cam, objs):
    """Largest distance (game metres) from cam (game xyz) to any vertex of objs."""
    from lib.geo import T
    c = T(*cam)
    best, who = 0.0, ""
    for o in objs:
        if o.type != "MESH":
            continue
        mw = o.matrix_world
        for v in o.data.vertices:
            d = (mw @ v.co - c).length
            if d > best:
                best, who = d, o.name
    return best, who


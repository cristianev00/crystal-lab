# roomkit.py  -  what the last rooms of Floor 6 share: look at a room, bake its light, write the .glb and the .json.
# booth.py and yard.py give it a build(tex) that returns a dict:
#   room, things: objects | leaves: {name: (objects, hinge)} | unbaked: objects | lamps: lights | places: clocks on the walls
import argparse
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.path.dirname(HERE)
sys.path[:0] = [BLENDER, HERE]

import bpy  # noqa: E402
import mathutils  # noqa: E402
import numpy as np  # noqa: E402

import station  # noqa: E402
import store  # noqa: E402
from lib import atmos, bake as LB, geo, markers  # noqa: E402
from lib.geo import T, world_uvs  # noqa: E402
from store import copy, model  # noqa: E402


def light(name, kind, watts, color, at, rot=(0, 0, 0), size=0.05, size_y=None):
    q = bpy.data.lights.new(name, kind)
    q.energy, q.color = watts, color
    if kind == "POINT":
        q.shadow_soft_size = size
    elif kind == "SUN":
        q.angle = size
    else:
        q.shape, q.size, q.size_y = "RECTANGLE", size, size_y or size
    o = geo.link(bpy.data.objects.new(name, q))
    o.location, o.rotation_euler = T(*at), rot
    return o


def cone(o, views, margin=0.12):
    """Deletes the faces that no view can ever see (turned away from all of them). views: places of the eye, game axes."""
    import bmesh
    bpy.context.view_layer.update()
    eyes = [mathutils.Vector(T(*v)) for v in views]
    bm = bmesh.new()
    bm.from_mesh(o.data)
    m, m3 = o.matrix_world, o.matrix_world.to_3x3()
    dead = []
    for f in bm.faces:
        c, n = m @ f.calc_center_median(), (m3 @ f.normal).normalized()
        if all((e - c).normalized().dot(n) < -margin for e in eyes):
            dead.append(f)
    k = len(dead)
    bmesh.ops.delete(bm, geom=dead, context="FACES")
    bm.to_mesh(o.data)
    bm.free()
    return k


def run(name, build, LOOK, bounds, paths=(), grime=0.6, views=None, cull=True, cap=2.6, sky=None, double=()):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=160)
    ap.add_argument("--px", type=int, default=4096)
    ap.add_argument("--look", default="")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out = os.path.join(os.path.abspath(a.out), name)
    tex = os.path.join(out, "tex")
    os.makedirs(tex, exist_ok=True)
    geo.reset()
    markers.reset()
    atmos.reset()
    R = build(tex)
    K = store.kinds()
    models = {k: model(v[0], f"clock_{k}") for k, v in K.items()}
    copies = [copy(models[k], *q) for k, *q in R["places"]]
    for o in models.values():
        o.hide_render = True
    for m in bpy.data.materials:
        n = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.node_tree else None
        if n and "gloss" not in m:
            m["gloss"] = round(float(n.inputs["Roughness"].default_value), 3)
    leaves = R.get("leaves", {})
    for P, at in leaves.values():
        for o in P:
            if not o.data.uv_layers:
                world_uvs(o, 1.0)
            o.location = o.location + mathutils.Vector(T(*at))
    for o in R["room"] + R["things"]:
        if not o.data.uv_layers:
            world_uvs(o, 1.0)
    w = bpy.context.scene.world or bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"].inputs
    bg["Strength"].default_value = sky[1] if sky else 0.0
    if sky:
        bg["Color"].default_value = (*sky[0], 1)
    if a.look:
        store.LOOK = LOOK
        for q in a.look.split(","):
            store.look(q, out)
        return
    atmos.configure(bounds=bounds, grime=grime, wet=0.0, bounces=5, ao=(0.35, 0.6), paths=list(paths))
    A, E = geo.join(R["room"], f"{name}_room"), geo.join(R["things"], f"{name}_things")
    doors = [geo.join(P, nm) for nm, (P, _) in leaves.items()]
    if cull:
        r, t = LB.cull_hidden([A, E])
        print(f"CULL {r} of {t}")
    if views:
        print("CULL turned away:", cone(A, views), cone(E, views))
    LB._split_materials([E], "_b")
    LB._split_materials(doors, "_c")
    for o in R["unbaked"]:
        o.hide_render = True
    sets = [([A], f"{name}_room"), ([E] + doors, f"{name}_things")]
    for obs, nm in sets:
        LB.lightmap_uvs(obs, 0.0015)
    for obs, nm in sets:
        f = station.dust(obs, a.px, a.samples, nm.endswith("things"))
        im = np.minimum(LB.denoise(LB._bake_array(obs, nm, a.px, "DIFFUSE", a.samples, {"DIRECT", "INDIRECT"}))[..., :3] * f[..., None], cap)
        LB.attach_lightmap(obs, LB._save_lightmap(im, f"{nm}_lightmap", out))
        print(f"TIME baked {nm}, 99% {float(np.percentile(im, 99)):.2f}", flush=True)
    with open(os.path.join(out, f"{name}.json"), "w") as f:
        json.dump([[k, *[round(v, 4) for v in q]] for k, *q in R["places"]], f)
    for o, (_, at) in zip(doors, leaves.values()):  # back to the hinge's zero point: the game turns them
        o.data.transform(o.matrix_world)
        o.matrix_world.identity()
        o.data.transform(mathutils.Matrix.Translation(-mathutils.Vector(T(*at))))
    for o in copies + R["lamps"] + list(models.values()):
        bpy.data.objects.remove(o)
    for o in R["unbaked"]:
        o.hide_render = False
    for o in [A, E, *doors]:
        print("PART", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "triangles")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, f"{name}.blend"), compress=True)
    LB.export(os.path.join(out, f"{name}.glb"), os.path.join(out, f"{name}.stats.json"))


H = math.pi / 2

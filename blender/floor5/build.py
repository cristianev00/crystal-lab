# build.py  -  Floor 5's export, run headless by `pnpm tsx scripts/assets/build-floor.ts 5 [--room 4]`:
#   Blender -b --factory-startup --python blender/floor5/build.py -- --out blender/out/floor5 [--room 4]
#           [--samples 256] [--lightmap 2048] [--render artifacts/blender-floor5]
# For every room (or the ones asked for): build it from roomN.py with the kit, check its markers against markers.json,
# bake the two lightmaps (bake5.finish: always a full bake, no cache), render the stills (if asked), save roomN.blend,
# export roomN.glb with extras. WebP, Draco and the budget check come after, in Node (build-floor.ts, check.ts).
# Same shape as blender/floor4/build.py; the differences: bake5 instead of lib.bake.finish / render_stills, still-only
# camera spots ('shot', name) that are deleted before the export, and a far-plane report (FAR) from camera.rest.
import argparse
import glob
import importlib
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))       # blender/  (for lib)
sys.path.insert(0, HERE)                        # blender/floor5  (for kit, props, roomN)

import bpy  # noqa: E402

from lib import atmos, bake, geo, markers  # noqa: E402

FAR_PLANE = 60.0                                # src/engine/render/stage.ts
# extras keys three.js's GLTFLoader acts on itself (r187): `pivot` (read as the GLTFExporter pivot pattern: a number
# triple subtracted from the node's position), `name` (overwrites userData.name, which markers.ts indexes by),
# `gltfExtensions` (its own slot for unknown extensions), `targetNames` (morph target names on meshes). A marker that
# needs to say where a moving part hangs from uses `hang`.
RESERVED_EXTRAS = {"pivot", "name", "gltfExtensions", "targetNames"}


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="build.py")
    ap.add_argument("--out", default=os.path.join(os.path.dirname(HERE), "out", "floor5"))
    ap.add_argument("--room", type=int, action="append", help="room number; repeat for several; default all")
    ap.add_argument("--samples", type=int, default=256)
    ap.add_argument("--lightmap", type=int, default=0, help="static lightmap px; 0 = each room's LIGHTMAP (default 2048)")
    ap.add_argument("--render", default=None, help="folder for the still renders (skipped if not given)")
    return ap.parse_args(argv)


def far_report(name):
    """Distance from camera.rest to the farthest vertex of every mesh (the engine draws nothing past 60 m)."""
    import bake5
    cam = bpy.data.objects.get("M.camera.rest")
    if cam is None:
        return None
    p = markers.world_of(cam)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    d, who = bake5.far_distance((p.x, p.y, p.z), meshes)
    print(f"FAR {name}: farthest vertex {d:.1f} m from camera.rest ({who}); far plane {FAR_PLANE:.0f} m")
    if d >= FAR_PLANE:
        raise SystemExit(f"{name}: {who} reaches {d:.1f} m from camera.rest, past the {FAR_PLANE:.0f} m far plane")
    return round(d, 2), who


def check_extras(name):
    """Fail the build if any object, mesh or material carries a custom property GLTFLoader would act on."""
    bad = []
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials):
        for ob in coll:
            for k in ob.keys():
                if k in RESERVED_EXTRAS:
                    bad.append(f"{ob.name}.{k}")
    if bad:
        raise SystemExit(f"{name}: custom properties GLTFLoader reads itself: {', '.join(sorted(bad))}")


def build_room(n, a, required):
    t0 = time.time()
    geo.reset()
    markers.reset()
    atmos.reset()
    import kit
    kit = importlib.reload(kit)
    import props
    importlib.reload(props)
    import bake5
    importlib.reload(bake5)
    mod = importlib.reload(importlib.import_module(f"room{n}"))
    name = f"room{n}"
    K = kit.setup(a.out, name)
    print(f"TIME {name} setup {time.time() - t0:.0f} s")
    parts, shots = mod.build(K)
    for ob in [o for o in bpy.data.objects if o.name.startswith("_model_")]:    # props.import_model's unlinked sources
        bpy.data.objects.remove(ob)
    print(f"TIME {name} geometry {time.time() - t0:.0f} s")
    K.letters.finish(K.tex_dir)                 # paint the room's lettering atlas, before the bake
    print(f"TIME {name} lettering {time.time() - t0:.0f} s")
    bad = markers.check_required(required.get(name, []))
    if bad:
        raise SystemExit(f"{name}: " + "; ".join(bad))
    check_extras(name)
    far = far_report(name)
    bake5.finish(parts.static, parts.detail, parts.dynamic, parts.unbaked, a.out, name,
                 px=a.lightmap or getattr(mod, "LIGHTMAP", 2048), samples=a.samples,
                 detail_px=getattr(mod, "DETAIL_LIGHTMAP", None), cull=getattr(mod, "CULL", True))
    print(f"TIME {name} bake {time.time() - t0:.0f} s")
    for nm in getattr(mod, "HIDE_IN_STILLS", ()):      # parts the game shows only later (still exported)
        bpy.data.objects[nm].hide_render = True
    if a.render:
        stills = []
        for role, mid, file in shots:
            ob = bpy.data.objects[f"shot.{mid}" if role == "shot" else f"M.{role}.{mid}"]
            stills.append((ob, os.path.join(os.path.abspath(a.render), file)))
        bake5.render_stills(stills)
    for ob in [o for o in bpy.data.objects if o.name.startswith("shot.")]:
        bpy.data.objects.remove(ob)
    for nm in getattr(mod, "HIDE_IN_GLB", ()):         # parts exported hidden: at scale 0 (the game sets scale 1)
        bpy.data.objects[nm].scale = (0.0, 0.0, 0.0)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(a.out, f"{name}.blend")), compress=True)
    found = [{"role": r, "id": i, "name": nm} for r, i, nm in markers.placed()]
    with open(os.path.join(a.out, f"{name}.markers.json"), "w") as f:
        json.dump(found, f, indent=2, ensure_ascii=False)
    st = bake.export(os.path.join(a.out, f"{name}.glb"), os.path.join(a.out, f"{name}.stats.json"))
    if far:
        with open(os.path.join(a.out, f"{name}.stats.json")) as f:
            stj = json.load(f)
        stj["far_from_rest_m"], stj["far_object"] = far
        with open(os.path.join(a.out, f"{name}.stats.json"), "w") as f:
            json.dump(stj, f, indent=2)
    print(f"ROOM {name} built in {time.time() - t0:.0f} s: {len(found)} markers, {st}")


def main():
    a = args()
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(HERE, "markers.json")) as f:
        required = json.load(f)
    rooms = a.room or sorted(int(os.path.basename(p)[4:-3]) for p in glob.glob(os.path.join(HERE, "room*.py")))
    for n in rooms:
        build_room(n, a, required)


main()

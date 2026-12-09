# build.py  -  Floor 4's export, run headless by `pnpm blender:floor4` (scripts/assets/build-floor.ts):
#   Blender -b --factory-startup --python blender/floor4/build.py -- --out blender/out/floor4 [--room 1]
#           [--samples 512] [--lightmap 1024] [--render artifacts/blender-floor4]
# For every room (or the one asked for): build it from roomN.py with the kit, check its markers against
# markers.json, bake the two lightmaps, render the stills (if asked), save roomN.blend, export roomN.glb with extras.
# Draco, WebP and the budget check come after, in Node (gltf-transform and scripts/assets/check.ts).
import argparse
import glob
import importlib
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))       # blender/  (for lib)
sys.path.insert(0, HERE)                        # blender/floor4  (for kit, roomN)

import bpy  # noqa: E402

from lib import atmos, bake, geo, markers  # noqa: E402


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="build.py")
    ap.add_argument("--out", default=os.path.join(os.path.dirname(HERE), "out", "floor4"))
    ap.add_argument("--room", type=int, action="append", help="room number; repeat for several; default all")
    ap.add_argument("--samples", type=int, default=256)
    ap.add_argument("--lightmap", type=int, default=0, help="static lightmap px; 0 = each room's LIGHTMAP (default 2048)")
    ap.add_argument("--render", default=None, help="folder for the still renders (skipped if not given)")
    return ap.parse_args(argv)


def build_room(n, a, required):
    t0 = time.time()
    geo.reset()
    markers.reset()
    atmos.reset()
    import kit
    kit = importlib.reload(kit)
    mod = importlib.reload(importlib.import_module(f"room{n}"))
    name = f"room{n}"
    K = kit.setup(a.out, name)
    print(f"TIME {name} setup {time.time() - t0:.0f} s")
    parts, shots = mod.build(K)
    print(f"TIME {name} geometry {time.time() - t0:.0f} s")
    K.letters.finish(K.tex_dir)                 # paint the room's lettering atlas, before the bake
    print(f"TIME {name} lettering {time.time() - t0:.0f} s")
    bad = markers.check_required(required.get(name, []))
    if bad:
        raise SystemExit(f"{name}: " + "; ".join(bad))
    bake.finish(parts.static, parts.detail, parts.dynamic, parts.unbaked, a.out, name,
                px=a.lightmap or getattr(mod, "LIGHTMAP", 2048), samples=a.samples,
                detail_px=getattr(mod, "DETAIL_LIGHTMAP", None), cull=getattr(mod, "CULL", True),
                yard=parts.yard, yard_px=getattr(mod, "YARD_LIGHTMAP", None))
    print(f"TIME {name} bake {time.time() - t0:.0f} s")
    if a.render:
        stills = []
        for role, mid, file in shots:
            mk = bpy.data.objects[f"M.{role}.{mid}"]
            stills.append((mk, os.path.join(os.path.abspath(a.render), file)))
        bake.render_stills(stills)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(a.out, f"{name}.blend")), compress=True)
    found = [{"role": r, "id": i, "name": nm} for r, i, nm in markers.placed()]
    with open(os.path.join(a.out, f"{name}.markers.json"), "w") as f:
        json.dump(found, f, indent=2)
    st = bake.export(os.path.join(a.out, f"{name}.glb"), os.path.join(a.out, f"{name}.stats.json"))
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

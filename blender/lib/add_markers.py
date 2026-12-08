# add_markers.py  -  give an already baked room its markers WITHOUT re-baking (architecture.md §6, "Floor 3: convert").
#
# Opens an existing .blend (e.g. blender/out3/room2.blend, saved by tower.finish() after the bake and before the
# export), adds M.<role>.<id> empties at the coordinates the room's JS uses today, and re-exports the GLB with extras
# on. Nothing is joined, unwrapped or baked again, the lightmap PNGs are not touched, so the room looks the same; the
# GLB only gains empty nodes.
#
#   Blender -b blender/out3/room2.blend --factory-startup --python-exit-code 1 --python blender/lib/add_markers.py -- \
#       --markers blender/rooms3/room2.markers.json --out /tmp/room2.glb [--draco]
#
# markers.json (game axes, as in the room's JS):
#   [ {"role": "focus", "id": "pins", "at": [0.5, 1.6, -2.6], "look_at": [0.5, 1.72, -4], "focus_fov": 38},
#     {"role": "numberRow", "id": "pins", "at": [-0.2, 1.72, -3.96], "count": 8, "cell": [0.16, 0.2]} ]
#
# The export settings are Floor 3's (tower.finish: no images, the game applies its own textures and lightmaps; Draco
# with the same quantisation) plus export_extras=True. Check the new GLB with the golden screenshots before
# replacing src/models3/roomN.glb. NOT YET RUN ON FLOOR 3: that conversion is its own step, with its own review.
import argparse
import json
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from lib import markers  # noqa: E402


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(prog="add_markers.py")
    ap.add_argument("--markers", required=True, help="JSON list of markers in game axes")
    ap.add_argument("--out", required=True, help="where to write the GLB")
    ap.add_argument("--draco", action="store_true", help="Draco like Floor 3 (tower.finish(draco=True))")
    ap.add_argument("--replace", action="store_true", help="remove markers already in the file first")
    ap.add_argument("--save", default=None, help="also save the .blend with its markers here (never over the source)")
    return ap.parse_args(argv)


def main():
    a = args()
    with open(a.markers) as f:
        wanted = json.load(f)
    if a.replace:
        for ob in [o for o in bpy.data.objects if o.name.startswith("M.") and "role" in o]:
            bpy.data.objects.remove(ob)
    for m in wanted:
        m = dict(m)
        role, mid, at = m.pop("role"), m.pop("id"), m.pop("at")
        look_at = m.pop("look_at", None)
        parent = bpy.data.objects.get(m.pop("parent")) if "parent" in m else None
        markers.marker(role, mid, at, look_at=look_at, parent=parent, **m)
    for o in [o for o in bpy.data.objects if o.type in ("LIGHT", "CAMERA")]:
        bpy.data.objects.remove(o)
    draco = dict(export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                 export_draco_position_quantization=14, export_draco_normal_quantization=10,
                 export_draco_texcoord_quantization=12) if a.draco else {}
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(a.out),
        export_format="GLB",
        export_extras=True,
        export_image_format="NONE",
        export_texcoords=True,
        export_normals=True,
        export_apply=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_lights=False,
        export_cameras=False,
        **draco,
    )
    if a.save:
        src = os.path.abspath(bpy.data.filepath)
        if os.path.abspath(a.save) == src:
            raise SystemExit("add_markers: --save must not overwrite the source .blend")
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.save), copy=True)
    print(f"ADDED {len(wanted)} markers -> {a.out}: {markers.placed()}")


main()

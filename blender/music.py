# music.py  -  the Floor 3 kit: the singer's music room. Warm, old and theatrical, not clockwork.
# Dark wood wainscot, wine-red damask wallpaper (drawn by the game), a gilt chair rail and cornice, a panelled
# wooden door with a brass knob, velvet curtains, candle sconces and a chandelier.
# Builds on tower.py's helpers (box, cylinder, bake, export). Game axes: x right, y up, z towards the player.
import math
import os

import bmesh
import bpy
from mathutils import Vector

from tower import finish as tower_finish
from tower import (BACK, DOOR_H, DOOR_W, FPS, H, T, W, D, area, box, child, clip, cut, cylinder, empty,
                   import_glb, fit_glb, link, material, point, scene, sphere, tile_uvs, torus, ASSETS)

def tinted(m, tint):
    """Multiply a textured material's colour by a tint (the game uses the same tint on its copy of the texture)."""
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    link = next((l for l in nt.links if l.to_socket == bsdf.inputs["Base Color"]), None)
    if link:
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs[7].default_value = (*tint, 1)          # B (colour)
        nt.links.new(link.from_socket, mix.inputs[6])      # A (colour)
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    return m


# Poly Haven CC0: herringbone parquet floor, lacquered cherry for the wood, a coffered panelled ceiling, velvet
WALLPAPER = material("wallpaper", color=(0.35, 0.11, 0.13), rough=0.85)
PANEL = material("panel", tex="lacquered_cherry_wood_Diffuse.jpg", nor="lacquered_cherry_wood_nor_gl.jpg", rough=0.3)
FLOOR = tinted(material("floor", tex="herringbone_parquet_Diffuse.jpg", nor="herringbone_parquet_nor_gl.jpg", rough=0.35), (0.62, 0.5, 0.42))
OAK = material("oak", tex="lacquered_cherry_wood_Diffuse.jpg", nor="lacquered_cherry_wood_nor_gl.jpg", rough=0.28)
CEIL = tinted(material("ceiling", tex="dark_paneled_wood_Diffuse.jpg", nor="dark_paneled_wood_nor_gl.jpg", rough=0.6), (0.7, 0.6, 0.55))
GILT = material("gilt", color=(0.72, 0.52, 0.22), rough=0.28, metal=1.0)
BRASS = material("brass", color=(0.62, 0.45, 0.18), rough=0.3, metal=1.0)
VELVET = tinted(material("velvet", tex="velour_velvet_Diffuse.jpg", nor="velour_velvet_nor_gl.jpg", rough=0.95), (0.22, 0.05, 0.075))
IVORY = material("ivory", color=(0.85, 0.8, 0.68), rough=0.35)
EBONY = material("ebony", color=(0.02, 0.018, 0.016), rough=0.3)
WAX = material("wax", color=(0.88, 0.82, 0.68), rough=0.6)
PAPER = material("paper", color=(0.82, 0.76, 0.6), rough=0.9)
DARK = material("dark", color=(0.015, 0.012, 0.01), rough=0.7)
GLASS = material("glass_dark", color=(0.05, 0.06, 0.07), rough=0.05, metal=0.2)
IRON = material("iron", color=(0.05, 0.05, 0.055), rough=0.45, metal=0.8)

WAINSCOT = 1.0          # height of the wood panelling below the chair rail


def hall(door_x, holes=(), corridor=True):
    """Floor, ceiling, walls (panelled below, damask above), cornice and skirting, the doorway and a short dark
    corridor behind it. Returns the static objects."""
    t = 0.04
    out = [
        box("floor", (W, t, D), (0, -t / 2, BACK + D / 2), FLOOR),
        box("ceiling", (W, t, D), (0, H + t / 2, BACK + D / 2), CEIL),
    ]
    # walls: one wallpaper skin each, the panelling is a separate layer in front of it
    for name, size, at in [("wall_left", (t, H, D), (-W / 2 - t / 2, H / 2, BACK + D / 2)),
                           ("wall_right", (t, H, D), (W / 2 + t / 2, H / 2, BACK + D / 2))]:
        out.append(box(name, size, at, WALLPAPER))
    back = box("wall_back", (W, H, t), (0, H / 2, BACK - t / 2), WALLPAPER)
    for kind, *p in [("rect", door_x, DOOR_H / 2, DOOR_W, DOOR_H)] + list(holes):
        x, y, w, h = p
        cut(back, box("cutter", (w, h, 0.4), (x, y, BACK), DARK))
    out.append(back)
    hl, hr = door_x - DOOR_W / 2, door_x + DOOR_W / 2
    # wainscot panelling on the back wall either side of the door, and on the side walls
    for name, x0, x1 in [("wain_a", -W / 2, hl - 0.09), ("wain_b", hr + 0.09, W / 2)]:
        if x1 - x0 > 0.05:
            out.append(box(name, (x1 - x0, WAINSCOT, 0.03), ((x0 + x1) / 2, WAINSCOT / 2, BACK + 0.015), PANEL))
            out.append(box(f"{name}_rail", (x1 - x0, 0.05, 0.05), ((x0 + x1) / 2, WAINSCOT + 0.02, BACK + 0.03), GILT))
            out.append(box(f"{name}_skirt", (x1 - x0, 0.14, 0.05), ((x0 + x1) / 2, 0.07, BACK + 0.04), OAK))
            n = max(1, int((x1 - x0) / 0.7))          # raised panels with a thin moulding
            for k in range(n):
                px = x0 + (k + 0.5) * (x1 - x0) / n
                out.append(box(f"{name}_pan{k}", ((x1 - x0) / n - 0.12, WAINSCOT - 0.3, 0.02), (px, WAINSCOT / 2 + 0.03, BACK + 0.035), OAK))
    for side in (-1, 1):
        x = side * (W / 2 - 0.015)
        out.append(box(f"wain_side{side}", (0.03, WAINSCOT, D), (x, WAINSCOT / 2, BACK + D / 2), PANEL))
        out.append(box(f"rail_side{side}", (0.05, 0.05, D), (x - side * 0.02, WAINSCOT + 0.02, BACK + D / 2), GILT))
        out.append(box(f"cornice_side{side}", (0.12, 0.14, D), (side * (W / 2 - 0.06), H - 0.07, BACK + D / 2), GILT))
    out.append(box("cornice_back", (W, 0.14, 0.12), (0, H - 0.07, BACK + 0.06), GILT))
    # door frame (architrave)
    out += [
        box("door_frame_top", (DOOR_W + 0.24, 0.14, 0.1), (door_x, DOOR_H + 0.07, BACK + 0.05), GILT),
        box("door_frame_l", (0.1, DOOR_H, 0.1), (hl - 0.05, DOOR_H / 2, BACK + 0.05), OAK),
        box("door_frame_r", (0.1, DOOR_H, 0.1), (hr + 0.05, DOOR_H / 2, BACK + 0.05), OAK),
    ]
    if corridor:
        cz0, cz1 = BACK - 0.05, BACK - 1.6
        cor = [
            box("cor_floor", (1.3, t, cz0 - cz1), (door_x, -t / 2, (cz0 + cz1) / 2), FLOOR),
            box("cor_ceil", (1.3, t, cz0 - cz1), (door_x, 2.35, (cz0 + cz1) / 2), CEIL),
            box("cor_l", (t, 2.35, cz0 - cz1), (door_x - 0.65, 1.175, (cz0 + cz1) / 2), WALLPAPER),
            box("cor_r", (t, 2.35, cz0 - cz1), (door_x + 0.65, 1.175, (cz0 + cz1) / 2), WALLPAPER),
            box("cor_end", (1.3, 2.35, t), (door_x, 1.175, cz1), VELVET),
        ]
        out += cor
    for ob in out:
        if ob.name.startswith(("wall", "cor_l", "cor_r")):
            tile_uvs(ob, 1.2)
        elif ob.name.startswith(("floor", "cor_floor")):
            tile_uvs(ob, 1.2)                         # herringbone strips at a real size
        elif ob.name.startswith("wain"):
            tile_uvs(ob, 1.6)
        elif ob.name.startswith(("ceiling", "cor_ceil")):
            tile_uvs(ob, 2.0)                         # coffers about a third of a metre
    return out


def wood_door(door_x):
    """A panelled wooden door with a brass knob, on a hinge; clip 'door_open' swings it into the room."""
    hl = door_x - DOOR_W / 2
    hinge = empty("door_hinge", (hl, 0, BACK + 0.05))
    child(box("door_leaf", (DOOR_W, DOOR_H, 0.06), (0, 0, 0), OAK), hinge, (DOOR_W / 2, DOOR_H / 2, 0))
    for k, (py, ph) in enumerate([(DOOR_H * 0.72, DOOR_H * 0.34), (DOOR_H * 0.28, DOOR_H * 0.34)]):
        child(box(f"door_inset_{k}", (DOOR_W * 0.7, ph, 0.02), (0, 0, 0), PANEL), hinge, (DOOR_W / 2, py, 0.04))
    child(sphere("door_knob", 0.04, (0, 0, 0), BRASS, 12), hinge, (DOOR_W - 0.12, 1.0, 0.08))
    child(box("door_plate", (0.06, 0.18, 0.01), (0, 0, 0), BRASS), hinge, (DOOR_W - 0.12, 1.0, 0.04))
    clip("door_open", [(hinge, "rotation_euler", 2, [(1, 0.0), (12, 0.0), (50, -1.47)])])
    return hinge


def curtains(name, x, width, z=BACK + 0.12, top=H - 0.18, folds=7):
    """Velvet drapes hanging in soft folds under a gilt pelmet."""
    out = [box(f"{name}_pelmet", (width + 0.1, 0.26, 0.14), (x, top + 0.02, z + 0.02), GILT)]
    for k in range(folds):
        fx = x - width / 2 + (k + 0.5) * width / folds
        out.append(cylinder(f"{name}_fold{k}", width / folds * 0.62, top, (fx, top / 2, z), VELVET, verts=10))
    return out


def sconce(name, x, y, z=BACK + 0.06):
    """A brass wall sconce with two candles; returns (objects, flame positions)."""
    out = [box(f"{name}_plate", (0.1, 0.22, 0.02), (x, y, z), BRASS),
           cylinder(f"{name}_arm", 0.012, 0.36, (x, y - 0.06, z + 0.1), BRASS, axis="x")]
    flames = []
    for side in (-1, 1):
        cx = x + side * 0.16
        out.append(cylinder(f"{name}_cup{side}", 0.035, 0.02, (cx, y - 0.05, z + 0.1), BRASS, verts=12))
        out.append(cylinder(f"{name}_candle{side}", 0.016, 0.14, (cx, y + 0.03, z + 0.1), WAX, verts=10))
        flames.append((cx, y + 0.12, z + 0.1))
    return out, flames


def bevel(ob, w=0.01, seg=2):
    """Round off an object's hard edges (applied), so the edges catch the light like real wood and brass."""
    mod = ob.modifiers.new("bevel", "BEVEL")
    mod.width = w
    mod.segments = seg
    mod.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return ob


def bbox(name, size, at, mat, w=0.01, seg=2, rot_y=0.0):
    """A box with bevelled edges."""
    return bevel(box(name, size, at, mat, rot_y), w, seg)


def lathe(name, prof, at, mat, steps=28):
    """Turn a profile [(radius, height), …] (metres, bottom first) round the vertical axis: legs, pipes, bells."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    prev, edges = None, []
    for r, y in prof:
        v = bm.verts.new((max(r, 0.0005), 0, y))
        if prev:
            edges.append(bm.edges.new((prev, v)))
        prev = v
    bmesh.ops.spin(bm, geom=list(bm.verts) + edges, angle=math.tau, steps=steps, axis=(0, 0, 1), cent=(0, 0, 0))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ob.location = T(*at)
    return link(ob)


def turned_leg(name, at, h, r, mat):
    """A turned furniture leg: foot, bulb, a long taper and a collar under the top."""
    prof = [(r * 0.8, 0), (r * 1.15, 0.02 * h), (r * 0.75, 0.06 * h), (r * 1.3, 0.18 * h), (r * 0.7, 0.3 * h),
            (r * 0.85, 0.75 * h), (r * 1.2, 0.86 * h), (r * 0.9, 0.9 * h), (r * 1.1, h)]
    return lathe(name, [(a, b) for a, b in prof], at, mat, steps=20)


def prop(name, at, height, rot_y=0.0):
    """A Poly Haven model from assets/<name>.glb, bottom-centred at `at`, scaled to `height`. Kept detailed."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, f"{name}.glb"))
    new = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in new:
        o.select_set(True)
    bpy.context.view_layer.objects.active = new[0]
    if len(new) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    for o in [o for o in bpy.data.objects if o not in before and o.type == "EMPTY"]:
        bpy.data.objects.remove(o)
    ob.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    corners = [Vector(c) for c in ob.bound_box]
    lo, hi = min(c.z for c in corners), max(c.z for c in corners)
    cx, cy = sum(c.x for c in corners) / 8, sum(c.y for c in corners) / 8
    s = height / (hi - lo)
    for v in ob.data.vertices:
        v.co = Vector(((v.co.x - cx) * s, (v.co.y - cy) * s, (v.co.z - lo) * s))
    if len(ob.data.polygons) > 4000:              # light enough for classroom PCs
        dec = ob.modifiers.new("slim", "DECIMATE")
        dec.ratio = 4000 / len(ob.data.polygons)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=dec.name)
    if rot_y:                                      # turn the mesh itself (an object rotation was not always kept)
        from mathutils import Matrix
        R = Matrix.Rotation(rot_y, 4, 'Z')
        for v in ob.data.vertices: v.co = R @ v.co
    ob.location = T(*at)
    return ob


def chandelier(x, z, y=None, height=0.85):
    """Poly Haven's classic brass chandelier hanging from the ceiling. A candle flame goes on each of its lamps
    (found from the faces of its lamp material), so the game's flickering flames sit exactly on the model."""
    ob = prop("Chandelier_01", (x, H - height, z), height)
    lamp = [k for k, m in enumerate(ob.data.materials) if "lamp" in m.name.lower()]
    pts = [ob.matrix_world @ p.center for p in ob.data.polygons if p.material_index in lamp] if lamp else []
    groups = []
    for p in pts:                                  # cluster the lamp faces: one group per candle
        for g in groups:
            if (g[0] - p).length < 0.06:
                g.append(p); break
        else:
            groups.append([p])
    flames = []
    for g in groups:
        top = max(g, key=lambda v: v.z)
        cxx = sum(v.x for v in g) / len(g); cyy = sum(v.y for v in g) / len(g)
        flames.append((cxx, top.z + 0.03, -cyy))   # back to game axes (x, y up, z = -blender y)
    n = len(ob.data.polygons)
    if n > 6000:                                   # light enough for classroom PCs: keep about 6000 faces
        dec = ob.modifiers.new("slim", "DECIMATE")
        dec.ratio = 6000 / n
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=dec.name)
    print(f"chandelier: {len(flames)} lamps, {n} -> {len(ob.data.polygons)} faces")
    return [ob], flames


def old_chandelier(x, z, y=H - 0.55):
    """A small brass chandelier: a ring of six candles on a chain from the ceiling."""
    out = [cylinder("chand_chain", 0.01, H - y - 0.1, (x, (H + y) / 2, z), BRASS, verts=6),
           sphere("chand_hub", 0.07, (x, y, z), BRASS, 12)]
    flames = []
    for k in range(6):
        a = k * math.tau / 6
        cx, cz = x + math.cos(a) * 0.34, z + math.sin(a) * 0.34
        out.append(cylinder(f"chand_arm{k}", 0.01, 0.34, (x + math.cos(a) * 0.17, y, z + math.sin(a) * 0.17), BRASS, axis="x", verts=6))
        out[-1].rotation_euler.z = -a
        out.append(cylinder(f"chand_cup{k}", 0.03, 0.02, (cx, y + 0.01, cz), BRASS, verts=10))
        out.append(cylinder(f"chand_candle{k}", 0.014, 0.12, (cx, y + 0.08, cz), WAX, verts=8))
        flames.append((cx, y + 0.16, cz))
    out.append(torus("chand_ring", 0.34, 0.012, (x, y, z), BRASS, facing="y"))
    return out, flames


def frame(name, x, y, w, h, z=BACK + 0.03, mat=None):
    """A gilt picture frame on the wall; the canvas inside is dark (an old portrait or a sheet of music)."""
    return [box(f"{name}_frame", (w + 0.1, h + 0.1, 0.04), (x, y, z), GILT),
            box(f"{name}_canvas", (w, h, 0.01), (x, y, z + 0.025), mat or DARK)]


def candle_lights(flames, watts=6):
    for k, (x, y, z) in enumerate(flames):
        point(f"flame_{k}", (x, y + 0.02, z + 0.04), watts, (1.0, 0.62, 0.3), 0.03)
        empty(f"wick_{k}", (x, y, z))           # a marker the game finds: it puts a flickering flame here


def room_lights(key_at, door_x, key_watts=160, world=0.45):
    """The bake's light: a warm key from the chandelier, a soft fill from the audience side, the corridor glow."""
    point("key", key_at, key_watts, (1.0, 0.7, 0.42), 0.25)
    area("fill", (0, 2.2, 0.9), 160, 2.5, (1.0, 0.82, 0.66))
    point("corridor", (door_x, 2.0, BACK - 1.2), 50, (1.0, 0.72, 0.45), 0.2)
    wd = bpy.data.worlds.new("world")
    wd.use_nodes = True
    wd.node_tree.nodes["Background"].inputs["Color"].default_value = (0.05, 0.03, 0.025, 1)
    wd.node_tree.nodes["Background"].inputs["Strength"].default_value = world
    scene.world = wd


def table(name, x, z, w=1.2, d=0.6, h=0.78):
    """A small dark wood table on turned legs."""
    out = [bbox(f"{name}_top", (w, 0.04, d), (x, h - 0.02, z), OAK, 0.012, 3),
           bbox(f"{name}_apron", (w - 0.08, 0.1, d - 0.08), (x, h - 0.09, z), OAK, 0.008, 2)]
    for k, (sx, sz) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
        out.append(turned_leg(f"{name}_leg{k}", (x + sx * (w / 2 - 0.06), 0, z + sz * (d / 2 - 0.06)), h - 0.04, 0.026, OAK))
    return out


ARCHITECTURE = ("floor", "ceiling", "wall", "wain", "rail", "cornice", "cor_", "door_frame", "drape", "backdrop", "valance",
                "stage_", "step_", "booth_counter", "booth_inner", "organ_screen", "board_")


def finish(name, static):
    """Floor 3's finish: anything finely detailed goes to the second lightmap (room_detail)."""
    detail = [o for o in static if o.type == "MESH" and len(o.data.polygons) > 40 and not o.name.startswith(ARCHITECTURE)]
    print(f"{name}: {len(static) - len(detail)} architecture objects, {len(detail)} detail objects")
    tower_finish(name, static, detail, draco=True)   # the game decodes Draco (src/levels/floor3/assets.js)


def keyboard(prefix, cx, y, front, whites, play=None, pivot=0.22, wl=0.15):
    """A keyboard at real size (white 23.5 mm, black 13.7 mm), starting on C, `whites` white keys wide, centred on cx.
    play = (first_white, count, node_prefix): those white keys become moving nodes <node_prefix>0 ... that pivot on a
    balance rail `pivot` behind the front edge. Returns the static objects."""
    ww, bw, bl = 0.0235, 0.0137, wl * 0.63
    x0 = cx - whites * ww / 2 + ww / 2
    out = []
    for w in range(whites):
        x = x0 + w * ww
        k = w - play[0] if play else -1
        if play and 0 <= k < play[1]:
            node = empty(f"{play[2]}{k}", (x, y, front - pivot))
            child(bbox(f"{play[2]}{k}_top", (ww - 0.0012, 0.02, wl), (0, 0, 0), IVORY, 0.0025, 2), node, (0, 0, pivot - wl / 2))
        else:
            out.append(bbox(f"{prefix}_w{w}", (ww - 0.0012, 0.02, wl), (x, y, front - wl / 2), IVORY, 0.0025, 2))
        if "CDFGA"[0:5] and "CDEFGAB"[w % 7] in "CDFGA" and w < whites - 1:
            out.append(bbox(f"{prefix}_b{w}", (bw, 0.024, bl), (x + ww / 2, y + 0.015, front - wl + bl / 2), EBONY, 0.003, 2))
    out.append(bbox(f"{prefix}_felt", (whites * ww, 0.007, 0.01), (cx, y + 0.007, front - wl - 0.005), VELVET, 0.002, 1))
    return out

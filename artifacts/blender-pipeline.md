# Blender pipeline: from a Python room script to the game

This covers the approved design in architecture.md §6 and the budgets in §8. Floor 4 is the first floor built this way.
The scripts in the repo are the only source of truth: running one command rebuilds any room from nothing. The Blender MCP
server is only for looking at things and trying ideas out.

## One command per floor

```
pnpm blender:floor4              # every room listed in blender/floor4/markers.json
pnpm blender:floor4 --room 1     # one room (repeat --room for more)
    --samples 512 --lightmap 1024 --no-render --skip-blender
pnpm assets:check                # only step 4, on the last export (blender/out/floor4/opt)
```

`scripts/assets/build-floor.ts` runs these steps:

1. **Blender headless**: `Blender -b --factory-startup --python-exit-code 1 --python blender/floor4/build.py -- --out blender/out/floor4 --room 1 --render artifacts/blender-floor4`.
   For each room it calls `geo.reset()`, then `kit.setup()` (draws the textures and makes the materials), then `roomN.build(K)`
   (geometry and markers). Next it checks the markers against `markers.json` so a bad room fails before the bake. It then
   bakes two lightmaps in Cycles, renders the stills with Eevee, saves `roomN.blend` and exports `roomN.glb` with extras turned on.
   Set `BLENDER=` to use a Blender other than `/Applications/Blender.app/Contents/MacOS/Blender`.
2. **gltf-transform optimize** for each GLB: Draco geometry, and every texture converted to WebP at 1024 px or less. The node tree
   has to survive, so these options are off: `--flatten`, `--join`, `--instance`, `--palette`, `--simplify` and `--prune`.
   The defaults would merge the flaps into one mesh. They would also delete the markers, which are empty nodes, and the
   lightmap UV. All of this was tested.
3. **Size report**: `blender/out/floor4/report.json` and `report.md` list the raw size, optimised size, every texture,
   triangles, draw calls and markers.
4. **Asset check** (`scripts/assets/check.ts`) reads the GLB's JSON chunk directly, without three.js. Each room has to stay
   within the budgets: 1.5 MB per file, textures of 1024 px or less, 150 k triangles and 150 draw calls. It also has to carry
   every marker that `blender/floor4/markers.json` lists for it, with the right role. Any failure exits with code 1 and names
   the room and the marker, for example `room1: marker camera.board has the wrong role (found id 'board' with role focus)`.
5. Only the GLBs that pass are copied to `src/floors/floor4/models/`.

Files:

| Path | What |
|---|---|
| `blender/lib/geo.py` | mesh and material helpers in **game axes** (x right, y up, z towards the player). Includes world-space UVs, so tiles line up across wall pieces |
| `blender/lib/markers.py` | `marker(role, id, at, look_at=…, **props)` and the list of roles |
| `blender/lib/textures.py` | seamless textures drawn with numpy (tiles, terrazzo, plaster, paint). The same pixels come out on every run and nothing is downloaded |
| `blender/lib/bake.py` | lightmap UVs, Cycles bake, lightmaps embedded in the materials, still renders that match the game, export, stats |
| `blender/lib/add_markers.py` | adds markers to an existing baked `.blend` and re-exports it without baking again (see Floor 3 below) |
| `blender/floor4/kit.py` | the Floor 4 theme kit: hall shell, pillar, fluorescent fitting, bench, litter bin, sign, station clock, doorway, split-flap board |
| `blender/floor4/roomN.py` | one room: `build(K) -> (Parts, stills)` |
| `blender/floor4/build.py` | the Blender entry point described above |
| `blender/floor4/markers.json` | the contract: the markers each room must have (`{"room1": [{"role": "focus", "id": "board"}, …]}`) |
| `blender/out/floor4/` | `roomN.blend`, the raw `roomN.glb`, the lightmap PNGs, `tex/`, `opt/roomN.glb`, the report |
| `src/engine/assets/markers.ts` | the game side: index the markers of a loaded GLB |
| `scripts/assets/{build-floor,check,glb}.ts` | the Node side |

## Markers

In Blender a marker is an Empty named `M.<role>.<id>`. Its custom properties are `role`, `id` and the role's data.
The exporter runs with `export_extras=True`; that option name was read from `bpy` 5.3 at runtime. With it, the properties
become glTF node extras, and GLTFLoader copies those into `object.userData`.

GLTFLoader strips `.` from `object.name`, so `M.focus.board` becomes `Mfocusboard`. It keeps the original name in
`userData.name`. That is why markers are looked up by userData and never by name:

```ts
import { indexMarkers } from '../engine/assets/markers.ts';
const m = indexMarkers(gltf.scene, 'room1');
m.assert(scene.markers);                     // e.g. ['camera.rest', 'focus.board', 'flapRow.r0', ...]
const focus = m.require('focus', 'board');   // throws "room1: marker focus.board is missing ..." when it is absent
camera.position.copy(focus.position); camera.fov = focus.props.focus_fov;
```

Each marker gives its world `position`, `quaternion` and `scale`, plus `forward` and `props`. `forward` is the marker's
local −Z, the same as a three.js camera, because markers with a `look_at` are turned that way in Blender (local +Y forward,
+Z up). `props` holds every custom property except role and id. Positions are in game axes and metres.

| Role | Placed on | Props | Room 1 |
|---|---|---|---|
| `camera` | the room's rest view | `look_at`, `fov` (vertical, degrees) | `rest` |
| `focus` | a close-up shot | `look_at`, `focus_fov` | `board` |
| `door` | the doorway to the next room, floor level | `leaf` (the node to swing: `door_hinge`, rotate about y, + opens away), `to`, `open` (rad), `rest` (rad, ajar in the bake), `w`, `h`, `look_at` | `room2` |
| `character` | where a character stands | `who`, `height`, `look_at` | `felix` |
| `lamp` | a fluorescent fitting | `mesh` (node holding its tubes, `lamp_<id>_tube`), `flicker` 0/1, `state` on/off, `w` | `L1` (dead) … `L9`, flicker on `L6`, `L8` |
| `flapRow` | the hinge of a row's first cell | `count`, `cell` [w, h], `pitch`, `prefix` (`flap_r0_c` → `flap_r0_c3_top/_bot`), `text`, `atlas_chars`, `atlas_cols`, `atlas_rows`, `flip_axis`, `gap_after` [index, metres] | `r0`, `r1` (8 cells), `t0`, `t1` (4 time cells) |
| `clock` | a clock's centre | `hour`, `minute` (pivot nodes, rotate about z, clockwise), `time`, `axis` | `hall` |
| `numberRow` | a row of number cells (Floor 3) | `count`, `cell`, `pitch` | n/a |
| `clue`, `pickable` | clue spots, clickable things | `w`, `h`, `nudge_after`, `node` | none in room 1 |
| `flame`, `path` | candle flames, points on a character's path (Floor 3) | `index`, `t` | n/a |

Ids are plain words with no dots or spaces. `marker()` refuses unknown roles and refuses a marker placed twice.

## What the GLB carries, and what the game has to do with it

- **Lightmaps inside the GLB.** Every baked material has its lightmap as `emissiveTexture` on `texCoord: 1` (the
  `lightmap` UV layer) and the extras `{ lightmap: "room1_lightmap", lightmap_scale: 2 }`. The texels store half the light
  in sRGB, so values up to twice white fit in 8 bits. The game converts each such material once at load:
  ```js
  if (mat.userData.lightmap) mesh.material = new THREE.MeshBasicMaterial({
      name: mat.name, map: mat.map, color: mat.color, lightMap: mat.emissiveMap, lightMapIntensity: mat.userData.lightmap_scale * Math.PI });
  ```
  (`emissiveMap.channel` is already 1. The `× Math.PI` is needed because `MeshBasicMaterial` multiplies the lightmap
  by 1/π, so `lightMapIntensity = lightmap_scale × π` gives back the baked light; `src/engine/assets/bakedRoom.ts` does
  the same.) If the game skips this step, the room still shows up, but it looks too bright
  (PBR plus emissive). There are two atlases: `room_static` (architecture) and `room_detail` together with the moving parts.
- **Unbaked parts** have the material extras `unbaked: 1`:
  - Fluorescent tubes (`tube`, `emissive: 1`) are self-lit. The game makes them glow and flicker through the `lamp` markers.
  - The flaps (`flap_glyphs`, `light: 0.75`) are shown at an even light level: `MeshBasicMaterial` with color × 0.75.
- **Flaps.** Each cell is two nodes, `flap_<row>_c<k>_top` and `_bot`. Their origin is on the hinge, so flipping a flap is
  a rotation about x. Every UV of a flap lies inside its glyph's cell in the `flap_glyphs` atlas: 8 × 5 cells,
  ` ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-'`, in DIN Condensed. To show another character, the game shifts all of the flap's
  UVs by the difference between the two cells. Each flap's node extras also hold its starting `glyph`.
- **Moving parts** have names: `door_hinge` (with `door_leaf`, `door_glass`, `door_kick`, `door_bar`),
  `clock_hall_hour` / `clock_hall_minute` (pivots; their `_hand` meshes are children), and `lamp_L*_tube`.
- Textures are embedded (WebP), so the floor's entry needs no separate texture files.

## Budgets (§8) and room 1 as measured

| What | Budget | Floor 4 room 1 |
|---|---|---|
| GLB after gltf-transform | ≤ 1.5 MB | **793 KB** (raw export 8.1 MB) |
| Textures | ≤ 1024 px, WebP | 11 textures, largest 1024 px, 499 KB in total (terrazzo 230 KB, detail lightmap 151 KB, lightmap 69 KB) |
| Triangles | ≤ 150 k | 51,972 |
| Draw calls | ≤ 150 | about 92 (one per mesh primitive) |
| Build time | none | about 2 min on this Mac (bake 512 samples, two 1024 px lightmaps, two stills) |

## Floor 3: markers without re-baking

`blender/lib/add_markers.py` opens an existing `blender/out3/roomN.blend`. That file was saved by `tower.finish()` after
the bake and before the export. The script adds the markers from a JSON list, in game axes, at the coordinates the room's
JS uses today. It then re-exports with `export_extras=True` and Floor 3's own settings: no images, the same Draco
quantisation, NLA clips. Nothing is joined, unwrapped or baked again, and the lightmap PNGs are not touched. The geometry
stays the same and the GLB only gains empty nodes.

```
Blender -b blender/out3/room2.blend --factory-startup --python-exit-code 1 --python blender/lib/add_markers.py -- \
    --markers blender/rooms3/room2.markers.json --out /tmp/room2.glb --draco
```

The script has been tried on a copy of Floor 4's `room1.blend`: it added `pickable.ticket_stub` and `focus.bench`, both
present in the output with the right positions. It has **not** been run on any Floor 3 file. Converting Floor 3 is a
separate step:
1. Write each room's JSON from the numbers in `src/levels/floor3/roomN.js`.
2. Re-export.
3. Compare the golden screenshots.
4. Replace `src/models3/roomN.glb`.

Floors 2 and 3 are not affected by this pipeline. Nothing under `blender/rooms*`, `blender/out`, `blender/out3`,
`music.py` or `tower.py` changed.

## Adding a room

1. Write `blender/floor4/roomN.py` with `build(K) -> (Parts, [(role, id, still.png), ...])` using the kit.
2. List its required markers in `blender/floor4/markers.json`. These are the same strings the room scene's `markers` uses.
3. Run `pnpm blender:floor4 --room N`, look at `artifacts/blender-floor4/roomN-*.png`, and commit the GLB from
   `src/floors/floor4/models/`.

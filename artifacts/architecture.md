# crystal-lab · architecture v2 (design doc, for approval)

Status: **draft, 2026-12-08, waiting for the user's approval.** Nothing below is built yet.
Goal: a new floor should be mostly content (one manifest, six room files, one per-PC data file, Blender scripts),
while Floors 1–3 keep behaving exactly as they do today.

## 1. What is wrong today (measured by reading the code)

| Problem | Where |
|---|---|
| Floor choice is an if/else chain on `VITE_FLOOR`; every build imports every floor's modules | `src/levels/floors.js` |
| `main.js` (330 lines) mixes page layout, save store, 6-hour reset, locks, hint economy, clue notebook, scares switch, run loop and QA hooks | `src/main.js` |
| Each room's `run(api, r)` interleaves the **check** with the **animation**, so the check cannot run without three.js | every `room*.js` / `level*.js` |
| Tests re-implement each check and pull STARTER/ANSWER out of the room's source text with `split()` and `new Function` | `test/floor2.test.js`, `test/floor3.test.js` |
| Floors 2 and 3 carry copies of the same loader and helpers (`assets.js` is "a copy of Floor 2's loader") | `src/levels/floor2/assets.js`, `floor3/assets.js` |
| Per-PC randomness is ad hoc: Floor 3 uses a seed, Floor 2 room 6 stores its own `Math.random()` number | `floor3/data.js`, `floor2/room6.js` |
| Clue spots, number rows, focus shots and character paths are typed coordinates in room JS | e.g. `floor3/room2.js` `at: [2.0, 1.22, -1.55]` |

## 2. Engine choice

Each cell was checked against the engine's own docs or context7 on 2026-12-08. "Not documented" means the docs
don't settle it either way.

| Engine | Runs from `file://` as one HTML file | WebGL on old PCs | Beside an HTML editor | glTF + Draco + baked lightmaps |
|---|---|---|---|---|
| **three.js** (today) | **Yes, proven**: our three builds already do it (Draco decoder inlined) | WebGL2 (WebGPU optional, not used) | A plain canvas; normal page focus and keys | Yes: GLTFLoader + DRACOLoader; `lightMap.channel = 1` reads the second UV set |
| Babylon.js | Not documented; inlining its Draco WASM not shown | WebGL2 with WebGL1 fallback (loses features) | A canvas; focus not documented | Yes (glTF loader, Draco, `lightmapTexture`) |
| PlayCanvas engine | Not documented | v2 dropped WebGL1 (WebGL2/WebGPU only) | A canvas | Yes (GLB, Draco, lightmaps on UV1) |
| Godot 4 web | **No**: docs say the files must be served from a web server | WebGL2 only (Compatibility renderer) | Own HTML shell; awkward | Lightmaps not documented for web |
| Unity 6 web | **No** by the docs (server setup for its compressed files); file:// not mentioned | WebGL2 | **Grabs all keyboard input by default**, which breaks a code editor unless turned off | Baked lightmaps yes |

Runtime size: none of the engines' docs give a figure, so this was not compared. Babylon's own docs say its tree
shaking is "not very effective". Godot and Unity ship a multi-MB wasm runtime.

**Decision proposed: stay on three.js.** It is the only option with a working offline single-file build here, it
sits next to CodeMirror without a fight, and it already reads Blender's baked lightmaps. Babylon and PlayCanvas could
work but would mean rewriting every room for no visible gain. Godot and Unity fail the `file://` rule by their own
docs. The money goes into the content pipeline (§6). Sources: threejs.org/context7 `/mrdoob/three.js`;
doc.babylonjs.com (setup/support/webGL2, npmSupport, masterPBR); developer.playcanvas.com (engine migrations, runtime
lightmaps, optimization guidelines); docs.godotengine.org (exporting_for_web); docs.unity.com 6000.0 (webgl deploying,
input).

## 3. Modules and boundaries

```
src/
  engine/                 floor-agnostic; never imports from floors/
    game.ts               startGame(manifest): wires everything below together
    flags.ts              #teacher #seed=N #lock #calm  → one typed Flags object
    store.ts              per-floor slot, 6-hour reset, keys kept across resets (seed, sound, scares, legacy keys)
    progress.ts           solved / unlocked / current room
    hints.ts              hint list per room; the second hint costs a star when manifest.hintCost is on
    notebook.ts           clues found per room (event 'clue-found' → store → task box)
    run.ts                compile → required functions → student's main → room.check → scene.play → verdict
    render/
      stage.ts            renderer, post-processing, quality tier (auto-drops below 24 fps, as today)
      camera.ts           look (drag + arrow keys), focus shots, door shots, enter/walk
      picking.ts          click → pickable
    audio/
      sound.ts            Web Audio, ambience, footsteps
      subtitles.ts        spoken line → zh/en subtitle bar
    assets/
      gltf.ts             ONE GLTF+Draco loader (inlined decoder), room GLB cache
      markers.ts          find Blender markers by role and id (see §6)
    testHooks.ts          window.__THREE_GAME_TEST_HOOKS__ (same names as today, plus check/data access)
  ui/                     hand-written DOM, retro black and white; no framework
    page.ts  task.ts  output.ts  locks.ts  editor.ts (CodeMirror 6, unchanged behaviour)
  c/
    minic.js + minic.d.ts the interpreter (typed by a .d.ts first; full TS port only after its tests are in Vitest)
  floors/
    floor1/  manifest.ts  data.ts  rooms/level0.ts … level6.ts   kit/ (today's three/ kit, props, dressing)
    floor2/  manifest.ts  data.ts  rooms/room1.ts … room6.ts      kit/ (workshop, haunt, light)
    floor3/  manifest.ts  data.ts  rooms/room1.ts … room6.ts      kit/ (hall, music, ghost, scare)
    floor4/  manifest.ts  data.ts  rooms/room1.ts … room6.ts      kit/
  entries/
    floor1.ts … floor4.ts each is two lines: import the manifest, startGame(manifest)
```

Rules: `engine/` and `ui/` never import a floor. A floor imports only `engine/` public types and helpers,
plus its own `kit/`. Shared helpers two floors both need move into `engine/` (no more copies).
Each build has one entry, so a build only contains its own floor's models and sounds.

## 4. The room contract

Each room is **two parts in two files**, so the logic can be imported by Node tests without three.js or a DOM.

```ts
// rooms/room2.logic.ts — pure. Imported by the game AND by the tests.
export interface RoomLogic<D> {
  id: number;                       // the save id (unchanged from today)
  codeVersion?: number;             // unchanged from today (part of the saved-code key)
  stars: 1 | 2 | 3 | 4;
  label?: { zh: string; en: string; short: string };
  bonus?: boolean;
  text(d: D, teacher: boolean): RoomText;   // title, concept, story, note, task, call (zh + en), the 'calls' line
  hints(d: D): Bilingual[];
  fn: string | string[];            // functions the student must keep
  starter(d: D): string;            // C source, filled from per-PC data
  answer(d: D): string;
  check(program: Program, d: D): CheckResult;     // the one and only check
  // test-only knowledge, kept next to the check it guards:
  nearMisses?: { what: string; find: (d: D) => string; replace: (d: D) => string }[];
  hidden?: (d: D) => string;        // this PC's hidden value, for the "another PC's number fails" test
}

export interface CheckResult {
  ok: boolean;
  steps: { call: string; got: string; want?: string; good: boolean; output?: string; note?: Bilingual }[];
  message: Bilingual;               // the exact NOT YET / SOLVED text shown today
  error?: unknown;                  // the C error the check stopped on, after `steps`: the engine rethrows it after play()
}

// rooms/room2.scene.ts — three.js. Imported only by the game.
export interface RoomScene<D> {
  markers: readonly string[];       // markers this room needs from its GLB (checked at build time)
  build(ctx: SceneContext, d: D): BuiltRoom;      // camera, look, focus, pickables, clues, frames…
  play(result: CheckResult, room: BuiltRoom, ctx: PlayContext): Promise<void>;  // animate the steps, then right/wrong
  verdictMessage?(result: CheckResult, room: BuiltRoom): Bilingual | undefined;  // the verdict's text, if the scene decides it
}

export interface PlayContext extends SceneContext {
  sound(name: string, options?: SoundOptions): void;
  reveal(i: number): void;          // put step i in the OUTPUT window now: what it printed, then its call line
  revealOutput(i: number): void;    // only what step i's function printed (a room that printed before it animated)
}
```

The program runs **once**, inside `check`; `play` animates the recorded steps (printed output, values, which
tests were good) and then runs the room's right or wrong reaction. Rooms that show partial progress (the music box
plucks each printed note) get that from `steps[].output`. This is the change that lets tests import the real check.

The OUTPUT window fills while `play` runs: the scene calls `ctx.reveal(i)` at the moment its room shows the result of
test `i` (`ctx.revealOutput(i)` first, for a room whose function printed before the animation), so the lines appear one
by one as the room animates. A step the scene never reveals is printed when `play` has ended. A C error the check
stopped on is `result.error`: the scene plays the steps before it, then the engine prints what is left and throws the
error (the page shows PROBLEM IN YOUR CODE). The verdict's text is `result.message`, unless the scene's optional
`verdictMessage` returns another (the bonus room of Floor 3: has the riddle been solved yet?).

## 5. Floor manifest and per-PC data

```ts
export const floor3: FloorManifest<Floor3Data> = {
  number: 3,
  slot: 'escape3.',                                  // unchanged save slot
  title: { zh: '密室逃脱 · 钟表匠的房子 · 第三层', en: 'ESCAPE ROOM · FLOOR 3' },
  done:  { zh: '第三层通关！', en: 'Floor 3 done' },
  look: true, hintCost: true, scares: { key: 'escape3.scares' },
  keepAcrossReset: ['sound', 'seed', 'scares'],
  data: (seed) => roomData(seed),                    // pure: same seed → same numbers, forever
  seedKey: 'seed',                                   // undefined for floors without a seed
  prepare: loadFloor3Assets,
  rooms: [room1, room2, room3, room4, room5, room6], // play order
  meta: { room: 6, from: [1, 2, 3, 4, 5] },          // bonus reuses the five results
};
```

`data(seed)` is the existing `roomData` for Floor 3, moved as is (same `rng`, same draw order) so every seed gives
the same numbers it gives today. Floor 1 has no seed (`data` returns constants). Floor 2 room 6 keeps reading
`escape2b.cuckooEvery` first, so a PC that already has a number keeps it; only a PC without one gets it from the seed.

## 6. Blender as the level editor

**Marker convention.** Every game object the code needs is an Empty (or a real object) named `M.<role>.<id>`
with custom properties: `role` (`clue`, `pickable`, `door`, `focus`, `flame`, `character`, `path`, `numberRow`,
`camera`), `id`, plus data such as `focus_fov`, `cell`, `max`, `nudge_after`. The glTF exporter's "Custom Properties"
option writes them as glTF `extras`, which three.js's GLTFLoader puts in `object.userData`. `markers.ts` indexes them at
load time: `room.marker('clue', 'song_card')` → world position, rotation, size, props. A room's `scene.markers` list
is the contract: a missing marker is an error in development and **fails the build**.

**Pipeline, one command per floor:** `pnpm blender:floor4`
1. `blender -b --python blender/build.py -- --floor 4` runs every `blender/floor4/roomN.py` (the room's script, using
   the floor's kit `blender/floor4/kit.py`), bakes the lightmaps, exports `blender/out/floor4/roomN.glb` with extras on.
2. `gltf-transform optimize` per GLB: Draco geometry, textures resized (≤1024 px) and turned to WebP, a size report.
3. `scripts/check-assets.ts`: each GLB under its budget (§8) and every marker each room's `scene.markers` asks for
   present with the right role. A miss fails the command with the room and marker name.
4. The optimised GLBs are copied into `src/floors/floor4/models/`, which the floor's entry inlines.

The Blender MCP server is for looking and trying things; the scripts in the repo stay the source of truth, so any room
can be rebuilt from nothing.

**Floors 2 and 3 on markers:**
- **Floor 3: convert.** Its rooms are already Blender scripts with baked GLBs; only clue spots, number rows, focus shots,
  Clara's paths and the candle list are typed in JS. A one-off script opens each existing `out3/roomN.blend`, adds the
  markers at today's exact coordinates, and re-exports **without re-baking**, so the lighting stays pixel-identical.
  The room code then reads markers instead of numbers.
- **Floor 2: leave on coordinates.** It is finished and no new work is planned there. Converting it would mean
  re-touching 6 rooms and 470 lines of procedural workshop code for no visible change. It does move onto the new room
  contract and engine.
- **Floor 1: leave procedural.** Its rooms are built in three.js code, not Blender. Re-authoring them in Blender would
  change how they look, which the hard rule forbids.

## 7. Floors 1–3 on the new architecture, and how we prove nothing changed

**Golden record, taken before any refactor.** A script runs against today's code and writes
`test/golden/floorN.json` for each floor × 80 seeds: every room's task text (student and teacher), hints, the calls
line, starter, answer, the verdict and message for the starter, the answer and each near-miss, the per-PC numbers,
the list of localStorage keys the floor reads and writes, plus a 1366×768 screenshot of every room at its rest camera.
After each port the same script runs against the new code and must produce **identical JSON**. Screenshots must match
within a small pixel threshold (dust and candle flicker move). Today's tests (`npm test`, `test/floor2.test.js`,
`test/editor-enter.test.js`) keep passing at every step. (Floor 3's runner, `test/floor3.test.js`, was replaced by
`test/floor3/rooms.test.ts` and the golden record when Floor 3 was ported.)

**Save compatibility:** the slots (`escape.`, `escape2b.`, `escape3.`), the key names and the code key
`code.<id>[.<codeVersion>]` do not change, so students' saved code still loads.

## 8. Budgets (weak lab PCs)

| What | Budget | Today |
|---|---|---|
| One floor's HTML file | ≤ 15 MB | F1 5.4 MB · F2 14 MB · F3 14 MB |
| One room GLB after gltf-transform | ≤ 1.5 MB | to measure |
| Textures | ≤ 1024 px, WebP | mostly PNG lightmaps |
| Draw calls per room | ≤ 150 | worst measured F1 room: 122 |
| Triangles per room | ≤ 150 k | to measure |
| Frame time, 1366×768 | p95 ≤ 33 ms (30 fps) on the low tier | to measure |

How we measure a weak PC we don't have: Chrome with the GPU switched off (`--disable-gpu`, software rendering through
SwiftShader) at 1366×768 is our stand-in for a weak integrated GPU. If a room holds 30 fps there, it holds on the lab
PCs. The low tier must switch on by itself there.

## 9. Interpreter changes Floor 4 needs (additive, nothing changes for Floors 1–3)

- **Read back arrays a function changed:** `run()` also returns the argument arrays after the call, so the game can
  see `s[i] = …` (needed for "put the '\0'", "change letters" and "copy" rooms).
- **Pass strings from the game as `char` arrays:** a small helper builds a zero-terminated array from a JS string.
- **Optional:** accept a string literal as a `char[]` argument (`copy(a, "hi")`). Only if a starter needs it.
- **Not planned:** `strlen` / `<string.h>`. The length room asks students to write the loop themselves.

All interpreter tests (61 today) plus new string tests must pass. No answer on Floors 1–3 changes, because these
paths are only reached by `char` array code that Floors 1–3 don't use. The golden record proves it.

## 10. Test plan

1. **Interpreter unit tests** (Vitest): today's 61 + strings (`'\0'`, `%s`, `%c`, char compare, read-back arrays).
2. **Per-room tests over 80+ seeds**, one generic harness for every floor, using each room's own `check`:
   starter fails, answer passes, each declared near-miss fails, another PC's hidden value fails, and every hidden value
   appears across the seeds.
3. **One browser playthrough per floor** in student mode (`@playwright/test`, `127.0.0.1`, built single file):
   rooms unlock in order, the paid hint asks and costs a star, clues reach the notebook, the meta-puzzle, the ending.
   Run with one command: `pnpm test:e2e`.
4. **Golden record** (§7) for Floors 1–3 and **asset checks** (§6) for every Blender floor.
5. `tsc --noEmit` and `biome check` must pass before a phase is called done.

## 11. Tooling

TypeScript (strict) compiled by Vite; Biome (lint + format); Vitest replaces the `node test/*.js` runners (the old
files are wrapped first, unchanged, then moved); `@gltf-transform/cli` in the Blender export. All dev-only: nothing
new ships to students. KTX2 textures only if measurements show texture memory is the problem (needs your OK).

## 12. Migration order (each step leaves every floor working)

| Step | Work | Who | Done when |
|---|---|---|---|
| 0 | Tooling: TS, Biome, Vitest; old tests run in Vitest unchanged; **golden record** of today's Floors 1–3 | Sonnet | old tests green in Vitest, golden JSON + screenshots saved |
| 1 | Engine core out of `main.js`/`stage.js`; entries per floor; an adapter runs today's room objects unchanged | Opus | all 3 builds work, golden identical |
| 2 | Room contract + generic seed harness; **port Floor 3** (closest to Floor 4) | Opus designs, Sonnet ports | golden identical, F3 seed tests via the real check |
| 3 | Port Floor 2, then Floor 1 (separate worktrees, separate files) | Sonnet ×2 | golden identical for each |
| 4 | Marker pipeline + `pnpm blender:floorN`; Floor 3 markers (no re-bake) | Opus (pipeline), Sonnet (F3 markers) | asset check passes, F3 screenshots match |
| 5 | Interpreter string additions | Opus | interpreter tests + golden green |
| 6 | Floor 4: one room end to end with real baked assets and markers → review → the other five + bonus | Opus (rooms, data), Blender agent (owns `blender/floor4/`), Sonnet (seed tests, playthrough) | §10 all green, budgets met |
| 7 | Verification and report | me | evidence for every claim |

At most three agents at once; each gets its own files, and no two agents edit the same file.

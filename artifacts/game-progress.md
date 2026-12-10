# crystal-lab: progress log

## Current job (from 2026-12-10): Floor 5 (Class 4, structures) · 巩县老宅
Brief: the user's Floor 5 orchestrator prompt (pasted 2026-12-10). Story doc to come:
`sessions/15-structures/story/floor5-story.md`.

### Status
- Phase 0 done 2026-12-10: Floors 1–4 built from `main` 13bce7d; hashes saved (scratchpad `pre.sha`):
  dist 2abd288c · dist-floor2 e0f682e0 · dist-floor3 bda1faff · dist-floor4 717392af. Sizes 2.9 / 12 / 14 / 41 MB.
- Phase 1 done 2026-12-10: `artifacts/floor5-research.md`, `artifacts/floor5-concepts.md`, approved by the user.
- Phase 2 done 2026-12-10: merged wave22/floor5-minic (778db93). `src/floors/floor5/minic.js` = copy + structs,
  typedef (and typedef enum), initialisers incl. designated, arrays of structs, copies by value, pointers to a struct
  or array element only (`&`, `->`, NULL, const T *), the Session 09 errors in zh + en, `ref()` and plain-object
  read-back in `run()`. All 12 Session 09 programs print what clang prints. Checks on main: structs 110/110,
  minic 61/61, strings 49/49, parity test (copy == original on every old case), tsc ✓, biome ✓, pnpm test 23 files /
  220 tests ✓ (golden included). Floors 1–4 rebuilt: hashes identical to pre.sha; `src/minic.js` diff empty.
  Known gaps: most struct errors are run-time (like the rest of minic); no nested structs, no unions; Chinese error text
  not reviewed by a native speaker. (In a worktree whose node_modules is a symlink, Vite refuses the draco `?url`
  import, so golden/floor4 test files fail to load there; give worktrees a real install or run those on main.)
- Phase 3 (pilot room 4, 下人院) started 2026-12-10, user said "pilot room 4". Spec: `artifacts/floor5-room4-spec.md`.
  Wave 23 (parallel): wave23/floor5-core (Opus: data.ts, structs.ts, room4.logic.ts, logic test, package scripts,
  story doc) and wave23/floor5-blender (Opus: blender/floor5 kit + room 4, models/room4.glb). Next: wave 24 scene.
- Merged wave23/floor5-core (b96a14a): logic test 100 PCs all good, pnpm test 24/222 ✓; H 18–21 with the matching
  时辰 on the 水牌 (酉/戌/亥). Merged wave23/floor5-blender (68759e6): room4.glb 2.06 MB, 80.9k tris, ~99 draw calls,
  39 markers, farthest geometry 54 m; asset check floor 5 OK. Floors 1–4 hashes identical after both merges.
  Blender cache kept in ../crystal-lab-wt/floor5-blender (detached; room4.blend + lightmaps).
  Lead's look at the renders, for the polish pass: blocky snow bands on the loess cliff, stick-like transom lattice,
  a lot of empty snow in the lower third of the rest view; register close-up dark (lamp is added in game).
- Wave 24 started: wave24/floor5-scene (Opus): manifest, entry, room4.scene.ts, kit, e2e, perf/layout for floor 5.
- Merged wave24/floor5-scene (5ec9c57): room 4 playable. Lead's checks on main: tsc ✓, biome ✓, pnpm test 25/228 ✓,
  e2e floor 5 10/10 (agent's full run 60/60), dist-floor5 9.46 MB, Floors 1–4 hashes identical, perf nogpu room 4
  avg 23.3 / p95 33.4 ms (load avg 5–15; tool rates it within). Pilot copied to sessions/15-structures/escape-room-floor5.html.
  Open: starter is ~9–11 lines taller than the editor (layout script: +181 px at 1366×768, +217 px at 1280×720);
  kit/pivots.ts works around GLTFLoader reading extras.pivot words as numbers (rename to e.g. `hang` in
  blender/floor5 at the next bake, then drop the file); after a right run the 3D view ends black in the doorway (no
  room 5 yet); rest view and bells close-up dark; no Kaiti font on the Mac (brush text in Songti); a click 25 px above
  the register lands on the bells. Screenshots: artifacts/floor5-pilot/.
- Phase 4 started 2026-12-10 (user: "fix and build"). Spec `artifacts/floor5-rooms-spec.md` (rooms 1, 2, 3, 5,
  bonus + room 4 pilot fixes; starters ≤ 20 lines; rooms 3 and 5 check main's printed line for the clue value).
  Wave 25: floor5-logic (Opus: rooms 1,2,3,5,6 logic, meta, room 4 starter, story doc), floor5-blender2 (Opus: kit
  fixes pivot→hang, cliff snow, lattice; rooms 1,2,3,5,6; room 4 re-bake), floor5-media (Sonnet max:
  media-requests-floor5.md with credit estimate; generates nothing).
- Wave 25 logic merged (6ef5a26) and room 4 starter cut to 20 lines (8d7fc99); media requests merged
  (artifacts/media-requests-floor5.md). User 2026-12-10: Claude generates HIGH audio only; test 3 father voices;
  arrival train = Floor 4's dark-green carriage; finale = Clara's 8 notes played by the game over a bed.
- ElevenLabs 2026-12-10 (free tier; usage endpoint `/v1/usage/character-stats`, the subscription counter lags):
  price is 10 credits/s for sound effects (the low column), 1/char TTS. Made into media-in/floor5 (gitignored):
  12 HIGH sfx, amb-courtyard/cave/ancestral, voice-watchman.mp3 (Callum N2lVS1w4EtoT3dr4eOWO, the call WITHOUT the
  hour word: 一/二/三更 were misread three times, rejects in media-in/floor5/rejected; the knock groups give the hour),
  father test line in George/Brian/Bill (voice-test/, all transcribe word for word). Spent 983 today (TTS 257, SFX
  695, STT 31); about 7,290 left. **Music API is refused on the free plan** (402 paid_plan_required): music-rooms
  and music-finale must be made by the user on the website. Still to make: the father's 2 lines once a voice is chosen.
- Audio, continued: father = George (JBFqnCBsd6RMkjVDRZzb); voice-father-1 = the test take, voice-father-2 = take
  2b (user: says děi). **Music made locally with Google Magenta RealTime 2 small** (user approved; env ~/.cache/mrt2,
  MAGENTA_HOME=~/.cache/mrt2/home, seed fixed at 42 so vary temperature/prompt; CC-BY 4.0 → credit line needed).
  Picked by MusicCoCa text–audio scores + sparseness/pentatonic stats (~/.cache/mrt2/analyze.py): music-rooms 60 s
  (in C), music-finale 30 s (in G → play Clara's 8 notes in G). Sources in media-in/floor5/music-SOURCE.txt.
  ElevenLabs: 2,834/10,000 used; the music API is refused on the free plan (402, a plan limit, not a key scope).
- Wave 25 Blender merged (8c131c3): six rooms built at 256 samples, all PASS (r1 2.6 MB/92k tris/~81 dc, r2 1.1/26k/42,
  r3 1.0/13k/48, r4 2.6/86k/100, r5 2.3/77k/82, r6 0.9/15k/42). Floors 1–4 identical; tsc, 228 tests, e2e floor5 10/10.
  Worktree crystal-lab-wt/floor5-blender2 kept detached as the bake cache. **Blender polish still open:** room 6 rest
  view dim and the strongbox/lock small in frame; room 4 cliff snow still in stripes; rooms 2/3 empty lower third;
  room 3 scroll at the frame edge; room 5 stage-door curtains pale. Scenes must read `hang` (pivots.ts is now a no-op).
- Wave 27 Blender (wave27/floor5-blender3): the polish list above is done (room 6 brighter, camera closer on the
  strongbox/lock, Felix moved to the altar's left end; room 4 cliff snow `patchy` (drifts + clumps, no stripes); rooms
  2/3 floor dressing (rug/runner, brazier with coals, ledger chest, paper basket, joss paper); room 3 camera back and
  right so the 世系图 is in frame; room 5 stage-door silk dark red; ring.rN note/`turn` now say +k*step). Generated
  models made game-ready by `pnpm tsx scripts/assets/floor5-models.ts` into src/floors/floor5/models/props/ (a subfolder:
  the manifest bundles only models/*.glb): father 12k tris, paper servant/maid 8k (eyes painted out), mantel clock 11.7k
  (handle cut). Room 5: six paper figures (servant/maid alternating, ~1.5 m) and the clock body (round Roman dial laid
  on its blank dial, hands unchanged); room 6: new `M.figure.father` (node figure_father, outside the back door,
  exported at scale 0 = hidden; nothing in the game shows him yet). Bake (256 samples) all PASS: r1 2.6 MB/92k/81,
  r2 1.1/28k/55, r3 1.1/15k/59, r4 2.6/86k/100, r5 4.7/133k/81, r6 1.5/27k/43. kit/lock.ts's comment still says the
  marker reads -k*step (left: rooms/kit code outside this wave's scope).
- `.claude/launch.json` added: floor5-dev (127.0.0.1:5175) and floor5-dist (vite preview of dist-floor5, :4175).

### Decisions (user, 2026-12-10)
- Outline, rooms, meta (字码锁, `Lock key = {…}`) and scares approved as written in floor5-concepts.md, **with** the
  苏州码子 code book.
- Hidden clues in rooms 3, 4, 5 (族谱 entry, watchman's board, 礼单 cover) + the code book; room 2 gives its values.
- Interpreter: **Floor 5 gets its own copy** (`src/floors/floor5/minic.js`, swapped in by vite.config.js only for
  VITE_FLOOR=5). `src/minic.js` stays untouched, so Floors 1–4 stay byte-identical.
- Felix stays subtitle-only (no voice).

### Facts found while reading
- `src/minic.js` has **no pointers at all**: no unary `&` or `*`, no `->`, no `NULL`; `struct`/`typedef` are only
  reserved words. Structs therefore need a small pointer model too (pointer to a struct or to an array element only).
- Every floor bundles `src/minic.js` through `src/engine/run.ts`, so any edit to it changes all four floors' bytes.
- Session 09 teaches: `struct`, `typedef struct {…} T;`, `.` vs `->`, arrays of structs, pass by value = copy,
  `const T *`, return `&list[i]` or `NULL` and check it, `enum` for states, designated initialisers (`.id = 1`).
- Memory (2026-12-09): hidden "find the note" clues only in room 5 and the bonus on Floor 4; the Floor 5 brief asks
  for one in each of rooms 2–5. Asked the user.

## Current job (from 2026-12-08): new architecture + Floor 4 (strings)
Brief: `sessions/14-strings/floor4-orchestrator-prompt.md`.

### Intent
- Rewrite the game so a new floor is mostly content: engine core, floor manifest, one room contract whose `check`
  runs in both game and tests, per-PC data as a pure function of the seed, Blender markers instead of typed coordinates,
  TypeScript, Vitest, Biome, gltf-transform.
- Floors 1–3 must behave exactly as now (rooms, text, answers, per-PC numbers per seed, save slots).
- Then Floor 4 (Class 3, strings): 5 rooms + bonus, its own theme picked by the user.

### Status
- Phase 0 done: backup made 2026-12-08: `../crystal-lab-backup-2026-12-08.zip` (225 MB, no node_modules) and a local git
  repo (first commit `424e3c9`, .gitignore drops node_modules, dist*, .blend1). Nothing pushed.
- Phase 1 done (approved): design doc `artifacts/architecture.md`, themes + room list `artifacts/floor4-concepts.md`.
  Waiting for the user's approval before Phase 2.

### Facts found while reading (keep for the port)
- Save slots: Floor 1 `escape.`, Floor 2 `escape2b.`, Floor 3 `escape3.`. Keys: `solved`, `level`, `lastUsed`, `sound`,
  `paidHints`, `clues`, `code.<id>[.<codeVersion>]`; Floor 3 also `escape3.seed`, `escape3.scares`.
  Floor 2 room 6 keeps its own random per-PC number in `escape2b.cuckooEvery` (Math.random, not a seed);
  floor2/haunt.js reads `escape2b.solved` directly.
- Floor 2 play order is files 1,4,2,3,5,6 (`floor2/index.js`); ids are the file numbers.
- Tests today parse STARTER/ANSWER template strings out of room source text and re-implement each check.
- Build sizes now: dist 5.4 MB, dist-floor2 14 MB, dist-floor3 14 MB.
- Floor 3 already loads baked GLBs and finds moving parts by node name (`baked.nodes.drum`), but clues, number rows,
  focus shots and character paths are typed coordinates in the room JS.

- Interpreter check (2026-12-08): char arrays, string literals, '\0', %s, %c work; running past the end gives the
  out-of-bounds message. Missing: strlen, string literal as char[] argument, arrays changed by a call are not visible
  to the caller (JS side gets a copy). See architecture.md §9.
- Engine fact-check done (architecture.md §2): three.js only option with a proven file:// single-file build;
  Godot/Unity docs require a server; Unity grabs all keys by default.

### Decisions
- Backup: both zip + local git (user, 2026-12-08).
- Architecture doc APPROVED by the user 2026-12-08 (incl. staying on three.js).
- Agents for the build: Opus 5.5 at medium effort, Sonnet 5.5 at max effort (user, 2026-12-08).
- Theme: telegraph/print/nursery set aside. The user wants a theme that grabs 19-year-old students, continuing the
  clockmaker and Clara story; researching what that age group likes before proposing again.
- Floor 4 theme: A 末班车 The last train (empty 1990s station, split-flap board; no neon), user said "go" 2026-12-08.
- Floor 4 rooms approved as in floor4-concepts.md (bonus = compare strings + codebook meta).
- Phase 2 wave 1 (3 agents, git worktrees under ../crystal-lab-wt/): tooling+golden (Sonnet max),
  interpreter strings (Opus medium), Floor 4 story+data+room logic (Opus medium).

### Open questions for the user
- Approve the architecture doc (incl. engine choice).
- Pick the Floor 4 theme; approve the room list.

---

# Earlier work: escape room 3D upgrade (Floors 1–3)

## Intent and constraints
- Upgrade the 3D look of the 7 rooms (more realistic, colourful, readable; clearer animations).
- Keep: WebGL (old lab PCs), one offline HTML file, retro black-and-white UI untouched, Chinese-first text, game logic and checks unchanged.
- No external generation (no API keys requested); procedural Three.js only. CC0 model packs offered, not yet chosen.
- Skills loaded: threejs-game-director, threejs-aaa-graphics-builder (authoring-recipes, technical-art, visual-scorecard).

## QA method
- Playwright browser download was blocked by the permission classifier, so the packaged inspector cannot launch.
- Substitute: built-in browser pane + `window.__THREE_GAME_TEST_HOOKS__` (setState levelN, snapshot) and
  `window.__THREE_GAME_DIAGNOSTICS__` (renderer calls/triangles/geometries/textures), with metrics computed in-page
  (artifacts/metrics.js: 4-bit colour entropy, dominant colour share, Sobel edge density, p95-p5 luminance contrast).
  Close to, not identical with, the inspector's numbers.

## Baseline (2026-11-30, 1366x768, before changes)
| state | entropy | dominant | edges | contrast | mean lum | calls | tris | geos | tex |
|---|---|---|---|---|---|---|---|---|---|
| level0 intercom | 4.47 | 0.207 | 0.060 | 116 | 82 | 51 | 3480 | 32 | 21 |
| level1 study | 4.89 | 0.240 | 0.047 | 114 | 51 | 82 | 2016 | 59 | 26 |
| level2 clock | 2.92 | 0.334 | 0.033 | 43 | 17 | 122 | 4988 | 95 | 26 |
| level3 corridor | 4.65 | 0.158 | 0.101 | 195 | 82 | 77 | 1721 | 41 | 33 |
| level4 frozen | 4.47 | 0.254 | 0.086 | 184 | 132 | 66 | 1580 | 53 | 31 |
| level5 safe | 4.19 | 0.333 | 0.039 | 72 | 23 | 67 | 1422 | 48 | 32 |
| level6 lift | 3.95 | 0.320 | 0.056 | 132 | 70 | 39 | 298 | 23 | 38 |

Budget headroom: worst 122 draw calls vs 300; all well within technical-art.md desktop budgets.

## Plan (graphics-builder order: forms → materials → lighting → effects)
1. Shared material library + image-based lighting (RoomEnvironment PMREM) so metal, brass, glass, ice read.
2. Lighting fixes: clock room and safe room crushed dark; key/fill/rim per room; contact shadows.
3. Authored props: rounded/bevelled focal props (keypad, door, clock, safe, intercom, lift), set dressing per room
   (shelves, books, rugs, sconces, trim) so rooms are not sparse boxes.
4. Post: HalfFloat bloom on emissive signals only + subtle vignette (≤2 post passes).
5. VFX pass (threejs-aaa-vfx-builder) for door-open light, melt, sparks.
6. Re-measure, score, rebuild, refresh zip.

## Done
- QA hooks added (setState, snapshot, diagnostics). Baseline measured.

## Next
- Step 1.

## Update (2026-11-30, later passes)
- Done: material kit + RoomEnvironment IBL, per-room lighting, authored props and set dressing (dressing.js),
  rooms behind every door (study, clock room, frozen room, vault, lift car), darker mood (MOOD constants), bloom only on emissive signals.
- Fixes from user review: door swing angles, lift doors behind jambs, hollow safe with lit interior,
  safe year display moved to the top band so rivets/handle no longer cover it,
  corridor window: day sky opaque, night sky fades over it with depthWrite off (no more wall flashing through).
- Tests: minic 61/61, answers 7/7 rooms, editor Enter 45/45. No console errors.
- Open: CC0 furniture models (needs the user's OK before downloading); VFX pass.

## Kenney furniture (2026-11-30)
- Source: Kenney Furniture Kit 2.0, CC0 (src/models/KENNEY-LICENSE.txt). 12 GLBs copied to src/models (164 KB).
- src/three/furniture.js: loads inlined GLBs once at start (main.js awaits loadFurniture), bottom-centres them,
  swaps Kenney's flat colours for the shared material roles, adds contact shadows. A missing model is skipped.
- Placed: L0 coat rack; L1 desk + lamp + books + chair; L2 armchair + radio; L3 bench; L5 two cardboard boxes; L6 bin.
- Puzzle props stay hand-built (they animate). HTML 1.31 MB -> 1.58 MB. Tests 61/61, 7/7, 45/45; file:// load OK, no warnings.

## Ice break + armchair (2026-11-30)
- L2 armchair scaled 1.55 -> 2.15 to match the side table and clock.
- L4 melt: glossy wet surface, drips, spider-web fracture growing from the centre (canvas, white faces + dark step edge),
  block splits into 30 jittered chunks with real-time sub-stepped physics (gravity, tumble, bounce, friction, walls),
  ice glints + mist, chunks melt into the puddle, then the door opens. Fixed: chunks froze mid-air on slow frames.

## Darker, scarier (2026-11-30)
- stage.js MOOD: exposure 0.6, env 0.3, ambient x0.22; default dark FogExp2 haze (#050408, 0.11) in every room.
- Grade pass (kept on in low-quality mode): stronger vignette, 22% desaturation, cold shadows, deeper blacks, film grain.
- Random power flicker every 9-23 s (2-3 quick exposure dips). Frozen room hemisphere 1.15 -> 0.75.
- Lightened a step for projectors: exposure 0.72, env 0.38, ambient 0.3, haze 0.09, vignette 0.82.
- Lighter again: exposure 0.8, env 0.42, ambient 0.36, haze 0.075, vignette 0.75.
- Cobwebs (kit.room): one shared canvas web material; big webs in both top back corners, smaller ones at floor level.
- Dust motes (stage.js makeDust): 220 slowly sinking additive points in every room except the frozen room (room.dust=false).
- kit.cobweb() helper; webs placed in view in the hall (2 under the ceiling + coat rack) and the lift (2). Thicker, slightly brighter threads so webs read across the room.
- Cobwebs made natural: no automatic webs; room({webs}) opt-in per corner; 3 irregular torn texture variants, dust film, thinner threads.
  One web per room where it makes sense: study (above bookcase), clock room, corridor, vault (+ under the shelf), lift lobby. Hall and frozen room: none.
- Webs toned down (thread alpha 0.62/0.46, emissive 0.45, greyer) and slightly smaller.
- Cobwebs removed entirely at the user's request (code deleted).

## Camera on the device (2026-11-30)
- stage.focus(shot) / release(delay) / push hands look back to the room. main.js: focus before level.run, release 1.6 s after a not-yet result.
- Each level has room.focus {camera, look}: intercom, keypad+note, clock dial+screen, corridor window+lamp+clock, frozen room (gentle, heater/fan stay in view), safe display, lift floor display+buttons.

## Wrong-answer reactions (2026-11-30)
- kit.js: shake(), smoke(), redFlash(), staticNoise(); sparks() gains additive/opacity. props.door(): rattle().
- L0 intercom sparks, static, smoke, LED blink; L1 keypad sparks + locked door rattles; L2 clock jolts, dust falls; L3 bulb fizzes in daylight / lamp dies at night + door rattles;
  L4 heater smokes / fan rattles / ice creaks by mode; L5 handle tried twice and springs back, safe jolts; L6 lift doors judder, button sparks.
- Fixed: intercom screen was hidden behind its glass panel (z 0.035 -> 0.046). L5 close-up widened to include the handle.

## Sound (2026-11-30)
- 15 CC0 samples from Kenney RPG Audio / Impact / Interface / Sci-Fi packs, converted to mono 48 kb/s MP3 (58 KB) in src/sounds (+ licence).
- sound.js: samples with tone fallback, slight random pitch, master on/off; generated ambience per room (house tone+hum, clock ticks, wind, basement drips, lift hum).
  Unlocks on first click. window.__SOUND_DIAGNOSTICS__ for QA.
- Wired: door open/rattle, power-flicker crackle, every wrong reaction, ice cracks+shatter, clock strikes, safe clicks+creak, lift ding+doors.

## Key + sound polish (2026-11-30)
- L2 key: proper brass key (bow, shaft, teeth), emissive + own light, floats to the centre of view and bobs. Fixed stage.push overriding a level's own look tween (getTweensOf) - also affected L5.
- No generated tones left: clock tick-tock and vault creaks are samples; hums are filtered noise. key/tick/buzz/win replaced by plate tap, wood tick, low thud, small bell. 17 samples, 68 KB.
- The flicker "beep" was the spark sample (cut from Kenney computerNoise, which contains bleeps). Replaced by a generated noise-burst crackle (no tone). Spectral flatness checked for all samples; only bells (solve only) are tonal.
- Flicker crackle made subtle: volume 0.1, rate 0.6 (lower, softer). Device sparks 0.4 -> 0.3.
- Generated crackle removed. Flicker + device sparks now use 3 real CC0 recordings of a faulty flashing bulb (BigSoundBank, Joseph Sardin, IDs 2143/2145/2146), picked at random; licence in src/sounds/BIGSOUNDBANK-LICENSE.txt.
- Flicker bulb sound volume 0.4 -> 0.08 (barely audible).

## Pre-class check (2026-11-30)
- Full report: artifacts/final-evidence.md. 7/7 rooms fail with starter and pass with answer in the real game, no page errors, offline file OK, 19/19 sounds, budgets fine.
- Fixed: slow-PC switch no longer triggered by a hidden/paused tab at start.

### Wave 1 log (2026-12-08)
- Merged wave1/minic-strings (e94defa): run() returns args (read-back), cstr/jsstr, literal char[] args,
  `s[i] == "A"` compile error, warning for char w[5] = "HELLO". All old suites byte-identical.
- Merged wave1/floor4-content (ae968f5): src/floors/floor4/{contract,strings,data,logic}.ts, rooms/room1..6.logic.ts,
  test/floor4.logic.test.mjs (80 seeds, all good). Story: sessions/14-strings/story/floor4-story.md (ghost: Felix,
  the clockmaker's son; clock stuck at 23:59). Not type-checked yet (tsc arrives with the tooling branch).
- Follow-ups sent: minic %s error on a char array with no '\0'; rooms 3/4 results 2–4; room 5 K unguessable.
- Still running: wave1/tooling (Vitest, golden record, screenshots).
- Merged wave1/tooling (d93695c): TS 7 / Biome 2.6 / Vitest 5 / gltf-transform; old runners wrapped in test/legacy;
  golden record test/golden/floor{1,2,3}.json + 19 shots; `pnpm golden:check` and `golden:shots:check`.
  golden:check PASSES on main with the interpreter changes merged → Floors 1–3 unchanged.
- Integration commit 574efc5: wrappers for minic-strings and floor4 runners, Biome format of floor4.
  State: pnpm lint ✓, typecheck ✓, pnpm test 9 files / 35 tests ✓.
- Known defects to fix in the engine (from the tooling agent): floorSeed() falls back to a constant 20261203 when
  localStorage throws (all such PCs share numbers); room modules read hash/localStorage at import time;
  look-around hint timer counts from stage creation; no favicon (404 noise); old minic/editor runners exit 0 on failure.

## Wave 2 (started 2026-12-08)
- engine-core (Opus medium): src/engine/**, src/ui/**, entries, main.js/stage.js split, adapter for legacy rooms.
- blender-pipeline (Opus medium): blender/**, scripts/assets/**, src/engine/assets/markers.ts; Floor 4 station kit + room 1.
- e2e (Sonnet max): test/e2e/** playthroughs for Floors 1–3 against the built files.
- Wave 2 merged: engine core (243a885, squashed): src/engine/**, src/ui/**, entries per floor, legacy adapter;
  builds now carry only their own floor (F1 5.6→3.1 MB, F2 15.1→12.6 MB, F3 14.9→14.8 MB). Golden JSON identical;
  F1/F2 shots re-recorded (random-stream shift from removed cross-floor imports; proven, frost/snow only).
- Blender pipeline (f09f9ec): blender/lib (markers, bake, add_markers), blender/floor4 kit + room 1 (793 KB GLB,
  18 markers), scripts/assets (build-floor, check), src/engine/assets/markers.ts, renders in artifacts/blender-floor4/.
- State: typecheck ✓, lint ✓, pnpm test 10 files / 40 tests ✓, 3 builds ✓, shots 19/19 ✓.
  assets:check needs `pnpm blender:floor4` first (reads blender/out/floor4/opt, not committed).
- Decision kept: scares switch is NOT kept across the 6-hour reset (today's behaviour).
- Open from engine agent: pcSeed() not yet used by Floor 3; look-hint timer starts before models load.

## Wave 3 (started 2026-12-08)
- floor4-room1 (Opus medium): game scene for Floor 4 room 1 on the new contract, build:floor4, lightmap materials.
- floor3-port (Sonnet max): Floor 3 rooms onto the room contract (logic + scene), golden must stay identical.
- e2e (Sonnet max, from wave 2) still running.
- Merged wave2/e2e (dae175d): 25 Playwright tests, 25/25 on main after the engine merge (2.7 min).
- Merged wave3/floor4-room1 (88be34a): Floor 4 room 1 playable, dist-floor4 5.95 MB. Checkpoint assessed by the lead:
  looks right (board shows ZHUHAI0G for the starter, verdict clear, real station look).
  Defects: --disable-gpu p95 66.7 ms (budget 33): low tier keeps MSAA + grade; sign lettering 26.9k of 52k tris.
  1280x720: task box overflows, starter's char-list line cut in the editor. Stage.show resets room.exposure and
  forces fov 42; pipeline doc lightmap snippet misses ×π; Felix marker behind pillar; result n not yet in notebook.
## Wave 4 (started 2026-12-08)
- floor4-blender (Opus): rooms 2–6 + sign lettering baked to texture + Felix marker.
- engine-perf-layout (Opus): low tier, exposure/fov fixes, 1280x720 fit (1366x768 shots unchanged), room 1 starter.
- floor3-port (Sonnet) still running.

- Merged wave4/floor4-blender (9e2e39b): rooms 2-6 GLBs 577-656 KB, 14-27k tris, room 1 lettering baked (52k->25k tris).
- wave5/floor4-scenes (Opus): game scenes rooms 2-6, notebook results, codebook meta, e2e floor 4.

## 2026-12-09 · Floor 4 polish and audio

- wave6 merged: room 4 lamp leaves no baked shadow (bulb now a child of the lamp); finale 22 s with Skip/Esc; green carriage; Felix walks with a visible ticket; room 2 ticket close-up; every Floor 4 room fits at 1366×768 and 1280×720 with both hints (kit/taskFit.ts hides the story line below 740 px while hints are open).
- Compact layout now applies up to 800 px height (all floors); golden shots re-recorded with the user's OK.
- wave7 merged (f85ebf9): ElevenLabs audio, generated by me with the user's temporary key (key never written to the repo): announcer (5 lines, eleven_v3, checked by speech-to-text), 35 station names, 9 SFX, 2 ambience loops, rooms music and finale music, about 1,650 credits. Felix's voice: refused by ElevenLabs (child voice), stays subtitle-only. Converted media in src/floors/floor4/media (1.66 MB, loaded only by Floor 4); originals in media-in/ (gitignored). dist-floor4 12.35 MB; Floors 1–3 builds byte-identical. Checks: 146 tests, golden 19/19, shots 19/19, e2e 34/34.
- Not checked by ear: overall mix, limiter on flapboard/printer, radio/hall voice filters, train horn level.

### Floor 5 fal.ai media (2026-12-10, $7.31 spent, $2.58 left)
- In `media-in/floor5/fal/` (gitignored). Title still = `img/title-arrival-2.png`; ending card = `img/ending-card-felix.png` (Felix edited in from Floor 4's `felix.png`).
- Father reference made from Floor 4's `photo-felix-clara.png` (glasses, gown under grey overcoat, felt hat).
- Models: `3d/father-0.glb` (12k), `paper-servant-0.glb`, `paper-maid-0.glb` (8k; check the eyes are blank), `mantel-clock-0.glb` (Hunyuan, 72k, bent handle: decimate to ≤15k or remake).
- Videos: user chose to keep the H3 Max Turbo drafts as finals: `video/arrival-draft.mp4` (8 s), `video/ending-lanterns-draft.mp4` (10 s), 1440×704 24 fps.

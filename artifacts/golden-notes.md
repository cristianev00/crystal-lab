# Golden record of Floors 1-3 (step 0 of the migration)

What this is: a frozen description of how Floors 1, 2 and 3 behave today, so that every later refactor can prove it
changed nothing. It was recorded from the code at commit `c132434` plus the tooling commits, on branch `wave1/tooling`.
Nothing under `src/` was changed; the three builds are byte-identical to builds of `c132434`.

## Commands

| Command | What it does |
|---|---|
| `pnpm test` | All of Vitest: the old runners that are left (wrapped), the unit tests (the engine's `playContract`, Floor 3's rooms, Floor 4's board), the tooling tests, and `golden:check`. |
| `pnpm golden:record` | Captures the three floors **twice** (it fails if the two JSON texts differ), then writes `test/golden/floor1.json`, `floor2.json`, `floor3.json`. |
| `pnpm golden:check` | Captures again and compares with the saved files. Exit 1 and the first 20 differences, as paths such as `$.rooms[room1.js].instances.default.verdicts[answer].events[6][1]`, on any change. |
| `pnpm golden:shots` | Builds the three floors, serves them on `127.0.0.1`, and saves `test/golden/shots/floorN-roomM.png` (M is the room id; 1366x768, `#teacher`). About 1 minute. |
| `pnpm golden:shots:check` | Takes the shots again and compares them with the saved ones (exit 1 if a room moved too many pixels; the new shot and a red diff image are kept in a temp folder that is printed). Options: `--floor=1,3`, `--no-build`, `--threshold=0.003`, `--tolerance=24`, `--shift-limit=0.25`. |
| `pnpm golden:coverage` | Runs the golden check with V8 coverage and lists what no recorded program reaches inside each room's `run()`. Exit 1 if a whole statement is never reached. Used to choose the near-misses; rerun it when the lists change. It only sees rooms that still have a `run()` (Floors 1 and 2): Floor 3's rooms are on the room contract, see "Floor 3 on the room contract" below. |
| `pnpm typecheck` / `pnpm lint` | `tsc --noEmit` and `biome check`. |
| `pnpm test:minic`, `test:floor1`, `test:floor2`, `test:editor` | The old runners, directly with `node`, unchanged. (`test:floor3` is gone with the port, see below.) |

Old runners under Vitest (`test/legacy/*.test.ts`): each starts the old script in a child process and checks the real
exit code and what it prints. `minic.test.js` and `editor-enter.test.js` exit 0 even when a check fails (they only print
`FAIL ...` / `BAD ...`), so the wrappers also fail on those lines. Expected counts: minic at least 61 checks and 0 failed
(a floor, because the string work adds checks), Floor 1 seven levels, Floor 2 20 good lines, editor 45/45.
Floor 3's runner (`test/floor3.test.js`, which printed `80 PCs - starters fail 480 - answers pass 480 - near-misses fail
1280 - other PCs' numbers fail 3226`) was removed when Floor 3 moved onto the room contract. `test/floor3/rooms.test.ts`
(the generic seed suite, `test/harness/seedSuite.ts`) pins the same totals for the rooms' own `check()`: 480 starters
fail, 480 answers pass, 3226 other PCs' numbers fail, and 2160 near-misses fail (the runner's 16 per PC plus the 11 per
PC that `scripts/golden/plans.ts` added).

## When a change is meant to change behaviour

A refactor must leave `pnpm golden:check` and `pnpm golden:shots:check` green. A change that is meant to alter what
Floors 1-3 say or decide (for example the minic string work changes some interpreter messages, which show up as
`problem.en` and `problem.gcc` in verdicts) fails the check on purpose. Review the reported places, then
`pnpm golden:record` and read `git diff test/golden`: every recorded call is one line, so the diff shows exactly which
messages or calls moved. Commit that re-record together with the change that caused it, never alone.
`pnpm golden:shots` overwrites the `dist`, `dist-floor2` and `dist-floor3` folders (they are git-ignored).

## What `floorN.json` holds

Per floor: `floor` (number, store prefix, title, order of room ids), `storage` (every localStorage key the floor's code
reads or writes, found by scanning `src/`, plus the keys kept when a PC starts fresh), `pcs` (Floor 3: `roomData(seed)`
for each recorded seed), and `rooms` in play order. Each room has `file, id, codeVersion, saveKey, stars, bonus, label,
ambience, fn` and `instances`:

- Floor 1 and Floor 2 rooms 1-5: one instance `default`. Floor 2 room 6 has three instead: `every=3`, `every=4`,
  `every=5` (the cuckoo number). Floor 3: one instance per seed, 80 seeds (`1 + k*7919`, k = 0..79) for each of rooms
  1-6, so 480 instances.
- An instance has `params`, `text` (`teacherOff` and `teacherOn`, each `zh` and `en`: title, concept, story, note, task,
  call), `teacherInvariant` (calls, fn, hints, starter and answer are the same in both modes), `calls`, `fn`, `hints`,
  `starter`, `answer` (as arrays of lines) and `verdicts`.
- A verdict is one program run through the engine's own pipeline (`runProgram`, `src/engine/run.ts`) and the room's
  **real** code: its `run(api, room)` for a room still in the old shape (Floors 1 and 2), its `check()` and its scene's
  `play()` for a room on the room contract (all of Floor 3). `outcome` (`solved`, `notYet`, `problem`,
  `error`), `problem` (where, line, zh, en, gcc text), `warnings`, `mainPrinted`, and `events`: every `api.*` call
  (`call`, `capture`, `callMain`, `printed`, `line`, `sound`, `solved`, `notYet`, with arguments, in order), every
  `room.*` call on the stub room, and every `audio.*` cue of the mocked music module.
- Programs run: the starter, the answer, the near-misses of `test/floor2.test.js` and of Floor 3's old runner
  `test/floor3.test.js` (removed with the port; `origin: legacy-near-miss`), more near-misses added here
  (`origin: near-miss`; Floor 1 had none) until `pnpm golden:coverage` showed that every statement of every room's
  `run()` is reached, and two pipeline cases per room on its first instance (required function renamed, missing
  semicolon). Three Floor 3 near-misses that only exist to reach one more branch run on every fifth seed, not on all
  80, to keep `floor3.json` smaller.

Counts: Floor 1 49 verdicts, Floor 2 66, Floor 3 2956 (480 starters not solved, 480 answers solved, 1280 legacy
near-misses fail, same as the old runner, plus 704 added near-misses and 12 pipeline cases). Every starter is "not yet" or
"problem", every answer is "solved"; the only wrong program that solves is Floor 1's "prints HELP without a newline",
which the room accepts on purpose. Teacher mode changes only `note`: Floor 2 room 6 and Floor 3 rooms 2-6.
Sizes: `floor1.json` 75,544 bytes, `floor2.json` 103,347, `floor3.json` 6,163,207; `shots/` 19 PNGs, 8.2 MB. The files are
canonical JSON (sorted keys, short arrays inline), so a change shows as a few lines in `git diff`.

## How it works, and how to point it at the new code

- `scripts/golden/plans.ts` is the **adapter to the floors' code**: where each floor's room modules are, in play order,
  the per-instance hash and localStorage, and the near-miss lists. After a port this is the file to retarget. For a room
  on the room contract it does not name a module: `contract(file, ...)` hands out the room's playable form, made by the
  engine's own adapter (`src/engine/rooms.ts`) for that PC's seed.
- `scripts/golden/harness.ts` drives the engine's own `runProgram()` (compile, warnings, "the function must exist", the
  student's own `main`, then the room's `run(api, room)` or, for a ported room, its check and its scene) with the
  recording api and the stub room, so the record tests the code that ships; only the page around it (the output window,
  the camera) is left out.
- `scripts/golden/capture.ts` imports each room module in jsdom (the rooms of Floors 1 and 2; a ported room is made by
  `plans.ts` instead). Those rooms read `location.hash` and `localStorage` when they are imported and keep the result in
  module constants, so every instance is a fresh import
  (`?golden=<tag>` makes Vite evaluate the module again while its imports stay shared). Only `src/three/kit.js`'s `wait`
  (instant), `src/sound.js` (recorder) and `src/levels/floor3/music.js` (recorder) are mocked, and a canvas 2D stub
  stands in for jsdom (`scripts/golden/setup.ts`). `import.meta.glob`, `?url` and `?raw` need no stubs under Vitest.
- `scripts/golden/storage-scan.ts` finds the keys by reading the source (key names only, no file or line numbers, so a
  moved file does not change the record).
- `scripts/golden/serialize.ts` writes the canonical JSON and does the keyed diff (arrays of objects are matched by
  `file` or `key`, so a missing room is reported as missing, not as 100 shifted lines).

## Floor 3 on the room contract

Floor 3's six rooms are a `RoomLogic` (the pure `check()`) and a `RoomScene` (`play()`), `src/floors/floor3/rooms/`.
`floor3.json` was recorded from the old room objects and is **not re-recorded**: the new rooms reproduce it byte for
byte, the order of the events included.

- The engine fills the OUTPUT window while the scene plays. `check()` runs the student's program on every row first;
  `scene.play()` animates the rows and, where its old room printed, asks the engine to print: `ctx.revealOutput(i)` for
  what the function printed (call rooms 1, 3, 4, 5 printed it right after showing the row, before the animation) and
  `ctx.reveal(i)` for the call line (after the animation; it prints the text first when it is not out yet). A row the
  scene never reveals is printed when `play()` has ended. A step has no `output` key when nothing should be said about
  the function's text; `output: ''` is the "nothing printed" note (rooms 2 and 6 show it for every row).
- `CheckResult.error` is the C error a check stopped on (room 2's starter walks off the pins, a program without
  `main`): the scene shows the row it stopped on, then the engine prints the remaining lines and throws the error, so
  the page shows PROBLEM IN YOUR CODE. The only verdict text that depends on the scene is room 6's (is the riddle solved
  yet?): `RoomScene.verdictMessage`.
- The record's words are the old rooms': they called the function through the api (`api.call`, `api.capture`,
  `api.callMain`) and a ported room does not, because `check()` ran the program itself. `harness.ts` therefore writes
  those three events from the runs `check()` made, at the positions the old rooms made them (a row's call right after
  the room shows the row, main's call right before main's call line), gives a call room's call line its value as a
  number, and checks that a call room's `api.printed` comes right after the row was shown and equals what the run
  printed (then leaves it out: it was the output of `api.call`). No event of the room or of the engine is moved. If the
  events do not line up with the steps, `golden:check` fails with the reason.
- That is what keeps the line positions honest: a scene that reveals a row's line before its animation, never reveals
  it, or leaves out the "nothing printed" note fails `golden:check`. The one thing the record cannot see is a call
  room whose function prints (no recorded program prints in rooms 1, 3, 4 and 5), so
  `scripts/golden/ported-output.test.ts` plays such a program through each of the four rooms.
- `test/engine/playContract.test.ts` tests the engine's side with a fake room: the order of the lines and the
  animation, a step printed once, the nothing-printed note, steps the scene did not reveal, the error that is thrown
  after the lines, the verdict text, a scene that throws.
- `pnpm golden:coverage` only reads `run()` functions, so it does not see these rooms' `check()`. The near-miss lists
  still reach every "not yet" message (the golden record has them all); coverage of the `check()` functions themselves
  is the generic seed suite's job (`test/floor3/rooms.test.ts`).

## What had to be pinned (non-determinism in today's code)

- `floorSeed()` in `src/levels/floor3/data.js` falls back to `Math.random()` when there is no `#seed=N` and no saved
  seed. The recorder always uses `#seed=N`.
- Floor 2 room 6 picks its cuckoo number with `Math.random()` when `escape2b.cuckooEvery` is not saved. The recorder
  saves 3, 4 or 5 before importing the room.
- `Math.random`, `performance.now`, `Date.now` are also used by the build and animation code (`hall.js`, `workshop.js`,
  rooms 3, 5 and 6, `light.js`, `stage.js`, `sound.js`), but never on a path that `run()` takes, so the JSON does not
  depend on them. Recording twice gives byte-identical files (checked, and `golden:record` checks it every time).
- Screenshots: the page itself has two clock-driven things that would land on some rooms and not on others: the power
  flicker (`stage.nextFlicker = 6`, a quick dip of the whole room) and the "drag to look around" hint (gone after 6 s).
  `shots.ts` switches the flicker off through the QA hook `__THREE_GAME_TEST_HOOKS__.stage()`, waits for the hint to be
  gone, pins `Math.random` with a fixed generator, pins Floor 3 with `#seed=1`, and pins the Floor 2 cuckoo number to 4.
  Without that, Floor 3 rooms 2 and 3 differed by 2-4% of the pixels between runs; with it, repeated runs differ by at
  most 0.09% of the pixels (those that moved by more than 24/255) and by at most 0.12/255 in average brightness.
- What the screenshot check can see (`png-compare.ts`): a room matches if at most 0.3% of its pixels moved by more than
  24/255 **and** the average colour channel of the whole picture moved by at most 0.25/255. The second test exists
  because a room that is a little lighter or darker everywhere hardly moves any single pixel (grain and flicker cancel
  out in a signed average, a real exposure change does not). Measured on a copy of the code: lowering
  `MOOD.exposure` in `stage.js` from 0.8 to 0.72 (10% darker) gives an average shift of -0.4 to -0.5 and fails every
  Floor 3 room; a missing prop or a moved camera fails the pixel test. A change smaller than about 5% brightness, or a
  detail smaller than about 0.3% of the screen (3,000 pixels), is not seen: the JSON is what guards those.

## Limits of this record

- It does not cover `build(stage)`: the 3D room, the clue spots and what they say when clicked, the number rows, the
  camera moves. The stub room records which of those the room's `run()` or `play()` asks for (`room.press`,
  `room.open`, ...), and the screenshots show the room at rest. Clue-spot text is not in the JSON.
- `harness.ts` runs the engine's `runProgram()`, not the page's RUN button (`createRunner` in `src/engine/run.ts`): the
  output window, the camera focus and the verdict's button are not in the record. The browser tests (`pnpm test:e2e`)
  cover those.
- The screenshots depend on the machine: they were taken with Google Chrome 158 (headless, `channel: 'chrome'`) on an
  Apple M1 Pro (ANGLE Metal). Another GPU or driver moves edge pixels; raise `--tolerance` if so. The game also drops to
  low quality by itself on a slow PC (`stage.lowQuality` after a few seconds of slow frames), which changes how a room
  looks; run the shots on a PC that keeps full quality.
- Floor 2's ghost shows itself 3-6 s after you enter a room, and the shots are taken 2.5 s after entering, so no ghost
  is in them. If the wait is made longer, a ghost may be.
- Near-misses are a fixed list. A port that handles a wrong answer in a new way is caught only if one of the listed
  wrong answers reaches it. When the record was made every statement of every `run()` was reached; one branch was not,
  and cannot be: Floor 3 room 6's `mine.join(' ') || '(nothing)'`, now in `src/floors/floor3/rooms/room6.logic.ts`
  (lines 182-183: an empty `mine` is caught by the earlier `blank` test, because `[].every()` is true, so the fallback
  text is dead code).

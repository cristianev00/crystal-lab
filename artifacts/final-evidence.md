# Escape room floor 1 — pre-class check

Date: 2026-11-30. Build: `dist/index.html`, 1,700,720 bytes (gzip 570 KB). The student copy `student-share/escape-room-floor1/escape-room.html` is byte-identical (same SHA-256), and `escape-room-floor1.zip` holds it plus the README.

## Result

The game is ready for class. Every room fails with its starter code and passes with its answer, in the real game in a browser. The page logged no errors during the full play-through. The offline file opens straight from disk. One defect was found and fixed during the check; see below.

## What was run

| Check | How | Result |
|---|---|---|
| C interpreter | `node test/minic.test.js` | 61 / 61 pass |
| Editor Enter / indent | `node test/editor-enter.test.js` | 45 / 45 as expected |
| Rooms, logic only | `node test/answers.test.js` | 7 / 7: starter fails, answer passes |
| Rooms, in the real game | Browser pane, teacher mode, each room: Reset → Run, then Answer → Run, verdict read from the log | 7 / 7 (table below) |
| Page errors | `error`, `unhandledrejection` and `console.error` captured during the whole play-through | none |
| Offline file | Headless Chrome opening `file:///…/escape-room.html` | First room built; no model or sound warnings. Only two three.js deprecation notices (harmless) |
| Sounds | `window.__SOUND_DIAGNOSTICS__()` after the first click | 19 / 19 decoded, audio running, ambience switches per room |
| Render budget | `window.__THREE_GAME_DIAGNOSTICS__` per room | See the budget table; all well within limits |
| Slow-PC mode | Forced and observed | Mood and clues still readable, no shadows |

### Play-through (starter → answer, time until the Run button is free again)

| Room | Starter | Answer |
|---|---|---|
| 0 Intercom | NOT YET (6.3 s) | SOLVED (5.9 s) |
| 1 Study keypad | NOT YET (3.5 s) | SOLVED (5.1 s) |
| 2 Clock | NOT YET (3.5 s) | SOLVED (10.1 s) |
| 3 Corridor lights | NOT YET (5.3 s) | SOLVED (10.1 s) |
| 4 Frozen door | NOT YET (5.9 s) | SOLVED (15.7 s, ice break) |
| 5 Safe | NOT YET (6.1 s) | SOLVED (10.3 s) |
| 6 Lift | NOT YET (4.1 s) | SOLVED (9.3 s) |

### Render budget (1366×768)

| Room | Draw calls | Triangles | Geometries | Textures |
|---|---|---|---|---|
| 0 | 78 | 8,106 | 78 | 31 |
| 1 | 100 | 5,114 | 100 | 34 |
| 2 | 127 | 5,384 | 127 | 30 |
| 3 | 85 | 2,555 | 84 | 33 |
| 4 | 72 | 4,568 | 73 | 30 |
| 5 | 100 | 17,728 | 100 | 29 |
| 6 | 59 | 1,908 | 59 | 33 |

Worst case: 127 draw calls against a budget of 300 for weak desktop PCs, and 17.7k triangles. During the ice break about 30 more meshes are on screen for a few seconds.

### Wrong-answer reactions seen on screen

- Seen: intercom (red text, static, "??", sparks), keypad (red display, glow), clock (wrong reading 02:85 with red flash), safe (whole door in the close-up, red display).
- Corridor, frozen room and lift: the code runs without errors and shows the NOT YET verdict, but the screenshots did not land on the exact reaction frame.

## Defect found and fixed during the check

The slow-PC switch measured frames during the first seconds after opening. If the tab was hidden or paused then (a student switches windows), the long gaps looked like a slow PC. The game then stayed in low quality for the whole lesson. It now ignores frames while the page is hidden and frames longer than 0.25 s. After the fix, a normal load stays in full quality (pixel ratio 1.5, `lowQuality: false`).

## Not checked here (needs the classroom)

- Brightness on the projector. Setting: `MOOD` in `src/three/stage.js`.
- Sound volumes and the background ambience. Settings: `LEVEL` in `src/sound.js`; flicker loudness in `onFlicker` in `src/main.js`.
- Frame rate on the oldest lab PC. Slow-PC mode should switch on by itself below 24 fps.
- Browsers other than Chrome/Edge. The README tells students to use Chrome or Edge.

## Assets and licences

- 12 furniture models: Kenney Furniture Kit, CC0 (`src/models/KENNEY-LICENSE.txt`).
- 16 sounds: Kenney RPG, Impact, Interface and Sci-Fi audio, CC0 (`src/sounds/KENNEY-AUDIO-LICENSE.txt`).
- 3 bulb sounds: BigSoundBank, Joseph Sardin, CC0 (`src/sounds/BIGSOUNDBANK-LICENSE.txt`).
- Everything else is procedural (Three.js and Web Audio).

## Teacher / QA hooks (harmless in class)

`#teacher` in the address shows the Answer and Clear-progress buttons and unlocks every room. The `window.__THREE_GAME_TEST_HOOKS__` hooks are `setState('levelN')`, `snapshot()`, `camera()` and `lowQuality()`. The diagnostics are `window.__THREE_GAME_DIAGNOSTICS__` and `window.__SOUND_DIAGNOSTICS__()`.

# Floor 5 · 巩县老宅 — final report (10 Dec 2026)

Deliverable: `sessions/15-structures/escape-room-floor5.html` (32,475,803 bytes), byte-identical (`cmp`) to `dist-floor5/index.html` built from main at the Blender merge `eb1b44e`.
Story doc: `sessions/15-structures/story/floor5-story.md` (new last section "What the finished game does").

## What is in the floor
- Rooms 1–5 (门房, 账房, 祠堂, 下人院, 戏台院) and the bonus 后堂 with the 字码锁 meta-puzzle, finale and ending card.
- Arrival film + title card, ending film + pictured ending card (fal.ai stills/films), 20 recorded sounds (ElevenLabs + Magenta RT 2 music), the night watchman in every room.
- Blender rooms baked at 256 samples; new paper figures and mantel clock in room 5; the father model placed in the back hall but hidden.

## Checks run on main after the last merge (eb1b44e)
| Check | Result |
|---|---|
| `pnpm typecheck` | clean |
| `pnpm lint` | 233 files, no fixes |
| `pnpm test` | 29 files, 319 tests passed |
| Playwright `floor5.spec.ts`, `floor5-finale.spec.ts`, `floor5-rooms123.spec.ts`, `floor5-media.spec.ts` (Chrome) | 50 passed (4.8 min) |
| `pnpm assets:check:floor5` | all 6 rooms PASS (room 5 heaviest: 4,718 KB, 132,889 tris, ~81 draw calls) |
| Floors 1–4 | `dist`, `dist-floor2/3/4` hashes identical to `pre.sha` after every merge |
| `pnpm perf --floor=5 --run=nogpu` (SwiftShader, 1366×768, load ≈ 3) | 6 of 6 rooms p95 ≤ 33.4 ms (worst: rooms 1, 4, 5 at 33.4; room 3 at 16.8) |

## Screenshots
`artifacts/floor5-final/room{1..6}-{1366x768,1280x720}.png`, teacher mode, seed 1, taken in Chrome against the built file on 127.0.0.1; no console errors. Earlier detail shots: `artifacts/floor5-scenes/`, `artifacts/floor5-wire/`, `artifacts/blender-floor5/`.

## Real browser run
The built file served on 127.0.0.1:8770 in the app browser: teacher mode loads all rooms with the Answer button; student mode, room 1 starter runs and is marked wrong (prints 81), no console errors.

## Media spend
fal.ai $7.31 (stills $0.39, Hunyuan clock $1.40, Meshy father $1.20 + paper figures $3.60, video drafts $0.72); ElevenLabs about 2,834 of 10,000 free credits; music made locally.

## Not verified / open
- **Nobody has listened to the sound.** Levels come from measurement only; the incense, the quick 梆子 knock and the cave bed may be too quiet on laptop speakers.
- The father model is hidden (story choice); it could appear at the end if wanted.
- The finale letter is small on screen so it fits above the subtitles.
- The two films have no sound of their own.
- No 楷体 font on this Mac, so the brush text falls back to Songti here.
- The scares starting by themselves after ~45–50 s were only tested by firing them through test hooks.

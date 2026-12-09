# Floor 4 (末班车 The last train): media to generate

Prompts for the voice, sound, music, images and 3D models that would lift Floor 4. You generate them, put them in
the folder below, and I wire them in. All of them are optional: the game already works with what it makes in code
(sounds made in code, the PC's own Chinese voice when it has one, a train and Felix built from shapes).

## Rules that apply to everything

- **Drop folder:** `crystal-lab/media-in/floor4/` (create it). Keep the file names below; I convert and compress.
- **Size budget:** the Floor 4 file is 10.1 MB and must stay under 15 MB. Everything is inlined into the one offline
  HTML file, and inlining adds a third. So all new media together: **about 3.5 MB after my compression**. Send the
  best quality you have; I compress (voice and sound effects to mono MP3, images to WebP, models to Draco).
- **Only Floor 4 gets these.** They go in `src/floors/floor4/media/`, not `src/sounds/`, so Floors 1–3 do not grow
  and their saved screenshots stay the same.
- **The look and feel:** a real 1990s Chinese station at midnight. White and green tiles, cold fluorescent tubes,
  wooden benches, a mechanical split-flap board, a green passenger train. Eerie and lonely, never a monster and never
  gore. **No neon, no synthwave, no glossy "AI" look.** Felix is a sad, kind ghost boy who wants to go home.
- **No real brands, logos, real people's faces, or copied artwork.** "1990s Chinese railway style" is fine.
- **Videos:** not recommended. One 10 s clip would use most of the budget, and the 3D scene already animates.
  Skip them unless you want a trailer outside the game.

---

## 1. Voice (ElevenLabs text-to-speech) · priority HIGH · about 400 KB

Ask for mainland Mandarin (普通话), dry and with no music. I add the station echo and the old loudspeaker sound
myself. Export WAV or MP3 at 44.1 kHz.

### 1a. Station announcer, female (`announcer-*.mp3`)
**Voice prompt:** *A calm female station announcer in a 1990s Chinese railway station. Clear standard Mandarin,
slow and polite, slightly formal. Mid-pitched, warm but tired, as if it is very late at night. Not robotic, not
cheerful.*

| File | Line (say exactly) | Where it plays |
|---|---|---|
| `announcer-arriving.mp3` | 旅客们请注意，开往远方的末班车，即将进站。 | room 5, half heard through the broken speaker |
| `announcer-broken.mp3` | 末班车……即将进站……请旅客…… | room 5, the line breaks off (record it with real pauses) |
| `announcer-midnight.mp3` | 现在时间，零点整。 | bonus finale, the clock reaching 00:00 |
| `announcer-boarding.mp3` | 末班车已经进站，请旅客们上车。 | bonus finale, the gate opening |
| `announcer-departing.mp3` | 末班车就要开了，请送亲友的同志下车。 | bonus finale, before the train leaves |
| `station-<PINYIN>.mp3` | each station name below, said alone, e.g. 北京 | room 1, when the board settles on a new name |

Station names, one file each (`station-XIAN.mp3` = 西安, and so on). Floor 4 is set in 郑州站 (Zhengzhou station), so
the names are mostly Henan and the Longhai and Jingguang lines; room 1 says only names of 6 letters or fewer.
In the game now (recorded): 西安 XIAN · 武汉 WUHAN · 济南 JINAN · 合肥 HEFEI · 延安 YANAN · 大同 DATONG, and (wave 16,
premade voice "Matilda", eleven_v3: the earlier announcer voice came from another account and could not be reused)
巩义 GONGYI · 安阳 ANYANG · 漯河 LUOHE · 鹤壁 HEBI · 濮阳 PUYANG · 偃师 YANSHI · 兰考 LANKAO · 卫辉 WEIHUI ·
徐州 XUZHOU · 宝鸡 BAOJI · 渭南 WEINAN · 邯郸 HANDAN. All 18 are in kit/stations.ts RECORDED and data.ts SAID.

(The 29 earlier names, 北京 BEIJING … 南昌 NANCHANG, were removed with the move to Henan; they are in git history,
commit e383730, src/floors/floor4/media/.)

### 1b. Felix (`felix-*.mp3`) · recorded in wave 16

Felix is now an 11-year-old mixed-race boy from 1936 who grew up in Zhengzhou and speaks native Mandarin. The free
ElevenLabs plan has no voice design and no child voice, so the three files use the gentlest young premade voice
("Jessica", eleven_v3). A designed boy's voice on a paid plan would be closer.
**Voice prompt:** *A boy of about 11, speaking Mandarin softly and shyly, a little out of breath, as if he has
waited a very long time. Gentle and sad, then relieved. Not creepy, no whisper effects, no reverb.*

| File | Line | Where it plays |
|---|---|---|
| `felix-thanks.mp3` | 谢谢你，我可以回家了。 | bonus finale, when he turns with his ticket |
| `felix-hum.mp3` | (no words) a few notes hummed quietly, about 4 s | rare: when his silhouette is seen in a room |
| `felix-sigh.mp3` | (no words) one small sigh, about 1.5 s | room 5, when someone stands up from the bench |

---

## 2. Sound effects (ElevenLabs sound effects) · priority HIGH · about 600 KB

Ask for dry, realistic recordings with no music. Mono is fine.

| File | Length | Prompt |
|---|---|---|
| `sfx-flapboard.mp3` | 3 s | *An old mechanical split-flap departure board in a quiet hall: many small plastic flaps clattering fast, then slowing and settling into place, click by click.* |
| `sfx-printer.mp3` | 2.5 s | *An old dot-matrix ticket printer in a 1990s ticket office: a fast buzzing print line, then the paper torn off.* |
| `sfx-train-arrive.mp3` | 8 s | *A diesel-hauled passenger train arriving slowly at an empty night platform: a far-off horn, a rising rumble, wheels clicking over rail joints, a long squeal of brakes, stopping with a hiss of air.* |
| `sfx-train-doors.mp3` | 2 s | *An old train carriage door opening with a hiss of air and a metal clunk.* |
| `sfx-train-leave.mp3` | 8 s | *A passenger train pulling away from a platform into a tunnel: the engine revs, wheels click faster and faster, and the sound fades into the tunnel until it is gone.* |
| `sfx-gate.mp3` | 1.5 s | *An old metal turnstile ticket gate unlocking with a heavy clack, then swinging open.* |
| `sfx-shutter.mp3` | 2 s | *A metal roller shutter rattling down and slamming shut in an echoing hall.* |
| `sfx-clockbell.mp3` | 5 s | *A large station wall clock striking midnight: one deep electric bell ring with a long echo in a tiled hall.* |
| `sfx-footsteps.mp3` | 4 s | *A child's slow footsteps on a stone platform at night, echoing slightly, about one step every half second.* |
| `amb-hall.mp3` | 30 s, seamless loop | *The room tone of an empty railway station hall at midnight: the hum of fluorescent tubes, a faint draught, a very distant train far away, a soft echo. No voices, no music.* |
| `amb-platform.mp3` | 30 s, seamless loop | (wave 16, room 5 is now an open yard) *An open railway yard at night in light drizzle: the soft hum of overhead electric wires, rain ticking on a concrete canopy, a very distant train horn once, far city traffic murmur. No voices, no music.* |
| `sfx-horn-far.mp3` | 4 s | *A distant 1990s Chinese diesel locomotive horn at night, far across an open railway yard.* (room 5, now and then) |
| `film-opening.mp3` | 8 s | *A station square at night, cold wind, distant city, a far clock-tower bell at the end.* |
| `film-flashback.mp3` | 9.5 s | *Old film projector flicker and crackle; a 1930s steam locomotive hissing and chuffing at a platform; a murmuring crowd, muffled and warm.* |
| `film-home.mp3` | 8 s | *A quiet snowy night in a small town, a wooden door opening, the warm crackle of a stove inside, the door closing softly.* |
| `film-scare.mp3` | 5 s | *Heavy rain on a train window, a low rising drone, a soft wet thud of a small hand on glass at about 2.5 s.* (no screech) |

---

## 3. Music (ElevenLabs music) · priority MEDIUM · about 1 MB

Quiet music that plays under everything, as on Floors 2 and 3. Aim for something a 19-year-old would call "this is
actually good": warm, nostalgic and lo-fi, not a horror cliché, not neon.

| File | Length | Prompt |
|---|---|---|
| `music-rooms.mp3` | 60–90 s, seamless loop | *Slow, nostalgic lo-fi instrumental for a lonely railway station at midnight in 1990s China. A soft felt piano and a clean electric guitar with tape warmth, very sparse, a faint vinyl crackle, a distant erhu phrase now and then. Melancholic but gentle, 70 bpm, no drums or only a soft brush. No vocals, no synthwave, no neon.* |
| `music-finale.mp3` | 22–25 s, with a clear ending | *A short emotional ending cue: the same lo-fi piano and guitar slowly opening up into hope, a warm string swell as a train arrives, resolving on a soft major chord as it leaves. Bittersweet and relieved, like someone finally going home. No vocals.* |

---

## 4. Images (any image generator) · priority MEDIUM · about 500 KB

Used as textures inside the 3D rooms or on the ending card. PNG, at least the size given. Text on images: either
leave it blank (I add the text in code) or, if your generator handles Chinese well, use exactly the text given.

| File | Size | Prompt |
|---|---|---|
| `photo-felix-clara.png` | 1024×768 | *An old faded 1990s family photograph, slightly creased, warm colour shift: a thin boy of about 11 in a navy school coat standing next to a young woman in a long dark coat, in front of a green passenger train at a Chinese station platform, both smiling shyly. Film grain, soft focus, a white border.* (A clue prop in room 4 and the background of the ending card. It ties Felix to Clara.) |
| `poster-safety.png` | 768×1024 | *A 1990s Chinese railway public poster in faded screen-print style: a green train and a platform edge with a yellow safety line, simple flat shapes, cream paper, two colours, aged and slightly peeling. Leave a blank band at the top for a title.* |
| `poster-travel-1.png`, `poster-travel-2.png` | 768×1024 | *A faded 1990s Chinese travel poster, gouache style: (1) mountains and a river with a small train on a bridge; (2) a seaside city at dusk. Cream paper, muted colours, a little sun-bleached and peeling at one corner. No text.* |
| `ticket-old.png` | 512×256 | *Texture of an old Chinese hard cardboard train ticket (硬板火车票): small, rectangular, pale green-grey card with a fine guilloche pattern and worn edges. Blank, with no printed text.* (I print the station and fare on it in code.) |
| `ending-card.png` | 1600×800 | *A quiet painterly illustration, muted gouache: at night on a station platform, a thin boy in a school coat steps into the lit doorway of an old green train carriage, looking back over his shoulder with a ticket in his hand. Warm light from the train, cold blue platform, calm and hopeful. No text.* |

---

## 5. 3D models (GLB) · priority LOW–MEDIUM · up to about 1 MB

Only if your 3D generator gives clean, light models. The code-built train and Felix already work.

| File | Budget | Prompt / spec |
|---|---|---|
| `felix.glb` | ≤ 15k triangles, ≤ 1 texture of 1024 px, ≤ 800 KB | *A thin boy about 11 years old in a 1990s Chinese navy school coat with a white collar, dark trousers and canvas shoes; short black hair; a calm, sad, kind face. Realistic but simple, slightly desaturated.* **Must be rigged** (humanoid skeleton), with **idle, walk and turn-around** animations if the tool can make them, else just rigged in a T-pose. Height about 1.4 m, feet at 0, facing +Z. |
| `train-car.glb` | ≤ 8k triangles, ≤ 1 texture of 1024 px, ≤ 500 KB | *An old Chinese green passenger railway carriage: dark green body, a cream stripe along the windows, a curved roof, side doors with steps, bogies and wheels. Realistic, worn, low-poly game asset.* Length about 25 m, wheels on y = 0, pointing along +X. Optional: the code-built one may be enough. |
| `schoolbag.glb` | ≤ 3k triangles, ≤ 300 KB | *A child's 1990s canvas school satchel, faded army green, a red star badge on the flap, worn strap.* (Room 4, the bag that slides off the shelf.) |

---

## What to send first

If you only make a few, make these, in this order:

1. `felix-thanks.mp3`
2. `sfx-train-arrive.mp3` and `sfx-train-leave.mp3`
3. `music-finale.mp3`
4. `photo-felix-clara.png`
5. `sfx-flapboard.mp3`
6. `amb-hall.mp3`
7. The `station-*.mp3` names (6 in the game, 12 more wanted: see 1a).

The first five make the ending land. The last two make every room feel like a station.

When the files are in `media-in/floor4/`, tell me. I will:

1. Compress the files.
2. Add them to Floor 4.
3. Check that the size stays under budget and every test still passes.
4. Show you the rooms.

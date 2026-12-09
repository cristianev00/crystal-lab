# Floor 4: the new Felix (a European boy, 1936) · images, 3D and video to generate

**The story now.** The clockmaker's family are Europeans who lived in China:
- **Clara:** his younger sister, the 1920s concert singer of Floor 3.
- **Felix:** his son, 11, a European boy who grew up in Zhengzhou.

On a winter night in **1936** Felix waited at 郑州站 for the last train home to **巩县** (Gongyi's old name), and it never came. He is still waiting, 60 years later, in the station as it looks in **1996**. So he is a 1930s boy in a 1990s station; that mismatch is part of the creepiness.

**Keep him consistent.** Use the same description of Felix in every prompt below. If your tool accepts a reference image, generate `felix.png` first and give it as the reference for every later Felix image and video.

> **FELIX (paste this into every prompt with him):** *an 11-year-old European boy from the 1930s, thin and pale,
> light-brown side-parted hair slightly too long, grey-blue eyes, a few freckles, serious sad face. He wears a
> knee-length dark grey wool overcoat with large buttons over a knitted jumper and white shirt collar, a long
> knitted scarf in faded red and cream, short wool trousers with long dark socks pulled up to the knee, worn brown
> leather lace-up boots, and a flat wool cap. A small leather satchel across his body.*

> **CLARA in 1936 (for the photo only):** *a European woman about 38, the same woman as the attached portrait:
> short wavy auburn-brown hair, warm smile, elegant; a long dark wool coat with a fur collar, a cloche hat, gloves.*
> Give `sessions/13-arrays/ghost-images/clara_portrait.jpg` as the reference image.

Drop the finished files here. The old versions in those folders can be overwritten.

- 3D models and their source images: `crystal-lab/media-in/floor4/3d/`
- Images: `crystal-lab/media-in/floor4/img/`
- Videos: `crystal-lab/media-in/floor4/video/`

---

## A. Images that become 3D models

Add this to the end of each prompt: *single figure, centred, full body visible with margin, neutral light grey seamless
background, soft even studio light, no cast shadows, no text, sharp focus, realistic, high detail.*

| # | File | Prompt | 3D spec |
|---|---|---|---|
| 1 | `felix.png` → `felix.glb` | *Full-body character reference of FELIX, standing in A-pose (arms slightly away from the body, legs a little apart), facing the camera, calm and still.* Make side and back views too if your 3D tool takes several. | Rigged humanoid. Height 1.40 m, feet at y = 0, facing +Z. **Make the face as clean as possible:** the last model's face was smeared, so try a front-view close-up as an extra input if the tool allows. |
| 2 | `felix-hollow.png` → `felix-hollow.glb` | *Head and shoulders bust of FELIX facing the camera straight on: eyes completely black and glossy with no whites, grey-white skin slightly translucent, faint dark veins at the temples, wet hair stuck to the forehead, the flat cap gone, the red-cream scarf soaked, mouth slightly open in a dark gap, a sheen of water on the face. Uncanny, still, a horror film still. No blood, no wounds.* | Bust only, real size (head about 0.22 m tall), no rig. Keep the detail high: it fills the screen in the room 5 jump scare. |

---

## B. Images

| # | File | Size | Prompt | Used in |
|---|---|---|---|---|
| 3 | `photo-felix-clara.png` | 1536×1152 | *An old sepia photograph from 1936, creased and stained, a white deckled border: on the platform of Zhengzhou railway station, FELIX stands beside CLARA, who rests a gloved hand on his shoulder. Behind them a black steam locomotive and wooden carriages, steam drifting, Chinese porters and travellers in 1930s clothes, a station sign board blank. Both smile shyly at the camera. Film grain, soft focus, authentic 1930s photograph.* | The room 4 counter, and a flashback in the ending |
| 4 | `ending-card.png` | 2400×1200 | *Painterly illustration, muted gouache: night on the platform of Zhengzhou station, FELIX steps up into the warm lit doorway of an old green Chinese passenger carriage, looking back over his shoulder, holding up an old pale-green cardboard ticket. He is faintly translucent, a 1930s boy boarding a 1990s train. Cold blue platform, light snow, the Erqi clock tower faint in the distance. Calm, sad and hopeful. No text.* | The ending card (replaces the old one) |
| 5 | `ticket-1936.png` | 1024×512 | *Texture of a 1930s Chinese railway cardboard ticket, flat top-down: small, pale green card with a fine printed border pattern, worn soft edges, a clipped notch from the conductor, faint fold, foxing stains. Completely blank, no text.* | Felix's own ticket. I print 郑州 → 巩县 · 1936 on it in code. |
| 6 | `felix-bench.png` | 2048×1024 | *Cinematic still, night, an empty 1990s Chinese railway station waiting hall lit by flickering fluorescent tubes; on the last wooden bench sits FELIX alone, seen from behind and slightly to the side, his satchel on his knees, facing a departure board. He is faintly translucent. Cold green-white light, deep shadows, light haze, still and lonely. No text.* | A memory still for the hint pages and the slides; optional |

---

## C. Videos (optional, but they make it feel like a film)

- **Format:** 1920×1080, 24 fps, MP4 (H.264), no sound needed (I add the sound). 5–10 s each.
- **Start image:** where noted, start from the given image so the clip matches the game.
- **Camera:** slow, steady moves. No fast cuts.

| # | File | Start image | Prompt | Used in |
|---|---|---|---|---|
| 7 | `opening-station.mp4` | `img/station-facade-1996.png` | *Night, light snow, the empty square in front of Zhengzhou railway station in 1996; the camera pushes slowly toward the main entrance, sodium lamps reflecting on wet pavement, the big station clock reading 23:59; as the camera nears the doors a small boy's figure is glimpsed for a moment behind the glass, then gone. Eerie, quiet, cinematic, 8 s.* | Before room 1: the floor's opening shot, under the title 郑州站 · 末班车 |
| 8 | `flashback-1936.mp4` | `img/photo-felix-clara.png` (new version) | *The old sepia photograph comes to life: on the 1936 Zhengzhou platform CLARA kisses FELIX on the forehead, hands him his ticket and waves as she walks away into the steam; FELIX waves back, then sits on a bench to wait; the steam thickens until the platform is empty. Sepia, flickering old film, scratches, 8–10 s. Calm and sad, not scary.* | When room 4's photo is found, and in the ending |
| 9 | `ending-home.mp4` | `img/gongyi-home.png` | *Winter night in Gongyi: the warm lit window of the cave-house; the door opens and golden light spills onto the snow; a small boy's silhouette in a flat cap walks in, and the door closes softly; the lamp glows. The camera slowly pulls back, snow falls. Warm, peaceful, 8 s.* | The last shot of the ending: Felix finally home |
| 10 | `scare-window.mp4` | none | *Close shot of a dark train carriage window at night with condensation; slowly a pale boy's face (FELIX) rises into view behind the glass, black eyes, presses a small hand flat against the inside of the glass, then sinks back into the dark. Horror, very slow, cold blue light, 5 s, no gore.* | Room 5's carriage-window scare, on a texture |

---

## Which to make first

1. `felix.png`, then `felix.glb`. Everything else uses him.
2. `felix-hollow.png`, then `felix-hollow.glb`.
3. `photo-felix-clara.png`, with Clara's portrait as the reference.
4. `ending-card.png` and `ticket-1936.png`.
5. The videos, in this order: `opening-station`, `flashback-1936`, `ending-home`, then `scare-window`.

When they arrive I'll swap Felix and the pictures and add the 1936 story lines (he has waited 60 years; his ticket says 巩县).

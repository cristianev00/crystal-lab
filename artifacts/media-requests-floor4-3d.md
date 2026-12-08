# Floor 4 (末班车 · 郑州站 → 巩义南): images and 3D models to generate

Setting: **郑州站, a winter night in 1996.** Felix, 11, waits for the last train home to **巩义 (Gongyi)**.
Zhengzhou's 二七塔 (Erqi Memorial Tower) is a clock tower, so it ties in with the clockmaker family.

How to use this file:
- **3D models (part A):** each model has an **image prompt** and a **3D spec**. Make the image first, then feed it to an image-to-3D tool together with the 3D spec.
- **Images (part B):** these are used as they are: textures, backdrops and the ending card.

Drop finished files here and I wire them in:

- `crystal-lab/media-in/floor4/3d/`: `.glb` files, plus the source image under the same name, e.g. `felix.png` next to `felix.glb`.
- `crystal-lab/media-in/floor4/img/`: the images from part B.

There is no size limit. Still, send the 3D models as **one high-detail version**; I make the low-detail version for weak lab PCs myself.

---

## Rules for every image that becomes a 3D model

Add these to the end of every image prompt in part A:

> *single object, centred, full object visible with margin, neutral light grey seamless background, soft even studio
> light, no cast shadows, no text, no watermark, three-quarter front view, sharp focus, realistic PBR materials,
> high detail*

- **One object per image.** No people next to props, no scenery behind them.
- **Characters:** front view, **A-pose**: arms slightly away from the body, legs a little apart, looking straight ahead. If your 3D tool takes several views, also make side and back views from the same prompt.
- **No text in images that become models.** Generated Chinese text comes out garbled. I put real text on the models in code (destination boards, ticket print, clock numerals).

## Rules for every 3D model

- **Format:** `.glb`, PBR textures embedded (base colour, normal, roughness/metal), 2048 px textures where offered.
- **Scale and orientation:** real-world scale in metres, standing on y = 0, front facing **+Z**.
- **Mesh:** clean quads or tris, no floating junk, no inside faces.
- **Characters:** rigged with a humanoid skeleton.

---

## A. 3D models

### A1. `felix.glb`: Felix, the ghost boy · priority HIGHEST

He is the weakest thing in the game right now: a flat low-poly silhouette that reads like cardboard.

**Image prompt:**
> *Full-body character reference of a thin 11-year-old Chinese boy from 1996, standing in A-pose, facing the camera.
> Navy blue 1990s Chinese school uniform jacket (校服) with a white collar and a faded red scarf (红领巾), dark
> trousers slightly too short, worn white canvas shoes (回力 style), short black hair. Pale skin, tired dark-ringed
> eyes, a calm, sad, kind face, lips closed. Clothes a little damp and dusty. Realistic, slightly desaturated,
> cinematic.*

**3D spec:**
- Height 1.40 m, rigged humanoid.
- Animations if the tool offers them: **idle (breathing), slow walk, turn around, head tilt, step backwards**.
- If there are no animations, rigged in A-pose is enough; I animate him in code.
- About 30–60k triangles, one 2048 px texture set.

### A2. `felix-hollow.glb`: Felix's face for the jump scare · priority HIGH

This head appears for only **0.36 s, right in front of the camera** at the room 5 jump scare, so it must hold up at that distance. It should be scary, but not gory: no blood, no wounds.

**Image prompt:**
> *Head and shoulders bust of the same pale 11-year-old Chinese boy in a navy school collar, facing the camera
> straight on. Eyes completely black and glossy with no whites, skin grey-white and slightly translucent, faint dark
> veins at the temples, wet black hair stuck to the forehead, mouth slightly open in a dark gap, a thin sheen of
> water on the face. Uncanny, still, horror film still, extreme detail, studio grey background.*

**3D spec:**
- Bust only, real head size (about 0.22 m tall head), no rig needed.
- 40–80k triangles, 2048 px textures with a **normal map**. The detail matters here.

### A3. `train-car.glb`: the last train's carriage (绿皮车) · priority HIGH

**Image prompt:**
> *An old Chinese green passenger railway carriage of the 1990s (YZ22 hard-seat type, 绿皮车), side three-quarter
> view: dark green body with a cream-yellow stripe along the window line, rounded grey roof with vents, a row of
> square windows with white curtains, two end doors with steps and grab handles, bogies and black wheels, a blank
> white enamel destination board (水牌) hanging under the middle windows. Worn paint, rust streaks, grime along the
> bottom, realistic.*

**3D spec:**
- About 25 m long × 3.1 m wide × 4.2 m high (rail to roof), pointing along **+X**, wheels on y = 0.
- **Keep the destination board blank**, as its own part if possible: I print 郑州 → 巩义南 on it in code.
- Doors and windows as separate parts if possible: the doors slide in the finale and the windows light up.
- About 40–80k triangles.

### A4. `erqi-tower.glb`: 二七纪念塔 (Erqi Memorial Tower), Zhengzhou · priority HIGH

It is seen through the hall's high windows and from the platform at the finale, glowing over the city with its clock at 23:59.

**Image prompt:**
> *The Erqi Memorial Tower in Zhengzhou, China (二七纪念塔): a twin-joined tower of two pentagonal towers fused side by
> side, 14 storeys, cream-white walls, green glazed tile roofs with upturned eaves on every storey, a large round
> clock face near the top, a red star on the very top, on a stone base. Night-time look with windows dimly lit,
> architectural model, accurate proportions.*

**3D spec:**
- Real height about 63 m. It sits far away, so 20–50k triangles is plenty.
- The clock face as its own part, so I can set the hands to 23:59 and make it glow.

### A5. `station-clock.glb`: the platform clock · priority MEDIUM

The bonus room's clock ticks backwards in the dark.

**Image prompt:**
> *A 1990s Chinese railway station platform clock: double-sided round clock about 80 cm across in a heavy dark green
> cast-iron housing, hanging from a curved iron bracket, white dial with thick black hour marks and no numerals,
> black hands, a little rust and dust on the rim.*

**3D spec:**
- **Hour hand, minute hand and second hand as three separate objects**, pivot at the centre, set to 12:00.
- 10–20k triangles.

### A6. `suitcase-open.glb`: the lost suitcase · priority MEDIUM

Room 4 has two scares here: the suitcase falls and opens, and the labels spell FELIX.

**Image prompt:**
> *An old 1990s brown leatherette suitcase with metal corner caps and two brass latches, half open, worn and
> scuffed, with three blank cream luggage labels tied to the handle on strings; inside, a folded navy child's school
> coat and a small blue school cap.*

**3D spec:**
- About 65 × 45 × 20 cm.
- **The lid as a separate object**, hinged on its back edge.
- **Labels as separate objects**: I write on them in code.

### A7. Small props (room dressing) · priority LOW

Make whichever you like, each as its own image and model:

| File | Image prompt (add the shared rules above) | Real size |
|---|---|---|
| `thermos.glb` | *a 1990s Chinese red enamel thermos flask (暖水瓶) with a painted peony pattern, bamboo-woven outer case, cork stopper, chipped* | 40 cm tall |
| `enamel-mug.glb` | *a white chipped enamel mug (搪瓷杯) with a blue rim and a faded red pattern, lid on, no text* | 10 cm |
| `satchel.glb` | *a child's 1990s faded army-green canvas school satchel with a red star badge on the flap, worn strap* | 35 cm |
| `lamp-post.glb` | *an old cast-iron railway platform lamp post, dark green, a single enamel shade, about 4 m tall* | 4 m |
| `tin-lunchbox.glb` | *a dented aluminium lunch box (铝饭盒) with a clip lid, scratched, a little rice left inside* | 18 cm |

---

## B. Images (textures, backdrops, ending)

PNG. Leave all text out: I add the real Chinese text in code. Night scenes stay dark blue and amber, with fog or haze.

| File | Size | Prompt | Used in |
|---|---|---|---|
| `zhengzhou-night.png` | 3072×1024, seamless left–right | *Panoramic view of Zhengzhou city at night in 1996, seen from a station window: low 1990s concrete buildings, a few lit windows, sodium street lamps, light winter fog, and the Erqi Memorial Tower glowing in the distance with its clock lit. Dark blue sky, amber lights, cinematic, slightly grainy, no people, no text.* | Behind the hall windows (rooms 1–4) |
| `station-facade-1996.png` | 2048×1024 | *The front of Zhengzhou railway station in the 1990s at night, seen from the empty square: a long, wide station building, a big clock on the central tower, rows of tall windows mostly dark, wet pavement reflecting sodium lights, mist, deserted. Cinematic, eerie, no text.* | The title card and the opening of the floor |
| `platform-tunnel.png` | 2048×1024 | *Looking down a railway track at night from the end of a platform into thick fog, two rails disappearing into darkness, one distant red signal light, wet sleepers, cold blue haze. Horror film still, no people, no text.* | The platform backdrop (rooms 5 and 6) |
| `ticket-zhengzhou.png` | 1024×512 | *Texture of an old Chinese hard cardboard train ticket (硬板火车票), flat top-down, pale pinkish-beige card with a fine guilloche security pattern and a small punched hole, worn edges and a crease. Completely blank, no printed text.* | Felix's ticket; I print 郑州 → 巩义南 on it |
| `photo-felix-clara.png` | 1536×1152 | *An old faded 1990s family photograph, creased, warm colour shift: a thin 11-year-old Chinese boy in a navy school coat stands next to a young woman in a long dark coat on the platform of Zhengzhou station, a green train behind them, both smiling shyly. Film grain, soft focus, white border.* | A room 4 clue, and the ending |
| `poster-henan-1.png`, `-2.png`, `-3.png` | 1024×1536 | *A faded 1990s Chinese railway travel poster in gouache: (1) Shaolin Temple in the Song Mountains (嵩山少林寺) in autumn; (2) the Longmen Grottoes Buddha at Luoyang (龙门石窟) by the Yi River; (3) a green train crossing the Yellow River bridge at sunset. Cream paper, muted colours, sun-bleached, peeling at one corner, no text.* | The hall walls |
| `gongyi-home.png` | 2048×1024 | *A quiet painterly memory: a small 1990s home in Gongyi, Henan, a courtyard with a cave-house (窑洞) entrance in a loess hillside, one warm lamp lit in the window, winter night, a little snow, the Yellow River valley faint in the distance. Soft gouache, nostalgic, no people, no text.* | The ending: what he finally goes home to |
| `ending-card.png` | 2400×1200 | *Painterly illustration, muted gouache: night, a thin boy in a navy school coat steps into the warm lit doorway of an old green train carriage at Zhengzhou station, looking back over his shoulder with a ticket in his hand, cold blue platform, the Erqi Tower clock faint in the distance. Calm, sad and hopeful. No text.* | The ending card |

---

## Which to make first

1. `felix.glb`: the biggest visible gain.
2. `felix-hollow.glb`: the jump scare.
3. `zhengzhou-night.png` and `erqi-tower.glb`: these make it unmistakably Zhengzhou.
4. `train-car.glb` and `ticket-zhengzhou.png`.
5. The rest.

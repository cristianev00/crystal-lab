# Floor 5 (巩县老宅 · 冬至 1936, structs): media to generate

Prompts and specs for the pictures, 3D models, films and sound that would lift Floor 5: the 孟 family's manor at 巩县
on the longest night of 1936, every lantern lit and nobody home. You generate them, put them in the folders below, and I
wire them in. All of it is optional. The floor is built to run on what it makes in code (sounds made in Web Audio, the
engine's CC0 sounds, the Blender-built lanterns, books, doors and curtains), so a missing file never blocks a room, and
each item below says what it replaces.

The story and rooms are in `floor5-concepts.md`, `floor5-rooms-spec.md` and `floor5-room4-spec.md`; the period details
and the respect rules are in `floor5-research.md`. Felix is Floor 4's model and rig, reused: he needs nothing new, and
he has no voice (the free plan has no child voice, so his lines stay subtitles).

**At a glance: 49 files**

| What | Files | HIGH | MEDIUM | LOW / optional |
|---|---|---|---|---|
| 1. Pictures | 5 | 2 | 0 | 3 |
| 2. 3D models | 6 | 4 | 0 | 2 (one is OPTIONAL) |
| 3. Films | 2 | 0 | 2 | 0 |
| 4. Voice | 6 | 5 | 0 | 1 |
| 5. Sound effects | 22 | 12 | 7 | 3 |
| 6. Ambience loops and film beds | 6 | 3 | 2 | 1 |
| 7. Music | 2 | 2 | 0 | 0 |
| Total | 49 | 28 | 11 | 10 |

Audio is 36 of the 49 files. ElevenLabs credits for all of it: about 3,800 to 10,800, depending on which price your
account shows (section 8). The 31 HIGH and MEDIUM audio files alone: about 3,400 to 9,700. You have about 8,300.

## Rules that apply to everything

- **Drop folder:** `crystal-lab/media-in/floor5/` (create it; it is gitignored). Audio goes straight in it. Models go
  in `3d/`, each `.glb` with its source picture under the same name (`father.png` next to `father.glb`). Pictures go in
  `img/`, films in `video/`. Keep the file names below; I convert and compress.
- **No size limit.** Send the best you have: MP3 44.1 kHz 128 kb/s straight from ElevenLabs (the best the free plan
  gives), PNG pictures, the most detailed GLB the tool offers (a raw 500k-triangle export is fine, I reduce it), the
  largest MP4. I make the small versions for the single offline HTML file.
- **Only Floor 5 gets these.** They go in `src/floors/floor5/media/` (sound) and `src/floors/floor5/art/` (pictures,
  models, films), so Floors 1 to 4 stay byte for byte the same.
- **The look and the sound:** a grey-brick manor under a loess cliff above the Yellow River, snow on the tile roofs,
  red paper lanterns lit, nobody there. Palette: ink black, ash grey, loess ochre, lantern vermilion, candle amber, snow
  blue. **No neon, no saturated purple or green, no glossy "AI" look.** The dread comes from absence and quiet. Never
  gore, never a chase. Felix is a sad, kind boy.
- **Respect (these are rules for every prompt, not tips):**
  - Paper figures (纸扎) always have **blank, undotted eyes**: smooth paper where the eyes would be. By custom a
    craftsman never dots them, and players who know this notice.
  - Nothing shows a rite working as magic. No talisman (if one is unavoidable it must read as nothing: scribbles). No
    冥婚 (ghost marriage), no coffin, no funeral scene, no 殉葬.
  - The family name is the invented **孟 (Meng)**: no real family's name, crest or portrait. The house is only "loosely
    based on" a real manor and must not copy it.
  - No 1937 to 1938 war imagery, no uniforms, flags, slogans or anything political. No blood, no wounds. The household
    is never shown dead, only absent.
  - Do not make the mixed-race boy or his mother exotic.
- **Words in pictures:** generated Chinese comes out garbled. Leave every picture and model free of text. I add the
  real glyphs in code (the title, the 礼单, the 族谱, the clock's numerals, any plate).
- **"Avoid" lines are the negative prompt.** Paste them into the negative field if your tool has one, otherwise add
  them to the prompt as "no ...".
- **No real brands, logos, real people's faces or copied artwork.**
- **Priority words:** HIGH = the floor is much poorer without it. MEDIUM = a clear improvement. LOW = nice to have.
  OPTIONAL = only if what I build myself is not enough. Section 8 uses the same words for the credit plan.
- **What the game does without a file:** each item's last line says. In general: a missing sound is replaced by the
  code-made sound or the engine's CC0 sample; a missing model by a code- or Blender-made stand-in; films never play on
  the low tier (the weak lab PCs) and then their still shows; `#calm` (the tests' and screenshots' mode) plays no
  recorded sound.

### Characters to paste into prompts

Use the same words every time, so the same people come out of every tool. If your tool takes a reference image, make
the picture first and give it as the reference for the rest.

> **FELIX** (unchanged from Floor 4's `media-requests-floor4-felix-1936.md`): *an 11-year-old mixed-race boy (Chinese
> father, European mother) from the 1930s, thin and pale, soft dark-brown hair with a slight wave, side-parted and
> slightly too long, warm hazel-brown eyes with a gentle East Asian eye shape, a few faint freckles on the nose, a
> serious, sad, kind face. He wears a knee-length dark grey wool overcoat with large buttons over a knitted jumper and
> white shirt collar, a long knitted scarf in faded red and cream (his mother knitted it), short wool trousers with long
> dark socks pulled up to the knee, worn brown leather lace-up boots, and a flat wool cap. A small leather satchel
> across his body.*

> **THE FATHER, 孟怀远:** *a Chinese man of about 40 from Henan, tall and slightly stooped, calm and patient. He wears a
> dark indigo-grey padded cotton long gown (棉袍) down to the ankles, with a high stand collar and cloth-knot buttons
> down the right front, under a short dark quilted jacket (马褂); thick-soled black cloth shoes; a dark quilted winter
> cap with a small round crown and padded ear flaps folded up. Plain: no jewellery, no weapon, no queue. His face is in
> shadow under the cap.*

> **PAPER FIGURE (纸扎):** *a traditional hand-made paper offering figure: a bamboo frame covered with pasted coloured
> paper, standing straight on a small flat paper-covered stand, hands tucked together in wide sleeves in front of the
> body. The face is plain pale paper with painted brows and a small closed mouth, and the eyes are left completely
> blank: smooth unpainted paper, no eye shapes, no pupils, no sockets. Matt, faded paper in vermilion, ochre, indigo-grey
> and off-white with thin gold-paper trim, visible paste seams and creases. The craftsman has not finished: one sleeve
> and one shoe are still bare bamboo and plain paper.*

---

## 1. Images (any image generator) · 2 HIGH, 3 LOW

PNG. No text in any of them. Where I convert them: `src/floors/floor5/art/<name>.webp`.

### 1a. `img/title-arrival.png` · priority HIGH

- **Used in:** the floor's title card: 「巩县老宅」 and 「冬至 · 1936」 are drawn over it in code, so keep the upper middle
  quiet. It is also the first frame of the arrival film (3a).
- **Size and format:** 2560×1280 (2:1), PNG, or larger at the same ratio.
- **Framing:** wide. The platform edge and the lantern row in the lower third, the rails running away left of centre
  towards the headlamp, sky and falling snow above, the top centre calm.
- **Prompt:**
  > *Cinematic photograph still, night, a heavy slow snowfall. A tiny 1930s railway halt in the loess country beside the
  > Yellow River in Henan, China: a low platform of grey brick with a snow-dusted edge, one wooden post with a single oil
  > lamp glowing candle amber, a row of five red paper lanterns on bamboo poles along the platform edge glowing lantern
  > vermilion and mirrored in fresh snow, two rails running straight away into blue-black darkness, a loess cliff above
  > the platform with the dark arched doorways of cave dwellings (窑洞), bare poplar trees dusted with snow. Far down the
  > track one small headlamp glows with a thin plume of steam above it: a train is coming. The platform is empty. Wide
  > shot, deep haze, slightly grainy 35 mm film look. Muted palette of ink black, ash grey and snow blue, with warm
  > lantern red and amber only where the lights are. Quiet, cold, expectant, faintly eerie.*
- **提示词:**
  > *电影感静帧，夜晚，大雪缓缓飘落。1930年代河南黄河边黄土高坡下的一个小火车站台：低矮的灰砖站台，边缘积着薄雪；一根木杆上挂着
  > 一盏昏黄的煤油灯；站台边的竹竿上挂着一排五盏红纸灯笼，朱红的光映在新雪上；两条铁轨笔直地伸进蓝黑色的黑暗；站台上方的黄土崖上
  > 有几个黑色拱形的窑洞门，几棵落光叶子的杨树披着雪。远处铁轨尽头亮着一盏小小的车头灯，上方飘着一缕淡淡的蒸汽，火车正在驶来。
  > 站台上空无一人。广角，浓雾，35毫米胶片颗粒。色调以墨黑、灰、雪蓝为主，只有灯光处是灯笼红和烛光琥珀色。安静，寒冷，等待，隐约不安。*
- **Avoid:** people, faces, human silhouettes, any text, station signs with letters, modern objects (concrete, electric
  wires, cars, plastic), neon, a purple or green colour cast, fantasy glow, star-shaped lens flares, a cartoon or
  game-art look, a watermark.
- **If it is missing:** the title card is a dark card with the title over the code-made snow, and the arrival film
  (which needs this as its first frame) is not made.

### 1b. `img/ending-card.png` · priority HIGH

- **Used in:** the ending card, behind the five lines of text (the card is the last step of the finale in the 后堂). It
  is also the first frame of the ending film (3b) and that film's still on the low tier.
- **Size and format:** 2400×1200 (2:1), PNG. Painterly, not photographic, like Floor 4's ending cards.
- **Framing:** from just inside the dark doorway of the back hall. Felix is small in the lower left, seen from behind,
  standing in the open door. The line of lanterns crosses the snow from the door to the upper right, getting smaller,
  to a tiny lit railway halt on the far horizon. **Keep the lower third quiet** (dark snow and shadow): the card's
  text sits there.
- **Prompt:**
  > *Painterly illustration, muted gouache on paper, soft edges and visible brush texture. Night, light snow. Seen from
  > just inside the dark doorway of a grey-brick manor's back hall: in the lower left, small and seen from behind, a
  > thin boy of eleven stands in the open door looking out (FELIX: flat wool cap, knee-length dark grey wool overcoat, long
  > red and cream knitted scarf, short trousers with long socks, a small leather satchel). Beyond the door a wide
  > snow-covered yard and the frozen river bank. A long line of red paper lanterns, each carried at hand height by a tiny
  > dark figure too small and too dark for any face, winds away across the snow, growing smaller, towards a tiny lit
  > railway halt on the far horizon under a blue-black sky. Lantern vermilion and candle amber against snow blue and ink
  > black, a faint warm light spilling from the hall onto the threshold. The lower third is quiet dark snow and shadow,
  > left empty. Calm, sad and hopeful: nobody was forgotten. No text.*
- **提示词:**
  > *水粉质感的绘本插画，色彩克制，笔触可见，边缘柔和。夜，小雪。从一座灰砖老宅后堂敞开的黑色门洞里向外望：左下角，一个十一岁的瘦男孩
  > 背对着画面，小小的身影站在门口望向外面（FELIX：平顶毛呢帽，及膝深灰色毛呢大衣，红白相间的长围巾，短裤配及膝长袜，斜挎小皮包）。
  > 门外是一片积雪的院子和结冰的河岸。一长串红纸灯笼，由小得看不清脸的深色人影提在手边的高度，蜿蜒穿过雪地，越来越小，通向地平线
  > 上一个亮着灯的小火车站，天空蓝黑。灯笼的朱红与烛光琥珀对着雪的蓝与墨黑，门里透出一点暖光落在门槛上。下三分之一是安静的暗雪与
  > 阴影，留空。平静，悲伤，带着希望：没有人被忘记。画面中没有文字。*
- **Avoid:** text, a visible face on the boy, a photographic look, neon, glowing magic, ghosts, skeletons, bodies, blood,
  fire, war, flags, modern buildings, a watermark.
- **If it is missing:** the card is the dark card with its text over a code-drawn lantern line; the ending film is not
  made.

### 1c. `img/paper-letter.png` · priority LOW (optional)

- **Used in:** the finale's close-up of the father's last letter. The brush lines are drawn in code on top of it. The
  Blender kit already paints its own paper; make this only if that looks flat up close.
- **Size and format:** 1536×2048 (3:4, portrait), PNG, flat top-down, even light, no shadow, no table.
- **Prompt:**
  > *Flat texture of a sheet of old handmade bamboo paper (竹纸): pale warm buff with fine visible fibres, a few faint
  > brown foxing spots, edges naturally darker, folded in three so there are two faint horizontal crease lines at one
  > third and two thirds, a little wear where creases cross. Completely blank: no writing, no ruled lines, no stamps.*
- **提示词:** *平铺俯拍的旧手工竹纸贴图：淡暖黄色，可见细纤维，几处很淡的褐色霉斑，边缘自然变深，按三折折叠，在三分之一和三分之二
  处各有一道淡淡的折痕，折痕交叉处略有磨损。完全空白：没有字，没有格线，没有印章。均匀光线，无阴影，不要桌面。*
- **Avoid:** any writing or fake characters, ruled lines, stamps, a table or hands in the picture, strong shadows.
- **If it is missing:** the Blender kit's procedural paper is used.

### 1d. `img/lidan-cover.png` · priority LOW (optional)

- **Used in:** room 5: the red cover of the 礼单 (the wedding gift list) on the table by the stage. 「礼单」 and the
  pasted clue slip inside are drawn in code.
- **Size and format:** 1024×1536 (2:3, portrait), PNG, flat top-down.
- **Prompt:**
  > *Flat texture of the cover of an old Chinese wedding gift list (礼单): a folded booklet cover of deep vermilion paper
  > with a fine gold-fleck finish, worn paler at the corners and along the fold, one thin gold border line near the edge,
  > a narrow blank label area in the upper third left plain red, a stitched thread binding along the right edge. No
  > characters, no symbols, no dragons.*
- **提示词:** *平铺俯拍的旧婚礼礼单封面贴图：深朱红色纸面，带细细的洒金效果，边角和折痕处磨浅，靠近边缘有一道细金线，上三分之一处有一块
  空白的窄长标签区（与封面同为红色，不画任何字），右侧是线装的缝线边。没有文字，没有符号，没有龙，没有囍字。*
- **Avoid:** any characters or symbol-like marks (囍, 福), dragons, a glossy plastic look, shadows.
- **If it is missing:** the Blender kit's red cover is used.

### 1e. `img/zupu-page.png` · priority LOW (optional)

- **Used in:** room 3: the open 族谱 on the table before the tablets. The names and the generation rows are written in
  code. The long 世系图 scroll on the wall is drawn in code too, so it is not requested.
- **Size and format:** 1536×2048 (3:4, portrait), PNG, one page, flat top-down. I put two pages side by side.
- **Prompt:**
  > *Flat texture of one page of an old Chinese clan genealogy book (族谱), woodblock printed: a thin black double-line
  > border all round, evenly spaced vertical column lines, a small fishtail mark at the centre fold, yellowed paper with
  > visible fibres and foxing, thread-sewn needle holes along the right edge. Every column completely empty: no
  > characters, no stamps, no notes.*
- **提示词:** *平铺俯拍的旧族谱单页贴图，木刻印刷：四周细黑双线边框，等距的竖向行线，版心折缝处有一个小小的鱼尾标记，纸张泛黄，可见纤维
  和霉斑，右侧有线装的针眼。所有行格完全空白：没有字，没有印章，没有批注。*
- **Avoid:** characters or fake text of any kind, seals, handwriting, a book spine or table around the page.
- **If it is missing:** the Blender kit's ruled paper is used.

The pawn ticket (当票) is not requested: no room uses it, and the research could not confirm a real form online.

---

## 2. 3D models (GLB) · 4 HIGH, 1 LOW, 1 OPTIONAL

Make the picture first, then feed it with the spec to an image-to-3D tool, as on Floor 4. Add this to the end of every
picture prompt:

> *single object, centred, full object visible with margin, neutral light grey seamless background, soft even studio
> light, no cast shadows, no text, no watermark, sharp focus, realistic PBR materials, high detail*

- **One object per picture.** No scenery, no props that are not part of the model. For every figure use a **front
  view**; for the clock and the box a three-quarter front view.
- **Hands, numerals, rings and text are not generated.** AI 3D tools turn them into mush, and they have to move or read
  cleanly, so I build them myself in Blender (each model says which). If the tool draws some anyway, send the model: I
  paint or cut them out.
- **Format:** `.glb` with PBR textures embedded (base colour, and normal and roughness/metal where the tool offers them),
  textures 2048 px or larger. Send the highest-detail version; do not decimate. I reduce it myself.
- **Scale and orientation:** each model gives its real size. I set the size on my side: standing on y = 0, origin at the
  middle of the base, the front facing **+Z** (as Floor 4's models).
- **No rig and no animation** for any of these. The scene moves them whole, or I add the moving parts.
- **Low tier:** every model has a stand-in built in code or Blender that is used when the file is missing or fails to
  load. On the low tier the six paper figures use the stand-in as well (six models at once); the others load the same
  file.

### 2a. `3d/father.glb`: 孟怀远, a silhouette with a lantern · priority HIGH

- **Used in:** the ending. **The rooms spec does not place him yet, so this is my proposal:** he stands at the far end
  of the line of lanterns, backlit by his own lantern, never closer than about 25 m. The model must hold up as a black
  cut-out at 25 to 40 m, and lit from the front up to about 5 m. He is never seen up close and never moves except to
  sway. If the finale ends up placing him differently, the model does not change.
- **Picture prompt** (with the rules above, front view):
  > *Full-body character reference of THE FATHER (paste the block above), standing straight and facing the camera in a
  > calm, still pose: feet a little apart, left arm hanging relaxed, right forearm raised forward from the elbow with the
  > empty hand loosely curled at hip height, as if holding the pole of a lantern (no lantern, no pole, nothing in the
  > hand). Dignified, plain, tired. The face in soft shadow under the cap, expression neutral. Matt dark indigo-grey
  > quilted cotton, slightly worn at the cuffs and hem.*
- **提示词:**
  > *孟怀远（父亲）的全身角色设定图，正面站立，神情平静：双脚略分开，左臂自然下垂，右前臂从肘部向前抬起，空着的手半握在腰侧，像提着灯笼
  > 杆的姿势（但手里不要灯笼、不要杆子，什么都不拿）。四十岁左右的河南男人，高个子，略驼背。深靛灰色的夹棉长袍（棉袍），高立领，
  > 右衽布扣，外罩一件短棉马褂，袍摆长及脚踝，脚穿厚底黑布鞋；头戴深色棉帽，小圆顶，护耳向上折起。不戴首饰，不带武器，没有辫子。脸藏在
  > 帽檐的阴影里，表情平静。哑光深靛灰棉布，袖口和下摆略有磨损。*
- **Send:** the highest-detail `father.glb` and `father.png`.
- **Real size and orientation:** 1.70 m to the top of the cap. Feet on y = 0, origin between the feet, facing +Z.
- **After my prep:** at most 12,000 triangles, one 1024 px colour texture (no normal map: he is seen small and backlit).
- **Parts I add:** the lantern, from the Blender kit (red silk with 孟, emissive, with the flicker marker), hung from his
  right hand.
- **Avoid:** glasses, a beard, a queue, a lantern or pole in the hand, a visible detailed face, a modern coat, a fur
  collar, a halo or glow, a ghostly look.
- **If it is missing:** a code-made silhouette (a cone gown, a round head, a cap) with the Blender lantern.

### 2b. `3d/paper-servant.glb` and `3d/paper-maid.glb`: the paper figures · priority HIGH

- **Used in:** room 5 (戏台院). Six figures stand in a row beside the stage (`paper.f1` to `paper.f6`): I use these two
  models, cloned with small changes of size, turn and tint. In the room's one real scare they stand one row nearer each
  time the lanterns go out, then are back in place when the light returns. They have to read as blank-eyed even in
  near-dark.
- **Picture prompt, the servant** (with the rules above, front view):
  > *A PAPER FIGURE (paste the block above): a male household servant in a knee-length long robe (长袍) with a short
  > waistcoat and a small round cap, standing straight and facing the camera, on a small flat square paper-covered
  > stand. Robe in faded indigo-grey paper with ochre trim, cap ink black, waistcoat faded vermilion with a thin gold
  > paper edge. Matt paper, paste seams and creases visible. Not finished: the left sleeve and one shoe still bare
  > bamboo and plain paper.*
- **Picture prompt, the maid** (the same, with):
  > *A PAPER FIGURE (paste the block above): a young maid (丫鬟) with her hair in two buns, in a long wide-sleeved jacket and
  > a long skirt, standing straight and facing the camera, on a small flat square paper-covered stand. Jacket in faded
  > vermilion with an ochre collar, skirt ash grey with a painted hem band, a thin gold paper edge. Matt paper, paste
  > seams and creases visible. Not finished: the right sleeve and one shoe still bare bamboo and plain paper.*
- **提示词（男仆）:** *一个传统手工纸扎的男仆人偶，全身，正面站立：竹篾骨架外糊彩纸；身穿及膝的长袍和短马甲，头戴小圆帽，双手笼在宽大的
  袖子里在腹前合拢，站在一个方形的小纸底座上。长袍是褪色的靛灰色纸，镶赭黄边；帽子墨黑；马甲是褪色的朱红，贴金纸细边。纸脸是素净的浅色
  纸，只画了眉毛和一张小小的闭着的嘴，眼睛完全留白：光滑的白纸，没有眼睛的形状，没有眼珠，没有眼窝。哑光纸面，能看到糨糊接缝和折痕。
  还没做完：左边一只袖子和一只鞋还是裸露的竹篾和白纸。*
- **提示词（丫鬟）:** *一个传统手工纸扎的丫鬟人偶，全身，正面站立：竹篾骨架外糊彩纸；梳双丫髻，身穿宽袖长袄和长裙，双手笼在袖子里在腹前合拢，
  站在一个方形的小纸底座上。长袄是褪色的朱红，领口赭黄；长裙灰色，下摆有手绘边饰；贴金纸细边。纸脸是素净的浅色纸，只画了眉毛和一张小小
  的闭着的嘴，眼睛完全留白：光滑的白纸，没有眼睛的形状，没有眼珠，没有眼窝。哑光纸面，能看到糨糊接缝和折痕。还没做完：右边一只袖子和一
  只鞋还是裸露的竹篾和白纸。*
- **Send:** each model's `.glb` and its `.png`.
- **Real size and orientation:** servant 1.55 m, maid 1.45 m, including the stand (about 25 cm square, 3 cm high). Base on
  y = 0, origin at the middle of the stand, facing +Z.
- **After my prep:** at most 8,000 triangles each, one 1024 px colour texture (matt paper: no normal map).
- **Avoid:** eyes of any kind (shapes, pupils, black dots, sockets), a smile, teeth, hands, glossy plastic or porcelain,
  bright saturated colours, writing or talismans on the paper, blood or tears, a coffin or funeral setting.
- **If I find eyes in the model:** I paint them out in the texture. That is a fix on my side, not a reason to remake it.
- **If it is missing:** a Blender-made robed shape with a blank round head and a stand, in the same colours.

### 2c. `3d/paper-boy.glb`: a third paper figure · priority LOW (optional)

Only if the row of six looks like two models repeated. Same rules as 2b.

- **Picture prompt:**
  > *A PAPER FIGURE (paste the block above): a child attendant (童子) about the height of a ten-year-old, a round head
  > with one small topknot tied with red paper, a short jacket and wide trousers, standing straight and facing the camera
  > on a small flat square paper-covered stand. Jacket faded ochre, trousers indigo-grey, a red paper sash. Matt paper,
  > paste seams visible. Not finished: one trouser leg still bare bamboo.*
- **提示词:** *一个传统手工纸扎的童子人偶，全身，正面站立：竹篾骨架外糊彩纸；圆脑袋，头顶扎一个用红纸系的小髻，身穿短袄和宽裤，双手笼在袖
  子里在腹前合拢，站在方形的小纸底座上。短袄褪色赭黄，裤子靛灰，腰系红纸带。纸脸素净，只画眉毛和一张小小的闭着的嘴，眼睛完全留白，没有眼
  睛的形状，没有眼珠。哑光纸面，糨糊接缝可见。还没做完：一条裤腿还是裸露的竹篾。*
- **Real size and orientation:** 1.10 m including the stand; base on y = 0, origin at the middle of the stand, facing +Z.
- **After my prep:** at most 6,000 triangles, one 1024 px colour texture.
- **If it is missing:** the row uses the servant and the maid only.

### 2d. `3d/mantel-clock.glb`: the clockmaker's mantel clock · priority HIGH

The story's object: 舅舅 (Clara's brother, the clockmaker) sent it as a wedding gift in 1924. 送钟 sounds like 送终, so the
family hid it; it stopped at 23:59.

- **Used in:** room 5: it stands alone on the empty stage when the curtain draws back, its hands at 23:59 (`prop.clock`,
  hands as the children `hand.hour` and `hand.min`). In the finale Felix holds up its back plate. The clock is also
  heard ticking once, backwards, in the 后堂 (sound only).
- **Picture prompt** (with the rules above, three-quarter front view, slightly from above):
  > *A 1920s European mantel clock, hand-built by a master clockmaker: a case of dark walnut with a gently arched top and
  > a rectangular base, a polished brass bezel around a round cream-white enamel dial that is completely blank (no
  > numerals, no marks, no hands), a small brass carrying handle on top, four brass bun feet, thin brass inlay lines
  > along the case, a warm hand-rubbed finish with small scratches. Simple, solid, honest craftsmanship, not ornate.*
- **提示词:**
  > *一座1920年代的欧洲壁炉座钟，由一位钟表大师亲手制作：深色胡桃木外壳，顶部是微微的弧形，底座是长方形；圆形奶白色珐琅钟面外围是抛光的
  > 黄铜钟圈，钟面完全空白（没有数字，没有刻度，没有指针）；顶部一个小黄铜提手；四个黄铜圆球脚；外壳上有细细的黄铜镶线；手工擦拭的温润漆面，
  > 带细小划痕。朴素、扎实的手工，不要华丽。*
- **Send:** the highest-detail `mantel-clock.glb` and `mantel-clock.png`.
- **Real size and orientation:** 0.38 m tall (feet to the top of the handle), 0.30 m wide, 0.15 m deep. Standing on y = 0,
  origin at the middle of the base, the dial facing +Z. If the stage makes it read too small, the scene scales it up; the
  model does not change.
- **After my prep:** at most 15,000 triangles; 2048 px colour, plus normal and roughness/metal (the brass catches the
  lantern light).
- **Parts I add:** the Roman numerals (real glyphs on the dial), the hour and minute hands as separate objects pivoting
  at the centre, a glass crystal, and the loose back plate (brass, worn, with an engraving the game shows unreadable:
  the address comes in Floor 6).
- **Avoid:** numerals, hands or a brand name on the dial, a cuckoo or a carved bird, a pendulum or glass dome, a modern
  quartz look, plastic, chrome.
- **If I find numerals or hands in the model:** I paint over the dial and cut the hands off.
- **If it is missing:** the Blender kit's simple mantel clock (box, bezel, dial, hands).

### 2e. `3d/strongbox.glb`: the strongbox · priority OPTIONAL

Make it only if the box I build in Blender looks too plain. The five-ring 字码锁 is **not** generated: its rings must turn
and carry real characters, so I build them procedurally and mount them on this body.

- **Used in:** room 2 (on the floor, locked, as dressing) and the 后堂 (the meta-puzzle's box; its lid opens in the
  finale: `box.lid`).
- **Picture prompt** (with the rules above, three-quarter front view):
  > *A heavy 1930s Chinese iron-bound strongbox: a camphor-wood chest covered in black lacquer worn brown at the edges,
  > reinforced with flat dark iron straps and rivets, brass corner plates, two iron side handles, a plain flat brass hasp
  > plate in the centre of the front with an empty rectangular recess (no lock rings, no keyhole, no writing), a flat
  > lid that overhangs slightly with a clear seam all round, scuffed and dusty. Closed.*
- **提示词:** *一只1930年代中国的铁箍保险箱（包铁的樟木箱）：黑漆在边缘磨成棕色，扁平的深色铁条箍和铆钉，黄铜包角，两侧各有一个铁提手；
  正面中央有一块平整的黄铜锁扣板，上面是一个空的长方形凹槽（没有锁环，没有锁孔，没有字）；扁平的箱盖略微悬出，四周有清晰的接缝；陈旧，落灰，
  有几处磨痕；闭合。*
- **Real size and orientation:** 0.60 m wide, 0.40 m deep, 0.40 m high. On y = 0, origin at the middle of the base, the
  front (with the plate) facing +Z. The lid seam must be clear, so I can cut the lid off as its own object, hinged on the
  back edge.
- **After my prep:** at most 12,000 triangles; 1024 px colour and normal.
- **Avoid:** lock rings, a keyhole, a modern safe dial, a bank-vault look, writing, a red paint job.
- **If it is missing:** the Blender-built box.

---

## 3. Videos (any image-to-video tool) · 2 MEDIUM

Optional, but they make the floor feel like a film. Both start from a picture of section 1, so the film matches the
game.

- **Format:** the largest the tool gives (1920×1080 if offered; 1280×720 is enough, because the game plays 1280×720),
  24 fps, MP4 (H.264), no sound needed (I add a sound bed, section 6).
- **Camera:** locked or the barest slow push. No cuts, no shaking, no fast moves.
- **No faces, ever close up:** both films have no readable face at all. Start pictures contain none, which also keeps
  tools that refuse real faces happy.
- **How they play:** muted, with their sound bed under them, skippable by a click, a key or Esc, and ended at once if
  code starts running. They never play on the low tier (`stage.lowQuality`): the still shows instead.
- Tools that use "@Image1 as the first frame" syntax (Seedance and the like): start the prompt with *Use @Image1 as the
  first frame.* Other tools: attach the picture as the start image.

### 3a. `video/arrival.mp4` · 8 s · priority MEDIUM

- **Used in:** after the title card and before room 1: the train pulls into the halt. After it the scene shows the
  river gate.
- **Start image:** `img/title-arrival.png`.
- **Prompt:**
  > *Use the start image as the first frame. A slow, quiet establishing shot, night, heavy snowfall, a tiny 1930s railway
  > halt in the Henan loess country. The camera is locked off at the platform edge, then pushes in extremely slowly (a few
  > percent over the whole clip).
  > 0 to 2 s: snow falls steadily; the five red lanterns on their poles flicker softly; far down the straight track the
  > small headlamp grows slightly and its thin plume of steam drifts sideways.
  > 2 to 6 s: a dark-green passenger train with softly lit, curtained windows comes along the track towards the camera
  > and rolls slowly alongside the platform, steam low along the platform and over the snow, lantern light sliding over
  > the wet rails and the carriage sides. No figures or faces at the windows.
  > 6 to 8 s: the train slows to a gentle stop, the steam thins and drifts, the doors stay closed, snow keeps falling on
  > the empty platform. Hold.
  > Style: cinematic photographic realism, 35 mm film grain, cold blue-black night with warm lantern red and amber only,
  > quiet, patient, faintly eerie. 24 fps, 8 seconds.*
- **提示词:**
  > *以起始图为第一帧。缓慢、安静的建立镜头，夜，大雪，1930年代河南黄土地带的一个小火车站台。镜头固定在站台边缘，全程只极缓慢地推近一点点。
  > 0到2秒：雪不停地落，杆子上的五盏红灯笼轻轻摇曳；远处笔直铁轨尽头的小车头灯略微变大，淡淡的蒸汽向一侧飘散。
  > 2到6秒：一列深绿色的客车沿铁轨驶向镜头，车窗里透着柔和的灯光，窗帘拉着，缓缓滑行到站台旁，蒸汽低低地贴着站台和雪地涌动，灯笼的光
  > 滑过湿漉漉的铁轨和车厢侧面。车窗里没有人影，没有脸。
  > 6到8秒：列车缓缓停稳，蒸汽变淡飘散，车门保持关闭，雪继续落在空无一人的站台上。定格。
  > 风格：电影感写实，35毫米胶片颗粒，冷色的蓝黑夜晚，只有灯笼红和琥珀色的暖光，安静，从容，隐约不安。24帧，8秒。*
- **Avoid:** people, faces, silhouettes in the windows, text, cuts, camera shake, fast motion, lens flares, sparks or fire,
  a high-speed or electric train, a horn-blowing close-up, cartoon look.
- **Fallback still:** `img/title-arrival.png` stays up with the sound bed `film-arrival.mp3` under it, then the room
  fades up. Without the file the same happens.

### 3b. `video/ending-lanterns.mp4` · 10 s · priority MEDIUM

- **Used in:** the finale, when the back door opens onto the river side: the line of lanterns goes out into the snow
  towards the station, and the family is still waiting at the other end. It fades to the ending card.
- **Start image:** `img/ending-card.png`. The film does not end on the card: it ends almost dark, and the card then
  fades up.
- **Prompt:**
  > *Use the start image as the first frame and keep its gouache painting look. The camera is locked behind the boy in
  > the open doorway, with the barest slow push-in.
  > 0 to 2 s: snow drifts down, the lantern flames flicker gently, the boy stands still.
  > 2 to 8 s: the long line of red lanterns glides slowly away across the snow, one after another, towards the tiny lit
  > station on the horizon. The nearest lanterns pass the doorway and dwindle into the dark, the line growing longer and
  > thinner. The boy does not move or turn.
  > 8 to 10 s: only a faint thread of red points and the station light remain, snow keeps falling, the picture settles
  > towards darkness.
  > Style: a moving gouache painting, soft edges, muted palette, calm, sad and hopeful. 24 fps, 10 seconds.*
- **提示词:**
  > *以起始图为第一帧，保持水粉画的质感。镜头固定在门口男孩的身后，全程只有极缓慢的推近。
  > 0到2秒：雪缓缓飘落，灯笼的火苗轻轻摇动，男孩静静站着。
  > 2到8秒：长长的一串红灯笼缓缓地滑向远方，一盏接一盏，穿过雪地，朝地平线上亮着灯的小车站而去。最近的几盏灯笼从门口经过，渐渐消失在
  > 黑暗里，队伍变得越来越长、越来越细。男孩不动，也不回头。
  > 8到10秒：只剩一条细细的红点和车站的灯光，雪继续落，画面慢慢沉向黑暗。
  > 风格：会动的水粉画，边缘柔和，色彩克制，平静，悲伤，带着希望。24帧，10秒。*
- **Avoid:** faces, the boy turning round, fast or sudden movement, cuts, text, fire effects, sky lanterns rising, ghosts,
  glowing magic, camera shake, a change of painting style into photographic or 3D.
- **Fallback still:** `img/ending-card.png`. On the low tier, or without the file, the 3D finale runs as designed and the
  card shows at the end as usual.

---

## 4. Voice (ElevenLabs text to speech) · 5 HIGH, 1 LOW · 6 files

Mandarin, dry, with no music and no echo: I add distance and room in code. Floor 4's lessons apply. Read Mandarin with
`eleven_v3` and the language set to Chinese. Felix has no lines. There is no bare name to cut out of a sentence on this
floor, but the polyphones below need your ear.

**Settings for every voice file:**
- Model `eleven_v3` (it read Mandarin well on Floor 4). Also try `eleven_v4` for one take of each father line: it is
  ElevenLabs' recommended model and costs the same per character. Keep the better one.
- Language: Chinese (`zh`) if the screen has a language box.
- Stability: Natural (0.5). Creative sounds more alive but misreads more. Similarity 0.75. Style 0. Speed 0.9 if there
  is a slider. Speaker boost is not offered on v3.
- Download MP3 44.1 kHz 128 kb/s.
- Words in [square brackets] are directions, not spoken, and they count as characters.

**Voices:** premade voices only, unless your plan offers Voice Design.
- *Father:* paste the first father line into three premade male voices (try ones the list calls warm, mature or
  comforting, for example Bill, George or Brian) for about 100 credits, and keep the one with the best Mandarin. With Voice
  Design use: *A Chinese man of about 40 from Henan: warm, low and tired, standard Mandarin (普通话) with a plain northern
  warmth, speaking slowly and quietly as if writing a letter late at night. Steady, kind, no drama, no crying.*
- *Watchman:* a different, rougher voice from the father, so the two never blur. A gravelly older premade voice, or with
  Voice Design: *An old night watchman in northern China calling across a courtyard: a rough, worn, carrying male voice,
  standard Mandarin with a northern accent, long drawn-out vowels, tired and patient, never shouting.*

**Listen before you keep a take:**
- 「得回到那里去」 (father, line 2): 得 must be **děi** ("must"), not dé. If three takes in a row say dé, change 得 to 须 in
  the text, and tell me: the letter on screen then says 须 too, so voice and page agree.
- 「一更天了」: 更 must be **gēng** (a watch of the night), not gèng ("more"). If the hour word keeps coming out wrong,
  record the call once without it (`[calling out, far away] 天干物燥，小心火烛！`) and tell me: the knock groups already
  tell the hour.
- 「舅舅」 jiùjiu (the second one light), 「都」 dōu, 「钟」 zhōng.
- The father sounds warm and tired, never creepy: no whisper effect, no echo, no crying. The watchman carries but never
  shouts.

| File | Text to paste (tag included) | Chars × takes | Credits | Plays | If missing |
|---|---|---|---|---|---|
| `voice-father-1.mp3` | `[tired, gentle] 钟停了，车没来。我们都在站台上等你。` | 34 × 3 | 102 | finale: the first line of the father's last letter, read as the brush writes it | the letter's text only |
| `voice-father-2.mp3` | `[tired, gentle] 这口钟是你舅舅在他的第一间工坊做的。要让时间再走起来，得回到那里去。` | 50 × 3 | 150 | finale: the second line | the letter's text only |
| `voice-watchman-1.mp3` | `[calling out, far away] 一更天了——天干物燥，小心火烛！` | 40 × 3 | 120 | far away, now and then, in every room (never while code runs or the student types): the first watch, in rooms 1 and 2 | the knocks alone, with the subtitle 更夫：天干物燥，小心火烛 |
| `voice-watchman-2.mp3` | `[calling out, far away] 二更天了——天干物燥，小心火烛！` | 40 × 3 | 120 | the second watch: rooms 3 and 4 | as above |
| `voice-watchman-3.mp3` | `[calling out, far away] 三更天了——天干物燥，小心火烛！` | 40 × 3 | 120 | the third watch: room 5 and the 后堂 | as above |
| `voice-clock-line.mp3` (LOW, optional) | `[softly] 送钟……送终。舅舅是外国人，他不知道。` | 28 × 2 | 56 | room 5, as the clock appears on the stage, a quiet narrator, not a character; use a quiet adult female premade voice, for example Matilda as on Floor 4's announcer | the subtitle only |

Voice test (not a file): the first father line in three voices, 3 × 34 = **102** credits.

The letter's third line, 「——父 怀远　冬至夜」, is the signature and is not voiced. The first draft of the concept says
「我们在站台上等你」; the room spec, which I follow, says 「我们都在站台上等你」.

Watchman files are dry. The game strings the knocks (section 5) in front of the call: its convention is as many knock
groups as the number of the watch, each group one slow knock and two quick. If you know the real pattern for 巩县 or
Henan, tell me: it is a change in code, not a new file.

Voice total: 714 credits for the five HIGH files and the test, 770 with the LOW line.

---

## 5. Sound effects (ElevenLabs sound effects) · 12 HIGH, 7 MEDIUM, 3 LOW · 22 files

Dry, realistic recordings, no music. Mono is fine.

**Settings for every file:** the default sound-effects model (API name `eleven_text_to_sound_v2`). **Set the duration by
hand** to the seconds in the table (Auto costs 200 credits per generation whatever the length). Prompt influence high
(about 0.6) for single sounds. Loop off. Download MP3 44.1 kHz 128 kb/s. Before you click Generate, read the cost on the
screen (section 8). If a click makes several variations and charges for all, tell me.

Credits are for one take, low to high (low = 12 credits a second, high = 40: section 8).

### HIGH (12 files, one take 402 to 1,340)

| File | Sec | Prompt | Avoid | Credits |
|---|---|---|---|---|
| `sfx-bangzi-a.mp3` | 2 | *A single hit on a hollow wooden clapper, like a big hard wood block struck with a wooden mallet: one dry, hollow "tok" with a short ring, in a silent snowy courtyard at night, a faint echo off distant brick walls. Close, dry, one hit only.* | more than one hit, drums, a metal ring, music, voices | 24 to 80 |
| `sfx-bangzi-b.mp3` | 2 | *The same single hit on a hollow wooden clapper, but slightly lower in pitch and a little softer, as if from a different stick, in a silent snowy courtyard at night. One hit only.* | the same | 24 to 80 |
| `sfx-lantern-light.mp3` | 1.5 | *A candle flame catching inside a paper lantern: a soft "whuff" as the wick lights, a faint crackle of warming paper, then a quiet steady flicker. Close, dry.* | a roaring fire, an explosion, a loud match strike, music, voices | 18 to 60 |
| `sfx-abacus-run.mp3` | 3 | *A wooden abacus in a quiet room: a clerk flicks beads quickly along the rods with a fast clatter of hard wooden beads, then the last few beads click into place one by one and it falls silent. Close, dry, small room.* | calculator beeps, coins, music, voices | 36 to 120 |
| `sfx-brush.mp3` | 3 | *A Chinese ink brush writing on thick paper: the soft dragging scratch of bristles in three or four firm, unhurried strokes, a tiny tap as the brush lifts. Very quiet room, very close, dry.* | a pen or pencil scratching, scribbling, music, voices | 36 to 120 |
| `sfx-bell-ting.mp3` | 3 | *One small brass servant's call bell struck once: a clear, bright "ting" with a long, thin, shimmering decay, in a cold stone courtyard with a slight echo.* | a church or temple bell, wind chimes, several rings, music, voices | 36 to 120 |
| `sfx-curtain.mp3` | 2.5 | *A thick padded cotton door curtain pushed aside and swinging back: a soft heavy cloth rustle, a faint wooden knock of its bottom batten against the door frame, then still.* | footsteps, a door slam, music, voices | 30 to 100 |
| `sfx-incense-light.mp3` | 3 | *The tip of a stick of incense catching from a flame in a quiet room: a tiny hiss, a faint crackle, then a very soft steady smoulder.* | a loud match strike, a fire roar, music, voices | 36 to 120 |
| `sfx-lock-click.mp3` | 1.5 | *A single brass ring of an old letter combination lock turned one notch: one crisp, small metallic click into a detent, with a faint ring of brass.* | several clicks, a key turning, electronic beeps, music, voices | 18 to 60 |
| `sfx-box-open.mp3` | 4 | *A heavy iron-bound strongbox being opened: a lock bolt slides back with a metallic clunk, a latch lifts, then the thick lid rises with a slow dry creak of hinges and settles against its stop with a soft thud. A small vaulted stone room, faint echo.* | a vault alarm, an electronic lock, music, voices | 48 to 160 |
| `sfx-letter.mp3` | 3 | *An old letter on thick paper unfolded slowly: the dry crackle of stiff folded paper opening, two or three creases giving way, then it lies flat with a soft pat. Close, quiet.* | plastic, tearing, crumpling, music, voices | 36 to 120 |
| `sfx-stage-curtain.mp3` | 5 | *A heavy cloth stage curtain drawn open along a rail by an unseen hand: rings rattling on a wooden pole, thick fabric sweeping aside, a low creak from old stage boards, then a slow settle. A big silent courtyard at night, snow, faint wind.* | an audience, applause, drums, music, voices | 60 to 200 |

### MEDIUM (7 files, one take 258 to 860)

| File | Sec | Prompt | Avoid | Credits |
|---|---|---|---|---|
| `sfx-knocker.mp3` | 3 | *A heavy iron ring door knocker on a black-lacquered wooden gate: two slow taps about a second apart, each a dull wooden thud with a small rattle of the ring, in a silent snowy courtyard at night.* | a door opening, footsteps, a bell, music, voices | 36 to 120 |
| `sfx-abacus-clicks.mp3` | 3 | *A wooden abacus in a silent room: six slow, separate clicks of hard wooden beads pushed one at a time in an uneven rhythm, as if someone is adding up quietly. Close, dry.* | a fast clatter, music, voices | 36 to 120 |
| `sfx-gong-far.mp3` | 5 | *A single stroke of a Chinese opera gong heard from far across snow-covered courtyards: a muffled low "dong" with a long wavering decay, a little wind, very distant.* | a close gong, a cymbal crash, drums, music, voices | 60 to 200 |
| `sfx-clock-tick.mp3` | 2.5 | *One heavy mechanical tick of an old European mantel clock, loud in a silent stone room, followed by a short soft ringing of the case.* | continuous ticking, chimes, an alarm, music, voices | 30 to 100 |
| `sfx-snow-steps.mp3` | 3 | *A small child's slow footsteps in deep dry snow at night: four soft crunches a few seconds apart, the last one stopping.* | adult boots, running, breathing, music, voices | 36 to 120 |
| `sfx-gate-creak.mp3` | 3 | *A heavy black-lacquered wooden double gate swinging slowly open on cold iron hinges: a long low groan, a short squeal, wood scraping on frozen ground, then it stops.* | a horror stinger, a slam, music, voices | 36 to 120 |
| `sfx-lock-spin.mp3` | 2 | *Five small brass rings on a letter lock spinning back quickly: a short whirring ratchet of many tiny clicks that slows and stops.* | an electric motor, beeps, music, voices | 24 to 80 |

### LOW (3 files, one take 96 to 320)

| File | Sec | Prompt | Avoid | Credits |
|---|---|---|---|---|
| `sfx-stamp.mp3` | 1.5 | *A carved wooden seal pressed onto paper and lifted: a small firm dull thump and a slight paper rustle. Close, dry.* | a rubber stamp, a metal clack, music, voices | 18 to 60 |
| `sfx-incense-burn.mp3` | 2.5 | *Three sticks of incense burning down very fast in a quiet room: a soft rising hiss and fine crackle that quickly dies to silence.* | a fire roar, an explosion, music, voices | 30 to 100 |
| `sfx-suona-far.mp3` | 4 | *A Chinese suona (reed horn) playing three or four slow held notes very far away across a snowy village at night, muffled by distance and wind. No known tune.* | a close suona, a recognisable melody, a wedding or funeral march, drums, voices | 48 to 160 |

### Where each sound plays, and what plays if it is missing

| File | Plays | If it is missing |
|---|---|---|
| `sfx-bangzi-a`, `-b` | the watchman's knocks: the game sequences single hits into the groups, choosing a or b and shifting the pitch a little; also one lone knock in room 5 before the far gong | the engine's `tick` |
| `sfx-lantern-light` | room 1: each lantern lights in turn along the path; run backwards-fast for room 5's lanterns going out | silence |
| `sfx-abacus-run` | room 2, right answer: the beads slide to the total | the engine's `tick` in a quick run |
| `sfx-brush` | room 2 (the total written), room 4 (each line of the register), the finale (the letter) | the code-made `brush()` |
| `sfx-bell-ting` | room 4: the bells stir, and ring one by one in the scare (pitch shifted per bell) | the code-made `ting(k)` |
| `sfx-curtain` | room 4: a door curtain sways as a servant "goes out" | silence |
| `sfx-incense-light` | room 3, right answer: one stick lights itself | the code-made `hiss()` |
| `sfx-lock-click` | the 后堂: each ring clicking into its character (five times, pitch varied) | the engine's `click` |
| `sfx-box-open` | the 后堂 finale: the box opens | the engine's `latch`, then `creak` |
| `sfx-letter` | the 后堂 finale: the letter unfolds | the engine's `page` |
| `sfx-stage-curtain` | room 5, right answer: the curtain draws back | the engine's `creak` |
| `sfx-knocker` | room 1 scare: the gate knocker taps twice (if the take has more or fewer taps, I cut it to two) | the engine's `thud` |
| `sfx-abacus-clicks` | room 2 scare: the beads click by themselves | the engine's `click` |
| `sfx-gong-far` | room 5: the opera gong far away | silence |
| `sfx-clock-tick` | the 后堂 scare: the stopped clock ticks once, played backwards | the engine's `tick` |
| `sfx-snow-steps` | room 1 scare: small steps stop at your feet | the engine's `step1` to `step3`, softly |
| `sfx-gate-creak` | room 1: the river gate swings; the finale: the back door swings | the engine's `creak` and `doorOpen` |
| `sfx-lock-spin` | the 后堂: wrong rings spin back | the engine's `tick` in a quick run |
| `sfx-stamp` | room 2: the red stamp 孟记 | the engine's `thud`, soft |
| `sfx-incense-burn` | room 3 scare: the incense burns down in one breath | the code-made `hiss()` |
| `sfx-suona-far` | room 5 scare: a few notes far away, with the gong | silence |

---

## 6. Ambience loops and film beds (ElevenLabs sound effects) · 3 HIGH, 2 MEDIUM, 1 LOW · 6 files

**Settings:** the same model, duration by hand. Loops are 12 s: I crossfade the last 2 s into the first 2 s, so 10 s
survive. Turn Loop on if the screen has it. Prompt influence about 0.4. **A loop is texture only:** nothing that would be
recognised when it repeats (no single creak, gust or bird standing out), because the room stays up for many minutes and
the game plays one-shots on top at random times. Film beds are exactly the length of their film.

| File | Sec | Prompt | Avoid | Credits (one take) |
|---|---|---|---|---|
| `amb-courtyard.mp3` HIGH | 12 | *Seamless ambience loop: a snowy walled courtyard at night in northern China: steady, even low wind over tiled roofs, fine snow hissing softly, a faint hollow breath between buildings. Steady texture only: no single sound that stands out.* | creaks, voices, music, animals, thunder | 144 to 480 |
| `amb-cave.mp3` HIGH | 12 | *Seamless room tone: inside a brick-vaulted cave dwelling (窑洞) in winter: muffled, close, deep quiet with a faint low hum of still air and the wind far away at the door. Steady texture only: no single sound that stands out.* | a fire crackle, voices, music, drips | 144 to 480 |
| `amb-ancestral.mp3` HIGH | 12 | *Seamless room tone: a large cold ancestral hall at night: a faint draught through lattice windows, a thin high ring of silence, a very soft fine crackle of burning incense. Steady texture only: no single sound that stands out.* | chanting, voices, music, a loud pop or creak | 144 to 480 |
| `amb-stage.mp3` MEDIUM | 12 | *Seamless ambience loop: a wide open courtyard in front of a stage under falling snow at night: wide soft wind, snow hiss, the low flutter of loose cloth far away. Steady texture only: no single sound that stands out.* | voices, applause, music, a gust that stands out | 144 to 480 |
| `film-arrival.mp3` MEDIUM | 8 | *A slow heavy train arriving at a tiny snowy halt at night: a low soft rumble, wheels slowing over rail joints, one long gentle squeal of brakes, a long exhale of steam, then only wind and falling snow.* | a horn blast, voices, music | 96 to 320 |
| `film-ending.mp3` LOW | 10 | *Snow night outside a manor's back door: steady wind, the soft flutter of paper lanterns, a faint far-off bell, then the wind thinning to near silence.* | voices, music, a loud bell | 120 to 400 |

| File | Plays | If it is missing |
|---|---|---|
| `amb-courtyard` | room 1 (the river gate) and the outdoor part of the finale | the engine's code-made `wind` ambience |
| `amb-cave` | rooms 2 and 4 and the 后堂 (the rooms indoors, apart from the hall) | the engine's `wind`, low |
| `amb-ancestral` | room 3 | the engine's `wind`, low |
| `amb-stage` | room 5 | `amb-courtyard` |
| `film-arrival` | under the arrival film (3a) and under its still on the low tier | silence |
| `film-ending` | under the ending film (3b); the finale's music plays on top | silence |

---

## 7. Music (ElevenLabs music) · 2 HIGH · 2 files

Quiet, sparse, tender: a 古筝 with a faint 二胡, much emptier than usual game music. It should sound good to a
19-year-old listener: not a horror cliché, not a tourist-brochure folk tune, no synths.

**Settings:** the newest Eleven Music model your screen offers; instrumental only (no vocals); the length in the table.
Download MP3 44.1 kHz 128 kb/s.

| File | Sec | Prompt | Avoid | Credits (one take) |
|---|---|---|---|---|
| `music-rooms.mp3` | 60 | *Very sparse, slow instrumental for a snowed-in old family house at night in northern China in the 1930s: a solo guzheng plucking single notes in C major pentatonic with long silences between them, a faint low erhu note that enters and fades, a little room reverb. Tender and sad, never scary. 60 bpm. No drums, no vocals, no synths or pads, and no melody you could hum.* | drums, vocals, a synthesiser, synthwave or neon, horror stingers, a known folk tune, a wedding or funeral march, **a rising C-E-G-A figure** (that is Clara's song, kept for the ending) | 270 to 900 |
| `music-finale.mp3` | 30 | *A short, tender ending cue in C major pentatonic at 60 bpm: very soft and warm, a quiet erhu line and a few plucked guzheng notes over a faint low string bed, slowly opening up as if a door has opened onto the snow. Keep seconds 10 to 20 spacious and plain, with no melody, so a simple eight-note piano phrase can be played over them. It resolves on a calm C major chord that rings out and ends cleanly. Sad and hopeful: nobody was forgotten. No drums, no vocals, no synths.* | drums, vocals, a synthesiser, a big cinematic swell, horror stingers, a known tune | 135 to 450 |

- **`music-rooms.mp3`** plays quietly under every room, and under the title card as its menu bed, and ducks while a
  voice line plays. It loops: I find the loop point in one of its silences. If credits are short, ask for 40 s instead
  of 60 (a third less). Without it the floor has the ambience and no music.
- **`music-finale.mp3`** plays in the finale under the letter, the open door and the lantern line, and ends with a clear
  ending as the card appears.
- **Clara's song returns here, played by the game, not by the model.** The phrase is eight notes, C E G A G E D C
  (`SONG = [1,3,5,6,5,3,2,1]` in `src/levels/floor3/music.js`), played in the finale's open middle with Floor 3's
  piano and music-box samples (CC0, already in `src/sounds3`). A music model cannot be trusted to play an exact melody,
  and this way the notes are right. If your cue is in another key than C, send it anyway: I measure the key and
  transpose the eight notes.
- **If the middle of the cue is not empty,** send it anyway: I lower the bed under the phrase. If it is, tell me where.
- **If it is missing:** the finale plays Clara's eight notes alone, over the wind.

---

## 8. ElevenLabs credits: what this should cost

You have about 8,300 credits (2026-12-10).

**How ElevenLabs prices things** (its public pricing page, https://elevenlabs.io/pricing, read 2026-12-10):
- **Voice:** 1 credit per character, every character, with tags, spaces and punctuation. Exact, so the voice numbers
  have no range.
- **Sound effects:** 40 credits per second when you set the duration by hand (the website), or 200 credits per
  generation when you leave it on Auto. Every sound here is short, so duration by hand is cheaper: a 3 s sound is 120.
  The API's list price is lower ($0.12 a minute); the help pages no longer give a credit figure for it.
- **Music:** about 900 credits a minute on the website (15 a second). The API list price is $0.15 a minute.
- The screen shows the cost of a generation before you click Generate (hover over your remaining credits if it is not
  next to the button).

**Why every number is a range.** Floor 4's whole audio set (5 announcer lines, 35 station names, 9 sound effects, 2 ambience
loops, 2 music cues) took about 1,650 credits, through another account's API key. The website prices above add up to about
5,500 for that same set by my count, so it cost about 30% of the website price. I do not know which of the two your
account will show.
"Low" in the tables below is 30% of the website price (effects, loops, film beds, music: 12 credits a second for effects,
4.5 for music); "high" is the website price. Voice has no range.

**First step, to find out which: generate `sfx-bangzi-a` (2 s).** Read the cost before you click. About 80 credits means
the website price: use the high column. About 24 or less means the cheaper price: use the low column. Tell me the number
and I redo the plan. If one click makes several variations and charges for all of them, say so.

**Retries counted in the totals:** ×1.5 for sound effects and film beds (every second sound is made twice), ×1.3 for the
ambience loops, ×2 for the two music cues. Voice takes are counted in section 4 (3 per line, plus the 3-voice test).

**Totals by kind** (credits, low to high):

| Kind | Files | One take each | With retries |
|---|---|---|---|
| Voice (with the 3-voice test) | 6 | 770 | 770 |
| Sound effects | 22 | 756 to 2,520 | 1,134 to 3,780 |
| Ambience loops | 4 | 576 to 1,920 | 748 to 2,496 |
| Film beds | 2 | 216 to 720 | 324 to 1,080 |
| Music | 2 | 405 to 1,350 | 810 to 2,700 |
| **All 36 audio files** | 36 | **2,723 to 7,280** | **3,786 to 10,826** |

**Totals by priority:**

| Priority | Files | One take each | With retries |
|---|---|---|---|
| HIGH | 22 | 1,953 to 4,844 | 2,688 to 7,296 |
| MEDIUM | 9 | 498 to 1,660 | 718 to 2,394 |
| LOW | 5 | 272 to 776 | 380 to 1,136 |
| HIGH + MEDIUM | 31 | 2,451 to 6,504 | 3,406 to 9,690 |

**The order to generate in, with the running total** (retries included):

| Step | What | Files | Running total, low price | Running total, website price |
|---|---|---|---|---|
| 1 | the voice test, the father's 2 lines, the watchman's 3 calls | 5 | 714 | 714 |
| 2 | `music-finale` | 1 | 984 | 1,614 |
| 3 | the 12 HIGH sound effects (the first is `sfx-bangzi-a`, the test) | 12 | 1,587 | 3,624 |
| 4 | the 3 HIGH ambience loops | 3 | 2,148 | 5,496 |
| 5 | `music-rooms` | 1 | 2,688 | 7,296 |
| 6 | the 9 MEDIUM files (7 effects, `amb-stage`, `film-arrival`) | 9 | 3,406 | 9,690 |
| 7 | the 5 LOW files | 5 | 3,786 | 10,826 |

**What to do with 8,300:**
- **Low price:** all seven steps, with about 4,500 left. Spend some of that on longer loops (24 s instead of 12) for the three
  HIGH ambience beds, and a second take of the father's lines.
- **Website price:** stop after step 5 (7,296). Or do step 6 as well without retries (HIGH and MEDIUM, one take each: at
  most 6,504, which leaves about 1,800 for retries). Skip step 7.
- Look at the renewal date on your account page: credits you do not use may not carry over.

---

## 9. How it will be wired in

Nothing here is built yet. When the files arrive I write `scripts/assets/floor5-audio.ts` and
`scripts/assets/floor5-art.ts` (and Floor 5's model prep) on the pattern of Floor 4's, so every file gets the same care.
They go to `src/floors/floor5/media/` (sound) and `src/floors/floor5/art/` (pictures, models, films), each folder with a
`LICENSE.txt` that names ElevenLabs and your own generators, as on Floor 4. Only Floor 5's entry imports them, so
Floors 1 to 4 do not grow.

**Sound.** Every file ends up a mono 32 kHz MP3 (a test checks it, as Floor 4's does). The name's prefix picks the
treatment. Loudness is measured with ffmpeg's loudnorm and set with a plain gain.

| Files | Treatment |
|---|---|
| `voice-*` | silence trimmed at both ends (−50 dB), −16 LUFS, 48 kb/s. The watchman's distance (a low-pass near 2.5 kHz and a short echo) is put on in code when it plays, so one file serves near and far |
| `sfx-*` | silence trimmed (−60 dB, long tails kept), −18 LUFS, 48 kb/s; a limiter only on a one-shot that would peak above −1 dBTP |
| `amb-*` | the last 2 s crossfaded into the first 2 s (a 12 s file gives a 10 s loop), −30 LUFS, 48 kb/s, never limited |
| `film-*` | kept at the film's exact length (padded or cut to the next 0.5 s), 0.03 s fade in, 0.3 s fade out, −20 LUFS, 48 kb/s |
| `music-rooms` | loop point cut in a silence with a 0.5 s crossfade, −24 LUFS, 64 kb/s |
| `music-finale` | silence trimmed at both ends, the natural ending kept, −24 LUFS, 64 kb/s |

In the game: nothing is fetched or decoded before the student's first click or key, then one file at a time as a room
asks. Until a file is decoded the code-made sound plays. `#calm` plays no recorded sound. The 声音 switch silences
everything. Voice lines duck the music. Ambience, music and one-shots run on their own channels. Each file's level is
set in a table like Floor 4's `sampleNames.ts`, and a test checks that every name has its file and every file is used.

**Pictures.** `cwebp -q 86 to 90 -m 6 -sharp_yuv -resize <width> 0`: the title card 2048 wide (q86), the ending card 2048
(q88), the prop textures 1024 to 1536 (q90). The game's 3D window is about 700 px wide on a lab screen, so more is wasted.
Output: `src/floors/floor5/art/<name>.webp`.

**Models.** First through Blender (the pattern of `scripts/assets/floor4-prep.py`): real size, on the ground, turned to
face +Z, decimated, the colour (and the normal map where the game reads one) baked onto the decimated copy so nothing
smears. Then the textures to WebP at quality 90, and Draco geometry as the last step (the check that it is still there).
Targets after prep:

| Model | Triangles | Textures |
|---|---|---|
| `father.glb` | at most 12,000 | 1024 px colour |
| `paper-servant.glb`, `paper-maid.glb` | at most 8,000 each | 1024 px colour |
| `paper-boy.glb` | at most 6,000 | 1024 px colour |
| `mantel-clock.glb` | at most 15,000 | 2048 px colour, normal, roughness/metal |
| `strongbox.glb` | at most 12,000 | 1024 px colour and normal |

**Films.** `ffmpeg` to 1280×720 H.264 (main profile, level 3.1, yuv420p), 24 fps, preset veryslow, CRF 19 to 22 chosen per
film to land at about 1.5 to 3 MB, `+faststart`, no audio track, metadata stripped. Output
`src/floors/floor5/art/<name>.mp4`. They play through the same reel code as Floor 4's: muted, skippable, a sound bed on the
effects channel, never on the low tier, ended at once when code runs.

When the files are in `media-in/floor5/`, tell me. I will:

1. Convert and compress them as above and print what I measured.
2. Add them to Floor 5 (the art and sample loaders, the names and levels, the LICENSE notes) and make the code-made
   stand-ins the fallbacks.
3. Check that every test still passes and that Floors 1 to 4 are byte for byte unchanged.
4. Show you the rooms.

---

### Wired so far (wave 27)

- `img/title-arrival-2.png` → `art/title-arrival.webp` (2048 px, q86): the title card 巩县老宅 · 冬至 1936
  (`kit/opening.ts`), shown once a page, after the arrival film.
- `img/ending-card-felix.png` → `art/ending-card.webp` (2048 px, q88): behind the ending card (`kit/ending.ts`), the
  text on a half-clear dark card on the right, the phrase and the credit line kept in view.
- `video/arrival-draft.mp4` → `art/arrival.mp4` (1280×626, CRF 22, 8 s): before the title card, skippable by a click,
  a key or Esc (`kit/reel.ts`).
- `video/ending-lanterns-draft.mp4` → `art/ending-lanterns.mp4` (1280×626, CRF 22, 10 s): in the finale after the
  lanterns light, before the ending card; 跳过 / Esc skips it with the rest of the finale.
- The films are 1440×704 (about 2:1), not 16:9, so they are scaled to 1280 wide at their own aspect and shown
  `object-fit: cover`. Low tier: no films, the stills and cards as usual. No sound beds yet (no `film-*` files).
- Script: `scripts/assets/floor5-art.ts`. The 3D models in the drop are not converted yet.

## What to send first

If you only make a few, make these, in this order:

1. `title-arrival.png` and `ending-card.png`: they set the look, and the films start from them.
2. `voice-father-1.mp3` and `voice-father-2.mp3`: about 250 credits, and the ending's emotional centre.
3. `music-finale.mp3`.
4. `mantel-clock.glb`: the story's object, on the stage and in the finale.
5. `voice-watchman-1.mp3`, `-2`, `-3` and `sfx-bangzi-a.mp3`, `-b`: the floor's signature sound, a far-off watchman and his knocks.
6. `father.glb`, `paper-servant.glb`, `paper-maid.glb`.
7. The three HIGH ambience loops, then the rest of the HIGH sound effects, then `music-rooms.mp3`.
8. The two films, then the MEDIUM sounds.
9. The LOW and OPTIONAL items.

The first five make the ending land. The sixth makes room 5 and the finale. The seventh makes every room feel lived in and
abandoned at once.

---

## Questions for you

1. **Voice the room 5 line** 「送钟……送终。舅舅是外国人，他不知道。」? I would leave it as a subtitle: it reads better silent,
   and the floor already has two voices (the father and the watchman). It is the LOW `voice-clock-line.mp3`, 56 credits.
2. **Clara's song in the finale:** the game plays her eight notes over a bed that leaves room for them (my plan above),
   or do you want the music model asked to play a music-box phrase itself? The model cannot be trusted to hit the eight
   notes, so I recommend my plan.
3. **Which optional items are worth it?** The strongbox model (the Blender box may be enough), the third paper figure,
   the far 唢呐, the three prop-paper pictures, the ending film's sound bed. I would skip all of them at first.
4. **The father's voice.** On the free plan the choice is premade voices, which may sound foreign in Mandarin. Is Voice
   Design available to you? If not, the 100-credit test of three voices decides.
5. **The 梆子 pattern.** My convention is as many groups as the number of the watch, each "one slow, two quick". I have not
   checked it against a Henan source; knock patterns differ by region. It is a code change, not a new file, if you know
   the real one.
6. **The train in the arrival film.** I kept dark-green carriages for continuity: Floor 4's ending card has Felix
   stepping into one, so the same kind of train bringing him here feels right. But a 1990s carriage with a cream window
   stripe at a 1936 halt is an anachronism on screen. The alternative is a 1930s wooden carriage. Either way the engine
   in front is a steam engine, as in the title still. Which do you want?
7. **Audio quality.** I follow Floor 4's mono 32 kHz at 48 and 64 kb/s. You said there is no size limit, so I can keep
   the music and the ambience in stereo at 44.1 kHz and 96 kb/s instead, at about four times the bytes for those files.
   Say if you want it.

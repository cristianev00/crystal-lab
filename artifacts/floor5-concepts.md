# Floor 5 · structures · 巩县老宅: decisions for the user (Phase 1)

Class 4 of five review classes. One simple struct idea per room. **Nothing is built until you approve this.**
Research behind it: `artifacts/floor5-research.md`.

## 1. What the research changed

- **Restraint over shocks.** Players now mock the red bride, red veils, embroidered shoes, the 纸人 that turns its
  head, coffins and suffering women. What still works:
  - familiar rites done right;
  - a rule nobody explains;
  - sound;
  - an empty lit room;
  - grief instead of revenge.
- **Respect.** The family surname is fictional: **孟 (Meng)**, not 康, because real 康 descendants exist. Only the
  architecture is "loosely based on" 康百万庄园. Rites are shown calmly and correctly:
  - incense in threes, tablets in order;
  - paper figures with **undotted eyes** (by custom you never dot them);
  - no 冥婚;
  - nothing shown as working magic;
  - any talisman illegible.
- **Real period objects carry the dread:**
  - a stitched 账本 dated 民国廿五年 (1936) with amounts in 苏州码子;
  - a 族谱 in generation rows;
  - a red-covered 礼单;
  - a pawn ticket;
  - the night-watch room (打更房) with its clapper (梆子).

## 2. Story outline

- **The night.** 冬至 1936, the longest night of the year. In Henan the family eats dumplings and honours the
  ancestors that night. Felix was coming home for it.
- **Arrival.** Felix steps off his train with the student at 巩县 and walks to the manor's gate on the river side. Snow
  lies on the grey tiles. Every lantern is lit, the dumplings are on the table and the incense is burning, but nobody
  is there. Every clock in the house says 23:59.
- **The records.** The house runs on records, and each room's record tells part of what happened that night:
  - **门房 (the gate house).** The gatekeeper's book has one entry for tonight: lanterns bought to light the boy's way
    home.
  - **账房 (the counting house).** Tonight's ledger page: dumpling flour, lamp oil, a cart hired to 巩县站, and a
    total.
  - **祠堂 (the ancestral hall).** In the 族谱 his father, 孟怀远, has written his son in, with a Chinese name, 孟乐安
    ("Felix" means happy and lucky).
  - **下人院 (the servants' cave rooms).** The servants' register: that night, at one hour, every one of them is marked
    left, "往车站接少爷" (gone to the station to meet the young master).
  - **戏台院 (the opera-stage courtyard).** The 礼单 from Clara's wedding here in 1924. One gift came from the bride's
    side, from her brother the clockmaker: **a clock.** 送钟 sounds like 送终, a gift that means a death. He was
    European and did not know. The grandmother hid it in the back hall. It stopped at 23:59.
- **Why nobody met the train.** They all did. The whole house went to 巩县站 with lanterns to meet the last train, and
  the train never came, because the clocks stopped at 23:59. Felix waited at one end of the line, his family at the
  other, for sixty years. Nobody forgot him.
- **The ending, and the bridge to Floor 6.** In the back hall the strongbox opens. Inside is the father's last letter:
  - "钟停了，车没来。我们在站台上等你。"
  - "这口钟是你舅舅在他的第一间工坊做的。要让时间再走起来，得回到那里去。"

  At the river gate a line of lanterns runs into the snow towards the station: the family is still waiting at the
  other end. Felix holds the stopped clock. Its back plate is engraved with the address of the clockmaker's first
  workshop. **Floor 6 (pointers):** everything points somewhere else, back to where the story began.
- **Writing.** Short sentences. Sad, eerie, respectful. Felix is never a monster. The household is never shown dead,
  only absent.

## 3. The rooms

**One C type runs through the floor**, so students meet it once and then use it:

```c
typedef struct { int day; char item[12]; int qty; int price; } Entry;   // 账本的一行
```

The other rooms add one small type each. All names are short pinyin. The scene shows the Chinese record next to it.

| # | Place | Struct idea | Task (starter bug → fix) | Per-PC data | Result for the meta |
|---|---|---|---|---|---|
| 1 | 门房 gate house ★ | read one record's fields | `int cost(Entry e) { return e.qty * e.day; }` → `e.qty * e.price` (fix 1) | qty 5–9, price 3–6, day | r1 = qty × price |
| 2 | 账房 counting house ★★ | walk an array of records, total a field | `for (i = 0; i <= n; i++) sum += book[i].qty;` → `i < n`, `book[i].qty * book[i].price` (fix 2) | 4–6 entries | r2 = the page total |
| 3 | 祠堂 ancestral hall ★★★ | find a record by a field: return `&list[i]` or `NULL` | `Person *find(Person list[], int n, int id)` has `else return NULL;` inside the loop, so it gives up after the first person. Move `return NULL;` after the loop. `main` checks `!= NULL` before `p->name`. | the father's id (**clue**: Felix's own 族谱 entry, "父：第 17 世 · 编号 23") | r3 = the father's birth year (1896–1903) |
| 4 | 下人院 servants' rooms ★★★ | change a record through a pointer, `->` | `void mark_left(Servant s, int hour)` changes only a copy, so the register stays blank. Fix: `Servant *s`, `s->left = 1; s->hour = hour;`, call `mark_left(&list[i], H)`. | hour H 18–21 (**clue**: the 水牌 by the courtyard gate gives the hour and its 时辰; see floor5-room4-spec.md) | r4 = H |
| 5 | 戏台院 opera stage ★★★ | count and total records by a field; return a struct; **two parts** | `Tally tally(Gift g[], int n, int side)` counts the gifts from one side. Part 2: also add `g[i].value` to `t.total`. | the side code for "the bride's side" (**clue**: the note inside the 礼单 cover, "女方礼 记作 2") | r5 = t.total |
| ★ | 后堂 back hall ★★★★ | the whole loop: keep a pointer to the best record (uses every idea) | `const Letter *latest(const Letter box[], int n)` starts with `best = NULL` and reads `best->date` (the "used a NULL" error). Fix: `best = &box[0]`, loop from 1, `if (box[i].date > best->date) best = &box[i];` | letters with dates | — |

**Common wrong fixes the tests will reject:**
- Room 1: `e.price` alone.
- Room 2: `<= n` kept.
- Room 3: returns `NULL` before the loop ends.
- Room 4: `.` on the pointer, or a call without `&`.
- Room 5: total without the side filter.
- Bonus: a loop that starts at 0 with `best = NULL`.

### The meta-puzzle: the brass 字码锁 on the strongbox

- **The lock.** The strongbox has an old Chinese letter lock: five brass rings, each with eight characters. It opens on
  a five-character phrase that differs per PC, all from the family's waiting:
  - 爸爸在等你
  - 回家吃饺子
  - 灯一直亮着
  - 门一直开着
  - 冬至盼团圆
  - 雪夜盼儿归
- **The code book.** The 账房's code book (暗码本) has five rows, one per room. Each row lists six numbers, and each
  number has a ring position.
  - Room k's result is one of the numbers in row k. Its ring position gives the k-th character.
  - The other five numbers are decoys: results of common mistakes. So a wrong room result always gives a wrong
    character. This is the same scheme as Floor 4.
- **The C side of it.** In `main`, the student fills one struct initialiser, `Lock key = { 3, 7, 1, 5, 2 };`. That
  is a struct literal and the answer to the meta at once. The rings turn to those positions. A wrong key
  says only how many rings are right, and all five turn back.
  - 3 wrong in a row: a 15 s lockout and hint 1.
  - 3 more: hint 2.
- **Optional twist.** The code book's numbers are written in **苏州码子**, as a real 1936 ledger would be, with a
  conversion strip on the abacus in room 2. It adds a puzzle to read, not new C. I'd include it. Say no if it's too
  much.

### Clues: hidden vs. given (your Floor 4 rule and this brief disagree)

On 2026-12-09 you said too many "find the note" clues is tiring, and Floor 4 hid only room 5 plus the code book. This
brief asks for a hidden clue in each of rooms 2–5. The table above is a middle way:
- Rooms 3, 4 and 5 hide one clue each: the 族谱 entry, the watchman's board and the 礼单 cover.
- Room 2 gives its values in the task box.
- Every hidden clue glints after 120 s or after a hint, and goes to the notebook.

## 4. Scares (calm mode turns them all off; no gore, no chases, no punishing jumps)

Dread comes from absence and sound. The director rules are Floor 4's: never while code runs, never while typing,
never in a close-up.

- **门房:** footprints appear in the snow behind you, small, a child's, and stop at your feet. The gate knocker taps
  twice.
- **账房:** the abacus beads click by themselves, totting up something. The brush has written one more line in the
  ledger when you look back.
- **祠堂:** the incense burns down in one breath. One tablet is blank and faces the wall. Later it faces you, still
  blank.
- **下人院:** the servants' bells on the wall ring one by one down the row, though no rope moves. A 炕 is still warm.
- **戏台院:** across the courtyard the stage curtain is drawn back by nobody. A single 梆子 knock, then the opera's
  gong far away. The **one real scare** (once a visit, after about 50 quiet seconds): the lanterns go out courtyard by
  courtyard towards you; in the last light, the paper figures by the stage stand one row nearer each time, eyes
  undotted. Black. Then the lanterns come back, and the figures are where they were.
- **后堂:** the stopped clock ticks once, backwards.

## 5. Look and sound

- **Blender kit, one shared shell:**
  - grey brick on blue stone;
  - tile roofs with snow;
  - 窑洞 vaults in loess;
  - lattice windows with backlit 窗花;
  - black-lacquered doors;
  - red lanterns on posts;
  - real glyphs baked for 对联, plaques and the 留余-style motto.
- **Light.** Warm vermilion and amber lantern pools against blue snow light. Incense haze in shafts. Palette: ink
  black, ash grey, loess ochre, lantern red, candle amber, snow blue. No neon.
- **Sound.**
  - Ambience: wind over the cliff, snow, a distant watchman's 梆子 calling the hour ("天干物燥，小心火烛").
  - In the rooms: paper rustling, abacus clicks.
  - The opera gong and 唢呐 stay far away, never close.
  - Music: a sparse 古筝 or 二胡 line, with Clara's song from Floor 3 returning only in the ending.
- **Felix.** His Floor 4 model and rig are reused. New figures needed by prompt (you generate):
  - the father, 孟怀远, a figure seen only as a silhouette with a lantern;
  - paper figures with blank eyes;
  - the clockmaker's clock.
- **Low tier.** Films fall back to stills, snow and incense freeze, and lanterns stop flickering.

## 6. Struct support in the interpreter, and Floors 1–4

`src/minic.js` today has **no pointers at all**: no `&`, no `*`, no `->`, no `NULL`. So structs need a small pointer
model too, limited to what Session 09 uses:
- a pointer to a struct variable or to an array element;
- `&x` and `&arr[i]`;
- `p->m`;
- `NULL`, `p == NULL`, `p != NULL`;
- `const T *`.

Pointer arithmetic and `*p` stay out with a clear message: "this is Class 5" (Floor 6 adds them).

Everything else is as in the brief:
- `struct` and `typedef`;
- member arrays;
- initialisers;
- arrays of structs;
- copy on pass and return;
- `printf` of members;
- the six bilingual errors;
- `run()` passing and reading back plain JS objects.

**The byte problem.** Every floor bundles `src/minic.js` through `src/engine/run.ts`, so *any* edit there changes
the bytes of all four floors. There are two ways:

- **A. Floor 5 gets its own interpreter** (recommended).
  - `src/floors/floor5/minic.js` is a copy of today's interpreter plus structs.
  - `vite.config.js` swaps it in only when `VITE_FLOOR=5`.
  - Floors 1–4 stay byte-identical, guaranteed, and nothing in students' hands changes.
  - Floor 6 then builds on this copy.
  - The cost is two interpreters to keep in step until the course ends.
- **B. Edit `src/minic.js` in place.**
  - Floors 1–4 get new bytes.
  - We prove their behaviour unchanged with golden, shots and e2e, and you redistribute the four files.

## 7. Audio and media (later, needs your OK)

- **ElevenLabs.** The cost estimate comes in Phase 3, before anything is generated. That covers the watchman's call,
  ambience, music, SFX and the father's two lines.
- **Felix's voice.** The free plan has no child voice; on Floor 4 he sounded like a young woman, and his lines stayed
  subtitle-only. Would you rather record a boy, or keep Felix subtitle-only?
- **Media requests.** `artifacts/media-requests-floor5.md` will list every image, 3D model and video with prompts.
  It is written in Phase 4.

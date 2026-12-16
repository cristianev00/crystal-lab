# Floor 5 · rooms 1, 2, 3, 5 and the bonus: the shared spec

Approved design: `artifacts/floor5-concepts.md`. The room 4 pilot spec, `artifacts/floor5-room4-spec.md`, is the model;
this file uses the same shape and rules. Lead's decisions from the pilot (user said "fix and build", 2026-12-10):

- **Every starter fits the editor without scrolling at 1280×720.** That is about 19 lines; aim for ≤ 20. `main` is
  short: one array, one call, one `printf`. No blank line after `#include`. One blank line between functions.
- **Hidden clues only in rooms 3, 4 and 5, plus the code book in the bonus.** Rooms 1 and 2 give everything in the
  task box or the code.
- **Rooms 3 and 5 need the clue in `main`**, because the function itself receives its parameter from the game. So the
  check tests the function on several cases **and** runs the student's `main`, comparing its printed line with the
  expected one, exactly as Floor 4's bonus read the printed password.
- **A room's result** (r1 … r5) is the expected value of test 1 / of `main`, written into the notebook when the room is
  solved.
- **Names in C are short uppercase pinyin**, each ≤ 11 characters (`char name[12]`) unless a room says otherwise. The
  scene shows the Chinese form.
- **Money** is in 大洋 (silver dollars) as whole numbers.

Family: 孟. Felix's father **孟怀远 MENG HUAIYUAN**. Felix in the 族谱 **孟乐安 MENG LEAN**. The night: 冬至 1936. The
clockmaker = 舅舅, Clara's brother.

---

## Room 1 · 门房 The gate house (river gate) ★ · read one record's fields · fix 1

**See.** The black-lacquered gate on the river side, ajar. Inside, the gatekeeper's lodge: a small desk under a lamp,
the gate book (门簿) open at tonight. Beyond the gate: a frozen dock, ice plates on black water, the loess cliff. Along
the path from the gate into the house stand 9 unlit lanterns on posts.

**Tonight's entry:** lanterns bought to light the boy's way home: 灯笼 × qty at price 大洋 each.

```c
#include <stdio.h>
typedef struct {
    int day;          /* 冬月几日 */
    char item[12];
    int qty;          /* 几个 */
    int price;        /* 每个几块大洋 */
} Entry;

int cost(Entry e)
{
    return e.qty * e.day;
}

int main(void)
{
    Entry e = {9, "LANTERN", 6, 4};
    printf("%d\n", cost(e));
    return 0;
}
```

- **Answer:** `return e.qty * e.price;`
- **Check:** `cost` on 3 entries from the data. The game passes plain objects by value.
- **Per-PC:**
  - qty 5–9; price 2–6;
  - day 9 (冬至 1936 is 冬月初九) on every PC, so the wrong field gives a believable but wrong number;
  - qty × price ≠ qty × day on every test;
  - tests 2–3 use other items (OIL, FLOUR, CANDLE, PAPER, INCENSE) with their own qty and price.
- **Near-misses:** `e.qty`, `e.price`, `e.qty + e.price`, `e.qty * e.qty`.
- **r1** = qty × price of test 1 (the lantern entry). It must differ from qty × 9.
- **Works:** qty lanterns along the path light one after another, from the gate inwards. The book's entry gets a red
  circle. Felix walks a few steps in. The door into the house (`door.room2`) opens.
- **Wrong:** the wrong number of lanterns light (day = 9 lanterns, all of them), then flicker out.
- **Scare** (calm off): small footprints appear in the snow behind you and stop at your feet; the knocker taps twice.

**Markers:**
- camera.rest
- focus.book, display.book (the right-hand page, entry drawn in code), pickable.book
- lantern.p1 … lantern.p9 (separate, emissive, each with a ground glow `glow_p1`…)
- flame.lamp
- door.room2 (opens)
- door.gate (the river gate, decorative swing)
- character.felix
- fx.prints (the start of the footprint path)
- fx.river (dock area for mist)

---

## Room 2 · 账房 The counting house ★★ · walk an array of records, total a field · fix 2

**See.** The 账房 in the warehouse wing: clerks' tables, an abacus, shelves of stitched ledgers, a strongbox on the
floor (locked; it belongs to the bonus story, here just dressing). Tonight's ledger page is open, its amounts in
**苏州码子**. A brass strip nailed to the abacus frame shows 苏州码子 → 0–9 (〇〡〢〣〤〥〦〧〨〩). This strip is the key
the student will need for the bonus code book; it is baked, legible, and clicking it gives a close-up.

```c
#include <stdio.h>
typedef struct {
    int day;
    char item[12];
    int qty;
    int price;
} Entry;

int total(Entry book[], int n)
{
    int sum = 0;
    for (int i = 0; i <= n; i++)
        sum += book[i].qty;
    return sum;
}

int main(void)
{
    Entry book[] = { {9, "FLOUR", 3, 5}, {9, "OIL", 2, 4}, {9, "CART", 1, 12}, {9, "LANTERN", 6, 4} };
    printf("%d\n", total(book, 4));
    return 0;
}
```

(The `main` array line may be long. Split it over two lines if needed, but keep the starter ≤ 20 lines.)

- **Answer:** `i < n` and `sum += book[i].qty * book[i].price;`
- **Check:** `total` on 2–3 ledger pages of 4–6 entries each.
- **Per-PC:** entries from a pool:
  - FLOUR, OIL, CART (the cart hired to 巩县站), LANTERN, CANDLE, INCENSE, PAPER, MEAT, COAL;
  - qty 1–9, price 1–15;
  - page 1 always includes CART and LANTERN, and its LANTERN entry equals room 1's (same qty and price).
- **Values given:** the code and the task box. No hidden clue.
- **Near-misses:**
  - `<= n` kept (the out-of-bounds error);
  - `sum += book[i].qty` kept;
  - `sum += book[i].price`;
  - starting at `i = 1`;
  - `sum = book[i].qty * book[i].price` (`=` instead of `+=`).
- **r2** = page 1 total.
- **Works:** the abacus beads slide, rod by rod, to the total. A brush writes the total at the foot of the page in 苏州码子
  with a red stamp 孟记. `door.room3` opens.
- **Wrong:** the beads run, jam, and slide back. Out of bounds: the last bead flies off the rod.
- **Scare:** the abacus beads click by themselves, as if someone is totting up. When you look back at the ledger, one
  more line is written in a hand that is not the clerk's: 少爷 (in code: a hidden line on display.ledger that fades in
  only when not looked at).

**Markers:**
- camera.rest
- focus.ledger, focus.abacus, focus.strip
- display.ledger (the page; rows drawn in code in 苏州码子)
- abacus.rod1 … abacus.rod5 (the bead group of each rod as its own object, origin at the rod's centre, rod axis along
  local X, a `beads` prop = 7 and a `step` prop = bead spacing)
- pickable.ledger, pickable.abacus, pickable.strip
- flame.lamp
- door.room3
- character.felix

---

## Room 3 · 祠堂 The ancestral hall ★★★ · find a record by a field, return `&list[i]` or `NULL` · fix 2 + clue

**See.** Down the hall's axis: incense smoke in one shaft of moonlight, tablets (牌位) in tiers, gilt worn to brown.
On a table before them the 族谱 lies open. On the side wall hangs a long 世系图 scroll: the family's generations as
names joined by lines. Near the bottom: 孟乐安, newly added in fresh ink, with a small note: 父 · 第 X 号 (X in Chinese
numerals). **That is the hidden clue.** One tablet on the top row is blank and turned to face the wall.

```c
#include <stdio.h>
typedef struct {
    int id;
    char name[16];
    int born;
} Person;

Person *find(Person list[], int n, int id)
{
    for (int i = 0; i < n; i++) {
        if (list[i].id == id) return &list[i];
        else return NULL;
    }
    return NULL;
}

int main(void)
{
    Person zupu[] = { {7, "MENG SHOUREN", 1871}, {12, "MENG HUAIDE", 1894}, {23, "MENG HUAIYUAN", 1899}, {31, "MENG LEAN", 1925} };
    Person *f = find(zupu, 4, 0);    /* 乐安的父亲是第几号？看墙上的世系图 */
    if (f != NULL) printf("%s %d\n", f->name, f->born);
    return 0;
}
```

(Split the array over two lines if needed, ≤ 20 lines total. `char name[16]` because MENG HUAIYUAN is 13 letters.)

- **Answer:** delete the `else return NULL;` line, and put this PC's father id X in `main`.
- **Check:**
  1. `find` on this PC's 族谱 (6–8 people) with: an id in the middle (the father's), the first id, the last id, and an
     id not in the list. Expect pointers `{pointer:true, arg:0, index:i}` / `null`.
  2. Run `main`. It must print `MENG HUAIYUAN <born>`.
  - If `main` prints nothing because it still passes 0, the message says so: "find 已经对了，可是 main 里找的是第 0 号:
    墙上的世系图写着乐安的父亲是第几号".
- **Per-PC:**
  - X (the father's id) 11–39;
  - born 1896–1903;
  - the list: MENG HUAIYUAN plus 5–7 others, ids unique, never X;
  - the other men's names from a pool of 孟 names (MENG SHOUREN, MENG HUAIDE, MENG HUAIREN, MENG YANQING, MENG ZHAOLIN,
    MENG SHUSHENG, MENG JINGTANG, MENG LEAN), each with a Chinese form;
  - Felix's own entry MENG LEAN (born 1925) is in the list;
  - the father is never first, so the `else return NULL` bug always fails.
- **Near-misses:**
  - the starter;
  - `else` removed but `main` still 0;
  - another PC's X;
  - `return &list[0];`;
  - `return list;`? Skip it if the interpreter rejects it; use the loop returning the **last** match instead;
  - the `NULL` check removed from `main` is NOT a near-miss, because it still works when found.
- **r3** = the father's birth year.
- **Works:** on the 世系图 a red thread draws from 孟乐安 up to his father's name, which glows. That is "a pointer
  points at a record". In the 族谱 the father's line is ticked. One stick of incense in the burner lights by itself.
  `door.room4` opens.
- **Wrong:**
  - Early `NULL`: the thread starts, finds nothing, and falls slack.
  - Wrong id: the thread goes to the wrong name and burns away.
  - C error (using NULL): the incense goes out at once.
- **Scare:** the incense burns down in one breath; the blank tablet that faced the wall now faces you, still blank.
  Respectful: no desecration, no talisman, no faces.

**Markers:**
- camera.rest
- focus.zupu, focus.scroll, focus.tablets
- display.zupu (the open 族谱 page), display.scroll (the 世系图: names and lines drawn in code, including the clue
  note)
- pickable.zupu, pickable.scroll
- clue.scroll (props `nudge_after` = 120)
- incense.i1 … incense.i3 (each stick's glowing tip as an object)
- tablet.blank (the turning tablet, pivot at its base centre)
- flame.c1, flame.c2 (candles)
- door.room4
- character.felix

---

## Room 5 · 戏台院 The opera-stage courtyard ★★★ · count and total records by a field, return a struct · two parts + clue

**See.** A wide courtyard. Across it, the family's opera stage under a snow-laden roof, its curtain half drawn,
instruments set down. Here, in 1924, Clara married 孟怀远. At the stage front, on a table, lies the red-covered **礼单**
(gift list) of that wedding, open. Inside its cover a pasted slip says how the gifts were sorted: 男方亲友 记作 a ·
女方亲友 记作 b · 商号宾客 记作 c (a, b, c a permutation of 1, 2, 3 per PC). **That slip is the hidden clue.** Paper
figures (纸扎, the servants' figures made for the 冬至 rites) stand in a row beside the stage, eyes **left undotted**.

```c
#include <stdio.h>
typedef struct { char from[12]; int side; int value; } Gift;
typedef struct { int count; int total; } Tally;

Tally tally(Gift g[], int n, int side)
{
    Tally t = {0, 0};
    for (int i = 0; i < n; i++)
        if (g[i].side == side)
            t.count++;
    return t;
}

int main(void)
{
    Gift g[] = { {"ZHANG", 1, 20}, {"CLOCKMAKER", 2, 50}, {"LIU HAO", 3, 30} };
    Tally t = tally(g, 3, 0);    /* 女方亲友记作几？看礼单封面里的纸条 */
    printf("%d %d\n", t.count, t.total);
    return 0;
}
```

(In the starter, the sides in `main` follow this PC's codes. The clockmaker's gift is always on the bride's side.)

- **Answer:**
  - braces around the if body, adding `t.total += g[i].value;`;
  - the bride's code b in `main`.
- **Check:**
  1. `tally` on 2–3 gift lists (6–9 gifts) with each side code. Expect the returned struct `{count, total}`.
  2. Run `main`. It must print the bride's side `count total` for this PC's `main` list.
- **Per-PC:**
  - the permutation (a, b, c);
  - gift lists: givers from a pool (ZHANG, LIU HAO, CHEN FU, WANG JI, ZHAO, SUN DE, LI MU, ZHOU, and the shops QIAN
    ZHUANG and BU HANG, ≤ 11 chars), each with a Chinese form;
  - CLOCKMAKER (舅舅, the bride's brother) always in list 1 on the bride's side, value 50;
  - values 4–60.
  - The bride's side has 2–3 gifts in list 1 (Clara's family was far away). The `main` list is list 1.
- **Near-misses:**
  - count only (the starter);
  - total without the side filter;
  - `t.total += 1`;
  - the groom's code in `main`;
  - another PC's b;
  - `t.total = g[i].value` (`=` instead of `+=`).
- **r5** = the total of the bride's side in list 1.
- **Works:**
  1. On the 礼单, the bride's-side lines light one by one, red ink to gold.
  2. The last one is the clockmaker's: 舅舅 · 西洋座钟一座 (a European mantel clock).
  3. The stage curtain draws back by itself. On the empty stage stands the clock, its hands at 23:59. A subtitle:
     "送钟……送终。舅舅是外国人，他不知道。" / "A clock as a gift sounds like 'seeing someone to their death'. Uncle
     was foreign; he didn't know."
  4. `door.room6` (to the back hall) opens.
- **Wrong:**
  - Count only: the lines tick, but the total column stays blank and the lantern over the table gutters.
  - Wrong side: the groom's lines light, then fade.
- **Scare, the one real scare of the floor** (once a visit, about 50 quiet seconds, calm off; never while typing or
  running): the lanterns go out courtyard by courtyard towards you; at each dark step the paper figures stand one row
  nearer, eyes undotted; black; the lanterns come back and the figures are where they were. No sound sting at the
  end, only silence then wind. No jump at the screen.

**Markers:**
- camera.rest
- focus.lidan, focus.cover, focus.stage
- display.lidan (the open list, columns drawn in code), display.cover (the slip inside the cover, drawn in code)
- pickable.lidan, pickable.cover
- clue.cover (props `nudge_after` = 120)
- curtain.stage (opens; one object or left/right halves `curtain.stageL`/`curtain.stageR`)
- prop.clock (on the stage, hidden until solved; hands as children `hand.hour`, `hand.min`)
- paper.f1 … paper.f6 (separate figures, so they can be moved)
- lantern.l1 … lantern.l8 (with glows)
- door.room6
- character.felix

---

## ★ Bonus · 后堂 The back hall ★★★★ · keep a pointer to the best record, plus the meta-puzzle

**See.** The family's back hall, a 窑洞 vault with a carved partition. The grandmother's chair. On the altar table, the
stopped clock is not here: it is on the stage, seen in room 5. Here stands the strongbox with a brass **字码锁**: five
rings, each showing eight characters, with a small number 1–8 engraved under each position. Above the desk hangs the
账房's **暗码本** (code book) card: five rows, each six numbers in **苏州码子**, each number with a ring position 1–8.
Beside the box, a tied bundle of letters.

```c
#include <stdio.h>
typedef struct { int date; char from[12]; } Letter;
typedef struct { int r1; int r2; int r3; int r4; int r5; } Lock;

const Letter *latest(const Letter box[], int n)
{
    const Letter *best = NULL;
    for (int i = 0; i < n; i++)
        if (box[i].date > best->date)
            best = &box[i];
    return best;
}

int main(void)
{
    Lock key = {0, 0, 0, 0, 0};    /* 暗码本：五个房间的结果 → 五个位置 */
    printf("%d %d %d %d %d\n", key.r1, key.r2, key.r3, key.r4, key.r5);
    return 0;
}
```

If one-line `typedef struct { … } Lock;` makes the starter too long, keep it. It is already compact. Dates are
`YYYYMMDD` ints (19361222).

- **Answer, `latest`:** `const Letter *best = &box[0];`, the loop from `i = 1`, and the same if. Equivalently, a
  NULL-guard `best == NULL ||` also passes.
- **Answer, `main`:** `Lock key = {p1, p2, p3, p4, p5};`, this PC's ring positions.
- **Check:**
  1. `latest` on 3 letter bundles (4–7 letters, the latest anywhere: first, middle, last). Expect `{pointer, index}`.
  2. Only once `latest` is right, read `main`'s printed five numbers as the lock. The rings turn to those positions;
     a wrong key says only how many rings are right (never which) and all five spin back.
  3. Lockout: 3 wrong keys in a row → 15 s lock, and hint 1 appears on the code book. 3 more → 15 s and hint 2.
     (Floor 4's `LOCKOUT` and flaps feedback, with rings.)
- **The meta scheme** (as Floor 4's codebook):
  - The phrase is picked first per PC from: 爸爸在等你, 回家吃饺子, 灯一直亮着, 门一直开着, 冬至盼团圆, 雪夜盼儿归.
  - Each ring k holds 8 characters: the phrase's k-th character at position p_k (1–8, random) and 7 decoys, none equal
    to the right character on that ring.
  - Code book row k: r_k paired with p_k, up to three trap numbers (the results of the room's common mistakes: the
    starter's result, one off, another PC's value) paired with wrong positions, then random numbers; six in all,
    sorted, written in 苏州码子. Position numbers are plain digits 1–8.
  - Exports: `decode(d, positions)` returns the characters, and `ringFeedback(d, positions)` returns `boolean[5]`.
- **Hints:**
  1. 先翻笔记本：第 1 间的结果在第 1 行里找，第 2 间的在第 2 行里找……（苏州码子对照账房算盘上的铜条）。找到后，它下面的红字就是这个环要填的数。 / Open the notebook: look for room 1's result in row 1, room 2's in row 2… (for 苏州码子, see the brass strip on the abacus in the counting house). The red number below it is what that ring needs.
  2. 锁只说对了几个，不说是哪几个，所以别一个一个试。五行从头查一遍：行对不对？苏州码子认对了吗？填的是下面的红字吗？ / The lock says how many are right, not which, so do not try numbers one by one. Check all five: the right row? the 苏州码子 read correctly? the red number below it?
- **Works, the finale** (~25 s, Skip / Esc to the card):
  1. The rings click into the phrase; it reads across the lock.
  2. The box opens. Letters inside; `latest` picks the father's last letter, which unfolds, close up, brush writing
     (drawn in code):
     - 「钟停了，车没来。我们都在站台上等你。」
     - 「这口钟是你舅舅在他的第一间工坊做的。要让时间再走起来，得回到那里去。」
     - 「——父 怀远　冬至夜」
  3. The back door of the hall swings open onto the river side. A line of lanterns goes out into the snow towards the
     station, far into the dark: the family still waiting at the other end.
  4. Felix stands in the doorway, looking along the lanterns. He turns, holds up the clock's back plate: an engraved
     address (the clockmaker's first workshop; the text and the place come in Floor 6, so here the plate's engraving is
     shown but unreadable, worn).
  5. The card.
- **Ending card text:**
  - 一整个家，都去车站接他了。车没有来。没有人忘记他。 / A whole household went to the station to meet him. The train
    never came. Nobody forgot him.
  - 他们留下的话是「…」（每台电脑不一样） / The words they left: … (different on every PC)
  - 每一条记录都有几个字段；一个指针，指向其中一条。 / Every record has fields; a pointer points to one of them.
  - 钟是舅舅在第一间工坊做的。下一层：回到一切开始的地方。 / Uncle made the clock in his first workshop. Next floor:
    back to where it all began.
  - 第五层通关！ / Floor 5 is done!
- **Scare:** the stopped clock's tick, once, backwards (sound only, since the clock is not in this room); the lamp
  dims; the grandmother's chair rocks once.

**Markers:**
- camera.rest
- focus.lock, focus.codebook, focus.letters, focus.door
- display.codebook (drawn in code)
- ring.r1 … ring.r5 (each a cylinder rotating about local X; `slots` = 8; characters drawn in code on its texture or
  as 8 small quads children `slot.rK.1`…)
- pickable.lock, pickable.codebook, pickable.letters
- box.lid (pivot at the hinge)
- letter.last (where the unfolded letter shows; display.letter)
- door.river (the back door, swings)
- fx.lanterns (the start and direction of the lantern line outside, which must stay inside the 60 m far plane: scale
  the line towards the camera)
- chair.rock (pivot at the runners)
- flame.lamp
- character.felix

---

## Room 4 changes (from the pilot)

- **Starter:** shorten `main` to `Servant list[] = {...5...}; mark_all(list, 5); printf("%s %d %d\n", list[0].name,
  list[0].left, list[0].hour); return 0;`. Drop the blank line after `#include`. ≤ 20 lines.
- **Blender:** rename the marker property `pivot` (GLTFLoader reads it as a number triple) to `hang` in blender/floor5,
  then the scene drops `kit/pivots.ts`. Fix the blocky cliff snow and the stick-like transom lattice in the shared kit.
  Re-bake room 4.
- **Scene:** lift the exposure (the rest view and the bells are too dark for a projector).

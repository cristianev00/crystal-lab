# Floor 5 · room 4 (pilot) · 下人院 The servants' courtyard: the shared spec

This is the contract between the three pieces of the pilot room: the logic and data, the Blender room, and the scene.
Read with `artifacts/floor5-concepts.md` (approved), `artifacts/floor5-research.md`, `artifacts/architecture.md` §4–6
and `artifacts/blender-pipeline.md`.

## Story beat

冬至 night, 1936. A small courtyard at the back of the 孟 manor, dug into the loess cliff. Four to six servants' cave
rooms (窑洞) open onto it, each with a door, a padded cotton curtain (棉门帘), a paper-cut window and a small red
lantern still lit. The servants' register (下人名册), a stitched book, lies open on a table under the eave beside an oil
lamp. A row of call bells hangs under the eave, one per servant, each with a wooden name tag. Snow lies in the yard and
on the tiles, and there are no footprints. Every lamp is lit and nobody is here.

The register still says every servant is at home. In truth, that night they all went out, "往车站接少爷"
(to the station to meet the young master). The student makes the register say so.

## The C task ★★★ (three fixes: pointer parameter, `->`, `&` plus the hour)

```c
#include <stdio.h>

typedef struct {
    char name[12];
    int left;      /* 1 = 已出门 */
    int hour;      /* 几点出门 */
} Servant;

void mark_left(Servant s, int hour)
{
    s.left = 1;
    s.hour = hour;
}

void mark_all(Servant list[], int n)
{
    for (int i = 0; i < n; i++)
        mark_left(list[i], 0);    /* 几点出门？看院门边的水牌 */
}

int main(void)
{
    Servant list[] = { {"A FU", 0, 0}, {"LI SHU", 0, 0}, {"ZHANG MA", 0, 0}, {"XIAO TAO", 0, 0} };
    mark_all(list, 4);
    for (int i = 0; i < 4; i++)
        printf("%s %d %d\n", list[i].name, list[i].left, list[i].hour);
    return 0;
}
```

- **Answer:** `void mark_left(Servant *s, int hour) { s->left = 1; s->hour = hour; }` and, in the loop,
  `mark_left(&list[i], H);`, where H is this PC's hour.
- **Required functions:** `mark_left` and `mark_all`.
- **The check:** the game calls `mark_all` on two or three of this PC's lists (4–6 servants, names from the pool) and
  reads the lists back with the Floor 5 interpreter (`ref`/read-back, see `artifacts/minic-notes.md` "Structs for
  Floor 5"). Every servant must have `left == 1` and `hour == H`. Untouched fields must stay unchanged. The first
  test's list is the one `main` uses.
- **Near-misses the tests must reject:**
  - the starter (nothing changes, a copy);
  - pointer and `->` but the hour still 0;
  - H from another PC;
  - only `list[0]` marked;
  - `left` set but `hour` not;
  - `s.left` on a pointer (the interpreter's error);
  - a call without `&` (the interpreter's error).
- **Result for the notebook and meta:** r4 = H.

## Per-PC data (from the seed, pure)

| Value | Range | Notes |
|---|---|---|
| H | 18, 19, 20 or 21 | the hour they left; the **hidden clue**. The board names the matching 时辰: 18 酉时, 19–20 戌时, 21 亥时 |
| servants | 2–3 lists of 4–6 | names from a pool of about 14 short pinyin names, each ≤ 11 chars (A FU, LI SHU, ZHANG MA, XIAO TAO, CHEN BO, LAO ZHOU, GUI ZHI, WANG SAO, ER GOU, CUI ER, SHUN ZI, LIU MA, DA NIU, QIU SHENG), with a Chinese form each for the scene (阿福, 李叔, 张妈, 小桃, 陈伯, 老周, 桂枝, 王嫂, 二狗, 翠儿, 顺子, 刘妈, 大牛, 秋生) |

No two servants in one list share a name. Test 1 has exactly as many names as the cave doors the room shows (the scene
draws names on the doors and bells). **Use 5 for test 1 on every PC**, so the Blender room has 5 doors and 5 bells.

## The hidden clue: the 水牌 by the courtyard gate

A small lacquered message board (水牌) hangs on the gatepost, half behind the gate's padded curtain. Brush writing on it,
drawn in code because it differs per PC:

> 冬至　**时辰**　**X 点**全院出门　往车站接少爷　— 管家

X is H in Chinese numerals (十八, 十九, 二十, 二十一). Clicking it gives a close-up and writes the clue to the notebook.
It glints after 120 s or after a hint (`kit/glint.ts`). The task box does **not** give H. Teacher mode shows it.

## Text (Chinese first, English second)

- **title:** 下人院 / The servants' courtyard
- **concept:** 结构体 · 用指针改一条记录 / structs · change a record through a pointer
- **story:**
  - 灯都亮着，名册上每个人都还"在家"。可是今晚，他们全都出门了。
  - Every lamp is lit, and the register says everyone is home. But tonight they all went out.
- **task:**
  - mark_left 改的是一份复印件，名册没变。让它接一个指针 Servant *s，用 s-> 改；调用时传 &list[i]，再填上出门的时间。
  - mark_left changes a copy, so the register stays the same. Make it take a pointer, Servant *s, change through s->,
    pass &list[i], and fill in the hour they left.
- **hints:**
  1. 传值等于复印：函数改的是复印件。要改原来那一条，就传它的地址 &list[i]。
     Passing by value makes a copy; the function changes the copy. To change the real record, pass its address &list[i].
  2. 指针用 ->，不用点号：s->left = 1; s->hour = hour; 几点出门？院门边的水牌上写着。
     A pointer uses ->, not a dot: s->left = 1; s->hour = hour; The hour is on the board by the courtyard gate.

## What the room does (for the scene)

- **Run, right:** for each servant in turn, the brush writes "X 点出门" beside the name in the register (a red tick),
  that servant's door lantern goes out, and the curtain sways once, as if someone has just gone through. When all are
  done, the bells under the eave stir together, softly, with no rope moving. Then the door to the next courtyard opens.
- **Run, wrong:**
  - Starter (copy): the brush writes, and the ink fades straight away, line by line; the register is unchanged.
  - Wrong hour: the times are written, then crossed out.
  - Only some marked: the rest stay lit.
- **Scares** (calm mode off): the bells ring one by one down the row, no rope moving. Steam rises from one 炕 through
  an open door: it is still warm. Never while the code runs or while the student types.
- **Felix:** the reused Floor 4 model (`src/floors/floor4/kit/felixModel.ts`) stands in the snow by the gate, seen
  from behind, small, looking at the doors.

## Blender markers (room 4), `M.<role>.<id>`

| Role · id | What |
|---|---|
| `camera.rest` | the rest view: from the gate side, the doors in a row, the table at the left or right, the bells under the eave |
| `focus.register` | close-up of the open register |
| `focus.bells` | the bell row |
| `focus.board` | the 水牌 on the gatepost |
| `display.register` | a flat quad over the register's right-hand page, for the names and ticks drawn in code; props: `cols` = 5, vertical writing |
| `display.board` | a flat quad on the 水牌 for the brush text drawn in code |
| `pickable.register`, `pickable.bells`, `pickable.board` | generous hit volumes |
| `clue.board` | the clue spot (props: `nudge_after` = 120) |
| `door.d1` … `door.d5` | each cave door; child objects: `lantern.d1` … `lantern.d5` (emissive, can be dimmed), `curtain.d1` … `curtain.d5` (separate objects, so they can sway) |
| `bell.b1` … `bell.b5` | each bell (separate objects; pivot at the hook) with `tag.b1` … `tag.b5` name-tag quads for names drawn in code |
| `flame.lamp` | the oil lamp on the table |
| `fx.steam` | where steam rises from a warm 炕 through an open door |
| `door.room5` | the exit to the next courtyard (a moon gate or a side door that can swing) |
| `character.felix` | where Felix stands |

The names on doors, tags and the register are drawn in code, so the baked textures leave those areas blank. Baked
Chinese text for decoration (a 对联 on the gate, "福" on doors) must be real glyphs and legible in close-ups.

/* Floor 5 · Bonus ★★★★  后堂 The back hall (artifacts/floor5-rooms-spec.md). The strongbox has a brass 字码锁: five rings
   of eight characters. The 账房's code book (暗码本) turns the five room results into five ring positions (data.ts, THE
   LOCK SCHEME); main fills them into Lock key. latest() starts with best = NULL and reads best->date (the "used a NULL"
   error). Concept: keep a pointer to the best record. Only once latest() is right is main's key read as the lock. */
import type { Bilingual, CheckStep, Program, RoomLogic } from '../../../engine/contract.ts';
import { decode, type Floor5Data, LETTER_FROM_ZH, type Letter, ringFeedback, suzhou } from '../data.ts';
import { lastLine, pointerIndex, pointerText, result, tryRun } from '../structs.ts';

const STARTER_LATEST = `const Letter *latest(const Letter box[], int n)
{
    const Letter *best = NULL;
    for (int i = 0; i < n; i++)
        if (box[i].date > best->date)
            best = &box[i];
    return best;
}`;
const ANSWER_LATEST = `const Letter *latest(const Letter box[], int n)
{
    const Letter *best = &box[0];
    for (int i = 1; i < n; i++)
        if (box[i].date > best->date)
            best = &box[i];
    return best;
}`;
const COMMENT = '    /* 暗码本：五个房间的结果 → 五个位置 */';

const source = (latest: string, key: readonly number[], comment: string) => `#include <stdio.h>
typedef struct { int date; char from[12]; } Letter;
typedef struct { int r1; int r2; int r3; int r4; int r5; } Lock;

${latest}

int main(void)
{
    Lock key = {${key.join(', ')}};${comment}
    printf("%d %d %d %d %d\\n", key.r1, key.r2, key.r3, key.r4, key.r5);
    return 0;
}`;

/* the father's last letter, unfolded in the finale (brush writing drawn in code) */
export const LETTER_TEXT: Bilingual[] = [
    {
        zh: '钟停了，车没来。我们都在站台上等你。',
        en: 'The clock stopped and the train did not come. We are all on the platform, waiting for you.',
    },
    {
        zh: '这口钟是你舅舅在他的第一间工坊做的。要让时间再走起来，得回到那里去。',
        en: 'Your uncle made this clock in his first workshop. To make time move again, you must go back there.',
    },
    { zh: '——父 怀远　冬至夜', en: '— Father, Huaiyuan, the night of 冬至' },
];

/* the code book card over the desk (display.codebook): one row per room, six numbers in 苏州码子, each with its ring
   position in plain digits */
export const codebookRows = (d: Floor5Data): { room: number; cells: { n: number; suzhou: string; pos: number }[] }[] =>
    d.room6.codebook.map((row) => ({ room: row.room, cells: row.cells.map((c) => ({ ...c, suzhou: suzhou(c.n) })) }));

/* the worked example at the head of the code book. 305 is never a number in a real row (the tests look at many PCs), so
   it cannot be taken for one. */
export const BOOK_EXAMPLE = { n: 305, suzhou: suzhou(305), pos: 4 };

/* the rings' characters (ring.r1 … ring.r5, slots 1-8) */
export const ringChars = (d: Floor5Data): string[][] => d.room6.rings;

/* the letters in the strongbox (bundle 1), for the scene: date, sender in Chinese */
export const boxLetters = (d: Floor5Data): { date: number; zh: string }[] =>
    d.room6.tests[0].map((l) => ({ date: l.date, zh: LETTER_FROM_ZH[l.from] ?? l.from }));

/* the ending card, with this PC's phrase */
export const endingText = (d: Floor5Data): Bilingual[] => [
    {
        zh: '一整个家，都去车站接他了。车没有来。没有人忘记他。',
        en: 'A whole household went to the station to meet him. The train never came. Nobody forgot him.',
    },
    {
        zh: `他们留下的话是「${d.room6.phrase}」`,
        en: `The words they left: 「${d.room6.phrase}」 (${d.room6.meaning})`,
    },
    {
        zh: '每一条记录都有几个字段；一个指针，指向其中一条。',
        en: 'Every record has fields; a pointer points to one of them.',
    },
    {
        zh: '钟是舅舅在第一间工坊做的。下一层：回到一切开始的地方。',
        en: 'Uncle made the clock in his first workshop. Next floor: back to where it all began.',
    },
    { zh: '第五层通关！', en: 'Floor 5 is done!' },
];

/* the spec's two hints (also shown on the code book after a lock-out) */
export const LOCK_HINTS: Bilingual[] = [
    {
        zh: '先翻笔记本：第 1 间的结果在第 1 行里找，第 2 间的在第 2 行里找……（苏州码子对照账房算盘上的铜条）。找到后，它下面的红字就是这个环要填的数。',
        en: "Open the notebook: look for room 1's result in row 1, room 2's in row 2… (for 苏州码子, see the brass strip on the abacus in the counting house). The red number below it is what that ring needs.",
    },
    {
        zh: '锁只说对了几个，不说是哪几个，所以别一个一个试。五行从头查一遍：行对不对？苏州码子认对了吗？填的是下面的红字吗？',
        en: 'The lock says how many are right, not which, so do not try numbers one by one. Check all five: the right row? the 苏州码子 read correctly? the red number below it?',
    },
];

const latestIndex = (box: readonly Letter[]) => box.reduce((b, l, i) => (l.date > box[b].date ? i : b), 0);

export const room6: RoomLogic<Floor5Data> = {
    id: 6,
    codeVersion: 1,
    stars: 4,
    bonus: true,
    label: { zh: '附加关', en: 'BONUS', short: '★' },
    text(d, teacher) {
        const R = d.room6;
        const n = R.tests[0].length;
        return {
            zh: {
                title: '后堂',
                concept: '结构体指针 · 记住最好的一条记录',
                story: '后堂的窑洞里，祖母的椅子还在。保险箱上一把铜字码锁，五个环，每环八个字。桌上方挂着账房的暗码本，旁边一捆信。',
                note: teacher
                    ? `本机：「${R.phrase}」，key = {${R.positions.join(', ')}}，结果 ${R.results.join(' · ')}（老师可见）　·　best 一开始不能是 NULL`
                    : '五个房间的结果 → 暗码本 → 五个位置（1–8）　·　best 一开始不能是 NULL',
                task: 'latest 一开始让 best 是 NULL，第一次比较就出错了。让 best 先指向 &box[0]，从 i = 1 开始比。再用暗码本把五个结果换成五个位置，填进 key。',
                call: '一捆信 → box（每封有日期 date），返回最近那封的地址；main 打印的五个数交给字码锁',
            },
            en: {
                title: 'The back hall',
                concept: 'pointers to structs · keep a pointer to the best record',
                story: "In the back hall's cave vault the grandmother's chair still stands. The strongbox has a brass letter lock: five rings of eight characters. Over the desk hangs the counting house's code book; beside the box, a bundle of letters.",
                note: teacher
                    ? `this PC: 「${R.phrase}」, key = {${R.positions.join(', ')}}, results ${R.results.join(' · ')} (teacher only) · best must not start as NULL`
                    : 'five room results → the code book → five positions (1–8) · best must not start as NULL',
                task: 'latest starts with best = NULL, so the first comparison fails. Point best at &box[0] first and compare from i = 1. Then turn the five results into five positions with the code book, and fill key.',
                call: 'a bundle of letters → box (each with a date), returns the address of the latest; the five numbers main prints go to the lock',
            },
            calls: [`latest(box, ${n})`, '…'],
        };
    },
    hints() {
        return LOCK_HINTS;
    },
    fn: 'latest',
    starter: () => source(STARTER_LATEST, [0, 0, 0, 0, 0], COMMENT),
    answer: (d) => source(ANSWER_LATEST, d.room6.positions, ''),
    hidden: (d) => d.room6.positions.join(' '),
    check(p: Program, d: Floor5Data) {
        const R = d.room6;
        const steps: CheckStep[] = [];
        for (const [k, box] of R.tests.entries()) {
            const n = box.length;
            const at = latestIndex(box);
            const call = `latest(${k === 0 ? 'box' : `bundle${k + 1}`}, ${n})`;
            const want = `&box[${at}]`;
            const tried = tryRun(p, 'latest', [box.map((l) => ({ ...l })), n]);
            if (!tried.ok) {
                steps.push({ call, got: '—', want, good: false, note: tried.error });
                const nul = /NULL/.test(tried.error.en);
                return result(
                    false,
                    steps,
                    nul
                        ? {
                              zh: `灯暗了一下。best 一开始是 NULL，它什么也没指着，best->date 读不出来。先让 best 指向 &box[0]，再从 i = 1 开始比。`,
                              en: 'The lamp dims. best starts as NULL: it points at nothing, so best->date cannot be read. Point best at &box[0] first, then compare from i = 1.',
                          }
                        : { zh: `程序停下了：${tried.error.zh}`, en: `The program stopped: ${tried.error.en}` },
                    tried.raw,
                );
            }
            const got = pointerIndex(tried.r.value);
            const good = got === at;
            steps.push({ call, got: pointerText(tried.r.value, 'box'), want, good });
            if (good) continue;
            const earliest = box.reduce((b, l, i) => (l.date < box[b].date ? i : b), 0);
            if (got === earliest)
                return result(false, steps, {
                    zh: `latest 找到的是最早的一封（${box[earliest].date}）：比较的方向反了。日期大的才是最近的：box[i].date > best->date。`,
                    en: `latest found the earliest letter (${box[earliest].date}): the comparison is the wrong way round. The later date is the bigger one: box[i].date > best->date.`,
                });
            if (got === 0)
                return result(false, steps, {
                    zh: `latest 一直指着第一封信：best 从来没有换过。找到更近的，就 best = &box[i];`,
                    en: 'latest always points at the first letter: best never moves on. When a letter is later, best = &box[i];',
                });
            if (at === n - 1)
                return result(false, steps, {
                    zh: `最近的一封是最后一封（box[${n - 1}]），latest 没看到它：循环要一直走到 i < n。`,
                    en: `The latest letter is the last one (box[${n - 1}]) and latest never reached it: the loop must run while i < n.`,
                });
            return result(false, steps, {
                zh: `这一捆 ${n} 封信，最近的是 box[${at}]（${box[at].date}），可 latest 返回的是 ${pointerText(tried.r.value, 'box')}。`,
                en: `This bundle has ${n} letters; the latest is box[${at}] (${box[at].date}), but latest returned ${pointerText(tried.r.value, 'box')}.`,
            });
        }
        const wantKey = R.positions.join(' ');
        const m = tryRun(p, 'main', []);
        if (!m.ok) {
            steps.push({ call: 'main()', got: '—', want: wantKey, good: false, note: m.error });
            return result(
                false,
                steps,
                {
                    zh: `latest() 没问题了，可 main 停下了：${m.error.zh}`,
                    en: `latest() works now, but main stopped: ${m.error.en}`,
                },
                m.raw,
            );
        }
        const typed = lastLine(m.r.output);
        const nums = typed.split(/\s+/).map(Number);
        const rings =
            nums.length === 5 && nums.every(Number.isInteger)
                ? ringFeedback(d, nums)
                : [false, false, false, false, false];
        const good = rings.every(Boolean);
        steps.push({ call: 'main() → 字码锁 lock', got: typed || '—', want: wantKey, good, output: m.r.output });
        if (good)
            return result(true, steps, {
                zh: `五个环咔哒咔哒转到位，锁上连成一句：${R.phrase}。保险箱开了。`,
                en: `The rings click into place, and the lock reads: ${R.phrase} (${R.meaning}). The strongbox opens.`,
            });
        if (nums.length === 5 && nums.every((x) => x === 0))
            return result(false, steps, {
                zh: 'latest() 没问题了，可 key 还是 0 0 0 0 0。用暗码本：第 1 间的结果在第 1 行里找，它下面的红字就是第 1 个环要填的数；第 2 间查第 2 行……',
                en: "latest() works now, but key is still 0 0 0 0 0. Use the code book: find room 1's result in row 1; the red number below it is what ring 1 needs. Room 2 is row 2…",
            });
        if (nums.length === 5 && nums.every((x, k) => x === R.results[k]))
            return result(false, steps, {
                zh: '你填的是五个房间的结果。锁要的是位置：在暗码本里找到每个结果，填它下面的红字（1–8）。',
                en: 'Those are the five room results. The lock wants positions: find each result in the code book and fill in the red number below it (1–8).',
            });
        if (nums.length !== 5 || !nums.every((x) => Number.isInteger(x) && x >= 1 && x <= 8))
            return result(false, steps, {
                zh: '字码锁每个环只有 1 到 8 八个位置，key 要填五个 1–8 的数。',
                en: 'Each ring has only positions 1 to 8: key needs five numbers from 1 to 8.',
            });
        /* only how many are right, never which: a student reads the code book instead of trying 1 to 8 ring by ring */
        const count = rings.filter(Boolean).length;
        return result(false, steps, {
            zh: `锁上转出了「${decode(d, nums)}」。五个环里对了 ${count} 个，五个环都转了回去。对照暗码本再查一遍：第 1 间的结果查第 1 行，第 2 间的查第 2 行……`,
            en: `The lock shows 「${decode(d, nums)}」. ${count} of the 5 rings ${count === 1 ? 'is' : 'are'} right, and all five spin back. Check the code book again: room 1's result in row 1, room 2's in row 2…`,
        });
    },
    nearMisses: [
        {
            what: 'compares the wrong way (earliest)',
            find: () => 'box[i].date > best->date',
            replace: () => 'box[i].date < best->date',
        },
        { what: 'best never moves', find: () => 'best = &box[i];', replace: () => 'best = &box[0];' },
        { what: 'loop stops before the last letter', find: () => 'i < n;', replace: () => 'i < n - 1;' },
        {
            what: 'key left as zeros',
            find: (d) => `{${d.room6.positions.join(', ')}}`,
            replace: () => '{0, 0, 0, 0, 0}',
        },
        {
            what: 'the five results typed in instead of positions',
            find: (d) => `{${d.room6.positions.join(', ')}}`,
            replace: (d) => `{${d.room6.results.join(', ')}}`,
        },
        {
            what: 'one ring misread (row 1)',
            find: (d) => `{${d.room6.positions.join(', ')}}`,
            replace: (d) => `{${[(d.room6.positions[0] % 8) + 1, ...d.room6.positions.slice(1)].join(', ')}}`,
        },
    ],
};

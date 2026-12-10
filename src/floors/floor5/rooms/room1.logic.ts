/* Floor 5 · Room 1 ★  门房 The gate house (artifacts/floor5-rooms-spec.md). The river gate is ajar; the gate book lies
   open at tonight: lanterns bought to light the boy's way home, qty at price 大洋 each. cost(e) multiplies by the day
   (冬月初九, 9 on every PC) instead of the price. Everything is in the task box and the code: no hidden clue.
   Concept: read one record's fields. One fix: e.qty * e.price. */
import type { CheckStep, Program, RoomLogic } from '../../../engine/contract.ts';
import { amount, type Entry, type Floor5Data, ITEM_ZH } from '../data.ts';
import { entryCell, result, tryRun, zhNumber } from '../structs.ts';

const source = (d: Floor5Data, body: string) => `#include <stdio.h>
typedef struct {
    int day;          /* 冬月几日 */
    char item[12];
    int qty;          /* 几个 */
    int price;        /* 每个几块大洋 */
} Entry;

int cost(Entry e)
{
    ${body}
}

int main(void)
{
    Entry e = ${entryCell(d.room1.tests[0])};
    printf("%d\\n", cost(e));
    return 0;
}`;

const STARTER = 'return e.qty * e.day;';
const ANSWER = 'return e.qty * e.price;';

/* one gate-book line as the scene brushes it on display.book: 冬月初九　灯笼　六个　每个四块大洋 */
export const bookLine = (e: Entry): string =>
    `冬月初${zhNumber(e.day)}　${ITEM_ZH[e.item] ?? e.item}　${zhNumber(e.qty)}个　每个${zhNumber(e.price)}块大洋`;
/* the right-hand page: tonight's entries, the lantern first */
export const bookLines = (d: Floor5Data): string[] => d.room1.tests.map(bookLine);

export const room1: RoomLogic<Floor5Data> = {
    id: 1,
    codeVersion: 1,
    stars: 1,
    label: { zh: '第 1 间', en: 'ROOM 1', short: '1' },
    text(d, teacher) {
        const e = d.room1.tests[0];
        const r1 = amount(e);
        return {
            zh: {
                title: '门房',
                concept: '结构体 · 读一条记录的字段',
                story: '河边的黑漆大门半开着。门房的灯还亮着，门簿翻在今晚这一页：给少爷回家照路的灯笼。',
                note: teacher
                    ? `本机：灯笼 ${e.qty} 个 × 每个 ${e.price} 块 = ${r1}（老师可见）　·　改一处：乘错了字段`
                    : `今晚门簿上：灯笼 ${e.qty} 个，每个 ${e.price} 块大洋　·　改一处：乘错了字段`,
                task: 'cost(e) 要算这一条花了多少块大洋：个数 × 每个的价钱。现在它乘的是日子（冬月初九的 9）。',
                call: '门簿上的一条 → e（day 日子，qty 几个，price 每个几块）',
            },
            en: {
                title: 'The gate house',
                concept: "structs · read one record's fields",
                story: "The black-lacquered river gate stands ajar. The lodge lamp is still lit, the gate book open at tonight: lanterns to light the boy's way home.",
                note: teacher
                    ? `this PC: ${e.qty} lanterns × ${e.price} each = ${r1} (teacher only) · one fix: the wrong field`
                    : `tonight's entry: ${e.qty} lanterns at ${e.price} silver dollars each · one fix: the wrong field`,
                task: 'cost(e) should give what this entry cost in silver dollars: how many × the price of one. Right now it multiplies by the day (the 9 of 冬月初九).',
                call: 'one gate-book entry → e (day, qty how many, price of one)',
            },
            calls: [`cost(${entryCell(e)})`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: '一条记录有好几个字段：e.day 是日子，e.qty 是几个，e.price 是每个几块。花了多少钱 = 个数 × 单价。',
                en: 'A record has several fields: e.day is the day, e.qty how many, e.price the price of one. The cost is how many × the price of one.',
            },
            {
                zh: 'return e.qty * e.price; 那个 9 是日子（冬月初九），不是价钱。',
                en: 'return e.qty * e.price; The 9 is the day (冬月初九), not the price.',
            },
        ];
    },
    fn: 'cost',
    starter: (d) => source(d, STARTER),
    answer: (d) => source(d, ANSWER),
    check(p: Program, d: Floor5Data) {
        const steps: CheckStep[] = [];
        for (const e of d.room1.tests) {
            const call = `cost(${entryCell(e)})`;
            const want = amount(e);
            const tried = tryRun(p, 'cost', [{ ...e }]);
            if (!tried.ok) {
                steps.push({ call, got: '—', want: String(want), good: false, note: tried.error });
                return result(
                    false,
                    steps,
                    { zh: `程序停下了：${tried.error.zh}`, en: `The program stopped: ${tried.error.en}` },
                    tried.raw,
                );
            }
            const got = tried.r.value;
            const good = got === want;
            steps.push({ call, got: String(got), want: String(want), good });
            if (good) continue;
            const what = ITEM_ZH[e.item] ?? e.item;
            if (got === e.qty * e.day)
                return result(false, steps, {
                    zh: `灯一盏接一盏亮起来，${e.day} 盏全亮了，又一盏盏灭了：${e.qty} × ${e.day} 乘的是日子。每个几块大洋在 e.price 里。`,
                    en: `The lanterns light one after another, all ${e.day} of them, then flicker out: ${e.qty} × ${e.day} multiplies by the day. The price of one is in e.price.`,
                });
            if (got === e.qty)
                return result(false, steps, {
                    zh: `${got} 只是个数（${e.qty} 个${what}）。还要乘上每个的价钱 e.price。`,
                    en: `${got} is only how many (${e.qty} × ${e.item}). Multiply by the price of one, e.price.`,
                });
            if (got === e.price)
                return result(false, steps, {
                    zh: `${got} 只是一个的价钱。买了 ${e.qty} 个，要乘上个数 e.qty。`,
                    en: `${got} is the price of one. There are ${e.qty} of them: multiply by e.qty.`,
                });
            if (got === e.qty + e.price)
                return result(false, steps, {
                    zh: `${e.qty} + ${e.price} = ${got}：个数和价钱要相乘，不是相加。`,
                    en: `${e.qty} + ${e.price} = ${got}: multiply how many by the price, do not add them.`,
                });
            return result(false, steps, {
                zh: `${what} ${e.qty} 个，每个 ${e.price} 块，一共应该是 ${want}，可 cost 算出 ${got}。`,
                en: `${e.qty} × ${e.item} at ${e.price} each should cost ${want}, but cost gives ${got}.`,
            });
        }
        const e = d.room1.tests[0];
        return result(true, steps, {
            zh: `门簿上这一条画了个红圈。路边的灯笼一盏接一盏亮了，${e.qty} 盏，从大门一直亮到里面。`,
            en: `The entry gets a red circle. The lanterns along the path light one after another, ${e.qty} of them, from the gate inwards.`,
        });
    },
    nearMisses: [
        { what: 'only e.qty', find: () => ANSWER, replace: () => 'return e.qty;' },
        { what: 'only e.price', find: () => ANSWER, replace: () => 'return e.price;' },
        { what: 'qty + price', find: () => ANSWER, replace: () => 'return e.qty + e.price;' },
        { what: 'qty * qty', find: () => ANSWER, replace: () => 'return e.qty * e.qty;' },
    ],
};

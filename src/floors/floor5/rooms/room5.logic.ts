/* Floor 5 · Room 5 ★★★  戏台院 The opera-stage courtyard (artifacts/floor5-rooms-spec.md). At the stage front lies the
   red 礼单 of Clara's wedding (1924). A slip pasted inside its cover says how the gifts were sorted: 男方亲友 记作 a ·
   女方亲友 记作 b · 商号宾客 记作 c (a permutation of 1, 2, 3 per PC): the hidden clue. tally() only counts the gifts
   of a side; it must also total their value, and main must ask for the bride's side.
   Concept: count and total records by a field, return a struct. Two parts + the clue. */
import type { Bilingual, CheckStep, Program, RoomLogic } from '../../../engine/contract.ts';
import { type Floor5Data, GIFTS_MAIN, GIVER_ZH, SIDE_ZH, type Tally, tallyOf } from '../data.ts';
import { giftCell, initRows, lastLine, result, tryRun, zhNumber } from '../structs.ts';

const STARTER_IF = '        if (g[i].side == side) t.count++;';
const ANSWER_IF = `        if (g[i].side == side) {
            t.count++;
            t.total += g[i].value;
        }`;
const COMMENT = '    /* 女方亲友记作几？看礼单封面里的纸条 */';

/* (no blank line between the typedefs and tally: it keeps the starter at 20 lines) */
const source = (d: Floor5Data, body: string, side: number, comment: string) => {
    const g = d.room5.tests[0];
    return `#include <stdio.h>
typedef struct { char from[12]; int side; int value; } Gift;
typedef struct { int count; int total; } Tally;
Tally tally(Gift g[], int n, int side)
{
    Tally t = {0, 0};
    for (int i = 0; i < n; i++)
${body}
    return t;
}

int main(void)
{
    Gift g[] = {
${initRows(g.map(giftCell), '        ', 3, ' };')}
    Tally t = tally(g, ${g.length}, ${side});${comment}
    printf("%d %d\\n", t.count, t.total);
    return 0;
}`;
};

/* the slip inside the 礼单 cover (the hidden clue), as the scene draws it on display.cover */
export const coverText = (d: Floor5Data): string =>
    `${SIDE_ZH.groom} 记作${zhNumber(d.room5.groom)} · ${SIDE_ZH.bride} 记作${zhNumber(d.room5.bride)} · ${SIDE_ZH.shop} 记作${zhNumber(d.room5.shop)}`;
/* the open 礼单 page (list 1, main's list) for display.lidan: giver in Chinese, side, value */
export const lidanRows = (d: Floor5Data): { zh: string; side: number; value: number; bride: boolean }[] =>
    d.room5.tests[0].map((g) => ({
        zh: GIVER_ZH[g.from] ?? g.from,
        side: g.side,
        value: g.value,
        bride: g.side === d.room5.bride,
    }));

/* what the notebook writes once the slip is found */
export const clueText = (d: Floor5Data): Bilingual => ({
    zh: `礼单封面里的纸条：女方亲友记作${zhNumber(d.room5.bride)}（b = ${d.room5.bride}）`,
    en: `the slip inside the gift list's cover: the bride's side is ${d.room5.bride} (b = ${d.room5.bride})`,
});

const line = (t: Partial<Tally> | undefined) => (t ? `${t.count ?? '?'} ${t.total ?? '?'}` : '—');
/* main's printed line on the right answer: the bride's side in list 1 */
export const mainLine = (d: Floor5Data): string => line(tallyOf(d.room5.tests[0], d.room5.bride));

export const room5: RoomLogic<Floor5Data> = {
    id: 5,
    codeVersion: 1,
    stars: 3,
    label: { zh: '第 5 间', en: 'ROOM 5', short: '5' },
    text(d, teacher) {
        const b = d.room5.bride;
        const n = GIFTS_MAIN;
        return {
            zh: {
                title: '戏台院',
                concept: '结构体 · 按字段计数、求和，返回一个结构体',
                story: '1924 年，克拉拉在这个戏台前嫁给了孟怀远。台前桌上摊着那场婚礼的红礼单。戏台边站着一排纸扎人，眼睛没有点。',
                note: teacher
                    ? `本机：女方亲友 b = ${b}，男方 ${d.room5.groom}，商号 ${d.room5.shop}（老师可见）　·　两处：if 的 { }、main 里的号`
                    : '女方亲友记作几？写在礼单封面里的纸条上（在房间里找）　·　两处：if 的 { }、main 里的号',
                task: 'tally 只数了几份礼，没把礼的价值加进 total。让 if 管两句：count 加一，total 加上 g[i].value。再在 main 里填上女方亲友的号。',
                call: `礼单 → g（${n} 份礼），哪一方 → side；返回 Tally {count, total}`,
            },
            en: {
                title: 'The opera-stage courtyard',
                concept: 'structs · count and total by a field, return a struct',
                story: 'Here in 1924 Clara married 孟怀远, before this stage. The red gift list of that wedding lies open on the table at the stage front. Paper figures stand in a row by the stage, their eyes left undotted.',
                note: teacher
                    ? `this PC: bride's side b = ${b}, groom ${d.room5.groom}, shops ${d.room5.shop} (teacher only) · two fixes: the if's { }, the side in main`
                    : "what number is the bride's side? It is on the slip inside the gift list's cover (find it in the room) · two fixes: the if's { }, the side in main",
                task: "tally only counts the gifts; it never adds their value to total. Make the if do two things: count++ and total += g[i].value. Then put the bride's side number in main.",
                call: `the gift list → g (${n} gifts), which side → side; returns Tally {count, total}`,
            },
            calls: [`tally(g, ${n}, side)`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: 'if 后面不加 { }，只管一句。要做两件事（count 加一，total 加上 g[i].value），用 { } 把两句包起来。',
                en: 'An if without { } controls one statement. To do two things (count up, add g[i].value to total), put both inside { }.',
            },
            {
                zh: 'main 里的 0 不是任何一方的号。礼单封面里贴着一张纸条：女方亲友记作几？把它填进 tally。',
                en: "The 0 in main is no side's number. A slip is pasted inside the gift list's cover: what is the bride's side? Put that number in the call to tally.",
            },
        ];
    },
    fn: 'tally',
    starter: (d) => source(d, STARTER_IF, 0, COMMENT),
    answer: (d) => source(d, ANSWER_IF, d.room5.bride, ''),
    hidden: (d) => String(d.room5.bride),
    check(p: Program, d: Floor5Data) {
        const R = d.room5;
        const steps: CheckStep[] = [];
        for (const [k, gifts] of R.tests.entries()) {
            const n = gifts.length;
            for (const side of [1, 2, 3]) {
                const call = `tally(${k === 0 ? 'g' : `list${k + 1}`}, ${n}, ${side})`;
                const want = tallyOf(gifts, side);
                const tried = tryRun(p, 'tally', [gifts.map((g) => ({ ...g })), n, side]);
                if (!tried.ok) {
                    steps.push({ call, got: '—', want: line(want), good: false, note: tried.error });
                    return result(
                        false,
                        steps,
                        { zh: `程序停下了：${tried.error.zh}`, en: `The program stopped: ${tried.error.en}` },
                        tried.raw,
                    );
                }
                const got = (tried.r.value ?? {}) as Partial<Tally>;
                const good = got.count === want.count && got.total === want.total;
                steps.push({ call, got: line(got), want: line(want), good });
                if (good) continue;
                const all = gifts.reduce((t, g) => t + g.value, 0);
                const mine = gifts.filter((g) => g.side === side);
                if (got.count === want.count && got.total === 0)
                    return result(false, steps, {
                        zh: '礼单上的行一行行打了勾，可"合计"那一栏一直是空的，桌上的灯笼暗了一下：只数了个数，total 还是 0。if 要管两句：用 { } 把 t.total += g[i].value; 也包进去。',
                        en: 'The lines tick one by one, but the total column stays blank and the lantern over the table gutters: only the count, total is still 0. The if must do two things: put t.total += g[i].value; inside { } too.',
                    });
                if (got.count === want.count && got.total === want.count)
                    return result(false, steps, {
                        zh: `total 和 count 一样，都是 ${want.count}：每份礼加的是 1。要加的是礼的价值 g[i].value。`,
                        en: `total equals count, ${want.count}: each gift added 1. Add the gift's value, g[i].value.`,
                    });
                if (got.count === want.count && got.total === all && all !== want.total)
                    return result(false, steps, {
                        zh: `total 是 ${all}：所有的礼都加进去了，不管是哪一方。t.total += g[i].value; 要放在 if 的 { } 里面。`,
                        en: `total is ${all}: every gift was added, whatever its side. t.total += g[i].value; belongs inside the if's { }.`,
                    });
                if (got.count === want.count && mine.length > 1 && got.total === mine[mine.length - 1].value)
                    return result(false, steps, {
                        zh: `total 只剩最后一份礼的 ${got.total}：t.total = 把前面的冲掉了。要写 t.total +=。`,
                        en: `total holds only the last gift, ${got.total}: t.total = throws away the earlier ones. Write t.total +=.`,
                    });
                return result(false, steps, {
                    zh: `第 ${side} 方有 ${want.count} 份礼，合计 ${want.total}，可 tally 返回的是 ${line(got)}。`,
                    en: `Side ${side} has ${want.count} gifts worth ${want.total}, but tally returned ${line(got)}.`,
                });
            }
        }
        const want = mainLine(d);
        const m = tryRun(p, 'main', []);
        if (!m.ok) {
            steps.push({ call: 'main()', got: '—', want, good: false, note: m.error });
            return result(
                false,
                steps,
                {
                    zh: `tally 已经对了，可 main 停下了：${m.error.zh}`,
                    en: `tally works now, but main stopped: ${m.error.en}`,
                },
                m.raw,
            );
        }
        const got = lastLine(m.r.output);
        const good = got === want;
        steps.push({ call: 'main()', got: got || '—', want, good, output: m.r.output });
        if (good)
            return result(true, steps, {
                zh: '礼单上女方亲友的几行一行行亮起来，红字变成了金字。最后一行是舅舅的：西洋座钟一座。戏台的幕自己拉开了。空台上立着那口钟，指针停在 23:59。送钟……送终。舅舅是外国人，他不知道。',
                en: "On the gift list the bride's lines light one by one, red ink turning to gold. The last is Uncle's: a European mantel clock. The stage curtain draws back by itself. On the empty stage stands the clock, its hands at 23:59. A clock as a gift sounds like 'seeing someone to their death'. Uncle was foreign; he didn't know.",
            });
        const sideOf = (s: number) => (s === R.groom ? SIDE_ZH.groom : SIDE_ZH.shop);
        for (const s of [R.groom, R.shop])
            if (got === line(tallyOf(R.tests[0], s)))
                return result(false, steps, {
                    zh: `${sideOf(s)}的几行亮了一下，又暗了：这是第 ${s} 方（${sideOf(s)}）的礼。女方亲友记作几？看礼单封面里的纸条。`,
                    en: `The ${s === R.groom ? "groom's" : "shops'"} lines light, then fade: that is side ${s}. What is the bride's side? Look at the slip inside the gift list's cover.`,
                });
        return result(false, steps, {
            zh: `tally 已经对了，可 main 打印的是 ${got || '（什么也没有）'}：main 里问的不是女方亲友（还是 0 号？）。看礼单封面里的纸条。`,
            en: `tally works now, but main prints ${got || '(nothing)'}: main does not ask for the bride's side (still side 0?). Look at the slip inside the gift list's cover.`,
        });
    },
    nearMisses: [
        {
            what: 'braces but no total',
            find: () => '            t.total += g[i].value;\n',
            replace: () => '',
        },
        {
            what: 'total outside the if (no braces)',
            find: () => `    for (int i = 0; i < n; i++)\n${ANSWER_IF}`,
            replace: () =>
                '    for (int i = 0; i < n; i++) {\n        if (g[i].side == side)\n            t.count++;\n        t.total += g[i].value;\n    }',
        },
        { what: 't.total += 1', find: () => 't.total += g[i].value;', replace: () => 't.total += 1;' },
        { what: 't.total = g[i].value', find: () => 't.total += g[i].value;', replace: () => 't.total = g[i].value;' },
        {
            what: "the groom's code in main",
            find: (d) => `tally(g, ${GIFTS_MAIN}, ${d.room5.bride})`,
            replace: (d) => `tally(g, ${GIFTS_MAIN}, ${d.room5.groom})`,
        },
        {
            what: "another PC's b (the shops' code)",
            find: (d) => `tally(g, ${GIFTS_MAIN}, ${d.room5.bride})`,
            replace: (d) => `tally(g, ${GIFTS_MAIN}, ${d.room5.shop})`,
        },
    ],
};

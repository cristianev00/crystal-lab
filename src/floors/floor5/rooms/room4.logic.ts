/* Floor 5 · Room 4 ★★★  下人院 The servants' courtyard (artifacts/floor5-room4-spec.md). Every lamp is lit and the
   register says every servant is home; in truth, that night at H o'clock (18-21, per PC) they all went out to the station to meet
   the young master. The hour is on the 水牌 by the courtyard gate (the hidden clue); the task box does not say it.
   Concept: change a record through a pointer.
   Three fixes: mark_left takes a Servant *s, writes through s->, and mark_all passes &list[i] and the hour H. */
import type { Bilingual, CheckStep, Program, RoomLogic } from '../../../engine/contract.ts';
import { type Floor5Data, register, type Servant } from '../data.ts';
import { result, servantInit, servantLine, shichen, tryRun, zhNumber } from '../structs.ts';

/* `param` is mark_left's first parameter, `body` its two lines, `call` the loop's line (with its comment, if any) */
const source = (d: Floor5Data, param: string, body: string, call: string) => {
    const list = register(d.room4.tests[0]);
    return `#include <stdio.h>

typedef struct {
    char name[12];
    int left;      /* 1 = 已出门 */
    int hour;      /* 几点出门 */
} Servant;

void mark_left(${param}, int hour)
{
${body}
}

void mark_all(Servant list[], int n)
{
    for (int i = 0; i < n; i++)
        ${call}
}

int main(void)
{
    Servant list[] = {
${servantInit(list, '        ')}
    };
    mark_all(list, ${list.length});
    for (int i = 0; i < ${list.length}; i++)
        printf("%s %d %d\\n", list[i].name, list[i].left, list[i].hour);
    return 0;
}`;
};

const STARTER_BODY = '    s.left = 1;\n    s.hour = hour;';
const ANSWER_BODY = '    s->left = 1;\n    s->hour = hour;';

/* the 水牌 by the gate (the hidden clue), as the scene brushes it on display.board: the 时辰 that H falls in
   (18 酉时, 19 and 20 戌时, 21 亥时) and H in Chinese numerals */
export const boardText = (d: Floor5Data): string =>
    `冬至　${shichen(d.room4.hour)}　${zhNumber(d.room4.hour)}点全院出门　往车站接少爷　— 管家`;

/* what the notebook writes once the 水牌 is found (kit/notebook.ts of the next wave) */
export const clueText = (d: Floor5Data): Bilingual => ({
    zh: `院门边的水牌：${zhNumber(d.room4.hour)}点全院出门（H = ${d.room4.hour}）`,
    en: `the board by the gate: everyone went out at ${d.room4.hour}:00 (H = ${d.room4.hour})`,
});

/* the call line of the answer (the near-misses edit it) */
const answerCall = (d: Floor5Data) => `mark_left(&list[i], ${d.room4.hour});`;

export const room4: RoomLogic<Floor5Data> = {
    id: 4,
    codeVersion: 1,
    stars: 3,
    label: { zh: '第 4 间', en: 'ROOM 4', short: '4' },
    text(d, teacher) {
        const H = d.room4.hour;
        const n = d.room4.tests[0].length;
        return {
            zh: {
                title: '下人院',
                concept: '结构体 · 用指针改一条记录',
                story: '灯都亮着，名册上每个人都还"在家"。可是今晚，他们全都出门了。',
                note: teacher
                    ? `本机：H = ${H}（${zhNumber(H)}点，老师可见）　·　三处：Servant *s、s->、&list[i]`
                    : '几点出门？写在院门边的水牌上（在房间里找）　·　三处：Servant *s、s->、&list[i]',
                task: 'mark_left 改的是一份复印件，名册没变。让它接一个指针 Servant *s，用 s-> 改；调用时传 &list[i]，再填上出门的时间。',
                call: `名册 → list（${n} 个人，都还"在家"：left = 0）`,
            },
            en: {
                title: "The servants' courtyard",
                concept: 'structs · change a record through a pointer',
                story: 'Every lamp is lit, and the register says everyone is home. But tonight they all went out.',
                note: teacher
                    ? `this PC: H = ${H} (teacher only) · three things: Servant *s, s->, &list[i]`
                    : 'what hour did they leave? It is on the board by the courtyard gate (find it in the room) · three things: Servant *s, s->, &list[i]',
                task: 'mark_left changes a copy, so the register stays the same. Make it take a pointer, Servant *s, change through s->, pass &list[i], and fill in the hour they left.',
                call: `the register → list (${n} servants, all "home": left = 0)`,
            },
            calls: [`mark_all(list, ${n})`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: '传值等于复印：函数改的是复印件。要改原来那一条，就传它的地址 &list[i]。',
                en: 'Passing by value makes a copy; the function changes the copy. To change the real record, pass its address &list[i].',
            },
            {
                zh: '指针用 ->，不用点号：s->left = 1; s->hour = hour; 几点出门？院门边的水牌上写着。',
                en: 'A pointer uses ->, not a dot: s->left = 1; s->hour = hour; The hour is on the board by the courtyard gate.',
            },
        ];
    },
    fn: ['mark_left', 'mark_all'],
    starter: (d) => source(d, 'Servant s', STARTER_BODY, 'mark_left(list[i], 0);    /* 几点出门？看院门边的水牌 */'),
    answer: (d) => source(d, 'Servant *s', ANSWER_BODY, answerCall(d)),
    hidden: (d) => String(d.room4.hour),
    check(p: Program, d: Floor5Data) {
        const H = d.room4.hour;
        const steps: CheckStep[] = [];
        for (const names of d.room4.tests) {
            const n = names.length;
            const call = `mark_all(list, ${n})`;
            const want = names.map((name) => ({ name, left: 1, hour: H }));
            const tried = tryRun(p, 'mark_all', [register(names), n]);
            if (!tried.ok) {
                steps.push({ call, got: '—', want: servantLine(want[0]), good: false, note: tried.error });
                return result(
                    false,
                    steps,
                    { zh: `程序停下了：${tried.error.zh}`, en: `The program stopped: ${tried.error.en}` },
                    tried.raw,
                );
            }
            const back = (Array.isArray(tried.r.args[0]) ? tried.r.args[0] : []) as Partial<Servant>[];
            const good = want.map((w, i) => {
                const g = back[i];
                return !!g && g.name === w.name && g.left === 1 && g.hour === H;
            });
            want.forEach((w, i) => {
                steps.push({
                    call: `${call} · list[${i}]`,
                    got: servantLine(back[i]),
                    want: servantLine(w),
                    good: good[i],
                });
            });
            if (good.every(Boolean)) continue;

            const got = want.map((_, i) => back[i] ?? {});
            const marked = got.filter((g) => g.left === 1).length;
            if (got.some((g, i) => g.name !== names[i]))
                return result(false, steps, {
                    zh: '名册上的名字变了：只改 left 和 hour，名字要留着。',
                    en: 'The names in the register changed: change only left and hour, and keep the names.',
                });
            const odd = got.find((g) => g.left !== 0 && g.left !== 1);
            if (odd)
                return result(false, steps, {
                    zh: `left 只能是 0 或 1（1 = 已出门），可名册上是 ${servantLine(odd)}。出门的时间放进 hour。`,
                    en: `left is only 0 or 1 (1 = gone out), but the register reads ${servantLine(odd)}. The hour goes into hour.`,
                });
            if (got.every((g) => g.left === 0 && g.hour === 0))
                return result(false, steps, {
                    zh: '毛笔写上了，墨迹马上又淡了：名册一点没变。mark_left 改的是复印件。要改原来那一条，传 &list[i]，参数写 Servant *s。',
                    en: 'The brush writes, and the ink fades at once: the register has not changed. mark_left changes a copy. To change the real record, pass &list[i] and take a Servant *s.',
                });
            if (marked < n)
                return result(false, steps, {
                    zh: `只记了 ${marked} 个人出门，其余 ${n - marked} 盏灯还亮着：每个人都要记上。`,
                    en: `Only ${marked} of the ${n} servants are marked as gone; the other lamps are still lit. Mark every one.`,
                });
            const hours = [...new Set(got.map((g) => g.hour))];
            if (hours.length === 1 && hours[0] === 0)
                return result(false, steps, {
                    zh: '出门都记上了，可时间写的是 0 点。s->hour 要设成 hour，调用时传出门的时间：院门边的水牌上写着。',
                    en: 'Everyone is marked as gone, but at hour 0. Set s->hour = hour, and pass the hour they left: it is on the board by the courtyard gate.',
                });
            if (hours.length === 1)
                return result(false, steps, {
                    zh: `时间写上了：${hours[0]} 点，又被划掉了。水牌上写的不是这个时间，再去院门边看看。`,
                    en: `The hour is written, ${hours[0]}, then crossed out. That is not the hour on the board; look again by the courtyard gate.`,
                });
            return result(false, steps, {
                zh: `每个人都应该是 left = 1，hour = 水牌上的时间。现在名册上是 ${got.map(servantLine).join('，')}。`,
                en: `Every servant should have left = 1 and hour = the hour on the board. The register now reads ${got.map(servantLine).join(', ')}.`,
            });
        }
        return result(true, steps, {
            zh: '名册上一个个写上了"出门"。门口的灯一盏盏灭了，门帘轻轻一晃。屋檐下的铃一起响了一声，没有人拉绳。',
            en: 'One by one the register marks them gone. The door lanterns go out, and each curtain sways once. The bells under the eave stir together, though no rope moves.',
        });
    },
    nearMisses: [
        {
            what: 'pointer and -> but the hour still 0',
            find: answerCall,
            replace: () => 'mark_left(&list[i], 0);',
        },
        {
            what: 'H from another PC (one hour off)',
            find: answerCall,
            replace: (d) => `mark_left(&list[i], ${d.room4.hour === 21 ? 20 : d.room4.hour + 1});`,
        },
        { what: 'only list[0] marked', find: () => '&list[i]', replace: () => '&list[0]' },
        { what: 'left set but hour not', find: () => '    s->hour = hour;\n', replace: () => '' },
        { what: 's.left on a pointer', find: () => 's->left = 1;', replace: () => 's.left = 1;' },
        { what: 'a call without &', find: () => 'mark_left(&list[i]', replace: () => 'mark_left(list[i]' },
        {
            what: 'passes &list[i] but keeps Servant s',
            find: () => 'void mark_left(Servant *s',
            replace: () => 'void mark_left(Servant s',
        },
        { what: 'the hour written into left', find: () => 's->left = 1;', replace: () => 's->left = hour;' },
    ],
};

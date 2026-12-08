/* Floor 4 · Room 2 ★★  The ticket window. A ticket costs PRICE yuan per letter of the station name; the price is on the
   rate card behind the brass grille (3–6, per PC). Concept: walk the string until '\0' (its length).
   The starter stops at ' ' (and runs off the end) and forgets the price. Fix 2 things. */
import type { CheckStep, Program, RoomLogic } from '../contract.ts';
import { type Floor4Data, PRICES } from '../data.ts';
import { cstr, result, tryRun } from '../strings.ts';

const source = (d: Floor4Data, cond: string, ret: string) => `#include <stdio.h>

int fee(char s[])
{
    int i = 0, count = 0;
    while (${cond})
    {
        count++;
        i++;
    }
    ${ret}
}

int main(void)
{
    char name[] = "${d.room2.tests[0]}";
    printf("%d\\n", fee(name));
    return 0;
}
`;

export const room2: RoomLogic<Floor4Data> = {
    id: 2,
    codeVersion: 1,
    stars: 2,
    label: { zh: '第 2 间', en: 'ROOM 2', short: '2' },
    text(d, teacher) {
        const P = d.room2.price;
        return {
            zh: {
                title: '售票窗口',
                concept: "字符串 · 一直走到 '\\0'",
                story: '售票窗口的铜栏后面亮着一盏灯，没有人。票价按站名算：站名有几个字母，就付几份钱。窗口里有一张票价牌，找找看。',
                note: teacher
                    ? `本机：每个字母 ${P} 元（老师可见）　·　字符串在 '\\0' 结束`
                    : "每个字母 ? 元　·　? 写在票价牌上（在房间里找）　·　字符串在 '\\0' 结束",
                task: "先找到票价牌：一个字母多少钱？再改两处：循环走到 '\\0' 才停，最后返回 字母数 × 票价。",
                call: "站名 → s（以 '\\0' 结尾）",
            },
            en: {
                title: 'The ticket window',
                concept: "strings · walk to the '\\0'",
                story: 'Behind the brass grille of the ticket window a lamp is on, but nobody is there. The fare goes by the station name: so much for each letter. There is a rate card somewhere in the window.',
                note: teacher
                    ? `this PC: ${P} yuan per letter (teacher only) · a string ends at '\\0'`
                    : "? yuan per letter · ? is on the rate card (find it in the room) · a string ends at '\\0'",
                task: "First find the rate card: how much is one letter? Then fix two things: the loop stops only at '\\0', and it returns letters × price.",
                call: "the station name → s (ends with '\\0')",
            },
            calls: [`fee("${d.room2.tests[0]}")`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: "票价牌贴在铜栏后面，靠近台灯。站名里没有空格，所以 s[i] != ' ' 永远不会停：要等到 '\\0'。",
                en: "The rate card is behind the brass grille, near the lamp. Station names have no space, so s[i] != ' ' never stops: wait for '\\0'.",
            },
            {
                zh: "如果票价牌写着 4 元：<code>while (s[i] != '\\0')</code> …… <code>return count * 4;</code>（用你找到的数）",
                en: "If the card says 4 yuan: <code>while (s[i] != '\\0')</code> … <code>return count * 4;</code> (use the number you found)",
            },
        ];
    },
    fn: 'fee',
    starter: (d) => source(d, "s[i] != ' '", 'return count;          // TODO'),
    answer: (d) => source(d, "s[i] != '\\0'", `return count * ${d.room2.price};`),
    hidden: (d) => String(d.room2.price),
    check(p: Program, d: Floor4Data) {
        const P = d.room2.price;
        const steps: CheckStep[] = [];
        for (const w of d.room2.tests) {
            const want = w.length * P;
            const call = `fee("${w}")`;
            const tried = tryRun(p, 'fee', [cstr(w)]);
            if (!tried.ok) {
                steps.push({ call, got: '—', want: String(want), good: false, note: tried.error });
                return result(false, steps, {
                    zh: `循环没有在 '\\0' 停下，跑出了站名的末尾。${tried.error.zh}`,
                    en: `The loop did not stop at '\\0' and ran past the end of the name. ${tried.error.en}`,
                });
            }
            const got = tried.r.value;
            const good = got === want;
            steps.push({ call, got: String(got), want: String(want), good });
            if (good) continue;
            if (got === w.length)
                return result(false, steps, {
                    zh: `"${w}" 有 ${w.length} 个字母，数对了！可是忘了乘票价：看看票价牌。`,
                    en: `"${w}" has ${w.length} letters, counted right! But it forgot the price: look at the rate card.`,
                });
            if (PRICES.some((q) => q !== P && got === w.length * q))
                return result(false, steps, {
                    zh: '字母数对了，可票价不对。再看一次窗口里的票价牌。',
                    en: 'The letters are right, but the price is not. Read the rate card in the window again.',
                });
            return result(false, steps, {
                zh: `"${w}" 应该收 ${want} 元，可收的是 ${got} 元。`,
                en: `"${w}" should cost ${want} yuan, but it charged ${got}.`,
            });
        }
        return result(true, steps, {
            zh: '一张车票咔嗒一声打出来，滑到你面前。票价一分不差。',
            en: 'A ticket clicks out and slides towards you. The fare is exact.',
        });
    },
    nearMisses: [
        { what: 'forgets the price', find: (d) => `count * ${d.room2.price}`, replace: () => 'count' },
        { what: 'stops at the digit 0', find: () => "s[i] != '\\0'", replace: () => "s[i] != '0'" },
        {
            what: 'counts one too many',
            find: (d) => `count * ${d.room2.price}`,
            replace: (d) => `(count + 1) * ${d.room2.price}`,
        },
        {
            what: 'adds the price instead of multiplying',
            find: (d) => `count * ${d.room2.price}`,
            replace: (d) => `count + ${d.room2.price}`,
        },
        { what: 'starts counting at 1', find: () => 'count = 0;', replace: () => 'count = 1;' },
    ],
};

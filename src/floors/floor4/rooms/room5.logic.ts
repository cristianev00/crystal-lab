/* Floor 4 · Room 5 ★★★  The platform. The last carriage waits with one light on, its destination sign blank. Felix's
   ticket says where he was going, but it starts with the train number, K characters (2 or 3, per PC; the platform's
   wall chart says how long a train number is). Concept: copy a string, then end it with '\0'.
   The starter starts at 0 and forgets the '\0'. Fix 2 things. */
import type { CheckStep, Program, RoomLogic } from '../contract.ts';
import type { Floor4Data } from '../data.ts';
import { cstr, ended, jsstr, result, shown, tryRun } from '../strings.ts';

export const SIGN = 12; /* the carriage sign: 11 old '#' flaps and its own '\0' */
const oldSign = '#'.repeat(SIGN - 1);

const source = (d: Floor4Data, start: string, end: string) => `#include <stdio.h>

void copy_from(char dst[], char src[])
{
    int i = ${start}, j = 0;
    while (src[i] != '\\0')
    {
        dst[j] = src[i];
        i++;
        j++;
    }
${end}
}

int main(void)
{
    char ticket[] = "${d.room5.tests[0].src}";
    char sign[${SIGN}] = "${oldSign}";
    copy_from(sign, ticket);
    printf("%s\\n", sign);
    return 0;
}
`;

export const room5: RoomLogic<Floor4Data> = {
    id: 5,
    codeVersion: 1,
    stars: 3,
    label: { zh: '第 5 间', en: 'ROOM 5', short: '5' },
    text(d, teacher) {
        const K = d.room5.k;
        const t = d.room5.tests[0];
        return {
            zh: {
                title: '站台',
                concept: "字符串 · 复制，再加 '\\0'",
                story: '站台尽头停着最后一节车厢，只亮着一盏灯，车头的目的地牌是空的。长椅上有一张车票，写着他要去的地方。可车票前面几个字符是车次，不是站名。',
                note: teacher
                    ? `本机：车次占前 ${K} 个字符，站名从 src[${K}] 开始（老师可见）　·　抄完要加 '\\0'`
                    : "车次占前 ? 个字符　·　? 写在站台的墙上（在房间里找）　·　抄完要加 '\\0'",
                task: "先找到墙上的说明：车次有几个字符？再改两处：i 从站名的第一个字母开始；抄完以后，在 dst[j] 放 '\\0'。",
                call: `目的地牌 → dst（上面还留着旧牌子 #），车票 → src（这里是 "${t.src}"）`,
            },
            en: {
                title: 'The platform',
                concept: "strings · copy, then add '\\0'",
                story: 'At the end of the platform the last carriage waits with one light on. Its destination sign is blank. A ticket on the bench says where he was going, but its first few characters are the train number, not the station.',
                note: teacher
                    ? `this PC: the train number is the first ${K} characters; the station starts at src[${K}] (teacher only) · end with '\\0'`
                    : "the train number is the first ? characters · ? is on the platform wall (find it in the room) · end with '\\0'",
                task: "First find the notice on the wall: how many characters is a train number? Then fix two things: i starts at the station's first letter; after the copy, put '\\0' at dst[j].",
                call: `the destination sign → dst (old # flaps still on it), the ticket → src (here "${t.src}")`,
            },
            calls: [`copy_from(sign, "${t.src}")`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: "说明贴在站台的柱子上，在时钟下面。车次占 K 个字符，就是 src[0] 到 src[K-1]，所以站名从 src[K] 开始。不加 '\\0'，旧牌子 # 还会露出来。",
                en: "The notice is on the platform pillar, under the clock. A train number of K characters is src[0] to src[K-1], so the station starts at src[K]. Without '\\0' the old # flaps still show.",
            },
            {
                zh: "如果车次占 2 个字符：<code>int i = 2, j = 0;</code> …… 循环后面写 <code>dst[j] = '\\0';</code>（用你找到的数）",
                en: "If the train number is 2 characters: <code>int i = 2, j = 0;</code> … after the loop write <code>dst[j] = '\\0';</code> (use the number you found)",
            },
        ];
    },
    fn: 'copy_from',
    starter: (d) => source(d, '0', '    // TODO: start at the station, and end dst with its stop'),
    answer: (d) => source(d, String(d.room5.k), "    dst[j] = '\\0';"),
    hidden: (d) => String(d.room5.k),
    check(p: Program, d: Floor4Data) {
        const K = d.room5.k;
        const steps: CheckStep[] = [];
        for (const t of d.room5.tests) {
            const call = `copy_from(sign, "${t.src}")`;
            const tried = tryRun(p, 'copy_from', [cstr(oldSign, SIGN), cstr(t.src)]);
            if (!tried.ok) {
                steps.push({ call, got: '—', want: `"${t.want}"`, good: false, note: tried.error });
                return result(false, steps, {
                    zh: `程序停下了：${tried.error.zh}`,
                    en: `The program stopped: ${tried.error.en}`,
                });
            }
            const dst = tried.r.args[0] as number[];
            const text = jsstr(dst);
            const good = text === t.want;
            steps.push({ call, got: shown(dst), want: `"${t.want}"`, good });
            if (good) continue;
            const copied = text.replace(/#+$/, '');
            if (copied.startsWith(t.src.slice(0, K)))
                return result(false, steps, {
                    zh: `牌子上是 ${shown(dst)}：把车次也抄上去了。站名从 src[K] 开始，K 写在站台的墙上。`,
                    en: `The sign shows ${shown(dst)}: the train number was copied too. The station starts at src[K]; K is on the platform wall.`,
                });
            if (copied === t.want && text !== t.want)
                return result(false, steps, {
                    zh: `牌子上是 ${shown(dst)}：站名对了，可后面还露着旧牌子。抄完以后放 '\\0'。`,
                    en: `The sign shows ${shown(dst)}: the station is right, but old flaps still show after it. Put '\\0' after the copy.`,
                });
            if (t.src.endsWith(copied) && copied.length !== t.want.length)
                return result(false, steps, {
                    zh: `牌子上是 ${shown(dst)}：开始的位置差了一点。车次有几个字符？`,
                    en: `The sign shows ${shown(dst)}: it starts in slightly the wrong place. How many characters is the train number?`,
                });
            if (!ended(dst))
                return result(false, steps, {
                    zh: `牌子上是 ${shown(dst)}：没有终点 '\\0'。`,
                    en: `The sign shows ${shown(dst)}: there is no stop '\\0'.`,
                });
            return result(false, steps, {
                zh: `牌子上应该是 "${t.want}"，可现在是 ${shown(dst)}。`,
                en: `The sign should read "${t.want}", but it reads ${shown(dst)}.`,
            });
        }
        return result(true, steps, {
            zh: '目的地牌咔嗒咔嗒地翻好了。车厢里的灯一节一节亮起来，车门开了。',
            en: 'The destination sign clacks into place. The lights come on carriage by carriage, and the doors open.',
        });
    },
    nearMisses: [
        {
            what: 'starts at 0 (copies the train number)',
            find: (d) => `int i = ${d.room5.k},`,
            replace: () => 'int i = 0,',
        },
        { what: 'forgets the stop', find: () => "    dst[j] = '\\0';", replace: () => '' },
        {
            what: 'starts one too early',
            find: (d) => `int i = ${d.room5.k},`,
            replace: (d) => `int i = ${d.room5.k - 1},`,
        },
        {
            what: 'writes at dst[i] instead of dst[j]',
            find: () => 'dst[j] = src[i];',
            replace: () => 'dst[i] = src[i];',
        },
        { what: "puts the digit '0'", find: () => "dst[j] = '\\0';", replace: () => "dst[j] = '0';" },
        { what: 'puts the stop one too far', find: () => "dst[j] = '\\0';", replace: () => "dst[j + 1] = '\\0';" },
    ],
};

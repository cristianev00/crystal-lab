/* Floor 4 · Room 5 ★★★  The platform. The last carriage waits with one light on, its destination sign blank. An old
   ticket left on the bench says where the carriage goes, but it starts with the train number, K characters (2 or 3,
   per PC; the notice on the platform pillar says how long a train number is). (It is not Felix's ticket: his says
   郑州 → 巩县 · 1936, data.ts HOME, and shows in the finale.) Concept: copy a string, then end it with '\0'.
   The starter starts at 0 and forgets the '\0'. Fix 2 things. */
import type { CheckStep, Program, RoomLogic } from '../contract.ts';
import type { Floor4Data } from '../data.ts';
import { cstr, ended, jsstr, result, shown, tryRun } from '../strings.ts';

export const SIGN = 12; /* the carriage sign: 11 old '#' flaps and its own '\0' */
const oldSign = '#'.repeat(SIGN - 1);

/* `start` is the rest of the `int i = ` line. The starter keeps its TODO on that line and has no line for the stop,
   so it fits the editor at 1280x720 without a scroll (19 lines). */
const source = (d: Floor4Data, start: string, end: string) => `#include <stdio.h>
void copy_from(char dst[], char src[])
{
    int i = ${start}
    while (src[i] != '\\0')
    {
        dst[j] = src[i];
        i++; j++;
    }
${end ? `${end}\n` : ''}}

int main(void)
{
    char ticket[] = "${d.room5.tests[0].src}";
    char sign[${SIGN}] = "${oldSign}";
    copy_from(sign, ticket);
    printf("%s\\n", sign);
    return 0;
}`;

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
                story: '最后一节车厢亮着一盏灯，目的地牌是空的。长椅上落着一张旧车票：前几个字符是车次，后面是车厢开往的地方。',
                note: teacher
                    ? `本机：K = ${K}，站名从 src[${K}] 开始（老师可见）　·　抄完加 '\\0'`
                    : "车次占前 ? 个字符　·　? 写在站台的柱子上（在房间里找）　·　抄完加 '\\0'",
                task: "先找到柱子上的说明：车次有几个字符？再改两处：i 从站名的第一个字母开始；抄完在 dst[j] 放 '\\0'。",
                call: '目的地牌 → dst（还留着旧的 #），车票 → src',
            },
            en: {
                title: 'The platform',
                concept: "strings · copy, then add '\\0'",
                story: 'The last carriage waits, one light on, its sign blank. An old ticket on the bench says where it goes, after the train number.',
                note: teacher
                    ? `this PC: K = ${K}, the station starts at src[${K}] (teacher only) · end with '\\0'`
                    : "the train number is the first ? characters · ? is on the platform pillar (find it in the room) · end with '\\0'",
                task: "Find the notice on the pillar: how long is a train number? Fix two things: i starts at the station's first letter; after the copy, put '\\0' at dst[j].",
                call: 'the destination sign → dst (old # flaps on it), the ticket → src',
            },
            calls: [`copy_from(sign, "${t.src}")`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: "说明贴在站台柱子上、时钟下面。车次占 K 个字符（src[0] 到 src[K-1]），站名从 src[K] 开始。不加 '\\0'，旧的 # 会露出来。",
                en: "The notice is on the pillar under the clock. The train number is src[0]..src[K-1], so the station starts at src[K]. Without '\\0' the old # flaps show.",
            },
            {
                zh: "车次占 2 个字符就写 <code>int i = 2, j = 0;</code>，循环后面写 <code>dst[j] = '\\0';</code>（用你找到的数）",
                en: 'If the train number is 2 characters (use the number you found).',
            },
        ];
    },
    fn: 'copy_from',
    starter: (d) => source(d, "0, j = 0;    // TODO: start at the station; end dst with '\\0'", ''),
    answer: (d) => source(d, `${d.room5.k}, j = 0;`, "    dst[j] = '\\0';"),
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

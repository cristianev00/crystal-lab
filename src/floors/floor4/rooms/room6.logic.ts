/* Floor 4 · Bonus ★★★★  The ticket gate. The gate opens only for the word Felix left. The five room results look up five
   letters in the station master's codebook (one row per room); together they make this PC's password.
   Concept: compare two strings letter by letter up to '\0'. Write the whole loop; fill password[6] in main. */
import type { CheckStep, Program, RoomLogic } from '../contract.ts';
import { type Floor4Data, passwordFlaps } from '../data.ts';
import { charList, cstr, lastLine, result, tryRun } from '../strings.ts';

const STARTER_SAME = `int same(char a[], char b[])
{
    // TODO: walk both strings; return 1 only if every letter matches up to '\\0'
    return 0;
}`;
const ANSWER_SAME = `int same(char a[], char b[])
{
    int i = 0;
    while (a[i] == b[i])
    {
        if (a[i] == '\\0') return 1;
        i++;
    }
    return 0;
}`;
const source = (same: string, password: string) => `#include <stdio.h>

${same}

int main(void)
{
    char password[6] = ${charList(password)};
    printf("%s\\n", password);
    return 0;
}
`;

export const room6: RoomLogic<Floor4Data> = {
    id: 6,
    codeVersion: 1,
    stars: 4,
    bonus: true,
    label: { zh: '附加关', en: 'BONUS', short: '★' },
    text(d, teacher) {
        const W = d.room6.word;
        return {
            zh: {
                title: '检票口',
                concept: '字符串 · 一个字母一个字母地比较',
                story: '检票口的闸门关着，小屏幕只问一件事：密码。站长室墙上挂着密码本，五行，每行对应一个房间。',
                note: teacher
                    ? `本机密码：${W}（老师可见）　·　两个都走到 '\\0' 才算一样`
                    : "五个房间的结果 → 密码本 → 五个字母　·　两个都走到 '\\0' 才算一样",
                task: "写 same(a, b)：逐个字母比较，都一样、并且同时走到 '\\0'，才返回 1。再用密码本把五个结果换成字母，填进 password。",
                call: '两个字符串 → a 和 b；main 打印的密码交给闸门',
            },
            en: {
                title: 'The ticket gate',
                concept: 'strings · compare letter by letter',
                story: "The ticket gate is shut; its small screen asks for a password. The station master's codebook hangs on his wall: five rows, one per room.",
                note: teacher
                    ? `this PC's password: ${W} (teacher only) · equal only if both reach '\\0' together`
                    : "five room results → the codebook → five letters · equal only if both reach '\\0' together",
                task: "Write same(a, b): return 1 only if every letter matches and both reach '\\0' together. Then turn the five results into letters with the codebook, and fill password.",
                call: 'two strings → a, b; the password main prints goes to the gate',
            },
            /* station names, never the password (data.ts room6.tests) */
            calls: [
                `same("${d.room6.tests[0].a}", "${d.room6.tests[0].b}") → 1`,
                `same("${d.room6.tests[2].a}", "${d.room6.tests[2].b}") → 0`,
                '…',
            ],
        };
    },
    hints() {
        return [
            {
                zh: "a[i] 和 b[i] 一样就往后走。如果这个一样的字符是 '\\0'，两个同时结束：一样。遇到不一样的，就不一样。",
                en: "While a[i] == b[i], go on. If that equal character is '\\0', both ended together: the same. A difference means not the same.",
            },
            {
                zh: "<code>while (a[i] == b[i]) { if (a[i] == '\\0') return 1; i++; }</code> 循环后面 <code>return 0;</code>",
                en: 'The whole loop, and return 0 after it.',
            },
        ];
    },
    fn: 'same',
    starter: () => source(STARTER_SAME, '?????'),
    answer: (d) => source(ANSWER_SAME, d.room6.word),
    hidden: (d) => d.room6.word,
    check(p: Program, d: Floor4Data) {
        const W = d.room6.word;
        const steps: CheckStep[] = [];
        for (const t of d.room6.tests) {
            const call = `same("${t.a}", "${t.b}")`;
            const tried = tryRun(p, 'same', [cstr(t.a), cstr(t.b)]);
            if (!tried.ok) {
                steps.push({ call, got: '—', want: String(t.want), good: false, note: tried.error });
                return result(false, steps, {
                    zh: `程序停下了：${tried.error.zh}`,
                    en: `The program stopped: ${tried.error.en}`,
                });
            }
            const got = tried.r.value;
            const good = got === t.want;
            steps.push({ call, got: String(got), want: String(t.want), good });
            if (good) continue;
            if (t.want === 1)
                return result(false, steps, {
                    zh: `"${t.a}" 和 "${t.b}" 一模一样，应该返回 1，可返回的是 ${got}。`,
                    en: `"${t.a}" and "${t.b}" are exactly the same, so it should return 1, but it returned ${got}.`,
                });
            if (t.a.length !== t.b.length)
                return result(false, steps, {
                    zh: `"${t.a}" 和 "${t.b}" 前面一样，可一个先结束了，另一个还没有。两个都走到 '\\0' 才算一样。`,
                    en: `"${t.a}" and "${t.b}" start the same, but one ends before the other. They are the same only if both reach '\\0' together.`,
                });
            return result(false, steps, {
                zh: `"${t.a}" 和 "${t.b}" 有一个字母不一样，应该返回 0，可返回的是 ${got}。每一个字母都要比。`,
                en: `"${t.a}" and "${t.b}" differ in one letter, so it should return 0, but it returned ${got}. Every letter must be compared.`,
            });
        }
        const m = tryRun(p, 'main', []);
        if (!m.ok) {
            steps.push({ call: 'main()', got: '—', want: W, good: false, note: m.error });
            return result(false, steps, {
                zh: `same() 没问题了，可 main 停下了：${m.error.zh} password 最后要有 '\\0'。`,
                en: `same() works now, but main stopped: ${m.error.en} password needs its '\\0' at the end.`,
            });
        }
        const typed = lastLine(m.r.output);
        const door = tryRun(p, 'same', [cstr(typed), cstr(W)]);
        const good = door.ok && door.r.value === 1 && typed === W;
        steps.push({ call: 'main() → 闸门 gate', got: typed || '—', want: W, good, output: m.r.output || undefined });
        if (good)
            return result(true, steps, {
                zh: `闸门认出了这个词：${W}。它慢慢打开，远处传来火车进站的声音。`,
                en: `The gate knows the word: ${W}. It slowly opens, and far away a train pulls in.`,
            });
        if (/^\?+$/.test(typed))
            return result(false, steps, {
                zh: 'same() 没问题了，可 password 还是 ?????。用站长室的密码本，把五个房间的结果换成五个字母。',
                en: "same() works now, but password is still ?????. Use the codebook in the station master's office to turn the five room results into five letters.",
            });
        const flaps = passwordFlaps(d, typed);
        const wrong = flaps.map((ok, k) => (ok ? 0 : k + 1)).filter((k) => k > 0);
        return result(false, steps, {
            zh: `闸门不认这个词。屏上第 ${wrong.join('、')} 块牌子翻回了空白：再查一次密码本的那几行（第 k 个字母看第 k 行）。`,
            en: `The gate does not know that word. Flap ${wrong.join(', ')} spun back to blank: check those rows of the codebook again (letter k is in row k).`,
        });
    },
    nearMisses: [
        {
            what: 'returns 1 after the loop',
            find: () => '    }\n    return 0;\n}',
            replace: () => '    }\n    return 1;\n}',
        },
        {
            what: 'stops when a ends (prefix counts as equal)',
            find: () => ANSWER_SAME,
            replace: () => `int same(char a[], char b[])
{
    int i = 0;
    while (a[i] != '\\0')
    {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return 1;
}`,
        },
        {
            what: 'compares only the first letter',
            find: () => ANSWER_SAME,
            replace: () => `int same(char a[], char b[])
{
    if (a[0] == b[0]) return 1;
    return 0;
}`,
        },
        { what: "checks for the digit '0'", find: () => "if (a[i] == '\\0')", replace: () => "if (a[i] == '0')" },
        { what: 'leaves the password as ?????', find: (d) => charList(d.room6.word), replace: () => charList('?????') },
        {
            what: "forgets password's '\\0'",
            find: (d) => `password[6] = ${charList(d.room6.word)}`,
            replace: (d) => `password[5] = ${charList(d.room6.word, false)}`,
        },
    ],
};

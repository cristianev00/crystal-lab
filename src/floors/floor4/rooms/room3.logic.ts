/* Floor 4 · Room 3 ★★  The waiting room. While he waited, Felix played a game: on every station name, count one letter.
   Which letter is scratched into the back of a bench (per PC). Concept: count one character. Write the if. */
import type { CheckStep, Program, RoomLogic } from '../contract.ts';
import { CODES, countOf, type Floor4Data } from '../data.ts';
import { cstr, result, tryRun } from '../strings.ts';

const source = (d: Floor4Data, body: string) => `#include <stdio.h>

int count_code(char s[])
{
    int i, count = 0;
    for (i = 0; s[i] != '\\0'; i++)
    {
${body}
    }
    return count;
}

int main(void)
{
    char name[] = "${d.room3.tests[0]}";
    printf("%d\\n", count_code(name));
    return 0;
}
`;

export const room3: RoomLogic<Floor4Data> = {
    id: 3,
    codeVersion: 1,
    stars: 2,
    label: { zh: '第 3 间', en: 'ROOM 3', short: '3' },
    text(d, teacher) {
        const C = d.room3.code;
        return {
            zh: {
                title: '候车室',
                concept: '字符串 · 数一个字母',
                story: '候车室里一排木长椅，墙上挂着时刻表。等车的时候，有个男孩玩过一个游戏：每个站名里，只数同一个字母。他把那个字母刻在了一张长椅上。',
                note: teacher
                    ? `本机：数 '${C}'（老师可见）　·　字符用单引号：'${C}'`
                    : "只数 '?'　·　? 刻在一张长椅上（在房间里找）　·　字符用单引号",
                task: '先找到长椅上刻的字母。再写一个 if：s[i] 是那个字母，才让 count 加 1。',
                call: "时刻表上的站名 → s（以 '\\0' 结尾）",
            },
            en: {
                title: 'The waiting room',
                concept: 'strings · count one letter',
                story: 'A row of wooden benches, a timetable on the wall. While he waited, a boy played a game here: on every station name, count only one letter. He scratched that letter into one of the benches.',
                note: teacher
                    ? `this PC: count '${C}' (teacher only) · a char goes in single quotes: '${C}'`
                    : "count only '?' · ? is scratched into a bench (find it in the room) · a char goes in single quotes",
                task: 'First find the letter scratched into the bench. Then write an if: only when s[i] is that letter does count go up by 1.',
                call: "a station name from the timetable → s (ends with '\\0')",
            },
            calls: [`count_code("${d.room3.tests[0]}")`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: '字母刻在一张长椅的靠背上，很小，要转过去看（拖动画面或按 → 键）。现在的代码每个字母都数了。',
                en: 'The letter is scratched small into the back of a bench: turn to look (drag or press →). Right now the code counts every letter.',
            },
            {
                zh: "如果刻的是 A：<code>if (s[i] == 'A') count++;</code>（用你找到的字母）",
                en: "If the letter is A: <code>if (s[i] == 'A') count++;</code> (use the letter you found)",
            },
        ];
    },
    fn: 'count_code',
    starter: (d) => source(d, '        count++;           // TODO: only count the code letter'),
    answer: (d) => source(d, `        if (s[i] == '${d.room3.code}') count++;`),
    hidden: (d) => d.room3.code,
    check(p: Program, d: Floor4Data) {
        const C = d.room3.code;
        const steps: CheckStep[] = [];
        for (const w of d.room3.tests) {
            const want = countOf(w, C);
            const call = `count_code("${w}")`;
            const tried = tryRun(p, 'count_code', [cstr(w)]);
            if (!tried.ok) {
                steps.push({ call, got: '—', want: String(want), good: false, note: tried.error });
                return result(false, steps, {
                    zh: `程序停下了：${tried.error.zh}`,
                    en: `The program stopped: ${tried.error.en}`,
                });
            }
            const got = tried.r.value;
            const good = got === want;
            steps.push({ call, got: String(got), want: String(want), good });
            if (good) continue;
            if (got === w.length)
                return result(false, steps, {
                    zh: `数出 ${got}：每个字母都数了。加一个 if，只数长椅上刻的那个字母。`,
                    en: `It counted ${got}: every letter. Add an if that counts only the letter on the bench.`,
                });
            if (got === w.length - want)
                return result(false, steps, {
                    zh: `数出 ${got}：数的是其他字母。if 里要用 ==，不是 !=。`,
                    en: `It counted ${got}: all the other letters. The if needs ==, not !=.`,
                });
            if (CODES.some((c) => c !== C && countOf(w, c) === got))
                return result(false, steps, {
                    zh: '数的好像不是长椅上的那个字母。再去看一眼。',
                    en: 'That does not look like the letter on the bench. Go and look again.',
                });
            return result(false, steps, {
                zh: `"${w}" 里应该数出 ${want} 个，可数出的是 ${got} 个。`,
                en: `"${w}" should give ${want}, but it gave ${got}.`,
            });
        }
        return result(true, steps, {
            zh: '时刻表上那个字母一个个亮了一下。长椅轻轻响了一声，好像有人刚刚站起来。',
            en: 'On the timetable the letter lights up, one by one. A bench creaks softly, as if someone has just stood up.',
        });
    },
    nearMisses: [
        {
            what: 'counts the other letters',
            find: (d) => `s[i] == '${d.room3.code}'`,
            replace: (d) => `s[i] != '${d.room3.code}'`,
        },
        {
            what: 'uses = instead of ==',
            find: (d) => `s[i] == '${d.room3.code}'`,
            replace: (d) => `s[i] = '${d.room3.code}'`,
        },
        {
            what: 'uses a lowercase letter',
            find: (d) => `'${d.room3.code}'`,
            replace: (d) => `'${d.room3.code.toLowerCase()}'`,
        },
        { what: 'keeps the position instead', find: () => 'count++;', replace: () => 'count = i;' },
        { what: 'keeps the position + 1 instead', find: () => 'count++;', replace: () => 'count = i + 1;' },
    ],
};

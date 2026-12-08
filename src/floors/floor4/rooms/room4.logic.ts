/* Floor 4 · Room 4 ★★★  Lost property. The luggage labels got wet: some letters are ink smudges '#'. The clerk's note
   under the desk lamp says which letter was smudged (per PC); so does the task box, so nothing has to be found here.
   Concept: change characters in a string.
   Two parts: turn every '#' into that letter AND return how many it changed. */
import type { CheckStep, Program, RoomLogic } from '../contract.ts';
import { countOf, type Floor4Data } from '../data.ts';
import { cstr, result, shown, tryRun } from '../strings.ts';

const source = (d: Floor4Data, body: string) => `#include <stdio.h>

int repair(char s[])
{
    int i, fixed = 0;
    for (i = 0; s[i] != '\\0'; i++)
    {
${body}
    }
    return fixed;
}

int main(void)
{
    char label[] = "${d.room4.tests[0].smudged}";
    int n = repair(label);
    printf("%s %d\\n", label, n);
    return 0;
}`;

export const room4: RoomLogic<Floor4Data> = {
    id: 4,
    codeVersion: 1,
    stars: 3,
    label: { zh: '第 4 间', en: 'ROOM 4', short: '4' },
    text(d) {
        const F = d.room4.fix;
        return {
            zh: {
                title: '失物招领',
                concept: '字符串 · 改字母，还要数',
                story: '架子上堆着行李，每件都挂着标签。标签泡过水，有几个字母成了墨点 #。管理员在台灯下压了一张字条。',
                note: `墨点下面都是 '${F}'　·　两件事：改，还要数`,
                task: `写一个 if：s[i] 是 '#'，就改成 '${F}'，并且 fixed 加 1。最后返回 fixed。`,
                call: "一张标签 → s（以 '\\0' 结尾）",
            },
            en: {
                title: 'Lost property',
                concept: 'strings · change letters, and count them',
                story: 'Luggage on the shelves, each piece with a label. The labels got wet: some letters are ink smudges #. The clerk left a note under the desk lamp.',
                note: `every smudge was '${F}' · two jobs: change, and count`,
                task: `Write an if: when s[i] is '#', change it to '${F}' and add 1 to fixed. Return fixed.`,
                call: "one label → s (ends with '\\0')",
            },
            calls: [`repair("${d.room4.tests[0].smudged}")`, '…'],
        };
    },
    hints(d) {
        const F = d.room4.fix;
        return [
            {
                zh: `if 后面有两句（s[i] = '${F}'; 和 fixed++;），要用大括号 { } 包起来。`,
                en: `The if does two things (s[i] = '${F}'; and fixed++;), so wrap them in braces { }.`,
            },
            {
                zh: `<code>if (s[i] == '#') { s[i] = '${F}'; fixed++; }</code>`,
                en: `When s[i] == '#': set it to '${F}' and add 1 to fixed, both inside the braces.`,
            },
        ];
    },
    fn: 'repair',
    starter: (d) => source(d, "        // TODO: if s[i] is '#', change it and count it"),
    answer: (d) =>
        source(
            d,
            `        if (s[i] == '#')
        {
            s[i] = '${d.room4.fix}';
            fixed++;
        }`,
        ),
    hidden: (d) => d.room4.fix,
    check(p: Program, d: Floor4Data) {
        const F = d.room4.fix;
        const steps: CheckStep[] = [];
        for (const t of d.room4.tests) {
            const want = countOf(t.word, F);
            const call = `repair("${t.smudged}")`;
            const tried = tryRun(p, 'repair', [cstr(t.smudged)]);
            if (!tried.ok) {
                steps.push({ call, got: '—', want: `"${t.word}" ${want}`, good: false, note: tried.error });
                return result(false, steps, {
                    zh: `程序停下了：${tried.error.zh}`,
                    en: `The program stopped: ${tried.error.en}`,
                });
            }
            const s = tried.r.args[0] as number[];
            const got = tried.r.value;
            const text = shown(s);
            const fixedText = text === `"${t.word}"`;
            const good = fixedText && got === want;
            steps.push({ call, got: `${text} ${got}`, want: `"${t.word}" ${want}`, good });
            if (good) continue;
            if (fixedText)
                return result(false, steps, {
                    zh: `标签修好了："${t.word}"！可是返回的是 ${got}，应该是改了几个：${want}。`,
                    en: `The label is fixed: "${t.word}"! But it returned ${got}; it should be how many it changed: ${want}.`,
                });
            if (got === want && text === `"${t.smudged}"`)
                return result(false, steps, {
                    zh: `数对了，${want} 个墨点。可标签还是 ${text}：要把 s[i] 改成那个字母。`,
                    en: `Counted right, ${want} smudges. But the label is still ${text}: change s[i] to the letter.`,
                });
            if (got === t.word.length)
                return result(false, steps, {
                    zh: `返回了 ${got}：每个字母都数了。fixed++ 也要放进 if 的大括号里。`,
                    en: `It returned ${got}: every letter was counted. Put fixed++ inside the if's braces too.`,
                });
            if (text.includes('#'))
                return result(false, steps, {
                    zh: `标签还是 ${text}：还有墨点没改。`,
                    en: `The label is still ${text}: some smudges are not fixed.`,
                });
            return result(false, steps, {
                zh: `标签应该是 "${t.word}"，可现在是 ${text}。墨点下面都是 '${F}'。`,
                en: `The label should read "${t.word}", but it reads ${text}. Every smudge was '${F}'.`,
            });
        }
        return result(true, steps, {
            zh: '墨点一个个消失，标签上的字清楚了。架子最上面，一个小书包慢慢滑了下来。',
            en: 'The smudges fade one by one and the labels read clearly. On the top shelf, a small school bag slowly slides down.',
        });
    },
    nearMisses: [
        { what: 'changes but does not count', find: () => '            fixed++;\n', replace: () => '' },
        {
            what: 'counts but does not change',
            find: (d) => `            s[i] = '${d.room4.fix}';\n`,
            replace: () => '',
        },
        {
            what: 'forgets the braces (fixed++ outside the if)',
            find: (d) => `        {\n            s[i] = '${d.room4.fix}';\n            fixed++;\n        }`,
            replace: (d) => `            s[i] = '${d.room4.fix}';\n            fixed++;`,
        },
        { what: 'uses = instead of ==', find: () => "s[i] == '#'", replace: () => "s[i] = '#'" },
        { what: 'changes the wrong ones (!=)', find: () => "s[i] == '#'", replace: () => "s[i] != '#'" },
        {
            what: 'writes a lowercase letter',
            find: (d) => `s[i] = '${d.room4.fix}'`,
            replace: (d) => `s[i] = '${d.room4.fix.toLowerCase()}'`,
        },
    ],
};

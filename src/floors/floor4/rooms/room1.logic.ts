/* Floor 4 · Room 1 ★  The split-flap board. The board clacks a new station name over an old, longer one, and the old
   flaps after it still show. Concept: a string ends at '\0'. The starter writes the digit '0' instead. Fix 1 thing.
   main writes the tape as a string literal ("ZHUHAING": the new name, then the old name's last flaps); the literal's
   own '\0' sits after the old flaps, at board[tape length], so the new name still needs its own stop at s[n]. */
import type { CheckStep, Program, RoomLogic } from '../contract.ts';
import type { Floor4Data } from '../data.ts';
import { codes, ended, jsstr, result, shown, tryRun } from '../strings.ts';

const main = (d: Floor4Data) => {
    const t = d.room1.tests[0];
    return `int main(void)
{
    char board[${t.tape.length + 1}] = "${t.tape}";
    end_tape(board, ${t.word.length});
    printf("%s\\n", board);
    return 0;
}
`;
};
const source = (d: Floor4Data, line: string) => `#include <stdio.h>

void end_tape(char s[], int n)
{
${line}
}

${main(d)}`;

export const room1: RoomLogic<Floor4Data> = {
    id: 1,
    codeVersion: 1,
    stars: 1,
    label: { zh: '第 1 间', en: 'ROOM 1', short: '1' },
    text(d) {
        const t = d.room1.tests[0];
        return {
            zh: {
                title: '翻牌显示屏',
                concept: "字符串 · 用 '\\0' 结尾",
                story: '大厅里的翻牌屏咔嗒咔嗒地转，翻出一个新站名。可新名字比旧的短，后面还露着旧站名的几块牌子。',
                note: "'\\0' 是终点：printf 读到它就停　·　'0' 只是数字 0",
                task: `新站名有 n 个字母（s[0] 到 s[n-1]）。在 s[n] 放上终点 '\\0'，后面的旧牌子就不显示了。`,
                call: `屏上的一排牌子 → s，新站名有几个字母 → n（这里是 "${t.word}"，n = ${t.word.length}）`,
            },
            en: {
                title: 'The split-flap board',
                concept: "strings · end with '\\0'",
                story: 'In the hall the split-flap board clacks round to a new station name. But the new name is shorter than the old one, and the old flaps still show after it.',
                note: "'\\0' is the stop: printf stops when it reads it · '0' is just the digit 0",
                task: "The new name has n letters (s[0] to s[n-1]). Put the stop '\\0' at s[n], and the old flaps disappear.",
                call: `the row of flaps → s, letters in the new name → n (here "${t.word}", n = ${t.word.length})`,
            },
            calls: [`end_tape("${t.tape}", ${t.word.length})`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: "'0' 是数字零，它也是一个字符，会显示出来。字符串的终点要写成 '\\0'（反斜杠加 0）。main 里那串字自带的 '\\0' 在整排牌子最后（旧牌子后面），新站名的终点要你放在 s[n]。",
                en: "'0' is the digit zero: it is a character too, and it shows. The stop of a string is written '\\0' (backslash, then 0). The \"…\" in main ends with its own '\\0' after the old flaps; the new name needs its stop at s[n].",
            },
            { zh: "写：<code>s[n] = '\\0';</code>", en: "Write: <code>s[n] = '\\0';</code>" },
        ];
    },
    fn: 'end_tape',
    starter: (d) => source(d, "    s[n] = '0';    // TODO"),
    answer: (d) => source(d, "    s[n] = '\\0';"),
    check(p: Program, d: Floor4Data) {
        const steps: CheckStep[] = [];
        for (const t of d.room1.tests) {
            const n = t.word.length;
            const call = `end_tape("${t.tape}", ${n})`;
            const tried = tryRun(p, 'end_tape', [codes(t.tape).concat(0), n]);
            if (!tried.ok) {
                steps.push({ call, got: '—', want: `"${t.word}"`, good: false, note: tried.error });
                return result(false, steps, {
                    zh: `程序停下了：${tried.error.zh}`,
                    en: `The program stopped: ${tried.error.en}`,
                });
            }
            const s = tried.r.args[0] as number[];
            const good = jsstr(s) === t.word && s[n] === 0;
            steps.push({ call, got: shown(s), want: `"${t.word}"`, good });
            if (good) continue;
            if (s[n] === 48)
                return result(false, steps, {
                    zh: `屏上显示 ${shown(s)}：s[n] 放的是数字 '0'，它会显示出来。终点要写 '\\0'。`,
                    en: `The board shows ${shown(s)}: s[n] holds the digit '0', which shows. The stop is written '\\0'.`,
                });
            if (s[n - 1] === 0)
                return result(false, steps, {
                    zh: `屏上显示 ${shown(s)}：最后一个字母不见了。终点放在 s[n]，不是 s[n-1]。`,
                    en: `The board shows ${shown(s)}: the last letter is gone. The stop goes at s[n], not s[n-1].`,
                });
            if (!ended(s) || jsstr(s).length > n)
                return result(false, steps, {
                    zh: `屏上显示 ${shown(s)}：后面还露着旧站名的牌子。在 s[n] 放 '\\0'。`,
                    en: `The board shows ${shown(s)}: old flaps still show after the name. Put '\\0' at s[n].`,
                });
            return result(false, steps, {
                zh: `屏上应该显示 "${t.word}"，可显示的是 ${shown(s)}。`,
                en: `The board should show "${t.word}", but it shows ${shown(s)}.`,
            });
        }
        return result(true, steps, {
            zh: '旧牌子一块块翻成空白，屏上只剩新站名。远处有人轻轻念出了这个名字。',
            en: 'The old flaps turn blank one by one, and only the new name is left. Far away, someone says the name softly.',
        });
    },
    nearMisses: [
        { what: 'puts the stop on the last letter', find: () => 's[n] = ', replace: () => 's[n - 1] = ' },
        { what: 'puts the stop one too far', find: () => 's[n] = ', replace: () => 's[n + 1] = ' },
        { what: 'writes a space', find: () => "'\\0';", replace: () => "' ';" },
        { what: 'writes the letter O', find: () => "'\\0';", replace: () => "'O';" },
        { what: 'puts the stop at the start', find: () => 's[n] = ', replace: () => 's[0] = ' },
    ],
};

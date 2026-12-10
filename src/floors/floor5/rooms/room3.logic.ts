/* Floor 5 · Room 3 ★★★  祠堂 The ancestral hall (artifacts/floor5-rooms-spec.md). The 族谱 lies open before the tablets;
   on the side wall the 世系图 scroll shows 孟乐安 newly added, with a small note: 父 · 第 X 号 (X in Chinese numerals,
   11-39 per PC). That note is the hidden clue. find() gives up after the first person (else return NULL; inside the
   loop), and main looks for id 0. Concept: find a record by a field and return &list[i] or NULL. Fix 2 + the clue. */
import type { Bilingual, CheckStep, Program, RoomLogic } from '../../../engine/contract.ts';
import { FATHER, type Floor5Data, PERSON_ZH } from '../data.ts';
import { initRows, lastLine, personCell, pointerIndex, pointerText, result, tryRun, zhNumber } from '../structs.ts';

const ELSE = '        else return NULL;\n';
const COMMENT = '    /* 乐安的父亲是第几号？看墙上的世系图 */';

const source = (d: Floor5Data, elseLine: string, id: number, comment: string) => {
    const page = d.room3.page;
    return `#include <stdio.h>
typedef struct { int id; char name[16]; int born; } Person;

Person *find(Person list[], int n, int id)
{
    for (int i = 0; i < n; i++)
        if (list[i].id == id) return &list[i];
${elseLine}    return NULL;
}

int main(void)
{
    Person zupu[] = {
${initRows(page.map(personCell), '        ', 2, ' };')}
    Person *f = find(zupu, ${page.length}, ${id});${comment}
    if (f != NULL) printf("%s %d\\n", f->name, f->born);
    return 0;
}`;
};

/* the note beside 孟乐安 on the 世系图 (the hidden clue), as the scene brushes it on display.scroll */
export const scrollNote = (d: Floor5Data): string => `父 · 第${zhNumber(d.room3.father)}号`;
/* the scroll's names, generation by generation (the scene draws them joined by lines): Chinese form and id */
export const scrollNames = (d: Floor5Data): { zh: string; id: number; born: number }[] =>
    d.room3.list.map((p) => ({ zh: PERSON_ZH[p.name] ?? p.name, id: p.id, born: p.born }));

/* what the notebook writes once the scroll note is found */
export const clueText = (d: Floor5Data): Bilingual => ({
    zh: `墙上的世系图：孟乐安旁边写着 父 · 第${zhNumber(d.room3.father)}号（X = ${d.room3.father}）`,
    en: `the scroll on the wall: beside 孟乐安, "father · no. ${d.room3.father}" (X = ${d.room3.father})`,
});

/* main's printed line on the right answer */
export const mainLine = (d: Floor5Data): string => `${FATHER} ${d.room3.born}`;

export const room3: RoomLogic<Floor5Data> = {
    id: 3,
    codeVersion: 1,
    stars: 3,
    label: { zh: '第 3 间', en: 'ROOM 3', short: '3' },
    text(d, teacher) {
        const X = d.room3.father;
        const n = d.room3.list.length;
        return {
            zh: {
                title: '祠堂',
                concept: '结构体指针 · 按字段找一条记录：&list[i] 或 NULL',
                story: '香烟在一道月光里升起。供桌上摊着族谱，墙上挂着长长的世系图。最下面，新添了一个名字：孟乐安。',
                note: teacher
                    ? `本机：父亲 X = ${X}（第${zhNumber(X)}号），生于 ${d.room3.born}（老师可见）　·　两处：else 那一行、main 里的号`
                    : '乐安的父亲是第几号？写在墙上的世系图里（在房间里找）　·　两处：else 那一行、main 里的号',
                task: 'find 只看了第一个人就返回 NULL 了。让它看完整本族谱：找到就返回 &list[i]，都没有才返回 NULL。再在 main 里填上乐安父亲的号。',
                call: `族谱 → list（${n} 个人），要找的号 → id`,
            },
            en: {
                title: 'The ancestral hall',
                concept: 'pointers to structs · find a record by a field: &list[i] or NULL',
                story: 'Incense smoke rises in a shaft of moonlight. The 族谱 lies open on the altar table; a long scroll of the generations hangs on the wall. At the bottom, a new name: 孟乐安.',
                note: teacher
                    ? `this PC: father X = ${X}, born ${d.room3.born} (teacher only) · two fixes: the else line, the id in main`
                    : "what is the father's number? It is on the scroll on the wall (find it in the room) · two fixes: the else line, the id in main",
                task: "find gives up and returns NULL after the first person. Make it read the whole 族谱: return &list[i] when it finds the id, and NULL only when nobody has it. Then put Felix's father's number in main.",
                call: `the 族谱 → list (${n} men), the id to look for → id`,
            },
            calls: [`find(list, ${n}, id)`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: '找人要把整本族谱看完。else return NULL; 让函数看了第一个人就放弃了：删掉它。循环走完都没找到，才返回 NULL。',
                en: 'To find someone, read the whole 族谱. else return NULL; gives up after the first person: delete it. Return NULL only after the loop, when nobody matched.',
            },
            {
                zh: 'main 里的 0 不是任何人的号。墙上的世系图里，孟乐安旁边写着他父亲是第几号：把那个号填进 find。',
                en: "The 0 in main is nobody's number. On the scroll on the wall, beside 孟乐安, is his father's number: put it in the call to find.",
            },
        ];
    },
    fn: 'find',
    starter: (d) => source(d, ELSE, 0, COMMENT),
    answer: (d) => source(d, '', d.room3.father, ''),
    hidden: (d) => String(d.room3.father),
    check(p: Program, d: Floor5Data) {
        const R = d.room3;
        const list = R.list;
        const n = list.length;
        const steps: CheckStep[] = [];
        const queries = [R.father, list[0].id, list[n - 1].id, R.missing];
        for (const id of queries) {
            const call = `find(list, ${n}, ${id})`;
            const at = list.findIndex((m) => m.id === id);
            const want = at < 0 ? 'NULL' : `&list[${at}]`;
            const tried = tryRun(p, 'find', [list.map((m) => ({ ...m })), n, id]);
            if (!tried.ok) {
                steps.push({ call, got: '—', want, good: false, note: tried.error });
                return result(
                    false,
                    steps,
                    {
                        zh: `香一下子灭了。程序停下了：${tried.error.zh}`,
                        en: `The incense goes out at once. The program stopped: ${tried.error.en}`,
                    },
                    tried.raw,
                );
            }
            const got = pointerIndex(tried.r.value);
            const good = got === (at < 0 ? null : at);
            steps.push({ call, got: pointerText(tried.r.value, 'list'), want, good });
            if (good) continue;
            const who = at < 0 ? '' : (PERSON_ZH[list[at].name] ?? list[at].name);
            if (got === null && at > 0)
                return result(false, steps, {
                    zh: `红线从孟乐安往上走，什么也没找到，软软地垂了下来：第 ${id} 号（${who}）在族谱里，find 却返回了 NULL。它看了第一个人就放弃了：else return NULL; 要删掉。`,
                    en: `The red thread starts up from 孟乐安, finds nothing and falls slack: no. ${id} (${list[at].name}) is in the 族谱, but find returned NULL. It gives up after the first person: delete else return NULL;.`,
                });
            if (at < 0)
                return result(false, steps, {
                    zh: `族谱里没有第 ${id} 号，find 应该返回 NULL，可它指向了一个人。只有 id 一样才返回 &list[i]。`,
                    en: `Nobody in the 族谱 is no. ${id}, so find should return NULL, but it points at someone. Return &list[i] only when the id matches.`,
                });
            if (got === 0)
                return result(false, steps, {
                    zh: `红线连到了族谱的第一个人，烧断了：find 每次都指向 list[0]。找到第 i 个，要返回 &list[i]。`,
                    en: 'The thread goes to the first name and burns away: find always points at list[0]. When the i-th man matches, return &list[i].',
                });
            return result(false, steps, {
                zh: `找第 ${id} 号（${who}）应该返回 ${want}，可 find 返回的是 ${pointerText(tried.r.value, 'list')}。`,
                en: `Looking for no. ${id} (${list[at].name}) should return ${want}, but find returned ${pointerText(tried.r.value, 'list')}.`,
            });
        }
        const want = mainLine(d);
        const m = tryRun(p, 'main', []);
        if (!m.ok) {
            steps.push({ call: 'main()', got: '—', want, good: false, note: m.error });
            return result(
                false,
                steps,
                {
                    zh: `find 已经对了，可 main 停下了：${m.error.zh}`,
                    en: `find works now, but main stopped: ${m.error.en}`,
                },
                m.raw,
            );
        }
        const line = lastLine(m.r.output);
        const good = line === want;
        steps.push({ call: 'main()', got: line || '—', want, good, output: m.r.output });
        if (good)
            return result(true, steps, {
                zh: `世系图上，一根红线从孟乐安往上连到他父亲的名字：${PERSON_ZH[FATHER]}，名字亮了起来。族谱上这一行打了个勾。香炉里的一炷香自己点着了。`,
                en: `On the scroll a red thread draws up from 孟乐安 to his father's name, ${PERSON_ZH[FATHER]}, which glows. In the 族谱 his line is ticked. One stick of incense in the burner lights by itself.`,
            });
        if (!line)
            return result(false, steps, {
                zh: 'find 已经对了，可是 main 什么也没打印：main 里找的号不在族谱里（还是第 0 号？）。墙上的世系图写着乐安的父亲是第几号。',
                en: "find works now, but main prints nothing: the number main looks for is not in the 族谱 (still no. 0?). The scroll on the wall says which number Felix's father is.",
            });
        return result(false, steps, {
            zh: `红线连到了别人的名字上，烧断了：main 找到的是 ${line}，不是乐安的父亲。再看看墙上的世系图。`,
            en: `The thread goes to another name and burns away: main found ${line}, not Felix's father. Look at the scroll on the wall again.`,
        });
    },
    nearMisses: [
        {
            what: 'else removed but main still looks for 0',
            find: (d) => `find(zupu, 4, ${d.room3.father})`,
            replace: () => 'find(zupu, 4, 0)',
        },
        {
            what: "another PC's X",
            find: (d) => `find(zupu, 4, ${d.room3.father})`,
            replace: (d) => `find(zupu, 4, ${d.room3.father === 39 ? 38 : d.room3.father + 1})`,
        },
        {
            what: 'else return NULL kept, X filled in',
            find: () => 'return &list[i];\n',
            replace: () => `return &list[i];\n${ELSE}`,
        },
        { what: 'return &list[0]', find: () => 'return &list[i];', replace: () => 'return &list[0];' },
        { what: 'return list', find: () => 'return &list[i];', replace: () => 'return list;' },
    ],
};

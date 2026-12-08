/* Floor 3 · Room 5 ★★★  The bells. Each hand bell is marked with the note it plays. One note is sour: every bell
   that plays it is out of tune. WHICH note is not in the task: Clara writes it in the mist on her mirror, so students
   explore the room to find it (each PC has its own: 2, 3 or 4).
   Concept: count the elements that match (a loop with an if). The starter has the loop but not the if. */
import type { CheckStep, RoomLogic } from '../../../engine/contract.ts';
import type { Floor3Data } from '../data.ts';
import { attempt, callText, type Floor3Result, printedBy, stoppedOn, verdict } from '../steps.ts';

/* one row of bells the student's code counted: what the scene needs besides the call line */
export interface Room5Step extends CheckStep {
    arr: number[];
    /* how many bells the function counted */
    value: number;
}

const source = (d: Floor3Data, body: string) => {
    const tests = d.room5.tests[0] as number[];
    return `#include <stdio.h>

int out_of_tune(int bells[], int n)
{
    int i, count = 0;
    for (i = 0; i < n; i++)
    {
        ${body}
    }
    return count;
}

int main(void)
{
    int bells[${tests.length}] = {${tests.join(', ')}};
    printf("%d\\n", out_of_tune(bells, ${tests.length}));
    return 0;
}
`;
};

const IF_SOUR = (sour: number) => [`if (bells[i] == ${sour})`, '{', '    count++;', '}'].join('\n        ');

export const room5: RoomLogic<Floor3Data> = {
    id: 5,
    stars: 3,
    /* the task changed (the sour note): do not reload code saved for the old one */
    codeVersion: 2,
    label: { zh: '第 5 间', en: 'ROOM 5', short: '5' },
    text(d, teacher) {
        const SOUR = d.room5.sour;
        const first = d.room5.tests[0] as number[];
        return {
            zh: {
                title: '铃铛',
                concept: '数组 · 数出符合条件的',
                story: '桌上有一排手铃，每个铃铛上写着它的音。有一个音是走音的——是哪一个？克拉拉把它写在了房间里。拖动画面或按方向键，四处找找。',
                note: teacher
                    ? `本机：走音的音是 ${SOUR}（老师可见）　·　bells[i] == ${SOUR}`
                    : '走音的铃铛：bells[i] == ?　·　? = 走音的那个音（在房间里找）',
                task: '先在房间里找到走音的那个音。再写一个 if：只有 bells[i] 等于它的时候，count 才加 1。',
                call: '每个铃铛的音 → bells，有几个 → n',
            },
            en: {
                title: 'The bells',
                concept: 'arrays · counting the ones that match',
                story: 'A row of hand bells stands on the table, each marked with the note it plays. One note is sour. Which one? Clara left it somewhere in this room. Drag the view or use the arrow keys to look around.',
                note: teacher
                    ? `this PC: the sour note is ${SOUR} (teacher only) · bells[i] == ${SOUR}`
                    : 'an out-of-tune bell: bells[i] == ? · ? = the sour note (find it in the room)',
                task: 'First find the sour note in the room. Then write an if: add 1 to count only when bells[i] equals it.',
                call: 'the note of each bell → bells, how many → n',
            },
            calls: [`out_of_tune({${first.join(',')}}, ${first.length})`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: '拖动画面或按方向键，看看四周。墙上有一面镜子：点它一下，看看克拉拉写了什么。',
                en: 'Drag the view or use the arrow keys to look around. There is a mirror on the wall: click it and see what Clara wrote.',
            },
            {
                zh: '如果镜子上写着 4，就写：<code>if (bells[i] == 4) { count++; }</code>（用你找到的数）',
                en: 'If the mirror says 4, write: <code>if (bells[i] == 4) { count++; }</code> (use the number you found)',
            },
        ];
    },
    fn: 'out_of_tune',
    starter: (d) => source(d, '// TODO'),
    answer: (d) => source(d, IF_SOUR(d.room5.sour)),
    hidden: (d) => String(d.room5.sour),
    check(program, d): Floor3Result<Room5Step> {
        const SOUR = d.room5.sour;
        const steps: Room5Step[] = [];
        for (const arr of d.room5.tests) {
            const tried = attempt(program, 'out_of_tune', [arr, arr.length]);
            if (!tried.ok) return stoppedOn(steps, arr, tried.error);
            const value = tried.r.value as number;
            const want = arr.filter((v) => v === SOUR).length;
            const good = value === want;
            steps.push({
                call: callText('out_of_tune', arr),
                got: String(value),
                want: String(want),
                good,
                ...printedBy(tried.r),
                arr,
                value,
            });
            if (!good) {
                if (value === 0 && want > 0)
                    return verdict(false, steps, {
                        zh: '一个也没数到。是不是还没有 if，或者比较的不是走音的那个音？去镜子那里看看。',
                        en: 'Not one was counted. Is the if missing, or is it comparing with the wrong note? Look in the mirror.',
                    });
                if (value === arr.length)
                    return verdict(false, steps, {
                        zh: `每个铃铛都数了。只有走音的音才算：这里有 ${want} 个。`,
                        en: `Every bell was counted. Only the sour note counts: there are ${want}.`,
                    });
                if (value === arr.length - want)
                    return verdict(false, steps, {
                        zh: `数的是音准的铃铛。要数走音的：这里有 ${want} 个。`,
                        en: `You counted the bells in tune. Count the sour ones: there are ${want}.`,
                    });
                return verdict(false, steps, {
                    zh: `走音的铃铛有 ${want} 个，可你返回了 ${value}。`,
                    en: `There are ${want} out-of-tune bells, but you returned ${value}.`,
                });
            }
        }
        return verdict(true, steps, {
            zh: '走音的铃铛倒下了，好的铃铛一个接一个响起来。她几乎唱完了整首歌——只差最后的结尾。',
            en: 'The out-of-tune bells drop away and the good ones ring in a row. She sings almost the whole song, all but the ending.',
        });
    },
    nearMisses: [
        {
            what: 'counts the in-tune bells',
            find: (d) => `bells[i] == ${d.room5.sour}`,
            replace: (d) => `bells[i] != ${d.room5.sour}`,
        },
        {
            what: 'uses = instead of ==',
            find: (d) => `bells[i] == ${d.room5.sour}`,
            replace: (d) => `bells[i] = ${d.room5.sour}`,
        },
        { what: 'counts one too many', find: () => 'int i, count = 0;', replace: () => 'int i, count = 1;' },
        { what: 'counts every sour bell twice', find: () => 'count++;', replace: () => 'count += 2;' },
    ],
};

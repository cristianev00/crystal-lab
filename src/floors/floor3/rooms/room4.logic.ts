/* Floor 3 · Room 4 ★★★  The organ. A row of pipes of different heights; the song needs the deepest note.
   Concept: find the biggest value in an array, and where it is. One pipe is cracked (a different one on every PC; a note
   in the room says which): the search skips it. The starter has the loop but not the if. */
import type { CheckStep, RoomLogic } from '../../../engine/contract.ts';
import { type Floor3Data, posOf } from '../data.ts';
import { attempt, callText, type Floor3Result, printedBy, stoppedOn, verdict } from '../steps.ts';

/* one row of pipes the organ played: what the scene needs besides the call line */
export interface Room4Step extends CheckStep {
    arr: number[];
    /* the position the function returned */
    value: number;
}

const source = (d: Floor3Data, body: string) => {
    const tests = d.room4.tests[0] as number[];
    return `#include <stdio.h>

int tallest_at(int pipes[], int n)
{
    int i, tallest = pipes[0], pos = 0;
    for (i = 1; i < n; i++)
    {
        ${body}
    }
    return pos;
}

int main(void)
{
    int pipes[${tests.length}] = {${tests.join(', ')}};
    printf("%d\\n", tallest_at(pipes, ${tests.length}));
    return 0;
}
`;
};

const IF_TALLER = (cracked: number) =>
    [`if (i != ${cracked} && pipes[i] > tallest)`, '{', '    tallest = pipes[i];', '    pos = i;', '}'].join(
        '\n        ',
    );

export const room4: RoomLogic<Floor3Data> = {
    id: 4,
    stars: 3,
    codeVersion: 2,
    label: { zh: '第 4 间', en: 'ROOM 4', short: '4' },
    text(d, teacher) {
        const CRACKED = d.room4.cracked;
        const first = d.room4.tests[0] as number[];
        return {
            zh: {
                title: '管风琴',
                concept: '数组 · 找出最大的数和它的位置',
                story: '这是一架大管风琴，一排管子高高低低。歌里需要最低沉的那个音：它来自最高的那根管子。可有一根管子裂了，吹不响。琴上留着一张字条。',
                note: teacher
                    ? `本机：裂开的是 pipes[${CRACKED}]（老师可见）　·　返回位置 pos，不是高度`
                    : '裂开的是 pipes[?]：? 写在字条上（在房间里找）　·　返回位置 pos，不是高度',
                task: '先找到字条：哪一根管子裂了？再写一个 if：跳过裂开的那根；遇到更高的，tallest 记住高度，pos 记住位置 i。',
                call: '每根管子的高度 → pipes，有几根 → n',
            },
            en: {
                title: 'The organ',
                concept: 'arrays · the biggest value and where it is',
                story: 'A great organ with a row of pipes, tall and short. The song needs the deepest note: it comes from the tallest pipe. But one pipe is cracked and cannot sound. A note was left on the organ.',
                note: teacher
                    ? `this PC: the cracked pipe is pipes[${CRACKED}] (teacher only) · return the position pos, not the height`
                    : 'the cracked pipe is pipes[?] · ? is on the note (find it in the room) · return the position pos, not the height',
                task: 'First find the note: which pipe is cracked? Then write an if: skip the cracked pipe; when one is taller, tallest keeps its height and pos keeps its position i.',
                call: 'the height of each pipe → pipes, how many → n',
            },
            calls: [`tallest_at({${first.join(',')}}, ${first.length})`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: '管风琴左上方钉着一张字条：点它看看哪根裂了。一根一根地比：不是裂的那根，而且 <code>pipes[i]</code> 比 <code>tallest</code> 高，就记下高度和位置。',
                en: 'A note is pinned high on the left of the organ: click it to see which pipe is cracked. Compare one by one: if it is not the cracked one and <code>pipes[i]</code> is taller than <code>tallest</code>, keep its height and position.',
            },
            {
                zh: '如果字条写着 pipes[1]，就写：<code>if (i != 1 &amp;&amp; pipes[i] &gt; tallest) { tallest = pipes[i]; pos = i; }</code>（用你找到的数）',
                en: 'If the note says pipes[1], write: <code>if (i != 1 &amp;&amp; pipes[i] &gt; tallest) { tallest = pipes[i]; pos = i; }</code> (use the number you found)',
            },
        ];
    },
    fn: 'tallest_at',
    starter: (d) => source(d, '// TODO'),
    answer: (d) => source(d, IF_TALLER(d.room4.cracked)),
    hidden: (d) => String(d.room4.cracked),
    check(program, d): Floor3Result<Room4Step> {
        const CRACKED = d.room4.cracked;
        const steps: Room4Step[] = [];
        for (const arr of d.room4.tests) {
            const tried = attempt(program, 'tallest_at', [arr, arr.length]);
            if (!tried.ok) return stoppedOn(steps, arr, tried.error);
            const value = tried.r.value as number;
            const want = posOf(arr, CRACKED);
            const good = value === want;
            steps.push({
                call: callText('tallest_at', arr),
                got: String(value),
                want: String(want),
                good,
                ...printedBy(tried.r),
                arr,
                value,
            });
            if (!good) {
                const tall = `最高的好管子是 pipes[${want}] = ${arr[want]}`;
                const tallEn = `the tallest good pipe is pipes[${want}] = ${arr[want]}`;
                const Tall = tallEn.charAt(0).toUpperCase() + tallEn.slice(1);
                if (value === CRACKED)
                    return verdict(false, steps, {
                        zh: `pipes[${CRACKED}] 是裂开的那根，吹不响：要跳过它。${tall}。`,
                        en: `pipes[${CRACKED}] is the cracked one and cannot sound: skip it. ${Tall}.`,
                    });
                if ((value === arr[want] || value === Math.max(...arr)) && value >= arr.length)
                    return verdict(false, steps, {
                        zh: `你返回了高度 ${value}。要返回的是位置 pos（第几根）。`,
                        en: `You returned the height, ${value}. Return the position, pos (which pipe).`,
                    });
                if (value === 0)
                    return verdict(false, steps, {
                        zh: `pos 一直是 0，没有换过：遇到更高的，也要写 pos = i。${tall}。`,
                        en: `pos stayed 0 and never changed: when one is taller, also write pos = i. ${Tall}.`,
                    });
                if (value === arr.length - 1)
                    return verdict(false, steps, {
                        zh: '得到的是最后一根：每一根都换上去了。只有更高的才换。',
                        en: 'You got the last pipe: every pipe replaced it. Only a taller one should.',
                    });
                return verdict(false, steps, {
                    zh: `${tall}，可你返回了 ${value}。`,
                    en: `${Tall}, but you returned ${value}.`,
                });
            }
        }
        return verdict(true, steps, {
            zh: '最高的管子发出一个低沉的音，房间里的灰尘都震了下来。那个声音和她的歌声合在一起，响了一会儿。',
            en: 'The tallest pipe sounds a deep note that shakes the dust from the room. For a moment, her voice sings with it.',
        });
    },
    nearMisses: [
        {
            what: 'does not skip the cracked pipe',
            find: (d) => `i != ${d.room4.cracked} && `,
            replace: () => '',
        },
        { what: 'uses <', find: () => 'pipes[i] > tallest', replace: () => 'pipes[i] < tallest' },
        { what: 'returns the height', find: () => 'return pos;', replace: () => 'return tallest;' },
        { what: 'forgets pos = i', find: () => 'pos = i;', replace: () => '' },
        {
            what: 'replaces on every pipe',
            find: (d) => `i != ${d.room4.cracked} && pipes[i] > tallest`,
            replace: (d) => `i != ${d.room4.cracked}`,
        },
    ],
};

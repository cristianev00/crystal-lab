/* Floor 3 · Room 3 ★★  The ticket box. Ticket stubs from her last week of concerts, one number per night.
   Concept: add up a whole array (a running total). A stub fell off the wall (a different number on every PC): the total
   starts at it. The starter starts at 0 and adds nothing. */
import type { CheckStep, RoomLogic } from '../../../engine/contract.ts';
import type { Floor3Data } from '../data.ts';
import { attempt, callText, type Floor3Result, printedBy, stoppedOn, sum, verdict } from '../steps.ts';

/* one row of nights the ticket box counted: what the scene needs besides the call line */
export interface Room3Step extends CheckStep {
    arr: number[];
    value: number;
}

const source = (d: Floor3Data, start: number, body: string) => {
    const tests = d.room3.tests[0] as number[];
    return `#include <stdio.h>

int total_tickets(int tickets[], int n)
{
    int i, total = ${start};
    for (i = 0; i < n; i++)
    {
        ${body}
    }
    return total;
}

int main(void)
{
    int tickets[${tests.length}] = {${tests.join(', ')}};
    printf("%d\\n", total_tickets(tickets, ${tests.length}));
    return 0;
}
`;
};

export const room3: RoomLogic<Floor3Data> = {
    id: 3,
    stars: 2,
    codeVersion: 2,
    label: { zh: '第 3 间', en: 'ROOM 3', short: '3' },
    text(d, teacher) {
        const STUB = d.room3.stub;
        const first = d.room3.tests[0] as number[];
        return {
            zh: {
                title: '票房',
                concept: '数组 · 把一整排加起来',
                story: '这是剧院的票房。墙上钉着她最后一周的票根：每一晚卖出了多少张票。可是少了一张：有一张票根掉了，就在这个房间里。',
                note: teacher
                    ? `本机：掉下的票根是 ${STUB} 张（老师可见）　·　每一晚加上 tickets[i]`
                    : 'total 不从 0 开始：从掉下的那张票根开始（在房间里找）　·　每一晚加上 tickets[i]',
                task: '先找到掉下的票根，它上面的数不在数组里。让 total 从这个数开始，再写 1 行，把每一晚的票数加进 total。',
                call: '墙上每一晚的票数 → tickets，有几晚 → n',
            },
            en: {
                title: 'The ticket box',
                concept: 'arrays · adding up a whole row',
                story: 'This is the theatre’s box office. Pinned to the wall are the ticket stubs of her last week: how many tickets were sold each night. But one is missing: a stub has fallen, somewhere in this room.',
                note: teacher
                    ? `this PC: the fallen stub is ${STUB} tickets (teacher only) · each night add tickets[i]`
                    : 'total does not start at 0: it starts at the fallen stub (find it in the room) · each night add tickets[i]',
                task: 'First find the fallen stub: its number is not in the array. Make total start at that number, then write 1 line that adds each night’s tickets to total.',
                call: 'the tickets of each night on the wall → tickets, how many nights → n',
            },
            calls: [`total_tickets({${first.join(',')}}, ${first.length})`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: '往右看（拖动画面或按 → 键）：沙发前的地板上有一张票根，点它看看。total 从它的数开始，每一轮再加上 <code>tickets[i]</code>。',
                en: 'Look right (drag, or press →): a stub lies on the floor by the sofa. Click it. total starts at its number, then each round adds <code>tickets[i]</code>.',
            },
            {
                zh: '如果票根上是 9，就写：<code>int i, total = 9;</code> 和 <code>total = total + tickets[i];</code>（用你找到的数）',
                en: 'If the stub says 9, write: <code>int i, total = 9;</code> and <code>total = total + tickets[i];</code> (use the number you found)',
            },
        ];
    },
    fn: 'total_tickets',
    starter: (d) => source(d, 0, '// TODO'),
    answer: (d) => source(d, d.room3.stub, 'total = total + tickets[i];'),
    hidden: (d) => String(d.room3.stub),
    check(program, d): Floor3Result<Room3Step> {
        const STUB = d.room3.stub;
        const steps: Room3Step[] = [];
        for (const arr of d.room3.tests) {
            const tried = attempt(program, 'total_tickets', [arr, arr.length]);
            if (!tried.ok) return stoppedOn(steps, arr, tried.error);
            const value = tried.r.value as number;
            const want = sum(arr) + STUB;
            const good = value === want;
            steps.push({
                call: callText('total_tickets', arr),
                got: String(value),
                want: String(want),
                good,
                ...printedBy(tried.r),
                arr,
                value,
            });
            if (!good) {
                const last = arr[arr.length - 1] as number;
                if (value === 0)
                    return verdict(false, steps, {
                        zh: '总数还是 0：循环里还没有把票数加进 total，也没有算上掉下的票根。',
                        en: 'The total is still 0: the loop adds no tickets, and the fallen stub is missing too.',
                    });
                if (value === sum(arr))
                    return verdict(false, steps, {
                        zh: `墙上的票都加对了（${value} 张），可是还少了掉下的那张票根。total 应该从它开始。`,
                        en: `The wall tickets add up right (${value}), but the fallen stub is still missing. total should start at it.`,
                    });
                if (value === STUB)
                    return verdict(false, steps, {
                        zh: `total 从票根开始了（${STUB}），可循环没有把每一晚的票数加进去。`,
                        en: `total starts at the stub (${STUB}), but the loop adds no nights.`,
                    });
                if (value === last || value === last + STUB)
                    return verdict(false, steps, {
                        zh: '只剩最后一晚的票：前面的都丢了。要在原来的 total 上再加。',
                        en: 'Only the last night is left: the others were lost. Add on top of total.',
                    });
                return verdict(false, steps, {
                    zh: `一共应该是 票根 + ${arr.join(' + ')}，可算出来是 ${value}。`,
                    en: `It should be the stub + ${arr.join(' + ')}, but the total is ${value}.`,
                });
            }
        }
        return verdict(true, steps, {
            zh: '黄铜计数器停在了正确的数字上，票房的窗口升了起来。很远的地方，响起一阵掌声，然后又安静了。',
            en: 'The brass counter stops at the right number and the box office window lifts. Far away, a moment of applause, then silence.',
        });
    },
    nearMisses: [
        {
            what: 'forgets the fallen stub',
            find: (d) => `total = ${d.room3.stub};`,
            replace: () => 'total = 0;',
        },
        {
            what: 'replaces instead of adds',
            find: () => 'total = total + tickets[i]',
            replace: () => 'total = tickets[i]',
        },
        {
            what: 'adds i instead of tickets[i]',
            find: () => 'total = total + tickets[i]',
            replace: () => 'total = total + i',
        },
        {
            what: 'starts at the stub but adds nothing',
            find: () => 'total = total + tickets[i];',
            replace: () => '',
        },
    ],
};

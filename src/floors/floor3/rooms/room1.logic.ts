/* Floor 3 · Room 1 ★  The piano. The first note of her song waits on the music stand.
   Concept: an array's first element is [0]. The starter returns notes[1]: change one number. */
import type { CheckStep, RoomLogic } from '../../../engine/contract.ts';
import type { Floor3Data } from '../data.ts';
import { attempt, callText, type Floor3Result, printedBy, stoppedOn, verdict } from '../steps.ts';

/* one row of notes the piano played: what the scene needs besides the call line */
export interface Room1Step extends CheckStep {
    arr: number[];
    value: number;
}

const source = (d: Floor3Data, ret: string) => {
    const tests = d.room1.tests[0] as number[];
    return `#include <stdio.h>

int first_note(int notes[], int n)
{
    ${ret}
}

int main(void)
{
    int notes[${tests.length}] = {${tests.join(', ')}};
    printf("%d\\n", first_note(notes, ${tests.length}));
    return 0;
}
`;
};

export const room1: RoomLogic<Floor3Data> = {
    id: 1,
    stars: 1,
    label: { zh: '第 1 间', en: 'ROOM 1', short: '1' },
    codeVersion: 2,
    text(d) {
        const first = d.room1.tests[0] as number[];
        return {
            zh: {
                title: '钢琴',
                concept: '数组 · 从 0 开始数',
                story: '钟表匠留下的铜钥匙打开了第三层：他妹妹——一位歌唱家——的音乐厅。她被困在一首坏掉的歌里。钢琴的谱架上，放着歌的第一个音。',
                note: 'notes[0] 是第一个，notes[1] 是第二个',
                task: '改 1 个数字：让钢琴弹数组里的第一个音。',
                call: '谱架上的一排音 → notes，有几个 → n',
            },
            en: {
                title: 'The piano',
                concept: 'arrays · counting starts at 0',
                story: 'The clockmaker’s brass key opens floor 3: the music room of his sister, a singer. She is trapped in her broken song. On the piano’s music stand waits its first note.',
                note: 'notes[0] is the first one, notes[1] is the second',
                task: 'Change 1 number so the piano plays the first note in the array.',
                call: 'the row of notes on the stand → notes, how many → n',
            },
            calls: [`first_note({${first.join(',')}}, ${first.length})`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: '看谱架：每个数下面写着它的下标。第一个数下面写的是几？',
                en: 'Look at the stand: each number has its index under it. What is written under the first one?',
            },
            { zh: '第一个是 <code>notes[0]</code>。', en: 'The first one is <code>notes[0]</code>.' },
        ];
    },
    fn: 'first_note',
    starter: (d) => source(d, 'return notes[1];    // TODO'),
    answer: (d) => source(d, 'return notes[0];'),
    check(program, d): Floor3Result<Room1Step> {
        const steps: Room1Step[] = [];
        for (const arr of d.room1.tests) {
            const tried = attempt(program, 'first_note', [arr, arr.length]);
            if (!tried.ok) return stoppedOn(steps, arr, tried.error);
            const value = tried.r.value;
            const good = value === arr[0];
            steps.push({
                call: callText('first_note', arr),
                got: String(value),
                want: String(arr[0]),
                good,
                ...printedBy(tried.r),
                arr,
                value,
            });
            if (!good) {
                if (value === arr[1])
                    return verdict(false, steps, {
                        zh: `弹的是 notes[1] = ${arr[1]}，那是第二个音。第一个是 notes[0] = ${arr[0]}。`,
                        en: `It played notes[1] = ${arr[1]}, the second note. The first one is notes[0] = ${arr[0]}.`,
                    });
                return verdict(false, steps, {
                    zh: `第一个音是 notes[0] = ${arr[0]}，可钢琴弹的是 ${value}。`,
                    en: `The first note is notes[0] = ${arr[0]}, but the piano played ${value}.`,
                });
            }
        }
        return verdict(true, steps, {
            zh: '一个清亮的音响起来——这是多年来房间里的第一个声音。远处，有人轻轻哼出了同一个音。',
            en: 'One clear note rings out, the first sound in the room for years. Far away, someone hums the same note.',
        });
    },
    nearMisses: [{ what: 'returns the last note', find: () => 'notes[0]', replace: () => 'notes[n - 1]' }],
};

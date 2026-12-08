/* Floor 3 · Room 2 ★★  The music box. Its drum has a row of pins; each pin is one note of the tune. Her tune does
   not start at the first pin: a song card hanging on the gothic cabinet says which pin (2 or 3, different per PC).
   Concept: a loop reads an array from a given index up to n-1. The starter starts at pin 1 and goes one pin too far. */
import type { CheckStep, RoomLogic } from '../../../engine/contract.ts';
import type { Floor3Data } from '../data.ts';
import { attempt, callText, type Floor3Result, lines, stoppedOn, verdict } from '../steps.ts';

/* one row of pins the music box played: what the scene needs besides the call line */
export interface Room2Step extends CheckStep {
    arr: number[];
    /* the notes the function printed, in order */
    notes: number[];
    /* the pin the tune starts at (this PC's song card) */
    start: number;
}

const source = (d: Floor3Data, loop: string) => {
    const tests = d.room2.tests[0] as number[];
    return `#include <stdio.h>

void play(int pins[], int n)
{
    int i;
    ${loop}
    {
        printf("%d\\n", pins[i]);
    }
}

int main(void)
{
    int pins[${tests.length}] = {${tests.join(', ')}};
    play(pins, ${tests.length});
    return 0;
}
`;
};

export const room2: RoomLogic<Floor3Data> = {
    id: 2,
    stars: 2,
    codeVersion: 2,
    label: { zh: '第 2 间', en: 'ROOM 2', short: '2' },
    text(d, teacher) {
        const START = d.room2.start;
        const first = d.room2.tests[0] as number[];
        return {
            zh: {
                title: '音乐盒',
                concept: '数组 · 用循环读完一整排',
                story: '桌上有一个大音乐盒。滚筒上有一排针，每一根针是曲子的一个音。可她的曲子不是从第一根针开始的。房间里有一张曲谱卡，找找看。',
                note: teacher
                    ? `本机：曲子从 pins[${START}] 开始（老师可见）　·　最后一根是 pins[n-1]`
                    : '曲子从 pins[?] 开始　·　? 写在曲谱卡上（在房间里找）　·　最后一根是 pins[n-1]',
                task: '先找到曲谱卡：曲子从哪一根针开始？再改循环：从那根针开始，在 n 之前停下（i < n）。',
                call: '滚筒上的一排针 → pins，有几根 → n',
            },
            en: {
                title: 'The music box',
                concept: 'arrays · a loop reads the whole row',
                story: 'A big music box stands on the table. Its drum has a row of pins; each pin is one note of the tune. But her tune does not start at the first pin. There is a song card somewhere in this room.',
                note: teacher
                    ? `this PC: the tune starts at pins[${START}] (teacher only) · the last pin is pins[n-1]`
                    : 'the tune starts at pins[?] · ? is on the song card (find it in the room) · the last pin is pins[n-1]',
                task: 'First find the song card: which pin does the tune start at? Then fix the loop: start at that pin, and stop before n (i < n).',
                call: 'the row of pins → pins, how many → n',
            },
            calls: [`play({${first.join(',')}}, ${first.length})`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: '柜子的门上挂着一张曲谱卡：点它看看，卡上写着曲子从哪根针开始。循环要在 n 之前停下（没有 pins[n]）。',
                en: 'A song card hangs on the cabinet door: click it, it says which pin the tune starts at. The loop must stop before n (there is no pins[n]).',
            },
            {
                zh: '如果卡上写着 pins[2]，就写：<code>for (i = 2; i &lt; n; i++)</code>（用你找到的数）',
                en: 'If the card says pins[2], write: <code>for (i = 2; i &lt; n; i++)</code> (use the number you found)',
            },
        ];
    },
    fn: 'play',
    starter: (d) => source(d, 'for (i = 1; i <= n; i++)    // TODO'),
    answer: (d) => source(d, `for (i = ${d.room2.start}; i < n; i++)`),
    hidden: (d) => String(d.room2.start),
    check(program, d): Floor3Result<Room2Step> {
        const START = d.room2.start;
        const steps: Room2Step[] = [];
        for (const arr of d.room2.tests) {
            const tried = attempt(program, 'play', [arr, arr.length]);
            if (!tried.ok) return stoppedOn(steps, arr, tried.error);
            const out = tried.r.output || '';
            const got = lines(out).map(Number);
            const want = arr.slice(START);
            const good = got.length === want.length && got.every((v, k) => v === want[k]);
            steps.push({
                call: callText('play', arr),
                got: got.join(' ') || '—',
                want: want.join(' '),
                good,
                output: out,
                arr,
                notes: got,
                start: START,
            });
            if (!good) {
                if (got.length && got.length !== want.length && (got[0] === arr[0] || got[0] === arr[1]))
                    return verdict(false, steps, {
                        zh: '曲子开头多了几个音。她的曲子不是从这里开始的：看看柜子上的曲谱卡。',
                        en: 'The tune starts too early. Her tune does not start there: look at the song card on the cabinet.',
                    });
                return verdict(false, steps, {
                    zh: `应该弹 ${want.join(' ')}，可弹的是 ${got.join(' ') || '（什么也没有）'}。`,
                    en: `It should play ${want.join(' ')}, but it played ${got.join(' ') || '(nothing)'}.`,
                });
            }
        }
        return verdict(true, steps, {
            zh: '她的曲子从对的那根针开始，一个音也没多，一个音也没少。一个小抽屉打开了——里面有一把钥匙！',
            en: 'Her tune starts at the right pin, not one note too many or too few. A little drawer opens: there is a key inside!',
        });
    },
    nearMisses: [
        {
            what: 'starts at 0 (ignores the song card)',
            find: (d) => `i = ${d.room2.start};`,
            replace: () => 'i = 0;',
        },
        { what: 'goes one too far', find: () => 'i < n', replace: () => 'i <= n' },
        {
            what: 'prints the index, not the pin',
            find: () => 'printf("%d\\n", pins[i]);',
            replace: () => 'printf("%d\\n", i);',
        },
        { what: 'prints nothing', find: () => 'printf("%d\\n", pins[i]);', replace: () => '' },
        {
            what: 'starts one pin early',
            find: (d) => `i = ${d.room2.start};`,
            replace: (d) => `i = ${d.room2.start} - 1;`,
        },
    ],
};

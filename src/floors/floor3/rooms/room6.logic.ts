/* Floor 3 · Bonus ★★★★  The stage. Her concert programme lies on the music stand: one number from each room before
   (this PC's own). Copy it into main and sing it backwards, and the roof door opens.
   Concept: a loop that walks an array backwards, from n-1 down to 0. The numbers of the programme are hidden behind a
   character riddle (riddles.ts; the scene draws the lock): the student has to solve it to see them. */
import type { Bilingual, CheckStep, RoomLogic } from '../../../engine/contract.ts';
import type { Floor3Data } from '../data.ts';
import { RIDDLES } from '../riddles.ts';
import { attempt, callText, type Floor3Result, lines, stoppedOn, verdict } from '../steps.ts';

/* one run of the student's code: a row sung by sing(), or (the last step) main() with her programme in it */
export interface Room6Step extends CheckStep {
    /* the row sing() was given; for main(): her programme, which the scene shows when main got it wrong */
    arr: number[];
    /* what was sung, as numbers */
    notes: number[];
    /* true on the last step, main(): it must hold her programme and sing it backwards */
    main?: boolean;
    /* main sang only zeros (or nothing): the programme was not copied in */
    blank?: boolean;
}

/* The one message the scene may put in the verdict's place (RoomScene.verdictMessage): the student copied nothing into
   main and has not solved the riddle yet, so there is nothing to copy. Only the room knows whether the riddle is solved
   (it is the lock on the programme card), so check() says the message of a solved riddle and the scene replaces it
   with this one. */
export const PROGRAMME_STILL_HIDDEN: Bilingual = {
    zh: 'sing() 没问题了，可 programme 还是 0。节目单上的数还藏着：先猜出谱架上节目单里的字谜，点幕布上的那个字。',
    en: 'sing() works now, but programme is still all 0. The programme is still hidden: solve the riddle on the card on the music stand, and click that character on the curtain.',
};

const STARTER = `#include <stdio.h>

void sing(int song[], int n)
{
    int i;
    // TODO
}

int main(void)
{
    int programme[5] = {0, 0, 0, 0, 0};    // TODO: copy her concert programme
    sing(programme, 5);
    return 0;
}
`;

const answer = (d: Floor3Data) => `#include <stdio.h>

void sing(int song[], int n)
{
    int i;
    for (i = n - 1; i >= 0; i--)
    {
        printf("%d\\n", song[i]);
    }
}

int main(void)
{
    int programme[5] = {${d.room6.programme.join(', ')}};
    sing(programme, 5);
    return 0;
}
`;

export const room6: RoomLogic<Floor3Data> = {
    id: 6,
    stars: 4,
    bonus: true,
    codeVersion: 2,
    label: { zh: '附加关', en: 'BONUS', short: '★' },
    text(d, teacher) {
        const programme = d.room6.programme;
        const ANSWER_CHAR = (RIDDLES[d.room6.riddle]?.chars ?? '').charAt(0);
        return {
            zh: {
                title: '她的音乐会',
                concept: '数组 · 从最后一个往前读',
                story: '舞台上，谱架上放着她最后一场音乐会的节目单。五幕，每一幕一个数：就是你在前面五个房间里得到的数。可节目单上的数被她藏起来了，只留下一个字谜。猜出她的字，节目单就会出现；再倒着唱出来，屋顶的门就会开。',
                note: teacher
                    ? `本机节目单：{${programme.join(', ')}}，字谜答案：${ANSWER_CHAR}（老师可见）　·　最后一个是 song[n-1]`
                    : '节目单在谱架上（点它）：先猜字谜　·　最后一个是 song[n-1]，第一个是 song[0]',
                task: '先猜出节目单上的字谜，让节目单出现，把五个数抄进 main 里的 programme。再写一个循环，从 song[n-1] 读到 song[0]，每个数打印一行。',
                call: '一排数 → song，有几个 → n',
            },
            en: {
                title: 'Her concert',
                concept: 'arrays · reading from the end',
                story: 'On the stage, the music stand holds the programme of her last concert. Five acts, one number each: the numbers you got in the five rooms before. But she has hidden the numbers and left only a riddle. Guess her character and the programme appears; then sing it backwards and the roof door opens.',
                note: teacher
                    ? `this PC’s programme: {${programme.join(', ')}}, riddle answer: ${ANSWER_CHAR} (teacher only) · the last one is song[n-1]`
                    : 'the programme is on the music stand (click it): solve its riddle first · the last one is song[n-1], the first is song[0]',
                task: 'First solve the riddle on the programme so its numbers appear, and copy the five numbers into programme in main. Then write a loop that reads from song[n-1] down to song[0], one number per line.',
                call: 'a row of numbers → song, how many → n',
            },
            calls: ['sing({…the programme…}, 5)', 'sing({3,2,1}, 3)', '…'],
        };
    },
    hints() {
        return [
            {
                zh: '字谜：别急着猜。猜错一次，蜡烛灭一支；连错三次，幕布锁住 15 秒，节目单上会出现提示。然后把节目单上的五个数，按第一幕到第五幕的顺序抄进 <code>programme</code>。倒着读：从 <code>n - 1</code> 开始，每轮 <code>i--</code>，到 0 为止。',
                en: 'The riddle: don’t rush. Each wrong guess puts out a candle; three wrong and the curtain locks for 15 seconds, and a hint appears on the programme. Then copy the programme’s five numbers into <code>programme</code>, act I to act V. Read backwards: start at <code>n - 1</code>, do <code>i--</code> each round, stop after 0.',
            },
            {
                zh: '<code>for (i = n - 1; i &gt;= 0; i--) { printf("%d\\n", song[i]); }</code>',
                en: '<code>for (i = n - 1; i &gt;= 0; i--) { printf("%d\\n", song[i]); }</code>',
            },
        ];
    },
    fn: 'sing',
    starter: () => STARTER,
    answer,
    hidden: (d) => d.room6.programme.join(', '),
    check(program, d): Floor3Result<Room6Step> {
        const programme = d.room6.programme;
        const riddle = RIDDLES[d.room6.riddle];
        const steps: Room6Step[] = [];
        for (const arr of d.room6.tests) {
            const tried = attempt(program, 'sing', [arr, arr.length]);
            if (!tried.ok) return stoppedOn(steps, arr, tried.error);
            const out = tried.r.output || '';
            const got = lines(out).map(Number);
            const want = arr.slice().reverse();
            const good = got.length === want.length && got.every((v, k) => v === want[k]);
            steps.push({
                call: callText('sing', arr),
                got: got.join(' ') || '—',
                want: want.join(' '),
                good,
                output: out,
                arr,
                notes: got,
            });
            if (!good) {
                if (!got.length)
                    return verdict(false, steps, {
                        zh: '什么也没唱：还没有循环。从 song[n-1] 开始往前读。',
                        en: 'Nothing was sung: there is no loop yet. Start from song[n-1] and read towards the front.',
                    });
                if (got.length === arr.length && got.every((v, k) => v === arr[k]))
                    return verdict(false, steps, {
                        zh: '这是她写的顺序——是倒着的。要从最后一个 song[n-1] 开始读。',
                        en: 'That is the order she wrote it in: backwards. Start reading from the last one, song[n-1].',
                    });
                return verdict(false, steps, {
                    zh: `应该唱 ${want.join(' ')}，可唱的是 ${got.join(' ')}。`,
                    en: `She should sing ${want.join(' ')}, but it sang ${got.join(' ')}.`,
                });
            }
        }
        /* her programme: main must hold the five numbers from the programme card, and sing them backwards */
        const want = programme.slice().reverse();
        const ran = attempt(program, 'main', []);
        if (!ran.ok) return stoppedOn(steps, null, ran.error);
        const mine = lines(ran.r.output).map(Number);
        const good = mine.length === want.length && mine.every((v, k) => v === want[k]);
        const blank = mine.every((v) => v === 0);
        steps.push({
            call: 'main(): programme',
            got: mine.join(' ') || '—',
            want: want.join(' '),
            good,
            arr: programme,
            notes: mine,
            main: true,
            blank,
        });
        if (!good) {
            const asWritten = mine.length === 5 ? mine.slice().reverse() : null;
            if (blank)
                return verdict(false, steps, {
                    zh: 'sing() 没问题了，可 main 里的 programme 还是 0：把节目单上的五个数抄进去（点谱架上的节目单）。',
                    en: 'sing() works now, but programme in main is still all 0: copy the five numbers from the programme card (click it on the music stand).',
                });
            if (asWritten?.some((v, k) => v !== programme[k]))
                return verdict(false, steps, {
                    zh: '这不是她的节目单。再看一次谱架上的节目单：从第一幕到第五幕，一个都不能错。还没有数的那一幕，要先去那个房间解开。',
                    en: 'That is not her programme. Read the card on the music stand again, act I to act V, every number exact. An act with no number yet: solve that room first.',
                });
            return verdict(false, steps, {
                zh: `main 应该唱 ${want.join(' ')}，可唱的是 ${mine.join(' ') || '（什么也没有）'}。`,
                en: `main should sing ${want.join(' ')}, but it sang ${mine.join(' ') || '(nothing)'}.`,
            });
        }
        const ANSWER_CHAR = (riddle?.chars ?? '').charAt(0);
        return verdict(true, steps, {
            zh: `歌声又响起来了，整个音乐厅都亮了。她藏起来的字是「${ANSWER_CHAR}」——${riddle?.mean.zh}。她向你鞠躬，笑着消失了。五个房间，五个数：一排数字，就能装下一整场音乐会。屋顶的门开了。第三层通关！`,
            en: `The song plays again and the whole music room lights up. The character she hid was ${ANSWER_CHAR}: ${riddle?.mean.en}. She bows to you, smiles, and is gone. Five rooms, five numbers: a row of numbers can hold a whole concert. The door to the roof opens. Floor 3 is done!`,
        });
    },
    nearMisses: [
        {
            what: 'reads forwards',
            find: () => 'for (i = n - 1; i >= 0; i--)',
            replace: () => 'for (i = 0; i < n; i++)',
        },
        { what: 'stops before song[0]', find: () => 'i >= 0', replace: () => 'i > 0' },
        { what: 'starts at song[n]', find: () => 'i = n - 1', replace: () => 'i = n' },
        {
            what: 'leaves the programme as zeros',
            find: (d) => `{${d.room6.programme.join(', ')}}`,
            replace: () => '{0, 0, 0, 0, 0}',
        },
        { what: 'main sings nothing', find: () => 'sing(programme, 5);', replace: () => '' },
        { what: 'main sings only four acts', find: () => 'sing(programme, 5);', replace: () => 'sing(programme, 4);' },
        {
            what: 'copies the programme in the wrong order',
            find: (d) => `{${d.room6.programme.join(', ')}}`,
            replace: (d) => `{${[...d.room6.programme].reverse().join(', ')}}`,
        },
        {
            what: 'copies a wrong number',
            find: (d) => `{${d.room6.programme.join(', ')}}`,
            replace: (d) => `{${[(d.room6.programme[0] as number) + 1, ...d.room6.programme.slice(1)].join(', ')}}`,
        },
    ],
};

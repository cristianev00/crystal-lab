/* A ported call room (Floor 3 rooms 1, 3, 4 and 5) whose function PRINTS something.

   The old rooms ran the function with api.call, which printed the function's text at once, as soon as the row was shown
   and before the room animated it; the call line came after the animation. The new rooms ask the engine for the text at
   the same place (ctx.revealOutput) and for the call line where the old api.line was (ctx.reveal). The golden record
   cannot tell: none of its answers, starters and near-misses prints inside these four functions. So this test plays
   such a program through the golden harness, whose bridge (harness.ts) refuses a text that comes anywhere else. */
import { describe, expect, test } from 'vitest';
import type { ContractRoom } from '../../src/engine/contract.ts';
import { playable } from '../../src/engine/rooms.ts';
import { contractRooms } from '../../src/floors/floor3/rooms/index.ts';
import { roomData } from '../../src/levels/floor3/data.js';
import { type GoldenRoom, play } from './harness';
import type { LegacyRoom } from './types';

/* rooms 1, 3, 4 and 5: their function's value is what the room shows */
const CALL_ROOMS = [0, 2, 3, 4] as const;
const SEEDS = [1, 7920, 15839];

/* the answer, with a printf just before the function's first return (the first indented `return` is the function's) */
function printing(answer: string): string {
    const edited = answer.replace('\n    return ', '\n    printf("tick\\n");\n    return ');
    if (edited === answer) throw new Error('no return to put the printf before');
    return edited;
}

function portedRoom(index: number, seed: number, silenceReveal = false): GoldenRoom {
    const base = contractRooms[index] as ContractRoom;
    /* the same room, except that the engine's revealOutput does nothing: the text then only comes out together with the
       call line, after the animation (the old rooms would have printed it before) */
    const room: ContractRoom = silenceReveal
        ? {
              ...base,
              scene: {
                  ...base.scene,
                  play: (result, built, ctx) => base.scene.play(result, built, { ...ctx, revealOutput: () => {} }),
              },
          }
        : base;
    return Object.assign(playable(room, roomData(seed), false), { golden: { flavor: 'call' as const } });
}

describe.each(CALL_ROOMS)('Floor 3 call room #%i: the function prints', (index) => {
    test.each(SEEDS)('seed %i: the text comes out when the row is shown, before the animation', async (seed) => {
        const room = portedRoom(index, seed);
        const verdict = await play(room as unknown as LegacyRoom, printing(room.answer), {
            key: 'prints',
            origin: 'answer',
            what: 'the answer, printing a line in the function',
        });
        expect(verdict.error).toBeNull();
        expect(verdict.outcome).toBe('solved');
        const calls = verdict.events.flatMap((e, i) => (e[0] === 'api.call' ? [i] : []));
        expect(calls.length).toBeGreaterThan(0);
        for (const i of calls) {
            expect(verdict.events[i - 1]?.[0]).toBe('room.show');
            expect((verdict.events[i] as unknown[])[4]).toBe('tick\n');
            /* the room animated the row between its call and its call line */
            const line = verdict.events.findIndex((e, j) => j > i && e[0] === 'api.line');
            expect(line).toBeGreaterThan(i + 1);
        }
    });

    test('a scene that held the text back until its call line would be caught', async () => {
        const room = portedRoom(index, SEEDS[0] as number, true);
        const verdict = await play(room as unknown as LegacyRoom, printing(room.answer), {
            key: 'prints-late',
            origin: 'answer',
            what: 'the same, with the text only after the animation',
        });
        expect(verdict.error).toContain(
            "the function's text was printed after the room had started to animate the row",
        );
    });
});

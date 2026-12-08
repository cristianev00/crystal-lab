import { describe, expect, it } from 'vitest';
import type { Program, RoomLogic } from '../../src/engine/contract.ts';
import type { Floor3Data } from '../../src/floors/floor3/data.ts';
import { roomData, rooms } from '../../src/floors/floor3/logic.ts';
import { PROGRAMME_STILL_HIDDEN, type Room6Step } from '../../src/floors/floor3/rooms/room6.logic.ts';
import type { Floor3Result } from '../../src/floors/floor3/steps.ts';
import { compile } from '../../src/minic.js';
import { DEFAULT_SEEDS, seedSuite } from '../harness/seedSuite';

/* Floor 3's rooms, each through its own check(), over 80 PCs: the generic suite of test/harness/seedSuite.ts.
   The totals are what the old runner (test/floor3.test.js, removed with the port) printed for the same 80 PCs before
   the rooms moved onto the room contract: 480 starters fail, 480 answers pass, 3226 other PCs' numbers fail. The
   near-misses are its 16 per PC plus the 11 that scripts/golden/plans.ts added to reach every "not yet" message (27 per
   PC). Variety: the start pin 2 or 3, 13 different stubs, the cracked pipe 2 or 3 of the first positions, the sour note
   2, 3 or 4, and a programme of its own for every PC. */
seedSuite({
    name: 'Floor 3',
    rooms,
    data: roomData,
    variety: { 2: 2, 3: 8, 4: 2, 5: 3, 6: 40 },
    totals: { starters: 480, answers: 480, mains: 480, nearMisses: 2160, otherPcs: 3226 },
});

/* what only Floor 3's rooms do, and the generic suite cannot say */
describe('Floor 3: how the rooms end a check', () => {
    const program = (source: string) => compile(source) as unknown as Program;
    const roomOf = (id: number) => rooms.find((r) => r.id === id) as RoomLogic<Floor3Data>;

    it("room 2's starter walks off the end of the pins: the check ends there with the out-of-bounds error", () => {
        const room = roomOf(2);
        for (const seed of DEFAULT_SEEDS) {
            const d = roomData(seed);
            const first = d.room2.tests[0] as number[];
            const result = room.check(program(room.starter(d)), d) as Floor3Result;
            expect(result.ok, `seed ${seed}`).toBe(false);
            expect(
                result.error,
                `seed ${seed}: the engine throws this once the scene has played the steps`,
            ).toBeDefined();
            expect(result.stoppedRow, `seed ${seed}: the row it stopped on`).toEqual(first);
            expect(result.message.en, `seed ${seed}`).toMatch(new RegExp(`pins\\[${first.length}\\]`));
        }
    });

    it("room 6 without a main: the rows are sung, then the check ends with the interpreter's error", () => {
        const room = roomOf(6);
        const d = roomData(1);
        const answer = room.answer(d);
        const result = room.check(program(answer.slice(0, answer.indexOf('int main'))), d) as Floor3Result<Room6Step>;
        expect(result.ok).toBe(false);
        expect(result.steps.map((s) => s.good)).toEqual([true, true, true]);
        expect(result.error, 'the engine throws the interpreter error').toBeDefined();
        expect(result.stoppedRow, 'nothing to show on the stage: no row').toBeUndefined();
        expect(result.message.en).toBe('"main" is not declared.');
    });

    it('room 6 with zeros in main: it says to copy the programme, and the room may say the riddle comes first', () => {
        const room = roomOf(6);
        for (const seed of DEFAULT_SEEDS.slice(0, 10)) {
            const d = roomData(seed);
            const zeros = room.answer(d).replace(`{${d.room6.programme.join(', ')}}`, '{0, 0, 0, 0, 0}');
            const result = room.check(program(zeros), d) as Floor3Result<Room6Step>;
            const last = result.steps.at(-1) as Room6Step;
            expect(result.ok, `seed ${seed}`).toBe(false);
            expect(
                result.steps.slice(0, -1).every((s) => s.good),
                `seed ${seed}: sing() is right`,
            ).toBe(true);
            expect(last, `seed ${seed}`).toMatchObject({
                main: true,
                blank: true,
                good: false,
                arr: d.room6.programme,
            });
            expect(result.message.en, `seed ${seed}`).toMatch(/copy the five numbers/);
            expect(result.message).not.toEqual(PROGRAMME_STILL_HIDDEN);
        }
        expect(PROGRAMME_STILL_HIDDEN.en).toMatch(/riddle/i);
        expect(PROGRAMME_STILL_HIDDEN.en).not.toMatch(/copy/i);
    });

    it('every room that runs sing()/the function once per row writes one step per row, in order', () => {
        for (const room of rooms) {
            const d = roomData(DEFAULT_SEEDS[0] as number);
            const result = room.check(program(room.answer(d)), d);
            const rows = (d[`room${room.id}` as keyof Floor3Data] as { tests: number[][] }).tests;
            /* the bonus room adds the main() step after its rows */
            expect(result.steps.length, `room ${room.id}`).toBe(rows.length + (room.id === 6 ? 1 : 0));
            rows.forEach((arr, k) => {
                expect(result.steps[k]?.call, `room ${room.id} row ${k}`).toContain(
                    `({${arr.join(',')}}, ${arr.length})`,
                );
            });
        }
    });
});

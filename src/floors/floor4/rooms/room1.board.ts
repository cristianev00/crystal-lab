/* room1.board.ts  -  what room 1's departure board does with a CheckResult, as plain data (pure, tested in
   test/floor4/room1.scene.test.ts). The scene (room1.scene.ts) only animates these beats.

   At rest the top row shows this PC's old, long station name. For each test the check ran (only the first one when
   everything is right: that is the name in main and in the task), the board
   1. clacks the new name over the old one: the tape, e.g. YANANNG (what end_tape receives), then
   2. shows what the student's array spells now, up to its '\0' (CheckStep.got): YANAN0G for the starter, because
      '0' is a digit and shows, and the old G after it stays.
   Right answer: the old flaps after the name turn blank one by one (`blank`), and the name is said. */
import type { CheckResult } from '../../../engine/contract.ts';
import type { TapeTest } from '../data.ts';
import { boardText, changedCells, padRow } from '../kit/board.ts';

export interface BoardBeat {
    test: number;
    word: string;
    /* the row after the new name is written over the old one */
    tape: string;
    /* the row the student's array spells (null: the program stopped, nothing to show) */
    shows: string | null;
    good: boolean;
    /* the right answer's last beat: blank the old flaps one by one, then the voice and the door */
    finale: boolean;
    /* finale: the cells to blank, left to right */
    blank: number[];
    /* a wrong beat: the cells that differ from the right row (they stutter) */
    wrong: number[];
}

/* the top row before anything runs: the old long name */
export const restRow = (tests: readonly TapeTest[], count: number): string => padRow(tests[0]?.old ?? '', count);

export function boardBeats(result: CheckResult, tests: readonly TapeTest[], count: number): BoardBeat[] {
    const n = result.ok ? Math.min(1, result.steps.length) : result.steps.length;
    return result.steps.slice(0, n).flatMap((s, i) => {
        const t = tests[i];
        if (!t) return [];
        const tape = padRow(t.tape, count);
        const want = padRow(t.word, count);
        const shows = boardText(s.got, count);
        const finale = result.ok && i === n - 1;
        return [
            {
                test: i,
                word: t.word,
                tape,
                shows,
                good: s.good,
                finale,
                blank: finale
                    ? [...tape].map((c, k) => (k >= t.word.length && c !== ' ' ? k : -1)).filter((k) => k >= 0)
                    : [],
                wrong: s.good ? [] : shows ? changedCells(want, shows) : [...want].map((_, k) => k),
            },
        ];
    });
}

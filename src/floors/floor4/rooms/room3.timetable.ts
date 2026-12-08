/* room3.timetable.ts  -  what room 3's timetable does with a CheckResult, as plain data (pure, tested in
   test/floor4/devices.test.ts). The scene (room3.scene.ts) only animates these beats.

   The three test names stand on the timetable's first three rows (the fourth is Felix's train: FEL…). For each test
   the check ran, the letters the student's count_code counted light up one by one, left to right. The check only
   gives the number, so the cells are the ones that number most likely means: the code letter's places when it is
   right; every letter when it counted everything; the other letters when the if used !=; another code letter's
   places when it counted that one; else the first `got` letters. A count larger than the name lights every cell and
   jams (`over`). */
import type { CheckResult } from '../../../engine/contract.ts';
import { CODES } from '../data.ts';

export interface TimetableBeat {
    row: number;
    name: string;
    /* the cells that light, in order */
    cells: number[];
    good: boolean;
    finale: boolean;
    /* the count was more than the name has letters (or the program stopped): the row jams */
    over: boolean;
}

const places = (name: string, pick: (c: string) => boolean): number[] =>
    [...name].map((c, i) => (pick(c) ? i : -1)).filter((i) => i >= 0);

export function countedCells(name: string, code: string, got: number): { cells: number[]; over: boolean } {
    const len = name.length;
    if (!Number.isFinite(got) || got < 0) return { cells: [], over: true };
    const mine = places(name, (c) => c === code);
    if (got === mine.length) return { cells: mine, over: false };
    if (got === len) return { cells: places(name, () => true), over: false };
    if (got === len - mine.length) return { cells: places(name, (c) => c !== code), over: false };
    for (const c of CODES) {
        const theirs = places(name, (x) => x === c);
        if (c !== code && theirs.length === got && got > 0) return { cells: theirs, over: false };
    }
    if (got > len) return { cells: places(name, () => true), over: true };
    return { cells: places(name, () => true).slice(0, got), over: false };
}

export function timetableBeats(result: CheckResult, names: readonly string[], code: string): TimetableBeat[] {
    const n = result.steps.length;
    return result.steps.slice(0, n).map((s, i) => {
        const name = (names[i] ?? '').toUpperCase();
        const got = s.got === '—' ? Number.NaN : Number(s.got);
        const { cells, over } = countedCells(name, code, got);
        return { row: i, name, cells, good: s.good, finale: result.ok && i === n - 1, over };
    });
}

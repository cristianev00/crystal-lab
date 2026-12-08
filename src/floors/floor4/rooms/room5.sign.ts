/* room5.sign.ts  -  what room 5's destination sign does with a CheckResult, as plain data (pure, tested in
   test/floor4/devices.test.ts). The scene (room5.scene.ts) only animates these beats.

   The carriage's sign is a split-flap row of old '#' flaps. A step's got is what copy_from left in it, written like
   "ANNING" or "ZJWANNING##" (strings.ts shown(): the text up to the '\0', '…' when there is none). The sign shows that,
   blank flaps after the '\0' (printf stops there, and so does the sign). Only the first ticket is shown when
   everything is right: its station is the room's result r5. The right sign first clacks the name over the old flaps
   (`over`), then the old flaps after the name turn blank one by one (`blank`). */
import type { CheckResult } from '../../../engine/contract.ts';
import type { CopyTest } from '../data.ts';
import { boardText, changedCells, padRow } from '../kit/board.ts';

export interface SignBeat {
    step: number;
    /* the sign as copy_from left it (null: the program stopped) */
    shows: string | null;
    good: boolean;
    finale: boolean;
    /* finale: the name over the old flaps, and the cells to blank after it */
    over: string;
    blank: number[];
    /* wrong: the cells that differ from the right sign */
    wrong: number[];
}

export function signBeats(result: CheckResult, tests: readonly CopyTest[], count: number, chars: string): SignBeat[] {
    const n = result.ok ? Math.min(1, result.steps.length) : result.steps.length;
    return result.steps.slice(0, n).flatMap((s, i) => {
        const t = tests[i];
        if (!t) return [];
        const shows = boardText(s.got, count, chars);
        const want = padRow(t.want, count, chars);
        const finale = result.ok && i === n - 1;
        const len = Math.min(count, t.want.length);
        return [
            {
                step: i,
                shows,
                good: s.good,
                finale,
                over: padRow(t.want + '#'.repeat(Math.max(0, count - len)), count, chars),
                blank: finale ? Array.from({ length: count - len }, (_, k) => len + k) : [],
                wrong: s.good ? [] : shows ? changedCells(want, shows) : [...want].map((_, k) => k),
            },
        ];
    });
}

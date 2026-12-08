/* room2.ticket.ts  -  what room 2's ticket printer prints for a CheckResult, as plain data (pure, tested in
   test/floor4/devices.test.ts). The scene (room2.scene.ts) only animates these beats.

   One ticket per test the check ran (only the first when everything is right: its fare is the room's result r2).
   A ticket shows the station name (8 cells) and the fare (3 cells: ¥ and the number). A loop that never stops runs
   off the end of the name (the check's step has got '—'): the fare cells show '---' and the printer jams. */
import type { CheckResult } from '../../../engine/contract.ts';

export interface TicketBeat {
    step: number;
    name: string;
    fare: string;
    good: boolean;
    /* the right answer's ticket: it slides towards you, then the door */
    finale: boolean;
    /* the program stopped (out of bounds): the loop ran off the end of the name */
    ranOff: boolean;
}

/* the fare cells for a step's got: '¥30', '¥6 ', '---' when the program stopped; a number too wide keeps its
   last three digits */
export function fareText(got: string): string {
    const n = Number(got);
    if (got.trim() === '' || got === '—' || !Number.isFinite(n)) return '---';
    const s = String(Math.trunc(n));
    if (s.length <= 2) return `¥${s}`.padEnd(3, ' ');
    return s.slice(-3);
}

export function ticketBeats(result: CheckResult, names: readonly string[]): TicketBeat[] {
    const n = result.ok ? Math.min(1, result.steps.length) : result.steps.length;
    return result.steps.slice(0, n).map((s, i) => ({
        step: i,
        name: (names[i] ?? '').toUpperCase().slice(0, 8),
        fare: fareText(s.got),
        good: s.good,
        finale: result.ok && i === n - 1,
        ranOff: s.got === '—',
    }));
}

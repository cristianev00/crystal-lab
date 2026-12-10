/* register.ts  -  what room 4's register shows for a run (pure: the tests use it). The check (room4.logic.ts) runs
   mark_all on this PC's lists and leaves one step per servant: `mark_all(list, n) · list[i]` with got `"A FU" 1 19`.
   The scene animates only the first list (the five servants on the doors, the bells and the register page), line by
   line, so here each of its servants gets what the brush does on the page:
     done     "十九点出门" and a red tick; that door's lantern goes out, its curtain sways
     fade     written, and the ink fades at once (the starter: mark_left changed a copy, every record is untouched)
     crossed  written with the hour the record holds, then struck through (a wrong hour, 0, or a broken record)
     none     nothing (this record was not marked while others were: its lantern stays lit)
   A C error in the first list (s.left on a pointer, a call without &) gives no lines: the brush touches the page, a
   blot, and the engine shows the problem. */
import type { CheckResult } from '../../../engine/contract.ts';
import { SERVANT_ZH } from '../data.ts';
import { zhNumber } from '../structs.ts';

export type LineKind = 'done' | 'fade' | 'crossed' | 'none';

export interface RegisterLine {
    name: string;
    zh: string;
    kind: LineKind;
    /* what the brush writes ('' for none) */
    text: string;
    /* the step of result.steps this line shows (for ctx.reveal), or -1 */
    step: number;
}

export interface RegisterPlan {
    lines: RegisterLine[];
    /* solved; the copy (nothing changed); some other wrong; a C error */
    outcome: 'solved' | 'copy' | 'wrong' | 'error';
    /* the first list's records were all right (a later list failed, or it was solved) */
    allDone: boolean;
}

/* `"A FU" 1 19` -> { name, left, hour } (null when the step has no record) */
export function parseRecord(got: string): { name: string; left: number; hour: number } | null {
    const m = /^"(.*)" (-?\d+) (-?\d+)$/.exec(got.trim());
    return m ? { name: m[1] as string, left: Number(m[2]), hour: Number(m[3]) } : null;
}

export const hourText = (hour: number): string => `${hour === 0 ? '零' : zhNumber(hour)}点出门`;

export function registerPlan(result: CheckResult, names: readonly string[], hour: number): RegisterPlan {
    const blank = (kind: LineKind = 'none'): RegisterLine[] =>
        names.map((name) => ({ name, zh: SERVANT_ZH[name] ?? name, kind, text: '', step: -1 }));
    const prefix = `mark_all(list, ${names.length}) · list[`;
    const mine = result.steps
        .map((s, i) => ({ s, i }))
        .filter(({ s }) => s.call.startsWith(prefix))
        .slice(0, names.length);
    if (mine.length < names.length) return { lines: blank(), outcome: 'error', allDone: false };
    const records = mine.map(({ s }) => parseRecord(s.got));
    const copy = records.every((r) => r && r.left === 0 && r.hour === 0);
    const lines = names.map((name, k): RegisterLine => {
        const { s, i } = mine[k] as (typeof mine)[number];
        const r = records[k];
        const zh = SERVANT_ZH[name] ?? name;
        if (s.good) return { name, zh, kind: 'done', text: hourText(hour), step: i };
        if (!r) return { name, zh, kind: 'none', text: '', step: i };
        if (copy) return { name, zh, kind: 'fade', text: '出门', step: i };
        if (r.left === 0 && r.hour === 0) return { name, zh, kind: 'none', text: '', step: i };
        return { name, zh, kind: 'crossed', text: hourText(r.hour), step: i };
    });
    const allDone = lines.every((l) => l.kind === 'done');
    const outcome = result.ok ? 'solved' : result.error !== undefined ? 'error' : copy ? 'copy' : 'wrong';
    return { lines, outcome, allDone };
}

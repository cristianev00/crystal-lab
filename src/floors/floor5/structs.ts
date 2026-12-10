/* structs.ts  -  small pure helpers Floor 5's rooms share (the Floor 4 counterpart is floor4/strings.ts).
   Records go to C as plain objects and come back as new plain objects (the Floor 5 interpreter's run(), see
   artifacts/minic-notes.md "Structs for Floor 5"); nothing here imports the interpreter. */
import type { Arg, Bilingual, CheckResult, CheckStep, Program } from '../../engine/contract.ts';
import type { Entry, Gift, Letter, Person, Servant } from './data.ts';

/* what the Floor 5 interpreter's run() takes and gives back on top of numbers and number arrays: a struct is a plain
   object, an array of structs an array of them (the engine's Arg type predates structs) */
export type StructArg = Arg | object | readonly object[] | null;
export interface StructRun {
    value: unknown;
    output: string;
    args: unknown[];
}

/* a run that may stop with a C error (s.left on a pointer, a call without &, an index off the end…). `raw` is the
   interpreter's own error, for CheckResult.error: the page then shows PROBLEM IN YOUR CODE and marks the line. */
export type Tried = { ok: true; r: StructRun } | { ok: false; error: Bilingual; raw: unknown };
export function tryRun(p: Program, name: string, args: StructArg[]): Tried {
    try {
        return { ok: true, r: p.run(name, args as Arg[]) as unknown as StructRun };
    } catch (e) {
        const err = e as { en?: unknown; zh?: unknown };
        if (typeof err?.en === 'string')
            return { ok: false, error: { zh: String(err.zh || err.en), en: err.en }, raw: e };
        throw e;
    }
}

export const result = (ok: boolean, steps: CheckStep[], message: Bilingual, error?: unknown): CheckResult =>
    error === undefined ? { ok, steps, message } : { ok, steps, message, error };

/* how the game shows one servant record: "A FU" 1 19 (what main's printf prints, with the name in quotes) */
export const servantLine = (s: Partial<Servant> | undefined): string =>
    s ? `"${s.name ?? ''}" ${s.left ?? '?'} ${s.hour ?? '?'}` : '—';

/* C source for a list of servants: {"A FU", 0, 0}, {"LI SHU", 0, 0}, … (perLine records to a line) */
export function servantInit(list: readonly Servant[], indent: string, perLine = 3): string {
    const cells = list.map((s) => `{"${s.name}", ${s.left}, ${s.hour}}`);
    const lines: string[] = [];
    for (let k = 0; k < cells.length; k += perLine) lines.push(indent + cells.slice(k, k + perLine).join(', '));
    return lines.join(',\n');
}

/* 18 -> 十八, 21 -> 二十一 (the 水牌's brush writing; 1-99) */
const DIGIT = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export function zhNumber(n: number): string {
    if (n < 10) return DIGIT[n] || '零';
    const tens = Math.floor(n / 10);
    return `${tens === 1 ? '' : DIGIT[tens]}十${DIGIT[n % 10]}`;
}

/* the 时辰 (two-hour watch) an evening hour falls in: 17-18 酉时, 19-20 戌时, 21-22 亥时 (the 水牌 names the right one) */
export function shichen(hour: number): string {
    const names = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    return `${names[Math.floor(((hour + 1) % 24) / 2)]}时`;
}

/* C initialiser rows: cells joined perLine to a line, each line indented; `close` goes after the last cell (for
   `{ ... } };` on the last row, which keeps a starter short) */
export function initRows(cells: readonly string[], indent: string, perLine: number, close = ''): string {
    const lines: string[] = [];
    for (let k = 0; k < cells.length; k += perLine) lines.push(indent + cells.slice(k, k + perLine).join(', '));
    return lines.join(',\n') + close;
}

/* one record as C writes it in an initialiser */
export const entryCell = (e: Entry): string => `{${e.day}, "${e.item}", ${e.qty}, ${e.price}}`;
export const personCell = (p: Person): string => `{${p.id}, "${p.name}", ${p.born}}`;
export const giftCell = (g: Gift): string => `{"${g.from}", ${g.side}, ${g.value}}`;
export const letterCell = (l: Letter): string => `{${l.date}, "${l.from}"}`;

/* what a function returning T * gave back: the index into argument 0's array, null for NULL, undefined for anything
   else (a pointer to a global, to a single struct, a number) */
export function pointerIndex(v: unknown): number | null | undefined {
    if (v === null) return null;
    const p = v as { pointer?: unknown; arg?: unknown; index?: unknown };
    if (p && typeof p === 'object' && p.pointer === true && p.arg === 0 && typeof p.index === 'number') return p.index;
    return undefined;
}

/* how the game shows a returned pointer: &list[2] / NULL */
export const pointerText = (v: unknown, array: string): string => {
    const i = pointerIndex(v);
    return i === null ? 'NULL' : i === undefined ? '?' : `&${array}[${i}]`;
};

/* the last non-empty line a program printed ('' if none) */
export const lastLine = (output: string): string =>
    output
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .pop() ?? '';

/* a starter's length in editor lines (a trailing newline does not count) */
export const lineCount = (src: string): number => src.replace(/\n$/, '').split('\n').length;

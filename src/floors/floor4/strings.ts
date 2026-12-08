/* strings.ts  -  small pure helpers Floor 4's rooms share. cstr/jsstr behave like minic's own (src/minic.js), copied
   here so the room logic does not depend on the interpreter module. */
import type { Arg, Bilingual, CheckResult, CheckStep, Program, RunResult } from './contract.ts';

/* "HI" -> [72, 73, 0]; with size: cut or padded with 0 to exactly size cells */
export function cstr(text: string, size?: number): number[] {
    const codes = [...text].map((ch) => ch.charCodeAt(0) & 255);
    codes.push(0);
    if (size === undefined) return codes;
    const out = codes.slice(0, size);
    while (out.length < size) out.push(0);
    return out;
}

/* [72, 73, 0, 88] -> "HI": the text up to the first 0 (all of it if there is no 0), like %s */
export function jsstr(codes: number[]): string {
    let s = '';
    for (const c of codes) {
        if (c === 0) break;
        s += String.fromCharCode(c & 255);
    }
    return s;
}

/* exact array, no '\0' added: ['X','I','A','N'] -> [88, 73, 65, 78] */
export const codes = (text: string): number[] => [...text].map((ch) => ch.charCodeAt(0));

/* does the array have a '\0' at all? */
export const ended = (a: number[]): boolean => a.includes(0);

/* how the game shows a char array: "XIAN" (with '…' if it has no stop) */
export const shown = (a: number[]): string => `"${jsstr(a)}${ended(a) ? '' : '…'}"`;

/* C source: {'X', 'I', 'A', 'N', '\0'} */
export const charList = (text: string, stop = true): string =>
    `{${[...text]
        .map((c) => `'${c}'`)
        .concat(stop ? ["'\\0'"] : [])
        .join(', ')}}`;

/* a run that may stop with a C runtime error (out of bounds, value used before set…) */
export type Tried = { ok: true; r: RunResult } | { ok: false; error: Bilingual };
export function tryRun(p: Program, name: string, args: Arg[]): Tried {
    try {
        return { ok: true, r: p.run(name, args) };
    } catch (e) {
        const err = e as { en?: unknown; zh?: unknown; message?: unknown };
        if (typeof err?.en === 'string') return { ok: false, error: { zh: String(err.zh || err.en), en: err.en } };
        throw e;
    }
}

export const lastLine = (out: string): string => {
    const lines = String(out)
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l !== '');
    return lines.length ? lines[lines.length - 1] : '';
};

export const result = (ok: boolean, steps: CheckStep[], message: Bilingual): CheckResult => ({ ok, steps, message });

/* steps.ts  -  small pure helpers Floor 3's room checks share (no DOM, no three.js: the tests import them).

   A room's check() runs the student's program once on each of the room's test rows and writes down one step per row:
   the call line the student sees, what came back, whether it was right. It stops at the first wrong row, like the room
   always did, so the steps are exactly the call lines of today's rooms, in order. */
import type { Arg, Bilingual, CheckResult, CheckStep, Program, RunResult } from '../../engine/contract.ts';

export const sum = (a: number[]): number => a.reduce((s, v) => s + v, 0);

/* the call line: first_note({3,1,4}, 3) */
export const callText = (name: string, arr: number[]): string => `${name}({${arr.join(',')}}, ${arr.length})`;

/* what a function printed, line by line, without blank lines: "8\n 8\n\n6\n" -> ["8", "8", "6"] */
export const lines = (text: string): string[] =>
    String(text)
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

/* a result that keeps what the scene needs besides the engine's fields */
export interface Floor3Result<S extends CheckStep = CheckStep> extends CheckResult {
    steps: S[];
    /* The program stopped with a C runtime error (an index off the end, a loop that never ends): `error`, which the
       engine throws once the scene has played the steps before it. The rooms always showed that as PROBLEM IN YOUR CODE
       with the line marked, after playing the rows before it, and showed the row it stopped on first. This is that row;
       it is absent when the error came from main (the bonus room runs it after the rows: there is no row to show). */
    stoppedRow?: number[];
}

export const verdict = <S extends CheckStep>(ok: boolean, steps: S[], message: Bilingual): Floor3Result<S> => ({
    ok,
    steps,
    message,
});

export type Tried = { ok: true; r: RunResult } | { ok: false; error: unknown };

/* one run of the program; a C runtime error (the interpreter's CError: it has zh and en) comes back as a value */
export function attempt(program: Program, name: string, args: Arg[]): Tried {
    try {
        return { ok: true, r: program.run(name, args) };
    } catch (e) {
        const err = e as { zh?: unknown; en?: unknown } | null;
        if (typeof err?.en === 'string' && typeof err?.zh === 'string') return { ok: false, error: e };
        throw e;
    }
}

/* the check ends here: the program stopped with a C error on `arr` (null: on main) */
export function stoppedOn<S extends CheckStep>(steps: S[], arr: number[] | null, error: unknown): Floor3Result<S> {
    const err = error as { zh: string; en: string };
    return { ok: false, steps, message: { zh: err.zh, en: err.en }, error, ...(arr ? { stoppedRow: arr } : {}) };
}

/* The step's output, only when there is some: for the rooms whose function's text appeared as it was called (1, 3, 4, 5:
   there was nothing to print when it printed nothing). The capture rooms (2 and 6) set `output` on every step, empty or
   not: the OUTPUT window then says "nothing printed", as it always did. */
export const printedBy = (r: RunResult): { output?: string } => (r.output ? { output: r.output } : {});

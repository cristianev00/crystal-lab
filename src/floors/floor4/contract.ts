/* contract.ts  -  the room contract from artifacts/architecture.md §4, kept local to Floor 4 for now.
   The engine agent will move these types into src/engine/ later; the names match §4 exactly. Type-only file. */

export interface Bilingual {
    zh: string;
    en: string;
}

/* one language's task box */
export interface RoomTextBlock {
    title: string;
    concept: string;
    story: string;
    note: string;
    task: string;
    call: string;
}

export interface RoomText {
    zh: RoomTextBlock;
    en: RoomTextBlock;
    calls: string[]; // the 'calls' line under the task box
}

export type Arg = number | number[];

/* what minic's compile(src) gives back, as far as a check needs it */
export interface RunResult {
    value: number;
    output: string;
    args: Arg[]; // argument values after the call: arrays carry the function's writes
}

export interface Program {
    run(name: string, args: Arg[]): RunResult;
}

export interface CheckStep {
    call: string;
    got: string;
    want?: string;
    good: boolean;
    output?: string;
    note?: Bilingual;
}

export interface CheckResult {
    ok: boolean;
    steps: CheckStep[];
    message: Bilingual; // the exact NOT YET / SOLVED text
}

export interface NearMiss<D> {
    what: string;
    find: (d: D) => string;
    replace: (d: D) => string;
}

export interface RoomLogic<D> {
    id: number;
    codeVersion?: number;
    stars: 1 | 2 | 3 | 4;
    label?: { zh: string; en: string; short: string };
    bonus?: boolean;
    text(d: D, teacher: boolean): RoomText;
    hints(d: D): Bilingual[];
    fn: string | string[];
    starter(d: D): string;
    answer(d: D): string;
    check(program: Program, d: D): CheckResult;
    nearMisses?: NearMiss<D>[];
    hidden?: (d: D) => string;
}

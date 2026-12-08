import type { LegacyBuiltRoom } from '../../src/engine/contract.ts';
import type { PlayableRoom } from '../../src/engine/rooms.ts';
import { runProgram } from '../../src/engine/run.ts';
import { CError } from '../../src/minic.js';
import { plain } from './sink';
import type { GoldenEvent, LegacyApi, LegacyRoom, Outcome, ProblemInfo, Verdict } from './types';

/* Runs one student program through a room with the game's own pipeline, src/engine/run.ts `runProgram()` (compile,
   warnings, "the function must exist", the student's own main, then room.run), but with a recording fake `api` and a
   stub room whose methods do nothing. Everything the room calls is written down in order.

   Until step 1 of the migration this file kept a copy of src/main.js `run()`; now it drives the engine's real runner,
   so the golden record tests the code that ships. Only the page around it (the output window, the camera) is left out. */

interface Program {
    warnings: { line: number; zh: string; en: string }[];
    has(name: string): boolean;
    run(name: string, args: unknown[]): { value: unknown; output: string; steps: number };
}

function problemOf(e: CError, at: ProblemInfo['at']): ProblemInfo {
    return { at, line: e.line, zh: e.zh, en: e.en, kind: e.kind, gcc: e.gcc };
}

/* A room whose methods are async no-ops (they only write down that they were called). Floor 3's bonus room also asks
   `room.riddle.open()` synchronously: whether the student has solved the riddle on the programme card. */
function stubRoom(emit: (e: GoldenEvent) => void, riddleOpen: boolean): unknown {
    return new Proxy(
        {},
        {
            get(_target, prop) {
                if (typeof prop === 'symbol' || prop === 'then') return undefined;
                if (prop === 'riddle') {
                    return {
                        open: () => {
                            emit(['room.riddle.open', riddleOpen]);
                            return riddleOpen;
                        },
                    };
                }
                return (...args: unknown[]) => {
                    emit([`room.${prop}`, ...args.map(plain)]);
                    return Promise.resolve();
                };
            },
        },
    );
}

function recordingApi(program: Program, emit: (e: GoldenEvent) => void): LegacyApi {
    return {
        callMain() {
            try {
                const out = program.run('main', []).output;
                emit(['api.callMain', out]);
                return out;
            } catch (e) {
                emit(['api.callMain.threw']);
                throw e;
            }
        },
        call(name, args) {
            const shown = plain(args);
            try {
                const result = program.run(name, args);
                emit(['api.call', name, shown, plain(result.value), result.output]);
                return result.value;
            } catch (e) {
                emit(['api.call.threw', name, shown]);
                throw e;
            }
        },
        capture(name, args) {
            const shown = plain(args);
            try {
                const out = program.run(name, args).output || '';
                emit(['api.capture', name, shown, out]);
                return out;
            } catch (e) {
                emit(['api.capture.threw', name, shown]);
                throw e;
            }
        },
        printed(text) {
            emit(['api.printed', plain(text)]);
        },
        line(call, value, good, note) {
            emit(['api.line', plain(call), plain(value), plain(good), plain(note)]);
        },
        sound(name, options) {
            emit(options === undefined ? ['api.sound', name] : ['api.sound', name, plain(options)]);
        },
        solved(message) {
            emit(['api.solved', plain(message)]);
        },
        notYet(message) {
            emit(['api.notYet', plain(message)]);
        },
    };
}

export interface PlayOptions {
    riddleOpen?: boolean;
}

export type VerdictMeta = Pick<Verdict, 'key' | 'origin' | 'what'>;

export async function play(
    room: LegacyRoom,
    source: string,
    meta: VerdictMeta,
    options: PlayOptions = {},
): Promise<Verdict> {
    const events: GoldenEvent[] = [];
    const emit = (e: GoldenEvent) => {
        events.push(e);
    };
    const verdict: Verdict = {
        ...meta,
        outcome: 'none',
        problem: null,
        error: null,
        warnings: [],
        mainPrinted: null,
        events,
    };
    let stage: ProblemInfo['at'] = 'compile';
    globalThis.__goldenSink = emit;
    try {
        await runProgram(room as unknown as PlayableRoom, source, {
            stage: (name) => {
                stage = name;
            },
            warning: (w) => {
                verdict.warnings.push({ line: w.line, zh: w.zh, en: w.en });
            },
            mainPrinted: (output) => {
                verdict.mainPrinted = output;
            },
            prepareRoom: async () => stubRoom(emit, options.riddleOpen ?? false) as LegacyBuiltRoom,
            api: (program) => recordingApi(program as Program, emit),
        });
    } catch (e) {
        if (e instanceof CError) {
            verdict.problem = problemOf(e, stage);
        } else {
            verdict.error = String((e as Error)?.message ?? e);
        }
    } finally {
        globalThis.__goldenSink = null;
    }
    let outcome: Outcome = 'none';
    if (events.some((e) => e[0] === 'api.solved')) outcome = 'solved';
    else if (events.some((e) => e[0] === 'api.notYet')) outcome = 'notYet';
    else if (verdict.problem) outcome = 'problem';
    else if (verdict.error) outcome = 'error';
    verdict.outcome = outcome;
    return verdict;
}

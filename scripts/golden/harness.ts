import type { LegacyBuiltRoom } from '../../src/engine/contract.ts';
import type { PlayableRoom } from '../../src/engine/rooms.ts';
import { runProgram } from '../../src/engine/run.ts';
import { CError } from '../../src/minic.js';
import { plain } from './sink';
import type { GoldenEvent, Json, LegacyApi, LegacyRoom, Outcome, ProblemInfo, Verdict } from './types';

/* Runs one student program through a room with the game's own pipeline, src/engine/run.ts `runProgram()` (compile,
   warnings, "the function must exist", the student's own main, then room.run), but with a recording fake `api` and a
   stub room whose methods do nothing. Everything the room calls is written down in order.

   Until step 1 of the migration this file kept a copy of src/main.js `run()`; now it drives the engine's real runner,
   so the golden record tests the code that ships. Only the page around it (the output window, the camera) is left out.

   A room that is ported to the room contract (logic.check + scene.play, played by runProgram's playContract) is run
   the same way; only the three api calls its check() makes itself are written into the record (see "rooms on the room
   contract" below). */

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

/* ------------------------------------------------------------------ rooms on the room contract */

/* A ported room is played by the engine's own playContract: check() runs the program on every row first, then the scene
   animates the rows and asks the engine to print each row's lines (ctx.reveal) where its room shows the result. So the
   events of the room and of the engine come in the order the record was made in, and none of them is moved.
   What still differs is the vocabulary. The old rooms ran their function through the api, and the record has those
   calls (api.call, api.capture, api.callMain: the arguments, what came back, what it printed); a ported room never makes
   them, because check() ran the program itself. The harness writes them from the runs check() made, where the old rooms
   made them:
       a row's call   right after the room shows the row (every row starts with room.show(row))
       main's call    right before main's call line
   Two more things are in the record's words: a call room's api.line carries the value as a number (the step has it as
   text), and its api.printed is not an event of its own but the output of its api.call, so it is checked against that
   (it has to come right after the row is shown, where api.call used to print it) and left out.
   Everything else is recorded as it happens, and a room whose events do not line up with its steps makes golden:check
   fail with the reason. */
export type Flavor = 'call' | 'capture';

/** A ported room's playable form (src/engine/rooms.ts playable()) plus how its record was made. */
export interface GoldenRoom extends PlayableRoom {
    golden: { flavor: Flavor };
}

/** one run of the student's program that check() made */
interface Run {
    name: string;
    shown: Json;
    value: unknown;
    output: string;
    threw: boolean;
}

/* the compiled program, with every run it is asked to do written down (check() does them; the student's own main,
   which runProgram runs before the room is made ready, is not among them) */
function instrument(program: Program, runs: Run[]): void {
    const run = program.run.bind(program);
    program.run = (name, args) => {
        const shown = plain(args);
        try {
            const result = run(name, args);
            runs.push({ name, shown, value: result.value, output: result.output, threw: false });
            return result;
        } catch (e) {
            runs.push({ name, shown, value: undefined, output: '', threw: true });
            throw e;
        }
    };
}

function bridge(flavor: Flavor, what: string, events: GoldenEvent[]) {
    const runs: Run[] = [];
    const fail = (why: string): never => {
        throw new Error(`${what}: the events of this ported room do not line up with its steps: ${why}`);
    };
    const rows = (): Run[] => runs.filter((r) => r.name !== 'main');
    const mainRun = (): Run | undefined => runs.find((r) => r.name === 'main');
    const callEvent = (c: Run): GoldenEvent => {
        if (c.name === 'main') return c.threw ? ['api.callMain.threw'] : ['api.callMain', c.output];
        if (c.threw) return [`api.${flavor}.threw`, c.name, c.shown];
        return flavor === 'call'
            ? ['api.call', c.name, c.shown, plain(c.value), c.output]
            : ['api.capture', c.name, c.shown, c.output];
    };
    let shown = 0; /* rows the room has shown */
    let lines = 0; /* call lines the engine has printed */
    let mainSent = false;
    let rowCall: GoldenEvent | null = null; /* the call written for the row on stage */

    const sendMain = (): void => {
        const run = mainRun();
        if (!run || mainSent) return;
        mainSent = true;
        events.push(callEvent(run));
    };

    const emit = (e: GoldenEvent): void => {
        if (e[0] === 'room.show') {
            events.push(e);
            const row = rows()[shown];
            if (row) {
                shown++;
                rowCall = callEvent(row);
                events.push(rowCall);
            }
            return;
        }
        if (e[0] === 'api.printed' && flavor === 'call') {
            const row = rows()[shown - 1];
            if (!row || events.at(-1) !== rowCall)
                fail("the function's text was printed after the room had started to animate the row");
            if (e[1] !== row.output)
                fail(`${row.name}() printed ${JSON.stringify(row.output)} but the step says ${JSON.stringify(e[1])}`);
            return;
        }
        if (e[0] === 'api.line') {
            const k = lines++;
            const run = mainRun();
            const isMain = run !== undefined && !run.threw && k === rows().filter((r) => !r.threw).length;
            if (isMain) sendMain();
            const [, call, got, good, note] = e;
            if (flavor === 'call' && !isMain) {
                const value = Number(got);
                if (String(value) !== got) fail(`the call line's value ${JSON.stringify(got)} is not a number`);
                events.push(['api.line', call as Json, value, good as Json, note as Json]);
                return;
            }
        }
        events.push(e);
    };

    /* the play is over (or ended with a C error): what a run left unsaid */
    const finish = (): void => {
        const run = mainRun();
        if (run && !mainSent) {
            if (!run.threw) fail('main ran, but its call line was never printed');
            sendMain();
        }
        if (shown !== rows().length) fail(`${rows().length} rows were tried but the scene showed ${shown}`);
    };
    return { runs, emit, finish };
}

export async function play(
    room: LegacyRoom,
    source: string,
    meta: VerdictMeta,
    options: PlayOptions = {},
): Promise<Verdict> {
    const ported = (room as unknown as PlayableRoom).contract ? (room as unknown as GoldenRoom) : null;
    if (ported && !ported.golden)
        throw new Error(`${meta.key}: a ported room needs its golden flavor (scripts/golden/plans.ts)`);
    const events: GoldenEvent[] = [];
    const ghost = ported ? bridge(ported.golden.flavor, meta.key, events) : null;
    const emit = ghost ? ghost.emit : (e: GoldenEvent): void => void events.push(e);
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
            api: (program) => {
                if (ghost) instrument(program as Program, ghost.runs);
                return recordingApi(program as Program, emit);
            },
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
    if (ghost && verdict.error === null) ghost.finish();
    let outcome: Outcome = 'none';
    if (events.some((e) => e[0] === 'api.solved')) outcome = 'solved';
    else if (events.some((e) => e[0] === 'api.notYet')) outcome = 'notYet';
    else if (verdict.problem) outcome = 'problem';
    else if (verdict.error) outcome = 'error';
    verdict.outcome = outcome;
    return verdict;
}

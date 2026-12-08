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
   the same way, and its events are then put in the order the record was made in (see legacyOrder below). */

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

/* How the record was made. When it was made, a room's run() asked the api for each test row and animated it before the
   next one, so a row's events came in this order:
       room.show, api.call | api.capture, the row's room.* events, [api.printed], api.line
   A ported room is played by the engine (runProgram's playContract): its check runs the program on every row first, the
   engine prints all the call lines, and only then the scene animates. Nothing is lost, but the order is different, and
   three things have no counterpart (a ported room never calls api.call / api.capture / api.callMain; an empty output is
   not printed; a call line's value is a string).
   legacyOrder() puts what the ported room really did back into the order of the record, from three recordings that the
   harness makes while the engine runs it: the program's own runs (what check() called), the lines the engine printed, and
   the room's and the audio's events. It adds nothing a room did not do and checks that every piece has its place; a room
   whose events do not line up with its rows makes golden:check fail with the reason. The one thing it writes itself is
   the empty api.printed('') of a capture room whose function printed nothing: playContract prints a step's output only
   `if (s.output)`, so the engine skips the empty one that the old rooms printed as "nothing printed". */
export type Flavor = 'call' | 'capture';

/** A ported room's playable form (src/engine/rooms.ts playable()) plus how its record was made. */
export interface GoldenRoom extends PlayableRoom {
    golden: { flavor: Flavor };
}

interface CallRecord {
    name: string;
    shown: Json;
    value: unknown;
    output: string;
    threw: boolean;
}

type Source = 'engine' | 'room' | 'verdict';
interface Tagged {
    source: Source;
    event: GoldenEvent;
}

const sourceOf = (kind: string): Source =>
    kind === 'api.printed' || kind === 'api.line'
        ? 'engine'
        : kind === 'api.solved' || kind === 'api.notYet'
          ? 'verdict'
          : 'room';

/* the compiled program, with every run it is asked to do written down (check() does them; the student's own main,
   which runProgram runs before the room is made ready, is not among them) */
function instrument(program: Program, calls: CallRecord[]): void {
    const run = program.run.bind(program);
    program.run = (name, args) => {
        const shown = plain(args);
        try {
            const result = run(name, args);
            calls.push({ name, shown, value: result.value, output: result.output, threw: false });
            return result;
        } catch (e) {
            calls.push({ name, shown, value: undefined, output: '', threw: true });
            throw e;
        }
    };
}

function legacyOrder(raw: Tagged[], calls: CallRecord[], flavor: Flavor, what: string): GoldenEvent[] {
    const fail = (why: string): never => {
        throw new Error(`${what}: the events of this ported room do not line up with its steps: ${why}`);
    };
    /* the engine's lines: [api.printed] api.line, one group for every run that finished */
    const groups: { printed: GoldenEvent | null; line: GoldenEvent }[] = [];
    let printed: GoldenEvent | null = null;
    for (const t of raw) {
        if (t.source !== 'engine') continue;
        if (t.event[0] === 'api.printed') {
            if (printed) fail('two api.printed in a row');
            printed = t.event;
        } else {
            groups.push({ printed, line: t.event });
            printed = null;
        }
    }
    if (printed) fail('an api.printed without a call line after it');
    const finished = calls.filter((c) => !c.threw);
    if (groups.length !== finished.length)
        fail(
            `check ran the program ${finished.length} times to the end but the engine printed ${groups.length} call lines`,
        );
    const groupOf = new Map<CallRecord, (typeof groups)[number]>(
        finished.map((c, i) => [c, groups[i] as (typeof groups)[number]]),
    );

    const testCalls = calls.filter((c) => c.name !== 'main');
    const mainCall = calls.find((c) => c.name === 'main') ?? null;
    const out: GoldenEvent[] = [];
    const callEvent = (c: CallRecord): GoldenEvent => {
        if (c.name === 'main') return c.threw ? ['api.callMain.threw'] : ['api.callMain', c.output];
        if (c.threw) return [`api.${flavor}.threw`, c.name, c.shown];
        return flavor === 'call'
            ? ['api.call', c.name, c.shown, plain(c.value), c.output]
            : ['api.capture', c.name, c.shown, c.output];
    };
    const lines = (c: CallRecord): void => {
        const g = groupOf.get(c);
        if (!g) return; /* the run threw: no line */
        const shown = (g.printed?.[1] ?? '') as Json;
        if (c.name === 'main') {
            if (g.printed) fail('the main step has printed output, the record has none');
        } else if (flavor === 'call') {
            if (shown !== c.output)
                fail(`${c.name}() printed ${JSON.stringify(c.output)} but the step says ${JSON.stringify(shown)}`);
        } else {
            if (shown !== c.output)
                fail(`${c.name}() printed ${JSON.stringify(c.output)} but the step says ${JSON.stringify(shown)}`);
            out.push(g.printed ?? ['api.printed', '']);
        }
        const [, call, got, good, note] = g.line;
        if (flavor === 'call' && c.name !== 'main') {
            const value = Number(got);
            if (String(value) !== got) fail(`the call line's value ${JSON.stringify(got)} is not a number`);
            out.push(['api.line', call as Json, value, good as Json, note as Json]);
        } else out.push(g.line);
    };

    let shows = 0;
    let open: CallRecord | null = null;
    let mainDone = false;
    const close = (): void => {
        if (open) lines(open);
        open = null;
    };
    const main = (): void => {
        if (!mainCall || mainDone) return;
        mainDone = true;
        out.push(callEvent(mainCall));
        lines(mainCall);
    };
    for (const t of raw) {
        if (t.source === 'engine') continue;
        const kind = t.event[0];
        if (kind === 'room.show' && shows < testCalls.length) {
            close();
            out.push(t.event);
            const c = testCalls[shows++] as CallRecord;
            out.push(callEvent(c));
            open = c;
            continue;
        }
        if (kind === 'room.show' || kind === 'room.wrong' || kind === 'audio.winSting' || t.source === 'verdict') {
            close();
            main();
        }
        out.push(t.event);
    }
    close();
    main();
    if (shows !== testCalls.length) fail(`${testCalls.length} rows were tried but the scene showed ${shows}`);
    if (mainCall && !mainDone) fail('the main step was never reached');
    return out;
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
    const raw: Tagged[] = [];
    const calls: CallRecord[] = [];
    const emit = (e: GoldenEvent) => {
        if (ported) raw.push({ source: sourceOf(e[0]), event: e });
        else events.push(e);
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
            api: (program) => {
                if (ported) instrument(program as Program, calls);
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
    if (ported) events.push(...legacyOrder(raw, calls, ported.golden.flavor, `${meta.key}`));
    let outcome: Outcome = 'none';
    if (events.some((e) => e[0] === 'api.solved')) outcome = 'solved';
    else if (events.some((e) => e[0] === 'api.notYet')) outcome = 'notYet';
    else if (verdict.problem) outcome = 'problem';
    else if (verdict.error) outcome = 'error';
    verdict.outcome = outcome;
    return verdict;
}

/* What the engine does with a ported room (src/engine/run.ts, playContract): the one check, then the scene's play(),
   then the verdict. Fake logic and a fake scene, the real runProgram and the real interpreter; the api is a recorder, so
   the order of everything the student would see in the OUTPUT window is the order of `events`. */
import { describe, expect, it } from 'vitest';
import type {
    Bilingual,
    BuiltRoom,
    CheckResult,
    CheckStep,
    ContractRoom,
    LegacyApi,
    PlayContext,
    Program,
    RoomLogic,
    RoomScene,
} from '../../src/engine/contract.ts';
import { playable } from '../../src/engine/rooms.ts';
import { type PipelineHooks, runProgram } from '../../src/engine/run.ts';
import { CError } from '../../src/minic.js';

const SOURCE = 'int f(int x) { return x; }';
const TEXT = { title: 't', concept: 'c', story: 's', note: 'n', task: 'k', call: 'f(1)' };
const BUILT = { group: null, camera: { x: 0, y: 0, z: 0 }, look: null } as BuiltRoom;
const say = (zh: string): Bilingual => ({ zh, en: `${zh}-en` });

const step = (name: string, extra: Partial<CheckStep> = {}): CheckStep => ({
    call: `f(${name})`,
    got: name,
    good: true,
    ...extra,
});

interface Setup {
    steps: CheckStep[];
    /* the rest of the CheckResult; ok defaults to every step good */
    result?: Partial<CheckResult>;
    play(result: CheckResult, room: BuiltRoom, ctx: PlayContext, events: string[]): Promise<void>;
    verdictMessage?: RoomScene<null>['verdictMessage'];
}

/* run a fake ported room through the real runProgram; `events` is everything that happened, in order */
async function runRoom(setup: Setup, hooks: Partial<PipelineHooks> = {}) {
    const events: string[] = [];
    const seen: { ctx?: PlayContext; room?: BuiltRoom; checks: number; verdictCalls: number } = {
        checks: 0,
        verdictCalls: 0,
    };
    const logic: RoomLogic<null> = {
        id: 1,
        stars: 1,
        text: () => ({ zh: TEXT, en: TEXT, calls: [] }),
        hints: () => [],
        fn: 'f',
        starter: () => '',
        answer: () => '',
        check(program: Program) {
            seen.checks++;
            events.push('check');
            program.run('f', [1]); /* the check really runs the student's program */
            return {
                ok: setup.steps.every((s) => s.good),
                steps: setup.steps,
                message: say('message'),
                ...setup.result,
            };
        },
    };
    const scene: RoomScene<null> = {
        markers: [],
        build: () => BUILT,
        async play(result, room, ctx) {
            seen.ctx = ctx;
            seen.room = room;
            await setup.play(result, room, ctx, events);
        },
        ...(setup.verdictMessage
            ? {
                  verdictMessage(result: CheckResult, room: BuiltRoom) {
                      seen.verdictCalls++;
                      return setup.verdictMessage?.(result, room);
                  },
              }
            : {}),
    };
    const contract: ContractRoom<null> = { kind: 'contract', logic, scene };
    const api: LegacyApi = {
        callMain: () => '',
        call: () => 0,
        capture: () => '',
        printed: (text) => void events.push(`printed:${JSON.stringify(text)}`),
        line: (call, value, good, note) =>
            void events.push(`line:${call}=${value}${good ? '+' : '-'}${note ? `(${note.zh})` : ''}`),
        sound: (name) => void events.push(`sound:${name}`),
        solved: (message) => void events.push(`solved:${message.zh}`),
        notYet: (message) => void events.push(`notYet:${message.zh}`),
    };
    const level = playable(contract as ContractRoom, null, false);
    let error: unknown;
    try {
        await runProgram(level, SOURCE, {
            warning: () => undefined,
            mainPrinted: () => undefined,
            prepareRoom: () => Promise.resolve(BUILT),
            api: () => api,
            ...hooks,
        });
    } catch (e) {
        error = e;
    }
    return { events, error, ...seen };
}

/* a scene that does nothing between the steps but yield (a real one awaits gsap) */
const tick = (): Promise<void> => Promise.resolve();

describe('playContract: the OUTPUT window fills while the scene plays', () => {
    it('runs the check once, before the first animation, then shows the verdict last', async () => {
        const run = await runRoom({
            steps: [step('a'), step('b')],
            async play(result, _room, ctx, events) {
                for (const [i] of result.steps.entries()) {
                    events.push(`animate ${i}`);
                    await tick();
                    ctx.reveal(i);
                }
            },
        });
        expect(run.error).toBeUndefined();
        expect(run.checks).toBe(1);
        expect(run.events).toEqual([
            'check',
            'animate 0',
            'line:f(a)=a+',
            'animate 1',
            'line:f(b)=b+',
            'solved:message',
        ]);
    });

    it('prints a call line at the moment the scene reveals it, not all at once', async () => {
        const run = await runRoom({
            steps: [step('a'), step('b'), step('c')],
            async play(_result, _room, ctx, events) {
                events.push('count to 1');
                ctx.reveal(0);
                events.push('count to 2');
                ctx.reveal(1);
                events.push('count to 3');
                ctx.reveal(2);
            },
        });
        const at = (prefix: string) => run.events.findIndex((e) => e.startsWith(prefix));
        expect(at('line:f(a)')).toBeLessThan(at('count to 2'));
        expect(at('line:f(b)')).toBeLessThan(at('count to 3'));
        expect(at('line:f(b)')).toBeGreaterThan(at('count to 2'));
        expect(at('line:f(c)')).toBeGreaterThan(at('count to 3'));
    });

    it('reveal(i) prints what the function printed, then the call line', async () => {
        const run = await runRoom({
            steps: [step('a', { output: 'hello\n' })],
            async play(_result, _room, ctx) {
                ctx.reveal(0);
            },
        });
        expect(run.events).toEqual(['check', 'printed:"hello\\n"', 'line:f(a)=a+', 'solved:message']);
    });

    it('revealOutput(i) shows the text first (before the animation); reveal(i) then adds only the call line', async () => {
        const run = await runRoom({
            steps: [step('a', { output: 'hello\n' })],
            async play(_result, _room, ctx, events) {
                ctx.revealOutput(0);
                events.push('counter runs');
                await tick();
                ctx.reveal(0);
            },
        });
        expect(run.events).toEqual(['check', 'printed:"hello\\n"', 'counter runs', 'line:f(a)=a+', 'solved:message']);
    });

    it('prints a step once, however often the scene asks', async () => {
        const run = await runRoom({
            steps: [step('a', { output: 'x' })],
            async play(_result, _room, ctx) {
                ctx.revealOutput(0);
                ctx.revealOutput(0);
                ctx.reveal(0);
                ctx.reveal(0);
                ctx.revealOutput(0);
            },
        });
        expect(run.events).toEqual(['check', 'printed:"x"', 'line:f(a)=a+', 'solved:message']);
    });

    it('prints the "nothing printed" case only for an empty output: a missing output prints nothing', async () => {
        const run = await runRoom({
            steps: [step('none'), step('empty', { output: '' }), step('some', { output: 'text' })],
            async play(_result, _room, ctx) {
                ctx.reveal(0);
                ctx.reveal(1);
                ctx.reveal(2);
            },
        });
        expect(run.events).toEqual([
            'check',
            'line:f(none)=none+' /* no output key: the function printed nothing the page should mention */,
            'printed:""' /* the page turns an empty text into the "nothing printed" note */,
            'line:f(empty)=empty+',
            'printed:"text"',
            'line:f(some)=some+',
            'solved:message',
        ]);
    });

    it('passes the step note to the call line', async () => {
        const run = await runRoom({
            steps: [step('a', { good: false, note: say('careful') })],
            async play(_result, _room, ctx) {
                ctx.reveal(0);
            },
        });
        expect(run.events).toEqual(['check', 'line:f(a)=a-(careful)', 'notYet:message']);
    });

    it('ignores a step number that does not exist', async () => {
        const run = await runRoom({
            steps: [step('a')],
            async play(_result, _room, ctx) {
                ctx.reveal(7);
                ctx.revealOutput(-1);
                ctx.reveal(0);
            },
        });
        expect(run.events).toEqual(['check', 'line:f(a)=a+', 'solved:message']);
    });
});

describe('playContract: a step the scene did not reveal', () => {
    it('is printed in order once play() has ended, before the verdict', async () => {
        const run = await runRoom({
            steps: [step('a', { output: 'A' }), step('b'), step('c', { output: 'C' })],
            async play(_result, _room, ctx, events) {
                events.push('animate b');
                ctx.reveal(1);
                events.push('play ends');
            },
        });
        expect(run.events).toEqual([
            'check',
            'animate b',
            'line:f(b)=b+',
            'play ends',
            'printed:"A"',
            'line:f(a)=a+',
            'printed:"C"',
            'line:f(c)=c+',
            'solved:message',
        ]);
    });

    it('is the whole result when the scene never reveals anything (a scene that does not know reveal)', async () => {
        const run = await runRoom({
            steps: [step('a'), step('b', { good: false })],
            async play(_result, _room, _ctx, events) {
                events.push('animate');
            },
        });
        expect(run.events).toEqual(['check', 'animate', 'line:f(a)=a+', 'line:f(b)=b-', 'notYet:message']);
    });

    it('a half-revealed step (only its output) gets its call line after play()', async () => {
        const run = await runRoom({
            steps: [step('a', { output: 'A' })],
            async play(_result, _room, ctx, events) {
                ctx.revealOutput(0);
                events.push('play ends');
            },
        });
        expect(run.events).toEqual(['check', 'printed:"A"', 'play ends', 'line:f(a)=a+', 'solved:message']);
    });
});

describe('playContract: the C error the check stopped on', () => {
    const stop = new CError(3, 'index out of range', '下标越界');

    it('is thrown after play() and after every line, and no verdict is shown', async () => {
        const run = await runRoom({
            steps: [step('a'), step('b')],
            result: { ok: false, error: stop },
            async play(_result, _room, ctx, events) {
                ctx.reveal(0);
                events.push('stopped row shown');
            },
        });
        expect(run.error).toBe(stop);
        expect(run.events).toEqual(['check', 'line:f(a)=a+', 'stopped row shown', 'line:f(b)=b+']);
        expect(run.verdictCalls).toBe(0);
    });

    it('does not ask the scene for a verdict text', async () => {
        const run = await runRoom({
            steps: [],
            result: { ok: false, error: stop },
            verdictMessage: () => say('from the scene'),
            async play() {},
        });
        expect(run.error).toBe(stop);
        expect(run.verdictCalls).toBe(0);
        expect(run.events).toEqual(['check']);
    });

    it('is thrown even when it is not an Error object, and not turned into a verdict', async () => {
        const run = await runRoom({
            steps: [step('a', { good: false })],
            result: { ok: false, error: 'plain' },
            async play() {},
        });
        expect(run.error).toBe('plain');
        expect(run.events).toEqual(['check', 'line:f(a)=a-']);
    });
});

describe('playContract: the verdict text', () => {
    it('is the result message unless the scene supplies one', async () => {
        const run = await runRoom({ steps: [step('a')], play: async () => {} });
        expect(run.events.at(-1)).toBe('solved:message');
    });

    it("is the scene's verdictMessage when it returns one, for a pass and for a miss", async () => {
        const ok = await runRoom({
            steps: [step('a')],
            verdictMessage: () => say('scene says solved'),
            play: async () => {},
        });
        expect(ok.events.at(-1)).toBe('solved:scene says solved');
        const miss = await runRoom({
            steps: [step('a', { good: false })],
            verdictMessage: () => say('scene says not yet'),
            play: async () => {},
        });
        expect(miss.events.at(-1)).toBe('notYet:scene says not yet');
    });

    it('falls back to the result message when verdictMessage returns undefined', async () => {
        const run = await runRoom({
            steps: [step('a', { good: false })],
            verdictMessage: () => undefined,
            play: async () => {},
        });
        expect(run.verdictCalls).toBe(1);
        expect(run.events.at(-1)).toBe('notYet:message');
    });

    it('is asked for after play() has ended and every line is out, with the result and the built room', async () => {
        const seenAt: string[] = [];
        let given: { result?: CheckResult; room?: BuiltRoom } = {};
        const run = await runRoom({
            steps: [step('a'), step('b')],
            verdictMessage(result, room) {
                given = { result, room };
                seenAt.push('verdictMessage');
                return undefined;
            },
            async play(_result, _room, ctx) {
                ctx.reveal(0);
            },
        });
        expect(run.events).toEqual(['check', 'line:f(a)=a+', 'line:f(b)=b+', 'solved:message']);
        expect(given.room).toBe(BUILT);
        expect(given.result?.steps.map((s) => s.call)).toEqual(['f(a)', 'f(b)']);
        expect(seenAt).toEqual(['verdictMessage']);
    });
});

describe('playContract: when play() itself throws', () => {
    it('still prints the lines the scene did not reach, shows no verdict, and rethrows', async () => {
        const boom = new Error('the scene broke');
        const run = await runRoom({
            steps: [step('a'), step('b', { output: 'B' })],
            async play(_result, _room, ctx) {
                ctx.reveal(0);
                throw boom;
            },
        });
        expect(run.error).toBe(boom);
        expect(run.events).toEqual(['check', 'line:f(a)=a+', 'printed:"B"', 'line:f(b)=b+']);
    });
});

describe('playContract: what the scene is given', () => {
    it("defaults to no stage, this room's teacher flag and the api's sound", async () => {
        const run = await runRoom({
            steps: [],
            async play(_result, _room, ctx) {
                ctx.sound('click');
            },
        });
        expect(run.ctx?.stage).toBeNull();
        expect(run.ctx?.teacher).toBe(false);
        expect(run.events).toEqual(['check', 'sound:click', 'solved:message']);
    });

    it('uses the stage, teacher flag and sound of the playContext hook when the game gives one', async () => {
        const stage = { name: 'the stage' };
        const heard: string[] = [];
        const run = await runRoom(
            {
                steps: [],
                async play(_result, _room, ctx) {
                    ctx.sound('chime');
                },
            },
            { playContext: () => ({ stage, teacher: true, sound: (name) => void heard.push(name) }) },
        );
        expect(run.ctx?.stage).toBe(stage);
        expect(run.ctx?.teacher).toBe(true);
        expect(heard).toEqual(['chime']);
        expect(run.events).toEqual(['check', 'solved:message']);
    });

    it('hands play() the room that prepareRoom made ready, and the result of the one check', async () => {
        const room = { ...BUILT, group: 'the prepared room' } as BuiltRoom;
        let got: { result?: CheckResult; room?: BuiltRoom } = {};
        await runRoom(
            {
                steps: [step('a')],
                async play(result, built) {
                    got = { result, room: built };
                },
            },
            { prepareRoom: () => Promise.resolve(room) },
        );
        expect(got.room).toBe(room);
        expect(got.result?.steps).toHaveLength(1);
    });
});

/* run.ts  -  what happens when the student presses RUN (moved from src/main.js run()).

   runProgram() is the pipeline, without the page: compile → warnings → the required functions must exist → the
   student's own main is run and shown (like Dev-C++) → the room is made ready (rebuilt if already opened, camera on
   the device) → the room's run(api, room), or for a ported room its check and its scene. The game (createRunner, below)
   and the golden record's harness (scripts/golden/harness.ts) both drive this same function, so the record tests the
   code that ships. Errors are thrown to the caller, which shows them. */
import { CError, compile } from '../minic.js';
import { add, callLine, clear, esc, mainPrinted, printed, scrollToEnd, verdict } from '../ui/output.ts';
import type { Bilingual, CheckResult, LegacyApi, LegacyBuiltRoom, PlayContext, Program } from './contract.ts';
import type { PlayableRoom } from './rooms.ts';

/* what minic's compile() returns, as far as the pipeline needs it */
export interface CompiledProgram {
    warnings: { line: number; zh: string; en: string }[];
    has(name: string): boolean;
    run(name: string, args: unknown[]): { value: unknown; output: string };
}

export type RunStage = 'compile' | 'function' | 'main' | 'room';

export interface PipelineHooks {
    /* the pipeline has reached this stage (the harness records where a problem was found) */
    stage?(name: RunStage): void;
    warning(w: { line: number; zh: string; en: string }): void;
    /* what the student's own main printed (only for rooms whose function is not main itself) */
    mainPrinted(output: string): void;
    /* get the room on stage ready and return it: rebuilt if it was already opened, the camera on the device */
    prepareRoom(): Promise<LegacyBuiltRoom>;
    /* the api handed to the room's run(api, room) */
    api(program: CompiledProgram): LegacyApi;
    /* for ported rooms: what their scene's play() gets (the engine adds reveal and revealOutput) */
    playContext?(): Omit<PlayContext, 'reveal' | 'revealOutput'>;
}

export async function runProgram(level: PlayableRoom, source: string, hooks: PipelineHooks): Promise<void> {
    hooks.stage?.('compile');
    const program = compile(source) as CompiledProgram;
    for (const w of program.warnings) hooks.warning(w);
    hooks.stage?.('function');
    for (const name of ([] as string[]).concat(level.fn)) {
        if (!program.has(name)) {
            throw new CError(
                1,
                `student.c must contain the function ${name}(). Did you delete or rename it? Reset brings it back.`,
                `student.c 里必须有函数 ${name}()。是不是删掉或改了名字？点“重置”可以恢复。`,
            );
        }
    }
    hooks.stage?.('main');
    if (level.fn !== 'main' && program.has('main')) {
        /* run the student's main, like in Dev-C++ */
        hooks.mainPrinted(program.run('main', []).output);
    }
    hooks.stage?.('room');
    const room = await hooks.prepareRoom();
    const api = hooks.api(program);
    if (level.contract) await playContract(level.contract, program as unknown as Program, api, room, hooks);
    else await level.run(api, room);
}

/* A ported room: the one check, then the scene animates its steps, then the verdict.
   The OUTPUT window is filled while the scene plays: the scene calls ctx.reveal(i) where its room shows the result of
   test i (ctx.revealOutput(i) first, for a room whose function printed before the animation), so lines appear one by one
   as the room shows them. A step the scene never reveals is printed when play() has ended. After that: the C error the
   check stopped on (the page shows PROBLEM IN YOUR CODE), else the verdict, whose text the scene may supply. */
async function playContract(
    contract: NonNullable<PlayableRoom['contract']>,
    program: Program,
    api: LegacyApi,
    room: LegacyBuiltRoom,
    hooks: PipelineHooks,
): Promise<CheckResult> {
    const { logic, scene } = contract.room;
    const result = logic.check(program, contract.data);
    const outputDone = new Set<number>();
    const lineDone = new Set<number>();
    const revealOutput = (i: number): void => {
        const step = result.steps[i];
        if (!step || outputDone.has(i)) return;
        outputDone.add(i);
        if (step.output !== undefined) api.printed(step.output);
    };
    const reveal = (i: number): void => {
        const step = result.steps[i];
        if (!step || lineDone.has(i)) return;
        revealOutput(i);
        lineDone.add(i);
        api.line(step.call, step.got, step.good, step.note);
    };
    const base = hooks.playContext?.() ?? { stage: null, teacher: contract.teacher, sound: api.sound };
    try {
        await scene.play(result, room, { ...base, reveal, revealOutput });
    } finally {
        result.steps.forEach((_, i) => {
            reveal(i);
        });
    }
    if (result.error !== undefined) throw result.error;
    const message = scene.verdictMessage?.(result, room) ?? result.message;
    if (result.ok) api.solved(message);
    else api.notYet(message);
    return result;
}

/* ------------------------------------------------------------------ the game's RUN button */

export interface RunnerContext {
    /* the room the student is in, and the built room on stage (both change when the student moves) */
    current(): PlayableRoom | null;
    built(): LegacyBuiltRoom | null;
    rebuild(level: PlayableRoom): LegacyBuiltRoom;
    source(): string;
    editor: { clearMarks(): void; mark(line: number | undefined, kind: 'careful' | 'problem'): void };
    stage: { focus(shot: LegacyBuiltRoom['focus']): Promise<void>; release(delay?: number): void };
    sound(name: string, options?: Parameters<LegacyApi['sound']>[1]): void;
    teacher: boolean;
    /* the stars text after 通过 ('' when hints cost nothing) */
    starsText(level: PlayableRoom): string;
    /* the room is solved: save it, redraw the locks */
    markSolved(level: PlayableRoom): void;
    /* the room after this one, or null on the last */
    next(level: PlayableRoom): PlayableRoom | null;
    goTo(level: PlayableRoom): void;
    done: Bilingual;
    /* the RUN button */
    setRunning(on: boolean): void;
}

export function createRunner(ctx: RunnerContext): { run(): Promise<void>; readonly running: boolean } {
    let running = false;

    function gameApi(program: CompiledProgram, current: PlayableRoom): LegacyApi {
        return {
            callMain() {
                return program.run('main', []).output;
            },
            call(name, args) {
                const result = program.run(name, args);
                if (result.output) add('printed', esc(result.output));
                return result.value;
            },
            /* for rooms that read what the function prints: returns the printed text, logs nothing */
            capture(name, args) {
                return program.run(name, args).output || '';
            },
            printed(text) {
                printed(text);
            },
            line(call, value, good, note) {
                callLine(call, value, good, note);
            },
            sound: ctx.sound,
            solved(message) {
                const room = ctx.built();
                if (room) room.opened = true;
                const got = ctx.starsText(current);
                const v = verdict('solved', { zh: `通过${got}`, en: 'SOLVED' }, message);
                ctx.markSolved(current);
                const next = ctx.next(current);
                const btn = document.createElement('button');
                btn.className = 'next';
                if (next) {
                    btn.innerHTML = `${next.bonus ? '附加关' : '下一关'}：${next.zh.title} → <small>${esc(next.en.title)}</small>`;
                    btn.addEventListener('click', () => ctx.goTo(next));
                } else {
                    btn.innerHTML = `${ctx.done.zh} <small>${ctx.done.en}</small>`;
                    btn.disabled = true;
                }
                v.appendChild(btn);
                scrollToEnd();
            },
            notYet(message) {
                verdict('', { zh: '还差一点', en: 'NOT YET' }, message);
            },
        };
    }

    async function run(): Promise<void> {
        const current = ctx.current();
        if (running || !current) return;
        running = true;
        ctx.setRunning(true);
        ctx.editor.clearMarks();
        clear();

        try {
            await runProgram(current, ctx.source(), {
                warning(w) {
                    verdict('careful', { zh: '注意', en: 'CAREFUL' }, { zh: w.zh, en: w.en }, w.line);
                    ctx.editor.mark(w.line, 'careful');
                },
                mainPrinted(out) {
                    mainPrinted(out);
                },
                async prepareRoom() {
                    let room = ctx.built() as LegacyBuiltRoom;
                    if (room.opened) room = ctx.rebuild(current); /* run again after solving: start from a fresh room */
                    await ctx.stage.focus(room.focus); /* look closely at the device the code controls */
                    return ctx.built() as LegacyBuiltRoom;
                },
                api: (program) => gameApi(program, current),
                playContext: () => ({ stage: ctx.stage, teacher: ctx.teacher, sound: ctx.sound }),
            });
        } catch (e) {
            if (e instanceof CError) {
                ctx.sound('buzz');
                verdict('', { zh: '代码有问题', en: 'PROBLEM IN YOUR CODE' }, { zh: e.zh, en: e.en }, e.line);
                ctx.editor.mark(e.line, 'problem');
            } else {
                verdict(
                    '',
                    { zh: '程序出错了', en: 'SOMETHING WENT WRONG' },
                    { zh: '请叫老师来看看。', en: String((e as Error)?.message || e) },
                );
                console.error(e);
            }
        } finally {
            const room = ctx.built();
            if (room && !room.opened)
                ctx.stage.release(1.6); /* not solved: stay on the result a moment, then step back */
            running = false;
            ctx.setRunning(false);
        }
    }

    return {
        run,
        get running() {
            return running;
        },
    };
}

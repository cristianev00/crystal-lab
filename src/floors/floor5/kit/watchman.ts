/* watchman.ts  -  Floor 5's night watchman (更夫), far off across the courtyards. Every few minutes, in every room, he
   knocks his 梆子 (a wooden clapper) in groups, one slow knock and two quick, as many groups as the watch of the night
   (rooms 1-2: the first watch, one group; rooms 3-4: the second, two; room 5 and the 后堂: the third, three), and then
   calls 「天干物燥，小心火烛」: recorded once, without the hour, because the knocks give the hour.

   startWatchman(watch) starts him for the room the student is in and returns the function that stops him (the room is
   left). A second call stops the first: there is never more than one watchman. manifest.ts withRoomLife starts him
   when a room (1-5 and the 后堂) is built and stops him when the stage clears it.

   When he comes (the pure parts are exported and unit-tested, test/floor5/watchman.test.ts):
   - the first call FIRST[0] to FIRST[1] seconds after the room starts, never sooner; then every GAP seconds
   - never in #calm, with the tab hidden, while the student has typed in the last QUIET seconds (kit/dread.ts typedAgo:
     it only counts once a room's dread() has started watching the page), or while code runs or ran within the last
     AFTER_RUN seconds (kit/scares.ts codeRunning). If one of those turns true while he is calling, he breaks off at once
     (knocks and voice fade, the subtitle goes) and tries again a little later. He waits for the quiet, never queues up.
   - the 惊吓 switch off silences him too (kit/scares.ts scaresOn(), which is also off in #calm): with it off the
     floor makes no sound that comes by itself
   - the knocks and the voice are put on the audio clock together (kit/samples.ts play's delay), so the rhythm is exact;
     the voice is placed with the 'hall' speaker (far, an echo); the subtitle goes up as the voice starts
   - a recording not decoded yet (play() returns null) is made up for by the engine's own sound 'tick' (a CC0 sample in
     every floor's build, lower and softer here) for each knock, and by the subtitle alone for the call
   QA: window.__F5_WATCHMAN__ (log of every call: when, watch, whether the recordings played or the tick stood in, whether
   it broke off; dueIn(): seconds to the next one; watch(): the watch he keeps now, or null; hushed(): must he keep
   quiet now; fire(): call now, whatever the student is doing). */
import { sound } from '../../../engine/audio/sound.ts';
import { clearSubtitle } from '../../../engine/audio/subtitles.ts';
import type { Bilingual } from '../../../engine/contract.ts';
import { isCalm } from '../../../engine/flags.ts';
import { typedAgo } from './dread.ts';
import { SAMPLE } from './sampleNames.ts';
import { type Playing, play, prefetch } from './samples.ts';
import { codeRunning, scaresOn } from './scares.ts';
import { say } from './sound.ts';

export type Watch = 1 | 2 | 3;

/* the call, as the subtitle shows it */
export const CALL: Bilingual = { zh: '更夫：天干物燥，小心火烛', en: 'Watchman: "Dry weather; mind the fire."' };

/* seconds: the first call after the room starts, the gap between calls (from the end of one), the wait after a call was
   broken off */
export const FIRST: readonly [number, number] = [45, 120];
export const GAP: readonly [number, number] = [150, 300];
export const RETRY: readonly [number, number] = [20, 60];
/* no call within this many seconds of the student's last key, nor of the end of a run */
export const QUIET = 4;
export const AFTER_RUN = 7;
/* the knocks, seconds: from a group's slow knock to its first quick one, between the two quick ones, from one group's
   slow knock to the next's, and from the last knock to the call */
export const KNOCK = { slowToQuick: 0.95, quick: 0.3, group: 3, toCall: 1.8 } as const;
/* how long the subtitle stays up (the voice is 3.2 s) */
const HOLD = 4.5;
/* the engine's 'tick' standing in for a knock that is not decoded: lower and softer than its own level */
export const TICK = { rate: 0.55, volume: 0.5 } as const;

/* the watch a room keeps: rooms 1-2 the first, 3-4 the second, room 5 and the 后堂 (room 6) the third */
export const watchOfRoom = (room: number): Watch => (room <= 2 ? 1 : room <= 4 ? 2 : 3);

const between = ([lo, hi]: readonly [number, number], rand: () => number): number => lo + rand() * (hi - lo);
export const firstDelay = (rand: () => number): number => between(FIRST, rand);
export const nextDelay = (rand: () => number): number => between(GAP, rand);
export const retryDelay = (rand: () => number): number => between(RETRY, rand);

export interface Knock {
    /* seconds after the call starts */
    at: number;
    name: typeof SAMPLE.bangziA | typeof SAMPLE.bangziB;
    rate: number;
    volume: number;
}
export interface CallPlan {
    knocks: Knock[];
    /* seconds after the call starts: the voice and its subtitle */
    callAt: number;
    groups: number;
}

/* the knocks of one call: `watch` groups, each a slow knock (sfx-bangzi-a) and two quick ones (sfx-bangzi-b); every knock
   a little different in pitch (the clapper is struck in a slightly different place each time) and the quick ones a
   little softer. rand: () => 0..1 */
export function knockPlan(watch: Watch, rand: () => number): CallPlan {
    const wobble = (centre: number, spread: number): number => centre + (rand() - 0.5) * spread;
    const knocks: Knock[] = [];
    for (let g = 0; g < watch; g++) {
        const t = g * KNOCK.group;
        const quick = t + KNOCK.slowToQuick;
        knocks.push(
            { at: t, name: SAMPLE.bangziA, rate: wobble(1, 0.08), volume: wobble(1, 0.1) },
            { at: quick, name: SAMPLE.bangziB, rate: wobble(1.02, 0.08), volume: wobble(0.85, 0.1) },
            { at: quick + KNOCK.quick, name: SAMPLE.bangziB, rate: wobble(1.02, 0.08), volume: wobble(0.85, 0.1) },
        );
    }
    const last = (knocks[knocks.length - 1] as Knock).at;
    return { knocks, callAt: last + KNOCK.toCall, groups: watch };
}

export interface Quiet {
    calm: boolean;
    /* the 惊吓 switch is on */
    scares: boolean;
    hidden: boolean;
    running: boolean;
    /* seconds since code last ran (Infinity: not in this room) and since the student last typed */
    sinceRun: number;
    typedAgo: number;
}
/* must he keep quiet now? */
export const hushed = (q: Quiet): boolean =>
    q.calm || !q.scares || q.hidden || q.running || q.sinceRun < AFTER_RUN || q.typedAgo < QUIET;

/* ---------------------------------------------------------------- QA */

interface LogEntry {
    /* seconds on the page clock */
    at: number;
    watch: Watch;
    knocks: number;
    /* knocks the engine's tick stood in for, and whether the voice played */
    ticks: number;
    voice: boolean;
    brokenOff: boolean;
}
const qa = {
    log: [] as LogEntry[],
    dueIn: (): number | null => null,
    watch: (): Watch | null => null,
    hushed: (): boolean | null => null,
    fire: (): void => {},
};
if (typeof window !== 'undefined') (window as unknown as { __F5_WATCHMAN__: typeof qa }).__F5_WATCHMAN__ = qa;

/* ---------------------------------------------------------------- the watchman */

interface Call {
    /* the recordings playing or waiting on the audio clock, to take back if he breaks off */
    handles: Playing[];
    subtitle: ReturnType<typeof setTimeout>;
    /* page-clock seconds: the subtitle goes up, the call is over */
    callAt: number;
    endsAt: number;
    entry: LogEntry;
}

let current: { stop(): void } | null = null;
const nowS = (): number => performance.now() / 1000;

export function startWatchman(watch: Watch): () => void {
    current?.stop();
    const w = Math.min(3, Math.max(1, Math.round(watch))) as Watch;
    /* decoded now (or right after the first click), so they are ready at the first call */
    prefetch(SAMPLE.bangziA, SAMPLE.bangziB, SAMPLE.watchman);
    let alive = true;
    let due = nowS() + firstDelay(Math.random);
    let lastRun = Number.NEGATIVE_INFINITY;
    let call: Call | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function begin(now: number): void {
        const p = knockPlan(w, Math.random);
        const handles: Playing[] = [];
        let ticks = 0;
        for (const k of p.knocks) {
            const h = play(k.name, { delay: k.at, rate: k.rate, volume: k.volume });
            if (h) handles.push(h);
            else {
                ticks++;
                sound('tick', { delay: k.at, rate: TICK.rate * k.rate, volume: TICK.volume * k.volume });
            }
        }
        const voice = play(SAMPLE.watchman, { delay: p.callAt, speaker: 'hall' });
        if (voice) handles.push(voice);
        const entry: LogEntry = {
            at: Math.round(now * 10) / 10,
            watch: w,
            knocks: p.knocks.length,
            ticks,
            voice: !!voice,
            brokenOff: false,
        };
        qa.log.push(entry);
        call = {
            handles,
            subtitle: setTimeout(() => say(CALL, HOLD), p.callAt * 1000),
            callAt: now + p.callAt,
            /* left() counts from now, the voice's delay included */
            endsAt: voice ? now + voice.left() : now + p.callAt + HOLD,
            entry,
        };
    }

    function end(now: number, brokenOff: boolean): void {
        if (!call) return;
        if (brokenOff) {
            for (const h of call.handles) h.stop(0.25);
            clearTimeout(call.subtitle);
            if (now >= call.callAt) clearSubtitle();
            call.entry.brokenOff = true;
        }
        call = null;
        due = now + (brokenOff ? retryDelay(Math.random) : nextDelay(Math.random));
    }

    const hushNow = (now: number, running: boolean): boolean =>
        hushed({
            calm: isCalm(),
            scares: scaresOn(),
            hidden: typeof document !== 'undefined' && document.hidden,
            running,
            sinceRun: now - lastRun,
            typedAgo: typedAgo(),
        });

    function poll(): void {
        if (!alive) return;
        const now = nowS();
        const running = codeRunning();
        if (running) lastRun = now;
        const quiet = !hushNow(now, running);
        if (call) {
            if (now >= call.endsAt) end(now, false);
            else if (!quiet) end(now, true);
        } else if (quiet && now >= due) begin(now);
        timer = setTimeout(poll, call ? 250 : 1000);
    }

    function stop(): void {
        if (!alive) return;
        alive = false;
        clearTimeout(timer);
        if (call) {
            for (const h of call.handles) h.stop(0.4);
            clearTimeout(call.subtitle);
            if (nowS() >= call.callAt) clearSubtitle();
            call = null;
        }
        if (current === me) {
            current = null;
            qa.dueIn = () => null;
            qa.watch = () => null;
            qa.hushed = () => null;
            qa.fire = () => {};
        }
    }

    const me = { stop };
    current = me;
    qa.dueIn = () => (alive ? Math.max(0, Math.round((due - nowS()) * 10) / 10) : null);
    qa.watch = () => (alive ? w : null);
    qa.hushed = () => (alive ? hushNow(nowS(), codeRunning()) : null);
    qa.fire = () => {
        if (alive && !call) begin(nowS());
    };
    timer = setTimeout(poll, 1000);
    return stop;
}

// @vitest-environment jsdom
/* Floor 5's night watchman (src/floors/floor5/kit/watchman.ts): when he comes and how he knocks. The pure parts (the
   knocks of a call, the delays, whether he must keep quiet) are tested on their own; the rest runs the real module on
   fake timers with kit/samples.ts, the engine's sound and subtitles, and the page's watch on the student replaced by
   recorders (the real playback in Chrome is checked by hand with window.__F5_WATCHMAN__.fire()). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    /* page-clock seconds of the student's last key, whether code runs, #calm, whether the recordings are decoded */
    lastKey: -1e9,
    running: false,
    calm: false,
    /* the 惊吓 switch */
    scares: true,
    decoded: true,
    prefetched: [] as string[],
    plays: [] as {
        name: string;
        delay: number;
        rate: number;
        volume: number;
        speaker: string | undefined;
        stop: ReturnType<typeof vi.fn>;
    }[],
    ticks: [] as { name: string; delay: number; rate: number; volume: number }[],
    subtitles: [] as { zh: string; en: string; hold: number | undefined }[],
    cleared: 0,
}));

vi.mock('../../src/floors/floor5/kit/samples.ts', () => ({
    prefetch: (...names: string[]) => h.prefetched.push(...names),
    play: (name: string, o: { delay?: number; rate?: number; volume?: number; speaker?: string } = {}) => {
        if (!h.decoded) return null;
        const p = {
            name,
            delay: o.delay ?? 0,
            rate: o.rate ?? 1,
            volume: o.volume ?? 1,
            speaker: o.speaker,
            stop: vi.fn(),
        };
        h.plays.push(p);
        /* left(): seconds from now until it ends, the delay included (the voice is 3.2 s, a knock 0.4 s) */
        return { name, left: () => p.delay + (name === 'voice-watchman' ? 3.2 : 0.4), stop: p.stop };
    },
}));
vi.mock('../../src/floors/floor5/kit/dread.ts', () => ({ typedAgo: () => performance.now() / 1000 - h.lastKey }));
vi.mock('../../src/floors/floor5/kit/scares.ts', () => ({ codeRunning: () => h.running, scaresOn: () => h.scares }));
vi.mock('../../src/engine/flags.ts', () => ({ isCalm: () => h.calm }));
vi.mock('../../src/engine/audio/sound.ts', () => ({
    soundOn: () => true,
    audioOut: () => null,
    sound: (name: string, o: { delay?: number; rate?: number; volume?: number } = {}) =>
        h.ticks.push({ name, delay: o.delay ?? 0, rate: o.rate ?? 1, volume: o.volume ?? 1 }),
}));
vi.mock('../../src/engine/audio/subtitles.ts', () => ({
    subtitle: (line: { zh: string; en: string }, o: { hold?: number } = {}) =>
        h.subtitles.push({ zh: line.zh, en: line.en, hold: o.hold }),
    clearSubtitle: () => {
        h.cleared++;
    },
}));

import { SAMPLE } from '../../src/floors/floor5/kit/sampleNames.ts';
import {
    AFTER_RUN,
    CALL,
    FIRST,
    firstDelay,
    GAP,
    hushed,
    KNOCK,
    type Knock,
    knockPlan,
    nextDelay,
    QUIET,
    RETRY,
    retryDelay,
    startWatchman,
    TICK,
    type Watch,
    watchOfRoom,
} from '../../src/floors/floor5/kit/watchman.ts';

const WATCHES: Watch[] = [1, 2, 3];

/* a repeatable stream of numbers 0..1 */
function seeded(seed: number): () => number {
    let s = seed;
    return () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

describe('which watch a room keeps', () => {
    it('rooms 1-2 the first, rooms 3-4 the second, room 5 and the 后堂 the third', () => {
        expect([1, 2, 3, 4, 5, 6].map(watchOfRoom)).toEqual([1, 1, 2, 2, 3, 3]);
    });
});

describe('the knocks of a call', () => {
    for (const watch of WATCHES)
        it(`watch ${watch}: ${watch} group${watch > 1 ? 's' : ''}, each a slow knock and two quick ones`, () => {
            const p = knockPlan(watch, seeded(7 + watch));
            expect(p.groups).toBe(watch);
            expect(p.knocks.length).toBe(3 * watch);
            expect(p.knocks.map((k) => k.name)).toEqual(
                Array.from({ length: watch }, () => [SAMPLE.bangziA, SAMPLE.bangziB, SAMPLE.bangziB]).flat(),
            );
        });

    it('slow, then two quick: the quick ones nearer to each other than the slow one is to them', () => {
        const p = knockPlan(3, () => 0.5);
        for (let g = 0; g < 3; g++) {
            const [slow, q1, q2] = p.knocks.slice(3 * g, 3 * g + 3) as [Knock, Knock, Knock];
            expect(slow.at).toBeCloseTo(g * KNOCK.group, 6);
            expect(q1.at - slow.at).toBeCloseTo(KNOCK.slowToQuick, 6);
            expect(q2.at - q1.at).toBeCloseTo(KNOCK.quick, 6);
            expect(q2.at - q1.at).toBeLessThan(q1.at - slow.at);
        }
    });

    it('the call comes after the last knock, and the knocks never overlap in time', () => {
        for (const watch of WATCHES) {
            const p = knockPlan(watch, seeded(3));
            const times = p.knocks.map((k) => k.at);
            expect([...times].sort((a, b) => a - b)).toEqual(times);
            expect(new Set(times).size).toBe(times.length);
            expect(p.callAt).toBeCloseTo((times.at(-1) as number) + KNOCK.toCall, 6);
        }
    });

    it('each knock is a little different in pitch (small shifts only), the quick ones a little softer', () => {
        for (let seed = 1; seed < 60; seed++) {
            const p = knockPlan(3, seeded(seed));
            for (const k of p.knocks) {
                expect(k.rate).toBeGreaterThan(0.95);
                expect(k.rate).toBeLessThan(1.07);
                expect(k.volume).toBeGreaterThan(0.75);
                expect(k.volume).toBeLessThanOrEqual(1.05);
            }
        }
        const same = knockPlan(2, seeded(5));
        expect(new Set(same.knocks.map((k) => k.rate)).size).toBeGreaterThan(1);
        const quiet = knockPlan(1, () => 0.5);
        expect((quiet.knocks[1] as { volume: number }).volume).toBeLessThan(
            (quiet.knocks[0] as { volume: number }).volume,
        );
    });

    it('the same dice give the same knocks', () => {
        expect(knockPlan(3, seeded(11))).toEqual(knockPlan(3, seeded(11)));
    });
});

describe('how often he comes', () => {
    it('the first call is never sooner than about 40 s in a room, whatever the dice', () => {
        expect(FIRST[0]).toBeGreaterThanOrEqual(40);
        expect(firstDelay(() => 0)).toBeGreaterThanOrEqual(40);
        expect(firstDelay(() => 1)).toBe(FIRST[1]);
    });

    it('then every few minutes, at random', () => {
        expect(nextDelay(() => 0)).toBe(GAP[0]);
        expect(nextDelay(() => 1)).toBe(GAP[1]);
        expect(GAP[0]).toBeGreaterThanOrEqual(120);
        expect(GAP[1]).toBeLessThanOrEqual(360);
        expect(new Set([0.1, 0.4, 0.8].map((r) => nextDelay(() => r))).size).toBe(3);
    });

    it('after he broke off, a shorter wait', () => {
        expect(retryDelay(() => 0)).toBe(RETRY[0]);
        expect(retryDelay(() => 1)).toBe(RETRY[1]);
        expect(RETRY[1]).toBeLessThan(GAP[0]);
    });
});

describe('when he must keep quiet', () => {
    const calm = {
        calm: false,
        scares: true,
        hidden: false,
        running: false,
        sinceRun: Number.POSITIVE_INFINITY,
        typedAgo: 1e9,
    };
    it('not when nothing is going on', () => {
        expect(hushed(calm)).toBe(false);
    });
    it('#calm, a hidden tab, code running', () => {
        expect(hushed({ ...calm, calm: true })).toBe(true);
        expect(hushed({ ...calm, hidden: true })).toBe(true);
        expect(hushed({ ...calm, running: true })).toBe(true);
    });
    it('the 惊吓 switch off', () => {
        expect(hushed({ ...calm, scares: false })).toBe(true);
    });
    it('while the student types, and for QUIET seconds after the last key', () => {
        expect(hushed({ ...calm, typedAgo: 0.2 })).toBe(true);
        expect(hushed({ ...calm, typedAgo: QUIET - 0.01 })).toBe(true);
        expect(hushed({ ...calm, typedAgo: QUIET })).toBe(false);
    });
    it('and for AFTER_RUN seconds after code ran (the verdict is read in peace)', () => {
        expect(hushed({ ...calm, sinceRun: 0.5 })).toBe(true);
        expect(hushed({ ...calm, sinceRun: AFTER_RUN - 0.01 })).toBe(true);
        expect(hushed({ ...calm, sinceRun: AFTER_RUN })).toBe(false);
    });
});

/* ---------------------------------------------------------------- the watchman, on fake timers */

const stops: (() => void)[] = [];
const start = (watch: Watch): (() => void) => {
    const stop = startWatchman(watch);
    stops.push(stop);
    return stop;
};
const advance = (seconds: number): void => {
    vi.advanceTimersByTime(seconds * 1000);
};
const typedNow = (): void => {
    h.lastKey = performance.now() / 1000;
};
const knocksOf = () => h.plays.filter((p) => p.name !== SAMPLE.watchman);
const voices = () => h.plays.filter((p) => p.name === SAMPLE.watchman);

beforeEach(() => {
    vi.useFakeTimers();
    /* dice that always roll 0: the first call at FIRST[0], the gaps at GAP[0] */
    vi.spyOn(Math, 'random').mockReturnValue(0);
    h.lastKey = -1e9;
    h.running = false;
    h.calm = false;
    h.scares = true;
    h.decoded = true;
    h.prefetched.length = 0;
    h.plays.length = 0;
    h.ticks.length = 0;
    h.subtitles.length = 0;
    h.cleared = 0;
});
afterEach(() => {
    for (const stop of stops.splice(0)) stop();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('the first call', () => {
    it('has its three recordings decoded ahead', () => {
        start(1);
        expect(h.prefetched.sort()).toEqual([SAMPLE.bangziA, SAMPLE.bangziB, SAMPLE.watchman].sort());
    });

    it('does not come before 40 s in the room, whatever the dice roll', () => {
        for (const roll of [0, 0.25, 0.5, 0.99]) {
            vi.mocked(Math.random).mockReturnValue(roll);
            const stop = start(3);
            advance(39.9);
            expect(h.plays.length).toBe(0);
            stop();
        }
        expect(h.subtitles.length).toBe(0);
    });

    it('comes when the first delay is up: the knocks of the watch, then the voice from afar, with its subtitle', () => {
        start(2);
        advance(FIRST[0] - 0.1);
        expect(h.plays.length).toBe(0);
        advance(0.3);
        const expected = knockPlan(2, () => 0);
        expect(knocksOf().map((p) => [p.name, p.delay, p.rate, p.volume])).toEqual(
            expected.knocks.map((k) => [k.name, k.at, k.rate, k.volume]),
        );
        expect(voices().length).toBe(1);
        expect(voices()[0]?.delay).toBeCloseTo(expected.callAt, 6);
        expect(voices()[0]?.speaker).toBe('hall');
        /* the subtitle goes up as the voice starts, not before */
        expect(h.subtitles.length).toBe(0);
        advance(expected.callAt);
        expect(h.subtitles).toEqual([{ zh: CALL.zh, en: CALL.en, hold: expect.any(Number) }]);
        expect(CALL.zh).toBe('更夫：天干物燥，小心火烛');
        expect(CALL.en).toBe('Watchman: "Dry weather; mind the fire."');
    });

    for (const watch of WATCHES)
        it(`watch ${watch} knocks ${watch} group${watch > 1 ? 's' : ''} (${3 * watch} knocks), one voice`, () => {
            start(watch);
            advance(FIRST[0] + 1);
            expect(knocksOf().length).toBe(3 * watch);
            expect(knocksOf().filter((p) => p.name === SAMPLE.bangziA).length).toBe(watch);
            expect(voices().length).toBe(1);
        });
});

describe('the 惊吓 switch', () => {
    it('off: he never comes, however long the room stays on', () => {
        h.scares = false;
        start(3);
        advance(1200);
        expect(h.plays.length).toBe(0);
        expect(h.ticks.length).toBe(0);
        expect(h.subtitles.length).toBe(0);
    });
    it('switched off during a call: he breaks off at once', () => {
        start(1);
        advance(FIRST[0] + 0.5);
        expect(h.plays.length).toBeGreaterThan(0);
        h.scares = false;
        advance(0.5);
        for (const p of h.plays) expect(p.stop).toHaveBeenCalled();
    });
    it('switched back on: he comes again', () => {
        h.scares = false;
        start(1);
        advance(FIRST[0] + 10);
        expect(h.plays.length).toBe(0);
        h.scares = true;
        advance(2);
        expect(h.plays.length).toBeGreaterThan(0);
    });
});

describe('he waits for the student', () => {
    it('while the student types, however long: no knock, no voice, no subtitle', () => {
        start(1);
        for (let t = 0; t < 400; t++) {
            typedNow();
            advance(1);
        }
        expect(h.plays.length).toBe(0);
        expect(h.subtitles.length).toBe(0);
    });

    it('and calls once the student has been quiet for QUIET seconds, not before', () => {
        start(1);
        /* typing right through the moment the first call is due (45 s); the last key at 59 s */
        for (let t = 0; t < 60; t++) {
            typedNow();
            advance(1);
        }
        expect(h.plays.length).toBe(0);
        advance(2.5);
        expect(h.plays.length).toBe(0);
        advance(1);
        expect(h.plays.length).toBe(4);
    });

    it('while code runs, and for AFTER_RUN seconds after it ends', () => {
        start(1);
        h.running = true;
        advance(100);
        expect(h.plays.length).toBe(0);
        h.running = false;
        advance(AFTER_RUN - 1.5);
        expect(h.plays.length).toBe(0);
        advance(3);
        expect(h.plays.length).toBeGreaterThan(0);
    });

    it('not at all in #calm', () => {
        h.calm = true;
        start(3);
        advance(2000);
        expect(h.plays.length).toBe(0);
        expect(h.ticks.length).toBe(0);
        expect(h.subtitles.length).toBe(0);
    });

    it('not with the tab hidden', () => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        try {
            start(1);
            advance(300);
            expect(h.plays.length).toBe(0);
        } finally {
            Reflect.deleteProperty(document, 'hidden');
        }
    });

    it('a key typed a moment before the first call is due holds it back until the student has been quiet', () => {
        start(1);
        advance(FIRST[0] - 1);
        typedNow();
        advance(2);
        expect(h.plays.length).toBe(0);
        advance(QUIET + 1);
        expect(h.plays.length).toBeGreaterThan(0);
    });
});

describe('he breaks off', () => {
    it('when the student starts typing in the middle of the knocks: the recordings fade, no voice, no subtitle', () => {
        start(3);
        advance(FIRST[0] + 0.2);
        const all = [...h.plays];
        expect(all.length).toBe(3 * 3 + 1);
        advance(2);
        typedNow();
        advance(0.6);
        for (const p of all) expect(p.stop).toHaveBeenCalledWith(0.25);
        /* the call would have gone up at about 9 s: it never does */
        advance(20);
        expect(h.subtitles.length).toBe(0);
        expect(h.cleared).toBe(0);
    });

    it('when code runs while the voice is calling: the subtitle goes at once', () => {
        start(1);
        advance(FIRST[0] + 0.2);
        const callAt = knockPlan(1, () => 0).callAt;
        advance(callAt + 0.5);
        expect(h.subtitles.length).toBe(1);
        h.running = true;
        advance(0.6);
        expect(h.cleared).toBe(1);
        expect(voices()[0]?.stop).toHaveBeenCalled();
    });

    it('and tries again after a short wait, once it is quiet', () => {
        start(1);
        advance(FIRST[0] + 0.2);
        typedNow();
        advance(1);
        const first = h.plays.length;
        expect(first).toBe(4);
        /* RETRY[0] s after the break (dice at 0), plus the quiet the student owes */
        advance(RETRY[0] + QUIET + 2);
        expect(h.plays.length).toBe(2 * first);
    });
});

describe('then every few minutes', () => {
    it('the next call comes GAP seconds after the last one ends, and so on', () => {
        start(1);
        const plan = knockPlan(1, () => 0);
        const length = plan.callAt + 3.2;
        advance(FIRST[0] + 1);
        expect(voices().length).toBe(1);
        /* not yet: the gap counts from the end of the call */
        advance(length + GAP[0] - 5);
        expect(voices().length).toBe(1);
        advance(8);
        expect(voices().length).toBe(2);
        advance(length + GAP[0] + 3);
        expect(voices().length).toBe(3);
    });

    it('with the dice at the top of the range the gaps are the longest', () => {
        vi.mocked(Math.random).mockReturnValue(1);
        start(1);
        advance(FIRST[1] + 1);
        expect(voices().length).toBe(1);
        advance(knockPlan(1, () => 1).callAt + 3.2 + GAP[1] - 10);
        expect(voices().length).toBe(1);
        advance(15);
        expect(voices().length).toBe(2);
    });
});

describe('when the recordings are not decoded', () => {
    it("the engine's tick stands in for each knock, lower and softer; the call is the subtitle alone", () => {
        h.decoded = false;
        start(2);
        advance(FIRST[0] + 0.2);
        expect(h.plays.length).toBe(0);
        const expected = knockPlan(2, () => 0);
        expect(h.ticks).toEqual(
            expected.knocks.map((k) => ({
                name: 'tick',
                delay: k.at,
                rate: TICK.rate * k.rate,
                volume: TICK.volume * k.volume,
            })),
        );
        advance(expected.callAt + 0.2);
        expect(h.subtitles.length).toBe(1);
    });

    it('nothing stands in when the recordings play', () => {
        start(2);
        advance(FIRST[0] + 0.2);
        expect(h.ticks.length).toBe(0);
    });
});

describe('stopping', () => {
    it('stop() ends it: nothing more is called', () => {
        const stop = start(1);
        advance(FIRST[0] - 5);
        stop();
        advance(2000);
        expect(h.plays.length).toBe(0);
        expect(h.subtitles.length).toBe(0);
    });

    it('stop() in the middle of a call fades what is playing and takes the subtitle away', () => {
        const stop = start(1);
        advance(FIRST[0] + 0.2);
        const playing = [...h.plays];
        advance(knockPlan(1, () => 0).callAt + 0.5);
        expect(h.subtitles.length).toBe(1);
        stop();
        for (const p of playing) expect(p.stop).toHaveBeenCalled();
        expect(h.cleared).toBe(1);
    });

    it('a second start stops the first: one watchman at a time, however many rooms asked', () => {
        start(1);
        advance(10);
        start(3);
        advance(FIRST[0] + 1);
        /* only the second one's call: three groups */
        expect(voices().length).toBe(1);
        expect(knocksOf().length).toBe(9);
    });

    it('stopping twice does no harm', () => {
        const stop = start(1);
        stop();
        stop();
        advance(500);
        expect(h.plays.length).toBe(0);
    });
});

// @vitest-environment jsdom
/* Floor 4's films' sound beds (kit/reel.ts with kit/sampleNames.ts FILM_SOUND): each film plays its recorded bed in
   step with its picture and stops it however the film ends; a bed still decoding when the picture starts comes in
   later at the picture's own time; when the recording cannot play (not decoded, sound off, #calm: kit/samples.ts
   play() returns null) the film plays on silent, as before; the low tier and a faster test film get none. Also
   Felix's hum: now and then, not every time. kit/samples.ts is replaced here by a recorder (kit/filmSound.ts); the real playback in
   Chrome is test/e2e/floor4-films.spec.ts. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFilmSound } from '../../src/floors/floor4/kit/filmSound.ts';
import { playReel } from '../../src/floors/floor4/kit/reel.ts';
import { FILM_SOUND, HUM_CHANCE, humsNow, SAMPLE } from '../../src/floors/floor4/kit/sampleNames.ts';

const calls = {
    play: [] as { name: string; offset: number }[],
    stops: [] as { name: string; fade: number }[],
    prefetch: [] as string[],
    /* what play() does: 'play' a recording, or 'null' (not decoded yet, sound off, #calm) */
    mode: 'play' as 'play' | 'null',
};

useFilmSound({
    prefetch: (...names: string[]) => calls.prefetch.push(...names),
    play: (name: string, o: { offset?: number } = {}) => {
        if (calls.mode === 'null') return null;
        calls.play.push({ name, offset: o.offset ?? 0 });
        return { stop: (fade = 0.3) => calls.stops.push({ name, fade }) };
    },
});

beforeEach(() => {
    document.body.innerHTML = '<div id="scene"></div><button id="run">Run</button>';
    calls.play.length = 0;
    calls.stops.length = 0;
    calls.prefetch.length = 0;
    calls.mode = 'play';
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
        queueMicrotask(() => this.dispatchEvent(new Event('playing')));
        return new Promise<void>(() => {});
    });
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});
afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('every film has its bed', () => {
    it('the four films, each with its own recorded bed', () => {
        expect(FILM_SOUND).toEqual({
            'opening-station': SAMPLE.filmOpening,
            'flashback-1936': SAMPLE.filmFlashback,
            'ending-home': SAMPLE.filmHome,
            'scare-window': SAMPLE.filmScare,
        });
    });
});

describe('the bed plays with the picture', () => {
    it('starts when the picture starts, from its start, and is decoded ahead', async () => {
        vi.useFakeTimers();
        const r = playReel('flashback-1936');
        expect(calls.prefetch).toContain('film-flashback');
        await vi.advanceTimersByTimeAsync(50);
        expect(calls.play).toEqual([{ name: 'film-flashback', offset: 0 }]);
        /* only once, however long it plays */
        await vi.advanceTimersByTimeAsync(1000);
        expect(calls.play.length).toBe(1);
        r.stop('stopped', 0);
    });

    for (const how of ['skipped', 'stopped'] as const)
        it(`stops with the film (${how})`, async () => {
            vi.useFakeTimers();
            const r = playReel('scare-window');
            await vi.advanceTimersByTimeAsync(50);
            r.stop(how, 0.35);
            expect(calls.stops).toEqual([{ name: 'film-scare', fade: 0.35 }]);
        });

    it('a key skipping the film stops its bed; code starting to run does too', async () => {
        vi.useFakeTimers();
        const a = playReel('ending-home');
        await vi.advanceTimersByTimeAsync(50);
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(await a.ended).toBe('skipped');
        const b = playReel('scare-window');
        await vi.advanceTimersByTimeAsync(50);
        (document.getElementById('run') as HTMLButtonElement).disabled = true;
        await vi.advanceTimersByTimeAsync(150);
        expect(await b.ended).toBe('stopped');
        expect(calls.stops.map((s) => s.name)).toEqual(['film-home', 'film-scare']);
    });

    it('played through: the bed fades with it', async () => {
        vi.useFakeTimers();
        const r = playReel('opening-station');
        await vi.advanceTimersByTimeAsync(50);
        r.video?.dispatchEvent(new Event('ended'));
        expect(await r.ended).toBe('done');
        expect(calls.stops).toEqual([{ name: 'film-opening', fade: 0.3 }]);
    });

    it('a film that fails leaves no bed behind', async () => {
        vi.useFakeTimers();
        const r = playReel('flashback-1936');
        await vi.advanceTimersByTimeAsync(50);
        r.video?.dispatchEvent(new Event('error'));
        expect(await r.ended).toBe('failed');
        expect(calls.stops.map((s) => s.name)).toEqual(['film-flashback']);
    });
});

describe('the fallbacks', () => {
    it('no recording yet (decoding, sound off, #calm): the film plays on silent, as before', async () => {
        vi.useFakeTimers();
        calls.mode = 'null';
        const r = playReel('flashback-1936');
        await vi.advanceTimersByTimeAsync(500);
        expect(r.playing).toBe(true);
        expect(calls.play).toEqual([]);
        r.stop('stopped', 0);
        expect(await r.ended).toBe('stopped');
    });

    it("decoded late: the bed comes in at the picture's own time", async () => {
        vi.useFakeTimers();
        calls.mode = 'null';
        const r = playReel('flashback-1936');
        await vi.advanceTimersByTimeAsync(50);
        Object.defineProperty(r.video as HTMLVideoElement, 'currentTime', { value: 1.25, configurable: true });
        calls.mode = 'play';
        await vi.advanceTimersByTimeAsync(150);
        expect(calls.play).toEqual([{ name: 'film-flashback', offset: 1.25 }]);
        r.stop('stopped', 0);
    });

    it('the low tier makes no film and plays no bed', async () => {
        const r = playReel('opening-station', { low: () => true });
        expect(await r.ended).toBe('none');
        expect(calls.play).toEqual([]);
        expect(calls.prefetch).toEqual([]);
    });

    it('a film played faster (the tests) gets no bed', async () => {
        vi.useFakeTimers();
        const r = playReel('opening-station', { rate: 8 });
        await vi.advanceTimersByTimeAsync(300);
        expect(calls.play).toEqual([]);
        r.stop('stopped', 0);
    });
});

describe("Felix's hum", () => {
    it('now and then, not every time his silhouette is seen', () => {
        expect(HUM_CHANCE).toBeGreaterThan(0);
        expect(HUM_CHANCE).toBeLessThan(0.5);
        expect(humsNow(0)).toBe(true);
        expect(humsNow(HUM_CHANCE + 0.01)).toBe(false);
        expect(humsNow(0.99)).toBe(false);
    });
});

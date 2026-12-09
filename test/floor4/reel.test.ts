// @vitest-environment jsdom
/* Floor 4's films (kit/reel.ts): the fallbacks. A film that fails to load, is refused or is slow to start ends
   'failed' and leaves nothing behind (the caller shows its still); the low tier never makes a video element; a key
   skips a film without taking the key; a run stops it; the ending on the low tier shows only its stills. The real
   playback in Chrome is test/e2e/floor4-films.spec.ts. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { filmUrl } from '../../src/floors/floor4/kit/art.ts';
import { showEnding } from '../../src/floors/floor4/kit/ending.ts';
import { playReel } from '../../src/floors/floor4/kit/reel.ts';

let played: 'refuse' | 'hang' | 'play' = 'hang';

beforeEach(() => {
    document.body.innerHTML = '<div id="scene"></div><button id="run">Run</button>';
    played = 'hang';
    /* jsdom has no media: play() is ours */
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
        if (played === 'refuse') return Promise.reject(new DOMException('no', 'NotAllowedError'));
        if (played === 'play') queueMicrotask(() => this.dispatchEvent(new Event('playing')));
        return new Promise<void>(() => {});
    });
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});
afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
});

const videos = () => document.querySelectorAll('video').length;

describe('the films are there', () => {
    it('every film has its URL in the build', () => {
        for (const n of ['opening-station', 'flashback-1936', 'ending-home', 'scare-window'] as const)
            expect(filmUrl(n), n).toBeTruthy();
    });
});

describe('the low tier makes no film', () => {
    it("low() true: ended 'none', no video element made", async () => {
        const r = playReel('opening-station', { low: () => true });
        expect(r.playing).toBe(false);
        expect(r.video).toBeNull();
        expect(await r.ended).toBe('none');
        expect(videos()).toBe(0);
    });

    it('the stage dropping to its low tier while it plays stops it', async () => {
        vi.useFakeTimers();
        played = 'play';
        let low = false;
        const r = playReel('flashback-1936', { low: () => low });
        await vi.advanceTimersByTimeAsync(300);
        expect(r.playing).toBe(true);
        low = true;
        await vi.advanceTimersByTimeAsync(200);
        expect(await r.ended).toBe('stopped');
    });

    it('the ending on the low tier: its stills, no video', async () => {
        vi.useFakeTimers();
        played = 'play';
        const e = showEnding([{ zh: '一', en: 'one' }], {
            pictures: [
                ['data:image/webp;base64,AAAA', 0],
                ['data:image/webp;base64,BBBB', 0.5, 'flashback-1936'],
                ['data:image/webp;base64,CCCC', 1, 'ending-home'],
            ],
            low: () => true,
        });
        await vi.advanceTimersByTimeAsync(2000);
        expect(e?.el.querySelectorAll('.pic.on').length).toBe(3);
        expect(videos()).toBe(0);
        e?.remove();
    });

    it('the ending on the full tier: the film inside its picture, over the still', async () => {
        vi.useFakeTimers();
        played = 'play';
        const e = showEnding([{ zh: '一', en: 'one' }], {
            pictures: [['data:image/webp;base64,BBBB', 0, 'flashback-1936']],
            low: () => false,
        });
        await vi.advanceTimersByTimeAsync(200);
        const pic = e?.el.querySelector('.pic') as HTMLElement;
        expect(pic.style.backgroundImage).toContain('data:image/webp');
        expect(pic.querySelector('video.f4-reel')).not.toBeNull();
        e?.remove();
        expect(videos(), 'gone with the ending').toBe(0);
    });
});

describe('a film that cannot play falls back without a word', () => {
    it("a load error: 'failed', the element gone", async () => {
        const r = playReel('scare-window');
        expect(videos()).toBe(1);
        r.video?.dispatchEvent(new Event('error'));
        expect(await r.ended).toBe('failed');
        expect(videos()).toBe(0);
    });

    it("play() refused (autoplay): 'failed'", async () => {
        played = 'refuse';
        const r = playReel('ending-home');
        expect(await r.ended).toBe('failed');
        expect(videos()).toBe(0);
    });

    it("never starting within the moment allowed: 'failed', nobody waits longer", async () => {
        vi.useFakeTimers();
        const r = playReel('opening-station', { startWithin: 1 });
        await vi.advanceTimersByTimeAsync(1100);
        expect(await r.ended).toBe('failed');
        expect(videos()).toBe(0);
    });

    it('no #scene: no film', async () => {
        document.body.innerHTML = '';
        const r = playReel('opening-station');
        expect(r.playing).toBe(false);
        expect(await r.ended).toBe('none');
    });
});

describe('it never holds the student up', () => {
    it('a key skips it, and the key is not taken from the editor', async () => {
        played = 'play';
        const r = playReel('flashback-1936');
        const key = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
        document.body.dispatchEvent(key);
        expect(await r.ended).toBe('skipped');
        expect(key.defaultPrevented).toBe(false);
    });

    it('a modifier alone does not skip it', () => {
        played = 'play';
        const r = playReel('flashback-1936');
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }));
        expect(r.playing).toBe(true);
        r.stop('stopped', 0);
    });

    it('the opening is not skipped by its own listeners (kit/cinema.ts skips it with the arrival)', () => {
        played = 'play';
        const r = playReel('opening-station', { skippable: false });
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(r.playing).toBe(true);
        r.stop('stopped', 0);
    });

    it('code starting to run stops it', async () => {
        vi.useFakeTimers();
        played = 'play';
        const r = playReel('scare-window');
        (document.getElementById('run') as HTMLButtonElement).disabled = true;
        await vi.advanceTimersByTimeAsync(150);
        expect(await r.ended).toBe('stopped');
    });
});

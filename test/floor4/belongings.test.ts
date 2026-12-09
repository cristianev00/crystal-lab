// @vitest-environment jsdom
/* Felix's lost things in room 4 (kit/belongings.ts): the suitcase flag (set, kept on the PC, dropped by the teacher's
   清除进度 and the 6-hour fresh start like the rest of the floor's progress), the ending's extra line only with it, and
   the photograph's film with its fallbacks (the low tier, a refused or failing film: the still stays; #calm still plays
   it). The real playback and the finale in Chrome are test/e2e/floor4-belongings.spec.ts. */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore, freshStartIfStale } from '../../src/engine/store.ts';
import { roomData } from '../../src/floors/floor4/data.ts';
import {
    filmOver,
    freshSuitcase,
    hasSuitcase,
    keepSuitcase,
    LINES,
    SUITCASE_KEY,
    suitcaseStale,
} from '../../src/floors/floor4/kit/belongings.ts';
import { endingAt, endingLines, SUITCASE_LINE } from '../../src/floors/floor4/kit/ending.ts';
import { floor4 } from '../../src/floors/floor4/manifest.ts';

beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
});

describe('the suitcase flag', () => {
    it('is off on a fresh PC, on once the suitcase is looked at, and kept (a reload reads it back)', () => {
        expect(hasSuitcase()).toBe(false);
        keepSuitcase();
        expect(hasSuitcase()).toBe(true);
        expect(localStorage.getItem(SUITCASE_KEY)).toBe('true');
        keepSuitcase();
        expect(hasSuitcase()).toBe(true);
    });

    it("lives in the floor's save slot", () => {
        expect(SUITCASE_KEY.startsWith(floor4.slot)).toBe(true);
        expect(floor4.keepAcrossReset).not.toContain(SUITCASE_KEY.slice(floor4.slot.length));
    });

    it("the teacher's clear progress drops it (and keeps sound and seed)", () => {
        keepSuitcase();
        localStorage.setItem(`${floor4.slot}sound`, '"on"');
        const store = createStore(floor4.slot, floor4.keepAcrossReset);
        store.clearProgress();
        expect(hasSuitcase()).toBe(false);
        expect(localStorage.getItem(`${floor4.slot}sound`)).toBe('"on"');
    });

    it('the 6-hour fresh start drops it too; a PC in use keeps it', () => {
        vi.useFakeTimers();
        try {
            const store = createStore(floor4.slot, floor4.keepAcrossReset);
            keepSuitcase();
            store.set('lastUsed', Date.now() - 60_000);
            freshStartIfStale(store);
            expect(hasSuitcase()).toBe(true);
            store.set('lastUsed', Date.now() - 7 * 60 * 60 * 1000);
            freshStartIfStale(store);
            expect(hasSuitcase()).toBe(false);
        } finally {
            vi.clearAllTimers();
            vi.useRealTimers();
        }
    });
});

describe('the suitcase flag is found again each run', () => {
    /* an earlier visit set it (another student, another browser window): the flag is there, this tab never saw it */
    const leftOver = () => {
        keepSuitcase();
        sessionStorage.clear();
    };

    it('the rule: room 4 not solved yet, or room 1 with nothing solved; never what this visit set', () => {
        expect(suitcaseStale(4, [], false)).toBe(true);
        expect(suitcaseStale(4, [1, 2, 3], false)).toBe(true);
        expect(suitcaseStale(4, [1, 2, 3, 4], false)).toBe(false);
        expect(suitcaseStale(1, [], false)).toBe(true);
        expect(suitcaseStale(1, [1], false)).toBe(false);
        for (const room of [2, 3, 5, 6]) expect(suitcaseStale(room, [], false)).toBe(false);
        expect(suitcaseStale(4, [1, 2, 3], true)).toBe(false);
        expect(suitcaseStale(1, [], true)).toBe(false);
    });

    it('room 4 played from scratch drops a flag left from an earlier run', () => {
        leftOver();
        localStorage.setItem(`${floor4.slot}solved`, '[1,2,3]');
        expect(freshSuitcase(4)).toBe(true);
        expect(hasSuitcase()).toBe(false);
    });

    it('a fresh run at room 1 drops it; a run that has solved room 4 keeps it', () => {
        leftOver();
        expect(freshSuitcase(1)).toBe(true);
        expect(hasSuitcase()).toBe(false);
        leftOver();
        localStorage.setItem(`${floor4.slot}solved`, '[1,2,3,4]');
        expect(freshSuitcase(4)).toBe(false);
        expect(freshSuitcase(1)).toBe(false);
        expect(hasSuitcase()).toBe(true);
    });

    it('found in this visit, it stays through a reload of room 4 (or room 1)', () => {
        localStorage.setItem(`${floor4.slot}solved`, '[1,2,3]');
        keepSuitcase();
        expect(freshSuitcase(4)).toBe(false);
        expect(freshSuitcase(1, [])).toBe(false);
        expect(hasSuitcase()).toBe(true);
    });
});

describe('the ending line', () => {
    it('only with the flag: right after he boards, every other line as before', () => {
        const d = roomData(1);
        const plain = endingLines(d);
        const withIt = endingLines(d, { suitcase: true });
        expect(plain).toHaveLength(6);
        expect(plain.map((l) => l.zh)).not.toContain(SUITCASE_LINE.zh);
        expect(withIt).toHaveLength(7);
        expect(withIt[3]).toEqual({ zh: '他拿回了自己的箱子。', en: 'He has his suitcase back.' });
        expect(withIt[2]?.zh).toContain('上了回巩县的车');
        expect(withIt.filter((_, i) => i !== 3)).toEqual(plain);
        expect(endingLines(d, { suitcase: false })).toEqual(plain);
    });

    it("its time slots in between; the others keep theirs, so the card's timing is unchanged", () => {
        const at = [0.4, 6.4, 15.8, 20.8, 26.2, 28.8];
        expect(endingAt(at, false)).toBe(at);
        const t = endingAt(at, true);
        expect(t).toHaveLength(7);
        expect(t.filter((_, i) => i !== 3)).toEqual(at);
        expect(t[3]).toBeGreaterThan(15.8);
        expect(t[3]).toBeLessThan(20.8);
        const skipped = endingAt([0.2, 1.1, 2.0, 2.9, 3.8, 4.7], true);
        expect(skipped).toHaveLength(7);
        expect(skipped.at(-1)).toBe(4.7);
    });

    it('the close-up lines: Chinese and English', () => {
        expect(LINES.photo).toEqual({
            zh: '1936 年冬天，郑州站。妈妈、爸爸和我。',
            en: 'Winter 1936, Zhengzhou station. Mum, Dad and me.',
        });
        expect(LINES.suitcase.zh).toBe('他的箱子。他一直在等人来拿。');
        expect(LINES.thermos.en).toBe("Mum's thermos. Still warm.");
    });
});

describe("the photograph's film and its fallbacks", () => {
    let played: 'refuse' | 'hang' | 'play' = 'hang';
    const still = new THREE.Texture();
    const material = () => new THREE.MeshBasicMaterial({ map: still, color: new THREE.Color(0.9, 0.9, 0.9) });

    beforeEach(() => {
        document.body.innerHTML = '<div id="scene"></div><button id="run">Run</button>';
        history.replaceState(null, '', '#seed=1');
        played = 'hang';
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

    it('the low tier: no film made, the still stays', async () => {
        const m = material();
        const { done } = filmOver(m, { aspect: 4 / 3, low: () => true });
        expect(await done).toBe('none');
        expect(m.map).toBe(still);
        expect(document.querySelectorAll('video')).toHaveLength(0);
        expect(document.querySelector('.f4-photo-film')).toBeNull();
    });

    it('a refused film: failed, the still stays, nothing left behind', async () => {
        played = 'refuse';
        const m = material();
        const { done } = filmOver(m, { aspect: 4 / 3 });
        expect(await done).toBe('failed');
        expect(m.map).toBe(still);
        expect(document.querySelectorAll('video')).toHaveLength(0);
    });

    it('a film too slow to start: failed, the still', async () => {
        vi.useFakeTimers();
        const m = material();
        const { done } = filmOver(m, { aspect: 4 / 3 });
        await vi.advanceTimersByTimeAsync(3000);
        expect(await done).toBe('failed');
        expect(m.map).toBe(still);
    });

    it('playing: the film is on the photograph (cropped to 4:3), then the still comes back', async () => {
        played = 'play';
        const m = material();
        let shown = false;
        const { reel, done } = filmOver(m, { aspect: 4 / 3, onPlaying: () => (shown = true) });
        await vi.waitFor(() => expect(shown).toBe(true));
        expect(m.map).toBeInstanceOf(THREE.VideoTexture);
        expect(m.map.repeat.x).toBeCloseTo(0.75);
        expect(m.map.offset.x).toBeCloseTo(0.125);
        /* the film's element is out of sight: the picture is on the photograph */
        expect(reel.video?.parentElement?.className).toBe('f4-photo-film');
        reel.video?.dispatchEvent(new Event('ended'));
        expect(await done).toBe('done');
        expect(m.map).toBe(still);
        expect(m.color.r).toBeCloseTo(0.9);
    });

    it('#calm still plays it (it is not a fright)', async () => {
        history.replaceState(null, '', '#seed=1&calm');
        played = 'play';
        const m = material();
        const { reel, done } = filmOver(m, { aspect: 4 / 3 });
        await vi.waitFor(() => expect(m.map).toBeInstanceOf(THREE.VideoTexture));
        reel.stop('skipped', 0);
        expect(await done).toBe('skipped');
        expect(m.map).toBe(still);
    });

    it('code starting to run ends it: the still is back', async () => {
        vi.useFakeTimers();
        played = 'play';
        const m = material();
        const { done } = filmOver(m, { aspect: 4 / 3 });
        await vi.advanceTimersByTimeAsync(200);
        expect(m.map).toBeInstanceOf(THREE.VideoTexture);
        (document.getElementById('run') as HTMLButtonElement).disabled = true;
        await vi.advanceTimersByTimeAsync(300);
        expect(await done).toBe('stopped');
        expect(m.map).toBe(still);
    });
});

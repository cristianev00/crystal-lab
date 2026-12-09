/* Floor 4's reach (kit/reach.ts): every pickable is easy to hit. The pure rules here (how far a thing reaches, which
   thing the pointer means where reaches overlap); the real clicks in Chrome, room by room, were checked with a
   Playwright probe (artifacts/floor4-touch). */
import { describe, expect, it } from 'vitest';
import {
    BEHIND,
    type Candidate,
    choose,
    gap,
    MIN,
    PAD,
    PAD_BIG,
    padFor,
    type Rect,
    reachOf,
} from '../../src/floors/floor4/kit/reach.ts';

const rect = (cx: number, cy: number, w: number, h: number): Rect => ({
    x0: cx - w / 2,
    y0: cy - h / 2,
    x1: cx + w / 2,
    y1: cy + h / 2,
});
const thing = (cx: number, cy: number, w: number, h: number, near = 3): Candidate => ({
    rect: rect(cx, cy, w, h),
    near,
});

describe('a reach', () => {
    it('a tiny thing reaches at least MIN px from its middle, every way', () => {
        const r = reachOf(rect(100, 100, 6, 1));
        expect(r.x1 - 100).toBeGreaterThanOrEqual(MIN);
        expect(100 - r.y0).toBeGreaterThanOrEqual(MIN);
        expect(MIN).toBeGreaterThan(25);
    });

    it('small things are padded more than big ones', () => {
        expect(padFor(rect(0, 0, 20, 20))).toBe(PAD);
        expect(padFor(rect(0, 0, 400, 300))).toBe(PAD_BIG);
        const mid = padFor(rect(0, 0, 200, 100));
        expect(mid).toBeLessThan(PAD);
        expect(mid).toBeGreaterThan(PAD_BIG);
    });

    it('gap is 0 inside a box, the distance outside it', () => {
        expect(gap(rect(0, 0, 10, 10), 2, 3)).toBe(0);
        expect(gap(rect(0, 0, 10, 10), 8, 0)).toBe(3);
    });
});

describe('which thing the pointer means', () => {
    it('25 px off a tiny thing still takes it; far off takes nothing', () => {
        const ticket = thing(200, 200, 8, 1);
        expect(choose([ticket], 225, 200)).toBe(0);
        expect(choose([ticket], 200, 175)).toBe(0);
        expect(choose([ticket], 260, 200)).toBe(-1);
    });

    it('where two reaches overlap, the nearer thing wins', () => {
        const a = thing(100, 100, 12, 3);
        const b = thing(130, 100, 12, 3);
        expect(choose([a, b], 108, 100)).toBe(0);
        expect(choose([a, b], 122, 100)).toBe(1);
    });

    it('a small thing beats a big one round it (pointer inside both)', () => {
        const door = thing(100, 100, 120, 200);
        const note = thing(110, 110, 18, 8);
        expect(choose([door, note], 112, 112)).toBe(1);
        /* well away from the note, on the door: the door */
        expect(choose([door, note], 60, 30)).toBe(0);
    });

    it('what the pointer is exactly on stays in the running, and hides what is far behind it', () => {
        const front = thing(100, 100, 60, 60, 2);
        const behind = thing(110, 100, 10, 10, 2 + BEHIND + 0.5);
        const onTop = thing(110, 100, 10, 10, 2.05);
        expect(choose([front, behind], 112, 100, { index: 0, distance: 2 })).toBe(0);
        expect(choose([front, onTop], 112, 100, { index: 0, distance: 2 })).toBe(1);
    });

    it('a thing with no reach (hidden, blocked: null) never wins, but a hit on it stands as the engine had it', () => {
        expect(choose([null], 0, 0)).toBe(-1);
        expect(choose([null, thing(300, 300, 10, 10)], 0, 0, { index: 0, distance: 1 })).toBe(0);
    });
});

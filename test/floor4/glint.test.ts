/* Floor 4's glint (kit/glint.ts): what you can click catches the light now and then. Driven here without a renderer:
   the rules of when a thing glints, the hunt for the hidden clues, #calm, the low tier and the quiet moments. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
    BLOOM,
    CALM,
    EVERY_USED,
    type GlintEnv,
    glintQuiet,
    glints,
    HOVER,
    HUNT,
    type Pickable,
} from '../../src/floors/floor4/kit/glint.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

interface World {
    quiet: boolean;
    hint: boolean;
    teacher: boolean;
    calm: boolean;
    low: boolean;
}

function seeded(seed = 7): () => number {
    let a = seed;
    return () => {
        a = (a * 16807) % 2147483647;
        return a / 2147483647;
    };
}

function setup(w: Partial<World> = {}) {
    const world: World = { quiet: false, hint: false, teacher: false, calm: false, low: false, ...w };
    const env: GlintEnv = {
        quiet: () => world.quiet,
        hint: () => world.hint,
        teacher: () => world.teacher,
        calm: () => world.calm,
        low: () => world.low,
    };
    const group = new THREE.Group();
    const mesh = (name: string) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshBasicMaterial());
        m.name = name;
        group.add(m);
        return m;
    };
    const clue = (name: string, hidden: boolean, found = false) => {
        const face = mesh(`${name}_face`);
        const hit = new THREE.Mesh(
            new THREE.BoxGeometry(0.3, 0.2, 0.08),
            new THREE.MeshBasicMaterial({ visible: false }),
        );
        hit.name = `clue_${name}_hit`;
        group.add(hit);
        const c = { found };
        hit.userData.glint = {
            clue: {
                get found() {
                    return c.found;
                },
                face,
            },
            hidden,
            at: { x: 0, y: 1.4, z: -2 },
            normal: { x: 0, y: 0, z: 1 },
            w: 0.3,
            h: 0.2,
        };
        return { hit, c };
    };
    const reacts: string[] = [];
    const pick = (object: Three): Pickable => ({
        object,
        react: () => {
            reacts.push(object.name);
        },
    });
    const card = clue('ratecard', false);
    const notice = clue('notice', true);
    const lamp = mesh('lamp');
    lamp.userData.glintOnce = true;
    const labels = mesh('labels');
    const pickables = [pick(card.hit), pick(notice.hit), pick(lamp), pick(labels)];
    const g = glints({ group, pickables, env, rand: seeded() });
    const run = (seconds: number, step = 1 / 30) => {
        const seen = new Map<string, { max: number; bloomed: boolean; sheens: number; scales: Set<number> }>();
        for (let s = 0; s < seconds; s += step) {
            g.frame(step);
            for (const i of g.state()) {
                const e = seen.get(i.name) ?? { max: 0, bloomed: false, sheens: 0, scales: new Set<number>() };
                e.max = Math.max(e.max, i.level);
                e.bloomed ||= i.blooming;
                e.sheens = Math.max(e.sheens, i.sheens);
                if (i.sprite) e.scales.add(i.scale);
                seen.set(i.name, e);
            }
        }
        return seen;
    };
    const info = (name: string) => g.state().find((i) => i.name === name);
    return { world, g, run, info, pickables, card, notice, reacts };
}

describe('the glint on what you can click', () => {
    it('every ordinary clickable blooms within its first 9 s, each on its own beat', () => {
        const s = setup();
        const seen = s.run(10);
        for (const name of ['clue_ratecard_hit', 'lamp', 'labels']) {
            expect(seen.get(name)?.bloomed, name).toBe(true);
            expect(seen.get(name)?.max, name).toBeGreaterThan(0.8);
        }
        expect(seen.get('clue_notice_hit')?.max, 'the hidden clue is a hunt').toBe(0);
    });

    it(`a hidden clue stays dark until ${HUNT} s in the room`, () => {
        const s = setup();
        const early = s.run(HUNT - 1, 0.1);
        expect(early.get('clue_notice_hit')?.max).toBe(0);
        expect(s.info('clue_notice_hit')?.eligible).toBe(false);
        const later = s.run(12, 1 / 30);
        expect(s.g.armed).toBe(true);
        expect(later.get('clue_notice_hit')?.bloomed).toBe(true);
    });

    it('a hint of the room arms the hidden clue at once', () => {
        const s = setup();
        expect(s.run(5).get('clue_notice_hit')?.max).toBe(0);
        s.world.hint = true;
        const after = s.run(10);
        expect(s.g.time).toBeLessThan(HUNT);
        expect(after.get('clue_notice_hit')?.bloomed).toBe(true);
        /* closing the hint box (a new room is another glint set) does not take it back */
        s.world.hint = false;
        expect(s.g.armed).toBe(true);
    });

    it('teacher mode shows them all from the start, the hidden clue too', () => {
        const s = setup({ teacher: true });
        const seen = s.run(10);
        for (const name of ['clue_ratecard_hit', 'clue_notice_hit', 'lamp', 'labels'])
            expect(seen.get(name)?.bloomed, name).toBe(true);
    });

    it('a found clue and a used one-shot stop; a repeatable thing slows down', () => {
        const s = setup({ teacher: true });
        s.run(1);
        s.notice.c.found = true;
        for (const p of s.pickables) if (p.object.name !== 'clue_notice_hit') p.react();
        expect(s.reacts, 'the room still gets its clicks').toEqual(['clue_ratecard_hit', 'lamp', 'labels']);
        /* one caught mid-bloom fades out over a moment, then stays dark */
        s.run(1);
        const seen = s.run(40);
        expect(seen.get('clue_notice_hit')?.max, 'found').toBe(0);
        expect(seen.get('clue_ratecard_hit')?.max, 'read').toBe(0);
        expect(seen.get('lamp')?.max, 'the lamp slides aside once').toBe(0);
        expect(s.info('labels')?.used).toBe(1);
        /* the labels: the next bloom no sooner than EVERY_USED after the click, and at most 3 in 40 s */
        const s2 = setup();
        s2.pickables[3].react();
        let blooms = 0;
        let first = -1;
        let was = false;
        for (let t = 0; t < 40; t += 1 / 30) {
            s2.g.frame(1 / 30);
            const b = !!s2.info('labels')?.blooming;
            if (b && !was) {
                blooms++;
                if (first < 0) first = t;
            }
            was = b;
        }
        expect(first).toBeGreaterThanOrEqual(EVERY_USED[0] - 0.1);
        expect(blooms).toBeLessThanOrEqual(2);
    });

    it('calm: no bloom, a steady faint glow that does not change size', () => {
        const s = setup({ calm: true });
        const seen = s.run(20);
        for (const name of ['clue_ratecard_hit', 'lamp', 'labels']) {
            const e = seen.get(name);
            expect(e?.bloomed, name).toBe(false);
            expect(e?.max, name).toBeLessThanOrEqual(CALM + 1e-3);
            expect(e?.max, name).toBeGreaterThan(CALM * 0.9);
            expect(e?.sheens, `${name}: no surface pass`).toBe(0);
            expect(e?.scales.size, `${name}: one size`).toBe(1);
        }
    });

    it('the low tier draws the star only, never the surface pass', () => {
        const hi = setup();
        expect(Math.max(...[...hi.run(10).values()].map((e) => e.sheens)), 'the full tier sweeps').toBeGreaterThan(0);
        const s = setup({ low: true, teacher: true });
        const seen = s.run(12);
        for (const [name, e] of seen) {
            expect(e.sheens, name).toBe(0);
            expect(e.bloomed, name).toBe(true);
        }
        s.g.hover(s.pickables[2]);
        s.run(1);
        expect(s.info('lamp')?.level).toBeGreaterThan(HOVER * 0.95);
        expect(s.info('lamp')?.sheens).toBe(0);
        expect(s.g.drawn).toBe(s.g.state().filter((i) => i.sprite).length);
    });

    it('hover brightens and holds; it lifts the surface on the full tier', () => {
        const s = setup();
        s.g.hover(s.pickables[2]);
        s.run(2);
        expect(s.info('lamp')?.hover).toBe(true);
        expect(s.info('lamp')?.level).toBeGreaterThan(HOVER * 0.95);
        expect(s.info('lamp')?.sheens).toBeGreaterThan(0);
        s.g.hover(null);
        s.run(1.5);
        expect(s.info('lamp')?.hover).toBe(false);
    });

    it('nothing glints while it is quiet (an arrival, a film, a close-up, a fright), and it fades out at once', () => {
        const s = setup({ teacher: true });
        s.run(3);
        s.world.quiet = true;
        s.g.hover(s.pickables[0]);
        s.run(0.5);
        const seen = s.run(20);
        for (const [name, e] of seen) expect(e.max, name).toBe(0);
        expect(s.g.drawn).toBe(0);
        s.world.quiet = false;
        s.g.hover(null);
        const back = s.run(10);
        expect(back.get('labels')?.bloomed).toBe(true);
    });

    it('quiet: each moment on its own silences it', () => {
        const calm = { arrival: false, film: false, closeUp: false, sway: 1, walking: 0, fright: false };
        expect(glintQuiet(calm)).toBe(false);
        expect(glintQuiet({ ...calm, arrival: true }), 'cinema: the arrival').toBe(true);
        expect(glintQuiet({ ...calm, film: true }), 'a film (reel)').toBe(true);
        expect(glintQuiet({ ...calm, closeUp: true }), 'a close-up').toBe(true);
        expect(glintQuiet({ ...calm, sway: 0.2 }), 'a camera move or door shot').toBe(true);
        expect(glintQuiet({ ...calm, walking: 1 }), 'walking in').toBe(true);
        expect(glintQuiet({ ...calm, fright: true }), 'a fright').toBe(true);
    });

    it('one bloom lasts about 0.8 s', () => {
        expect(BLOOM).toBeCloseTo(0.8);
        const s = setup();
        let on = 0;
        let started = false;
        for (let t = 0; t < 12; t += 1 / 60) {
            s.g.frame(1 / 60);
            const b = !!s.info('labels')?.blooming;
            if (b) {
                started = true;
                on += 1 / 60;
            } else if (started) break;
        }
        expect(on).toBeGreaterThan(0.7);
        expect(on).toBeLessThan(0.85);
    });

    it('stop takes every sprite and copy out of the room', () => {
        const s = setup({ teacher: true });
        s.run(10);
        s.g.stop();
        expect(s.g.state()).toEqual([]);
        const group = s.pickables[0].object.parent as Three;
        let extra = 0;
        group.traverse((o: Three) => {
            if (o.name.startsWith('glint_') || o.userData.glintCopy) extra++;
        });
        expect(extra).toBe(0);
    });
});

/* abacus.ts  -  room 2's abacus (算盘): the five live rods of the baked room (markers abacus.rod1 … rod5, place 10000 …
   1). Each rod's beads are one mesh under its marker; the marker says where each bead rests along the rod (rest_x, the
   rod's local X towards the beam and the upper deck), where the beam is (beam_x) and the bead spacing (step). A bead
   is the vertices nearest its rest_x; it slides by moving them (each copy of the room gets its own geometry).

   A 2/5 abacus: a digit d is (d mod 5) lower beads pushed up against the beam, plus one upper bead pushed down to it
   when d ≥ 5. show(n) sets the beads at once; to(n) slides them rod by rod with a click each; jam() shakes and slides
   them back; fly() sends the last bead of the units rod off the end of the rod (out of bounds); stray() puts a few
   beads in a random count (the scare). digits() is pure (the tests use it). */
import { gsap } from 'gsap';
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

/* the five digits of n on rods of place 10000 … 1 (n is clamped to 0 … 99999) */
export function digits(n: number): number[] {
    const v = Math.max(0, Math.min(99999, Math.trunc(n)));
    return [10000, 1000, 100, 10, 1].map((p) => Math.floor(v / p) % 10);
}

/* which beads of a rod (0-4 lower, 0 nearest the reader; 5-6 upper, 6 nearest the beam) are pushed to the beam */
export function beadsFor(d: number): boolean[] {
    const lower = d % 5;
    const up = d >= 5;
    return [0, 1, 2, 3, 4].map((b) => b >= 5 - lower).concat([false, up]);
}

interface Rod {
    place: number;
    geo: Three;
    base: Float32Array;
    bead: Uint8Array;
    off: { x: number; y: number; z: number }[];
    lowerShift: number;
    upperShift: number;
    value: number;
}

export interface Abacus {
    readonly value: number;
    /* the digit on each rod now (rod1 … rod5) */
    readonly digits: number[];
    show(n: number): void;
    to(n: number, o?: { perRod?: number; onRod?: (k: number) => void }): Promise<void>;
    jam(): Promise<void>;
    fly(): Promise<void>;
    reset(): void;
    /* the middle of the abacus (world), for the camera and the scare */
    centre: { x: number; y: number; z: number };
}

export function abacus(room: BakedRoom): Abacus | null {
    const rods: Rod[] = [];
    for (const m of room.markers.list('abacus')) {
        let mesh: Three = null;
        (m.object as Three).traverse((o: Three) => {
            if (!mesh && o.isMesh) mesh = o;
        });
        if (!mesh) continue;
        const p = m.props;
        const rest = (Array.isArray(p.rest_x) ? (p.rest_x as number[]) : []).map(Number);
        if (rest.length < 7) continue;
        const step = Number(p.step) || 0.0125;
        const beam = Number(p.beam_x) || 0.067;
        /* own geometry: the copy's is shared with the loaded room */
        mesh.geometry = mesh.geometry.clone();
        mesh.geometry.userData = {};
        const pos = mesh.geometry.attributes.position;
        const base = Float32Array.from(pos.array as ArrayLike<number>);
        const bead = new Uint8Array(pos.count);
        for (let i = 0; i < pos.count; i++) {
            const x = base[i * 3] as number;
            let best = 0;
            for (let b = 1; b < rest.length; b++)
                if (Math.abs(x - (rest[b] as number)) < Math.abs(x - (rest[best] as number))) best = b;
            bead[i] = best;
        }
        rods.push({
            place: Number(p.place) || 1,
            geo: mesh.geometry,
            base,
            bead,
            off: rest.map(() => ({ x: 0, y: 0, z: 0 })),
            /* the top lower bead goes up to a bead's width under the beam; the nearer upper bead down to the beam */
            lowerShift: beam - step - (rest[4] as number),
            upperShift: beam + step - (rest[6] as number),
            value: 0,
        });
    }
    if (!rods.length) return null;
    rods.sort((a, b) => b.place - a.place);

    const apply = (r: Rod) => {
        const a = r.geo.attributes.position.array as Float32Array;
        for (let i = 0; i < r.bead.length; i++) {
            const o = r.off[r.bead[i] as number] as { x: number; y: number; z: number };
            a[i * 3] = (r.base[i * 3] as number) + o.x;
            a[i * 3 + 1] = (r.base[i * 3 + 1] as number) + o.y;
            a[i * 3 + 2] = (r.base[i * 3 + 2] as number) + o.z;
        }
        r.geo.attributes.position.needsUpdate = true;
        r.geo.computeBoundingSphere();
    };
    const target = (r: Rod, d: number) => beadsFor(d).map((on, b) => (on ? (b < 5 ? r.lowerShift : r.upperShift) : 0));

    const set = (r: Rod, d: number) => {
        r.value = d;
        target(r, d).forEach((x, b) => {
            const o = r.off[b] as { x: number; y: number; z: number };
            gsap.killTweensOf(o);
            o.x = x;
            o.y = 0;
            o.z = 0;
        });
        apply(r);
    };
    const slide = (r: Rod, d: number, seconds: number): Promise<void> => {
        r.value = d;
        const xs = target(r, d);
        return Promise.all(
            r.off.map((o, b) =>
                gsap.to(o, {
                    x: xs[b],
                    y: 0,
                    z: 0,
                    duration: seconds,
                    ease: 'power2.out',
                    delay: b < 5 ? (4 - b) * 0.02 : 0,
                    onUpdate: () => apply(r),
                }),
            ),
        ).then(() => undefined);
    };

    /* the middle of the five rods */
    room.group.updateMatrixWorld(true);
    const ms = room.markers.list('abacus');
    const centre = {
        x: ms.reduce((s, m) => s + m.position.x, 0) / ms.length,
        y: ms.reduce((s, m) => s + m.position.y, 0) / ms.length,
        z: ms.reduce((s, m) => s + m.position.z, 0) / ms.length,
    };

    const self: Abacus = {
        get value() {
            return rods.reduce((s, r) => s + r.value * r.place, 0);
        },
        get digits() {
            return rods.map((r) => r.value);
        },
        centre,
        show(n) {
            digits(n).forEach((d, k) => {
                const r = rods[k];
                if (r) set(r, d);
            });
        },
        async to(n, o = {}) {
            const ds = digits(n);
            const per = o.perRod ?? 0.32;
            /* the highest place first, as a clerk enters a sum */
            for (let k = 0; k < rods.length; k++) {
                const r = rods[k] as Rod;
                const d = ds[k] ?? 0;
                if (r.value === d) continue;
                o.onRod?.(k);
                await slide(r, d, per);
            }
        },
        async jam() {
            const rs = rods.filter((r) => r.value > 0);
            await Promise.all(
                rs.map((r) =>
                    gsap
                        .timeline({ onUpdate: () => apply(r) })
                        .to(r.off, { x: '+=0.003', duration: 0.05 })
                        .to(r.off, { x: '-=0.005', duration: 0.05 })
                        .to(r.off, { x: '+=0.004', duration: 0.05 })
                        .to(r.off, { x: '-=0.002', duration: 0.05 }),
                ),
            );
            await new Promise((ok) => setTimeout(ok, 350));
            await Promise.all(rods.map((r) => slide(r, 0, 0.55)));
        },
        async fly() {
            /* the units rod: its top lower bead runs up, through the beam, off the end of the rod and onto the table */
            const r = rods[rods.length - 1] as Rod;
            const o = r.off[4] as { x: number; y: number; z: number };
            gsap.killTweensOf(o);
            await gsap
                .timeline({ onUpdate: () => apply(r) })
                .to(o, { x: r.lowerShift, duration: 0.12, ease: 'power1.in' })
                .to(o, { x: 0.3, y: 0.05, duration: 0.35, ease: 'power1.out' })
                .to(o, { x: 0.42, y: -0.02, duration: 0.3, ease: 'power2.in' })
                .to(o, { x: 0.45, duration: 0.25, ease: 'power2.out' });
        },
        reset() {
            for (const r of rods) set(r, 0);
        },
    };
    self.reset();
    return self;
}

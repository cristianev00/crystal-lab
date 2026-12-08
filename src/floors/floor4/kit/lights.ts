/* lights.ts  -  the station's fluorescent tubes, from a baked room's lamp markers.
   Tubes that are on glow (self-lit; `glow` is the brightness of the tube's brightest channel, so a little above
   the stage's bloom threshold of 1.35 gives a soft halo, not a flare); a lamp that is off in the bake stays dark;
   lamps marked flicker=1 falter gently now and then (a few quick dips, like an old starter). dip() is a power
   falter of the whole station: every tube and the baked light of the room drop and come back once. */
import { gsap } from 'gsap';
import type { BakedLamp, BakedRoom } from '../../../engine/assets/bakedRoom.ts';

export interface StationLights {
    frame(dt: number): void;
    /* the whole station falters once (a wrong answer) */
    dip(): Promise<void>;
    /* the flickering tubes settle for `seconds` (a solved room) */
    calm(seconds: number): void;
    /* one flickering tube stutters now */
    stutter(): void;
    /* one tube at k × its level (0 off … 1 on), until set back (room 5's announcement) */
    set(lamp: BakedLamp, k: number): void;
}

interface Flicker {
    lamp: BakedLamp;
    next: number;
    /* the dips of a stutter now playing: [level, until] */
    seq: [number, number][];
}

export function stationLights(
    room: BakedRoom,
    lamps: BakedLamp[],
    { glow = 1, onFalter }: { glow?: number; onFalter?: (strength: number) => void } = {},
): StationLights {
    const live = lamps.filter((l) => l.on);
    const flickers: Flicker[] = live
        .filter((l) => l.flicker)
        .map((lamp, k) => ({ lamp, next: 3 + k * 2.5 + Math.random() * 4, seq: [] }));
    const power = { k: 1 };
    let t = 0;
    let calmUntil = 0;

    const stutterOf = (f: Flicker) => {
        let at = t;
        const n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
            at += 0.03 + Math.random() * 0.07;
            f.seq.push([0.18 + Math.random() * 0.4, at]);
            at += 0.04 + Math.random() * 0.12;
            f.seq.push([1, at]);
        }
        onFalter?.(0.35);
    };

    /* the GLB's emissive strength is for Blender's renders; scale each tube to `glow` */
    const peak = new Map<BakedLamp, number>(
        live.map((l) => [l, Math.max(0.001, ...((l.material?.color.toArray() as number[] | undefined) ?? [1]))]),
    );
    const factor = new Map<BakedLamp, number>();
    const levelOf = (lamp: BakedLamp, k: number) =>
        lamp.level((glow / (peak.get(lamp) ?? 1)) * k * power.k * (factor.get(lamp) ?? 1));
    for (const l of live) levelOf(l, 1);

    return {
        frame(dt) {
            t += dt;
            for (const f of flickers) {
                while (f.seq.length && (f.seq[0] as [number, number])[1] < t) f.seq.shift();
                let k = f.seq.length ? (f.seq[0] as [number, number])[0] : 1;
                if (!f.seq.length && t > f.next) {
                    f.next = t + 4 + Math.random() * 8;
                    if (t > calmUntil) stutterOf(f);
                }
                k *= 0.97 + Math.sin(t * 37 + f.next) * 0.015 + Math.sin(t * 91) * 0.01; /* a faint shimmer */
                levelOf(f.lamp, k);
            }
        },
        async dip() {
            onFalter?.(1);
            const set = () => {
                room.dim(0.15 + 0.85 * power.k);
                for (const l of live) if (!l.flicker) levelOf(l, 1);
            };
            await gsap
                .timeline({ onUpdate: set, onComplete: set })
                .to(power, { k: 0.2, duration: 0.05 })
                .to(power, { k: 1, duration: 0.07 })
                .to(power, { k: 0.05, duration: 0.06, delay: 0.08 })
                .to(power, { k: 0.75, duration: 0.09 })
                .to(power, { k: 0.3, duration: 0.05 })
                .to(power, { k: 1, duration: 0.35, ease: 'power2.out' });
        },
        calm(seconds) {
            calmUntil = t + seconds;
            for (const f of flickers) f.seq = [];
        },
        stutter() {
            const f = flickers[Math.floor(Math.random() * flickers.length)];
            if (f) stutterOf(f);
        },
        set(lamp, k) {
            factor.set(lamp, k);
            if (!lamp.flicker) levelOf(lamp, 1);
        },
    };
}

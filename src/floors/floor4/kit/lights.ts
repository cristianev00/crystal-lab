/* lights.ts  -  the station's fluorescent tubes, from a baked room's lamp markers.
   Tubes that are on glow (self-lit; `glow` is the brightness of the tube's brightest channel, so a little above
   the stage's bloom threshold of 1.35 gives a soft halo, not a flare); a lamp that is off in the bake stays dark.
   Lamps marked flicker=1 falter now and then the way old tubes on a magnetic ballast do, one of three patterns:
     strike   the tube drops out, the starter clicks and it tries to strike: two or three bright blinks with dark gaps
              (the ends glowing dull orange in between), then it catches, a touch too bright, and settles
     shimmer  a fast unsteady waver (the 100 Hz flicker you see from the corner of your eye), half a second
     drop     one short dip
   Each blink ticks (the starter) and the hum follows the tube. The room's baked light follows the tubes too: a tube
   at half takes a little of the room's light with it, so a flicker is felt on the walls, not only seen on the tube.
   dip() is a power falter of the whole station: every tube and the baked light drop and come back once.
   shade(k) is the room's light for a fright (0 dark … 1 as baked), under the flicker and the dip. */
import { gsap } from 'gsap';
import type { BakedLamp, BakedRoom } from '../../../engine/assets/bakedRoom.ts';

export interface StationLights {
    frame(dt: number): void;
    /* the whole station falters once (a wrong answer) */
    dip(): Promise<void>;
    /* the flickering tubes settle for `seconds` (a solved room) */
    calm(seconds: number): void;
    /* one flickering tube stutters now (any tube that is on, when none flickers) */
    stutter(pattern?: Pattern): void;
    /* one tube at k × its level (0 off … 1 on), until set back (room 5's announcement) */
    set(lamp: BakedLamp, k: number): void;
    /* the room's baked light for a fright: k × as baked (1: back) */
    shade(k: number): void;
    /* every lamp's level now (0 off … ~1 on), for the light beams */
    level(lamp: BakedLamp): number;
    readonly lamps: BakedLamp[];
}

export type Pattern = 'strike' | 'shimmer' | 'drop';

interface Flicker {
    lamp: BakedLamp;
    next: number;
    /* the steps of a stutter now playing: [level, until] */
    seq: [number, number][];
}

export function stationLights(
    room: BakedRoom,
    lamps: BakedLamp[],
    {
        glow = 1,
        onFalter,
        onTick,
    }: { glow?: number; onFalter?: (strength: number) => void; onTick?: (strength: number) => void } = {},
): StationLights {
    const live = lamps.filter((l) => l.on);
    const flickers: Flicker[] = live
        .filter((l) => l.flicker)
        .map((lamp, k) => ({ lamp, next: 3 + k * 2.5 + Math.random() * 4, seq: [] }));
    const power = { k: 1 };
    const fright = { k: 1 };
    let t = 0;
    let calmUntil = 0;
    let dimNow = 1;
    const now = new Map<BakedLamp, number>(live.map((l) => [l, 1]));
    const factor = new Map<BakedLamp, number>();

    const stutterOf = (f: Flicker, pattern?: Pattern) => {
        const kind: Pattern =
            pattern ?? (['strike', 'strike', 'shimmer', 'drop'] as const)[Math.floor(Math.random() * 4)];
        let at = t;
        const step = (level: number, seconds: number) => {
            at += seconds;
            f.seq.push([level, at]);
        };
        if (kind === 'strike') {
            step(0.04, 0.12 + Math.random() * 0.25); /* out: only the ends glow */
            const tries = 2 + Math.floor(Math.random() * 2);
            for (let i = 0; i < tries; i++) {
                step(1.05, 0.03 + Math.random() * 0.03); /* a blink */
                step(0.06, 0.08 + Math.random() * 0.22);
            }
            step(1.18, 0.12); /* it catches, a touch too bright */
            step(1.06, 0.18);
        } else if (kind === 'shimmer') {
            const n = 8 + Math.floor(Math.random() * 6);
            for (let i = 0; i < n; i++) step(0.55 + Math.random() * 0.35, 0.035 + Math.random() * 0.03);
        } else {
            step(0.25 + Math.random() * 0.2, 0.05 + Math.random() * 0.06);
        }
        onFalter?.(kind === 'strike' ? 0.5 : 0.3);
        /* the starter ticks with each blink */
        if (kind === 'strike')
            for (const [level, until] of f.seq)
                if (level > 1) setTimeout(() => onTick?.(0.6), Math.max(0, (until - t - 0.03) * 1000));
    };

    /* the GLB's emissive strength is for Blender's renders; scale each tube to `glow` */
    const peak = new Map<BakedLamp, number>(
        live.map((l) => [l, Math.max(0.001, ...((l.material?.color.toArray() as number[] | undefined) ?? [1]))]),
    );
    const levelOf = (lamp: BakedLamp, k: number) => {
        const v = k * power.k * (factor.get(lamp) ?? 1);
        now.set(lamp, v);
        lamp.level((glow / (peak.get(lamp) ?? 1)) * v);
    };
    for (const l of live) levelOf(l, 1);

    /* the room's baked light follows the tubes: the mean loss of the tubes, half felt; the dip; a fright's shade */
    const roomLight = () => {
        let loss = 0;
        for (const l of live) loss += Math.max(0, 1 - Math.min(1, now.get(l) ?? 1));
        loss /= Math.max(1, live.length);
        const k = (0.15 + 0.85 * power.k) * fright.k * (1 - 0.5 * loss);
        if (Math.abs(k - dimNow) > 0.002) {
            dimNow = k;
            room.dim(k);
        }
    };

    return {
        lamps: live,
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
            roomLight();
        },
        async dip() {
            onFalter?.(1);
            const set = () => {
                for (const l of live) if (!l.flicker) levelOf(l, 1);
                roomLight();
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
        stutter(pattern) {
            const f =
                flickers[Math.floor(Math.random() * flickers.length)] ??
                (live.length
                    ? { lamp: live[Math.floor(Math.random() * live.length)] as BakedLamp, next: 0, seq: [] }
                    : null);
            if (!f) return;
            if (!flickers.includes(f)) {
                /* a steady tube made to stutter once: drive it until its steps are done */
                stutterOf(f, pattern);
                const tick = () => {
                    while (f.seq.length && (f.seq[0] as [number, number])[1] < t) f.seq.shift();
                    levelOf(f.lamp, f.seq.length ? (f.seq[0] as [number, number])[0] : 1);
                    if (f.seq.length) requestAnimationFrame(tick);
                };
                tick();
                return;
            }
            stutterOf(f, pattern);
        },
        set(lamp, k) {
            factor.set(lamp, k);
            if (!lamp.flicker) levelOf(lamp, 1);
        },
        shade(k) {
            fright.k = Math.max(0, k);
            roomLight();
        },
        level: (lamp) => (now.get(lamp) ?? 0) * (lamp.on ? 1 : 0),
    };
}

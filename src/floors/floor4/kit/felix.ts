/* felix.ts  -  Felix, until he has a real model: a dark, slightly see-through figure of a thin schoolboy in a long
   school coat and cap, standing still at the edge of the light. No face, no detail: a shape you are not sure you saw.
   He is made of a few lathed and rounded pieces drawn twice: first only into the depth buffer, then in colour with
   that depth, so where the pieces overlap the figure does not get darker (one even silhouette).

   felix(marker) gives { group, frame, show, hide, shown }: frame(dt) drives his visits. He comes now and then for a
   few seconds and fades; if you turn to look straight at him, he is gone. Never during a close-up. With
   { visits: false } he only comes when asked (show()): the rooms' fright director (kit/dread.ts, kit/apparition.ts)
   decides, so he never comes with the 惊吓 switch off.
   For the bonus room's finale he can also move: turnTo() turns him on the spot with small steps, walkTo() walks him
   (legs swing from the hip, arms against them, the body bobs once a step; the step rate follows the speed, a step
   being about 0.45 m), and holdTicket() raises his right hand with the ticket (felix(marker, { ticket }) prints it). */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Marker } from '../../../engine/assets/markers.ts';
import type { Trip } from '../data.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface Felix {
    group: Three;
    /* how visible he is now, 0..1 */
    readonly shown: number;
    show(hold?: number): Promise<void>;
    hide(fast?: boolean): void;
    /* there at once at `v` (0 … 1), and he stays even when looked at, until pop(0) or hide(): the scares' cuts */
    pop(v: number): void;
    /* 0: the dark shape he always is … 1: pale, for where the dark is too deep for a shadow to show */
    pale(k: number): void;
    /* drive his visits: `away` is false while the student looks his way, `quiet` while he must not come */
    frame(dt: number, look: { away: boolean; quiet: boolean }): void;
    /* turn on the spot to face `yaw` (radians, 0 = +z) */
    turnTo(yaw: number, seconds?: number): Promise<void>;
    /* walk to (x, z) on the floor at `speed` m/s, facing the way he goes */
    walkTo(x: number, z: number, speed?: number): Promise<void>;
    /* raise (or lower) his right hand with the ticket in it */
    holdTicket(up: boolean, seconds?: number): Promise<void>;
    /* the end of any move: stop where he is, arms and legs at rest */
    still(): void;
}

const lathe = (points: [number, number][], segments = 20) =>
    new THREE.LatheGeometry(
        points.map(([r, y]) => new THREE.Vector2(r, y)),
        segments,
    );

/* His pieces, each merged into one geometry around its own pivot, so he can walk: the body (coat, neck, head, cap),
   each leg with its shoe (pivot at the hip) and each arm with its hand (pivot at the shoulder). `at` says where
   each pivot sits in the figure. Facing +z; his right side is −x. */
interface Piece {
    geo: Three;
    at: [number, number, number];
}
function bodyParts(height: number): { body: Piece; legs: [Piece, Piece]; arms: [Piece, Piece] } {
    const k = height / 1.45;
    const merged = (geos: Three[]) => {
        const out = mergeGeometries(
            geos.map((g) => {
                const n = g.index ? g.toNonIndexed() : g;
                n.deleteAttribute('uv');
                return n;
            }),
            false,
        );
        for (const g of geos) g.dispose();
        out.scale(k, k, k);
        return out;
    };
    /* the coat: narrow shoulders, buttoned to the neck, a little flare to just below the knee */
    const coat = lathe([
        [0.0, 0.5],
        [0.205, 0.5],
        [0.19, 0.66],
        [0.168, 0.86],
        [0.163, 1.0],
        [0.178, 1.12],
        [0.165, 1.17],
        [0.1, 1.205],
        [0.052, 1.22],
        [0.0, 1.22],
    ]);
    coat.scale(1, 1, 0.62);
    /* neck, head, school cap with a short peak */
    const neck = new THREE.CylinderGeometry(0.042, 0.048, 0.08, 10);
    neck.translate(0, 1.25, 0);
    const head = new THREE.SphereGeometry(0.095, 16, 12);
    head.scale(0.92, 1.12, 0.98);
    head.translate(0, 1.345, 0.005);
    const cap = new THREE.CylinderGeometry(0.1, 0.098, 0.06, 16);
    cap.translate(0, 1.43, 0);
    const peak = new THREE.CylinderGeometry(0.075, 0.075, 0.008, 16, 1, false, -Math.PI / 2, Math.PI);
    peak.scale(1, 1, 0.75);
    peak.translate(0, 1.405, 0.06);
    const body: Piece = { geo: merged([coat, neck, head, cap, peak]), at: [0, 0, 0] };
    /* legs and shoes, from the hip (y 0.52) down */
    const HIP = 0.52;
    const leg = (side: number): Piece => {
        const l = new THREE.CylinderGeometry(0.048, 0.05, 0.52, 10);
        l.translate(0, 0.26 - HIP, 0);
        const shoe = new THREE.CapsuleGeometry(0.045, 0.09, 4, 8);
        shoe.rotateX(Math.PI / 2);
        shoe.scale(1, 0.55, 1);
        shoe.translate(side * 0.002, 0.03 - HIP, 0.035);
        return { geo: merged([l, shoe]), at: [side * 0.072 * k, HIP * k, 0] };
    };
    /* arms hanging close from the shoulder (y 1.15), sleeves a little wide at the cuff, hands in shadow */
    const SHOULDER = 1.15;
    const arm = (side: number): Piece => {
        const a = new THREE.CylinderGeometry(0.046, 0.054, 0.56, 10);
        a.translate(0, -0.28, 0);
        a.rotateZ(side * 0.07);
        const hand = new THREE.SphereGeometry(0.036, 10, 8);
        hand.scale(0.8, 1.2, 0.8);
        hand.translate(side * 0.024, 0.565 - SHOULDER, 0.01);
        return { geo: merged([a, hand]), at: [side * 0.186 * k, SHOULDER * k, 0] };
    };
    return { body, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)] };
}

/* the ticket he holds: pale card, a red band, where he is going (郑州 → 巩义南, the pinyin under it); bright enough
   to catch the light */
function ticketMesh(trip: Trip | null): Three {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.fillStyle = '#f3ecd6';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#b0372c';
    g.fillRect(0, 0, 256, 26);
    g.fillStyle = '#f3ecd6';
    const CJK = '"PingFang SC","Microsoft YaHei",sans-serif';
    g.font = `700 18px ${CJK}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('末班车  LAST TRAIN', 128, 14, 240);
    g.fillStyle = '#26221c';
    if (trip) {
        g.font = `700 34px ${CJK}`;
        g.fillText(`${trip.from.zh} → ${trip.to.zh}`, 128, 56, 236);
        g.font = '700 20px ui-monospace,Menlo,Consolas,monospace';
        g.fillText(trip.to.pinyin, 128, 88, 236);
    }
    g.font = '400 14px ui-monospace,Menlo,Consolas,monospace';
    g.fillText('23:59 → 00:00', 128, 112, 236);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.3, 0.15),
        new THREE.MeshBasicMaterial({
            map: t,
            color: new THREE.Color(1.25, 1.22, 1.15),
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
        }),
    );
    m.renderOrder = 23;
    return m;
}

/* a soft dark patch on the floor where he stands */
function floorShadow(): Three {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(0,0,0,0.85)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.35)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const m = new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c),
        transparent: true,
        depthWrite: false,
        opacity: 0,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.5), m);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.004;
    return plane;
}

export function felix(
    marker: Marker | null,
    {
        opacity = 0.84,
        ticket: trip = null,
        visits = true,
    }: { opacity?: number; ticket?: Trip | null; visits?: boolean } = {},
): Felix {
    const group = new THREE.Group();
    group.name = 'felix';
    const height = Number(marker?.props.height) || 1.45;
    const depth = new THREE.MeshBasicMaterial({ colorWrite: false });
    const tint = new THREE.MeshBasicMaterial({
        color: '#050607',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthFunc: THREE.LessEqualDepth,
    });
    /* the rig: the whole figure bobs; the legs and arms swing from their pivots */
    const rig = new THREE.Group();
    group.add(rig);
    const pivot = (piece: Piece, parent: Three) => {
        const g = new THREE.Group();
        g.position.set(...piece.at);
        const pre = new THREE.Mesh(piece.geo, depth);
        pre.renderOrder = 20;
        const body = new THREE.Mesh(piece.geo, tint);
        body.renderOrder = 21;
        g.add(pre, body);
        parent.add(g);
        return g;
    };
    const parts = bodyParts(height);
    pivot(parts.body, rig);
    const legs = parts.legs.map((l) => pivot(l, rig));
    const arms = parts.arms.map((a) => pivot(a, rig));
    /* the ticket, in his left hand (arms[1]: his left is +x), so it shows on the near side as he walks left along
       the platform; hidden until he holds it up. Printed on both sides. */
    const ticket = ticketMesh(trip);
    const k = height / 1.45;
    const RAISE = -1.45; /* the arm's swing forward when he holds the ticket up */
    ticket.position.set(0, -0.66 * k, 0.04 * k);
    ticket.rotation.x = -RAISE; /* square to the way he faces while the arm is raised */
    ticket.visible = false;
    (arms[1] as Three).add(ticket);
    const shadow = floorShadow();
    group.add(shadow);
    if (marker) {
        group.position.set(marker.position.x, marker.position.y, marker.position.z);
        const look = Array.isArray(marker.props.look_at) ? (marker.props.look_at as number[]) : null;
        if (look) group.rotation.y = Math.atan2(look[0] - marker.position.x, look[2] - marker.position.z);
        else group.quaternion.set(marker.quaternion.x, marker.quaternion.y, marker.quaternion.z, marker.quaternion.w);
    }
    const PALE = new THREE.Color('#5d676d');
    let vis = 0;
    const apply = () => {
        tint.opacity = vis * opacity;
        shadow.material.opacity = vis * 0.55;
        group.visible = vis > 0.002;
    };
    apply();
    const state = { v: 0 };
    const to = (v: number, duration: number) =>
        gsap.to(state, {
            v,
            duration,
            ease: 'sine.inOut',
            overwrite: true,
            onUpdate: () => {
                vis = state.v;
                apply();
            },
        });

    let next = 16 + Math.random() * 10; /* the first visit: some seconds after you come in */
    let holdUntil = -1;
    let t = 0;
    let sway = Math.random() * 10;

    /* the walk: a phase that turns once a step pair, driven by distance walked (so the feet never slide) */
    const STEP = 0.45;
    const gait = {
        speed: 1,
        phase: 0,
        amp: 0,
        last: null as null | { x: number; z: number },
        pose() {
            const s = Math.sin(gait.phase);
            const a = gait.amp;
            (legs[0] as Three).rotation.x = s * 0.42 * a;
            (legs[1] as Three).rotation.x = -s * 0.42 * a;
            /* the arms swing against the legs; the right one stays up while it holds the ticket */
            /* the arms swing against the legs; the left one stays out while it holds the ticket */
            (arms[0] as Three).rotation.x = -s * 0.28 * a;
            if (!ticket.visible) (arms[1] as Three).rotation.x = s * 0.28 * a;
            rig.position.y = (Math.abs(Math.cos(gait.phase)) - 0.6) * 0.035 * a;
            rig.rotation.x = 0.05 * a; /* a small lean into the walk */
        },
        step() {
            const p = group.position;
            if (gait.last) {
                const moved = Math.hypot(p.x - gait.last.x, p.z - gait.last.z);
                gait.phase += (moved / STEP) * Math.PI;
            }
            gait.last = { x: p.x, z: p.z };
            gait.amp = Math.min(1, gait.amp + 0.12);
            gait.pose();
        },
        /* a turn on the spot: a couple of small steps */
        to(amp: number, seconds: number) {
            const st = { p: gait.phase };
            gsap.to(st, {
                p: gait.phase + Math.PI * 2 * Math.max(0.5, seconds / 0.6),
                duration: seconds,
                ease: 'none',
                onUpdate: () => {
                    gait.phase = st.p;
                    gait.amp = amp;
                    gait.pose();
                },
                onComplete: () => gait.settle(),
            });
        },
        /* back to standing: legs together, arms down */
        settle(seconds = 0.3) {
            gait.last = null;
            const st = { a: gait.amp };
            gsap.to(st, {
                a: 0,
                duration: seconds,
                onUpdate: () => {
                    gait.amp = st.a;
                    gait.pose();
                },
            });
            if (seconds === 0) {
                gait.amp = 0;
                gait.pose();
            }
        },
    };

    const self: Felix = {
        group,
        get shown() {
            return vis;
        },
        async show(hold = 5) {
            holdUntil = t + 1.6 + hold;
            await to(1, 1.6);
        },
        hide(fast = false) {
            if (holdUntil < 0 && state.v === 0) return;
            holdUntil = -1;
            to(0, fast ? 0.35 : 1.8);
        },
        pop(v) {
            holdUntil = -1;
            gsap.killTweensOf(state);
            state.v = v;
            vis = v;
            apply();
        },
        pale(k) {
            tint.color.set('#050607').lerp(PALE, Math.max(0, Math.min(1, k)));
        },
        turnTo(yaw, seconds = 0.6) {
            /* the short way round, with two small steps */
            let d = yaw - group.rotation.y;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            const target = group.rotation.y + d;
            gsap.killTweensOf(group.rotation);
            gait.to(Math.min(1, Math.abs(d) / 1.5) * 0.5, seconds);
            return new Promise<void>((done) => {
                gsap.to(group.rotation, { y: target, duration: seconds, ease: 'sine.inOut', onComplete: () => done() });
            });
        },
        async walkTo(x, z, speed = 1.0) {
            const dx = x - group.position.x;
            const dz = z - group.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.01) return;
            const yaw = Math.atan2(dx, dz);
            let d = yaw - group.rotation.y;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            if (Math.abs(d) > 0.3) await self.turnTo(yaw, Math.min(0.7, 0.25 + Math.abs(d) * 0.2));
            gait.speed = speed;
            const seconds = dist / speed;
            /* carrying the ticket: the arm down by his side, the card upright and turned out to his left, so it shows
               beside him as he walks away along the platform */
            if (ticket.visible) {
                gsap.to((arms[1] as Three).rotation, { x: -0.3, z: -0.15, duration: 0.4, ease: 'sine.inOut' });
                gsap.to(ticket.rotation, { x: 0.3, y: Math.PI / 2, duration: 0.4 });
                gsap.to(ticket.position, { x: 0.07 * k, z: 0.1 * k, duration: 0.4 });
            }
            gsap.killTweensOf(group.position);
            await new Promise<void>((done) => {
                gsap.to(group.position, {
                    x,
                    z,
                    duration: seconds,
                    ease: 'none',
                    onUpdate: () => gait.step(),
                    onComplete: () => done(),
                });
            });
            gait.settle();
        },
        async holdTicket(up, seconds = 0.6) {
            const arm = arms[1] as Three;
            gsap.killTweensOf(arm.rotation);
            gsap.killTweensOf(ticket.material);
            if (up) {
                ticket.visible = true;
                ticket.rotation.set(-RAISE, 0, 0);
                ticket.position.set(0, -0.66 * k, 0.04 * k);
            }
            await Promise.all([
                gsap.to(arm.rotation, { x: up ? RAISE : 0, z: up ? -0.4 : 0, duration: seconds, ease: 'sine.inOut' }),
                gsap.to(ticket.material, {
                    opacity: up ? 1 : 0,
                    duration: seconds * 0.7,
                    delay: up ? 0 : seconds * 0.3,
                }),
            ]);
            if (!up) ticket.visible = false;
        },
        still() {
            gsap.killTweensOf(group.position);
            gsap.killTweensOf(group.rotation);
            gait.settle(0);
        },
        frame(dt, look) {
            t += dt;
            sway += dt;
            /* he stands very still; only a slow breath of a lean */
            group.rotation.z = Math.sin(sway * 0.4) * 0.006;
            if (holdUntil > 0 && !look.away) {
                self.hide(true); /* you looked at him: gone */
                next = t + 30 + Math.random() * 25;
                return;
            }
            if (holdUntil > 0 && t > holdUntil) {
                self.hide();
                next = t + 35 + Math.random() * 30;
            }
            if (visits && holdUntil < 0 && vis === 0 && t > next) {
                if (look.quiet) next = t + 4;
                else self.show(3.5 + Math.random() * 3);
            }
        },
    };
    return self;
}

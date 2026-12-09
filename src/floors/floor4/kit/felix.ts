/* felix.ts  -  Felix, the boy who never got home: what he does in every room. He comes now and then for a few seconds
   and fades; if you turn to look straight at him, he is gone. Never during a close-up. With { visits: false } he only
   comes when asked (show()): the rooms' fright director (kit/dread.ts, kit/apparition.ts) decides, so he never comes
   with the 惊吓 switch off.

   His body is the rigged model (kit/felixModel.ts: art/felix.glb, moved in code, since it has no clips): he breathes
   and sways a little, his head drifts and, while he is shown, slowly turns after the student's eye (eye()); a
   scare's cut (pop()) leaves him dead still, head dropped and tilted, his eyes locked on you. On the low tier (weak
   PCs), or when the model did not load, he is the old code-made figure: a dark, slightly see-through schoolboy in a
   long coat and cap, made of a few lathed pieces. Both read the same pose, so everything below works with either.

   felix(marker) gives { group, frame, show, hide, shown }: frame(dt) drives his visits. For the bonus room's finale he
   can also move: turnTo() turns him on the spot with small steps, walkTo() walks him (legs from the hip, arms against
   them, the body bobs once a step; the step rate follows the speed, a step being about 0.45 m), and holdTicket() raises
   his left hand with the ticket (felix(marker, { ticket }) prints it on the pale-green 1930s card of art/ticket-1936). */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Marker } from '../../../engine/assets/markers.ts';
import type { Trip } from '../data.ts';
import { picture } from './art.ts';
import { modelBody, type PoseState } from './felixModel.ts';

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
    /* 0: as he always is … 1: washed pale, for where the dark is too deep for him to show */
    pale(k: number): void;
    /* drive his visits: `away` is false while the student looks his way, `quiet` while he must not come */
    frame(dt: number, look: { away: boolean; quiet: boolean }): void;
    /* turn on the spot to face `yaw` (radians, 0 = +z) */
    turnTo(yaw: number, seconds?: number): Promise<void>;
    /* walk to (x, z) on the floor at `speed` m/s, facing the way he goes */
    walkTo(x: number, z: number, speed?: number): Promise<void>;
    /* raise (or lower) his left hand with the ticket in it */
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

/* the ticket he holds: the pale-green 1930s card (art/ticket-1936, cut out of its background) with where he is going
   printed on it in dark green ink (郑州 → 巩县, the pinyin and the year under it: GONGXIAN · 1936): the ink is
   multiplied into the card so the paper's grain and stains show through, and worn (specks of it gone, a little more
   along the fold and the edges, the same wear every time). Without the picture, a pale card with a green band. */
export function printTicket(trip: Trip | null, w = 512): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = w / 2;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const card = picture('ticket-1936');
    const s = w / 256;
    if (card) g.drawImage(card, 0, 0, w, w / 2);
    else {
        g.fillStyle = '#dfe6c8';
        g.fillRect(0, 0, w, w / 2);
        g.fillStyle = '#3d6b45';
        g.fillRect(0, 0, w, 26 * s);
    }
    /* the print, on its own layer: the ink, then the wear */
    const ink = document.createElement('canvas');
    ink.width = c.width;
    ink.height = c.height;
    const p = ink.getContext('2d') as CanvasRenderingContext2D;
    p.scale(s, s);
    const CJK = '"PingFang SC","Microsoft YaHei",sans-serif';
    const SERIF = '"Songti SC","SimSun","Noto Serif CJK SC",serif';
    p.textAlign = 'center';
    p.textBaseline = 'middle';
    p.fillStyle = card ? '#1d3a24' : '#f0f2e6';
    p.font = `700 ${card ? 13 : 16}px ${CJK}`;
    p.fillText('末班车  LAST TRAIN', 128, card ? 24 : 14, 190);
    p.fillStyle = '#1d3a24';
    if (trip) {
        p.font = `900 31px ${SERIF}`;
        p.fillText(`${trip.from.zh} → ${trip.to.zh}`, 128, 56, 196);
        p.font = '700 16px ui-monospace,Menlo,Consolas,monospace';
        p.fillText(trip.year ? `${trip.to.pinyin} · ${trip.year}` : trip.to.pinyin, 128, 84, 196);
    }
    p.font = '400 12px ui-monospace,Menlo,Consolas,monospace';
    p.fillText('23:59 → 00:00', 128, 104, 190);
    if (card) {
        /* the wear: a fixed scatter of specks taken out of the ink, denser near the fold (x 128) and the edges */
        p.setTransform(1, 0, 0, 1, 0, 0);
        p.globalCompositeOperation = 'destination-out';
        let seed = 1936;
        const rnd = () => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };
        for (let i = 0; i < 900; i++) {
            const x = rnd() * w;
            const y = rnd() * (w / 2);
            const fold = Math.max(0, 1 - Math.abs(x - w / 2) / (14 * s));
            const edge = Math.max(0, 1 - Math.min(y, w / 2 - y) / (18 * s));
            if (rnd() > 0.35 + 0.65 * Math.max(fold, edge)) continue;
            p.globalAlpha = 0.35 + rnd() * 0.6;
            p.beginPath();
            p.arc(x, y, (0.4 + rnd() * 1.3) * s, 0, Math.PI * 2);
            p.fill();
        }
        p.globalAlpha = 1;
        p.globalCompositeOperation = 'source-over';
        /* printed into the paper: multiplied, a touch soft */
        g.globalCompositeOperation = 'multiply';
        g.globalAlpha = 0.92;
        g.drawImage(ink, 0, 0);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
    } else g.drawImage(ink, 0, 0);
    /* the card's own cut-out edge stays (multiply keeps its alpha) */
    return c;
}

function ticketMesh(trip: Trip | null): Three {
    const t = new THREE.CanvasTexture(printTicket(trip));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.22, 0.11),
        new THREE.MeshBasicMaterial({
            map: t,
            color: new THREE.Color(1.15, 1.12, 1.08),
            transparent: true,
            alphaTest: 0.2,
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

/* The old code-made figure, kept for the low tier (weak lab PCs) and for a model that did not load: the pieces on
   their pivots, drawn depth first and then in one even dark colour. It reads the same pose as the model. */
interface Body {
    root: Three;
    opacity(v: number): void;
    pale(k: number): void;
    pose(p: PoseState, dt: number, t: number): void;
    /* the ticket: where it goes and how it turns (the body places it each pose) */
    holdTicket(ticket: Three): void;
    reroll(): void;
}

const RAISE = -1.45; /* the silhouette's arm swing forward when he holds the ticket up */

function silhouette(height: number): Body {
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
    rig.name = 'felix-silhouette';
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
    const k = height / 1.45;
    const PALE = new THREE.Color('#5d676d');
    let ticket: Three = null;
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    return {
        root: rig,
        opacity(v) {
            tint.opacity = v;
        },
        pale(kk) {
            tint.color.set('#050607').lerp(PALE, Math.max(0, Math.min(1, kk)));
        },
        reroll() {},
        holdTicket(t) {
            /* in his left hand (arms[1]: his left is +x), so it shows on the near side as he walks left along the
               platform */
            ticket = t;
            (arms[1] as Three).add(t);
        },
        pose(p) {
            const s = Math.sin(p.phase);
            const a = p.amp;
            (legs[0] as Three).rotation.x = s * 0.42 * a;
            (legs[1] as Three).rotation.x = -s * 0.42 * a;
            /* the arms swing against the legs; the left one stays out while it holds the ticket */
            (arms[0] as Three).rotation.x = -s * 0.28 * a;
            const held = Math.max(p.raise, p.carry);
            const up = p.raise * (1 - p.carry);
            const left = arms[1] as Three;
            left.rotation.x = lerp(s * 0.28 * a, RAISE * up - 0.3 * p.carry, held);
            left.rotation.z = -0.4 * up - 0.15 * p.carry;
            rig.position.y = (Math.abs(Math.cos(p.phase)) - 0.6) * 0.035 * a;
            rig.rotation.x = 0.05 * a; /* a small lean into the walk */
            if (ticket) {
                /* raised: square to the way he faces; carried: upright, turned out to his left */
                ticket.position.set(lerp(0, 0.07 * k, p.carry), -0.66 * k, lerp(0.04 * k, 0.1 * k, p.carry));
                ticket.rotation.set(lerp(-RAISE, 0.3, p.carry), (Math.PI / 2) * p.carry, 0);
            }
        },
    };
}

/* the rigged model (kit/felixModel.ts), with the ticket following his left hand */
function modelled(height: number): Body | null {
    const m = modelBody(height);
    if (!m) return null;
    let ticket: Three = null;
    const at = new THREE.Vector3();
    const wrap = new THREE.Group();
    wrap.name = 'felix-body';
    wrap.add(m.root);
    return {
        root: wrap,
        opacity: (v) => m.opacity(v),
        pale: (k) => m.pale(k),
        reroll: () => m.reroll(),
        holdTicket(t) {
            ticket = t;
            wrap.add(t);
        },
        pose(p, dt, t) {
            m.pose(p, dt, t);
            if (!ticket?.visible) return;
            m.hand(at);
            /* raised: held up between finger and thumb, facing ahead and tipped back a little; carried: upright at his
               side, turned out to his left */
            const c = p.carry;
            ticket.position.set(at.x + 0.02 - 0.04 * c, at.y + 0.055 - 0.06 * c, at.z + 0.05 - 0.01 * c);
            ticket.rotation.set(-0.12 * (1 - c), (Math.PI / 2) * c, 0.08 * (1 - c));
        },
    };
}

export function felix(
    marker: Marker | null,
    {
        opacity = 0.84,
        ticket: trip = null,
        visits = true,
        low = false,
        eye = null,
    }: {
        opacity?: number;
        ticket?: Trip | null;
        visits?: boolean;
        /* the low tier (weak PCs): the old code-made figure instead of the rigged model */
        low?: boolean;
        /* where the student's eye is (the camera), for his gaze */
        eye?: (() => { x: number; y: number; z: number } | null) | null;
    } = {},
): Felix {
    const group = new THREE.Group();
    group.name = 'felix';
    const fromMarker = Number(marker?.props.height);
    const real = low ? null : modelled(fromMarker || 1.4);
    const body: Body = real ?? silhouette(fromMarker || 1.45);
    /* the model is drawn as it was painted, a little see-through; the silhouette as the dark shape it always was */
    const peak = real ? Math.min(1, opacity + 0.12) : opacity;
    group.add(body.root);
    group.userData.felixModel = !!real;
    /* the ticket, hidden until he holds it; printed on both sides */
    const ticket = ticketMesh(trip);
    ticket.visible = false;
    body.holdTicket(ticket);
    const shadow = floorShadow();
    group.add(shadow);
    if (marker) {
        group.position.set(marker.position.x, marker.position.y, marker.position.z);
        const look = Array.isArray(marker.props.look_at) ? (marker.props.look_at as number[]) : null;
        if (look) group.rotation.y = Math.atan2(look[0] - marker.position.x, look[2] - marker.position.z);
        else group.quaternion.set(marker.quaternion.x, marker.quaternion.y, marker.quaternion.z, marker.quaternion.w);
    }
    let vis = 0;
    const apply = () => {
        body.opacity(vis * peak);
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

    /* the pose both bodies read; the body moves to it once a render while he is shown */
    const pose: PoseState = { phase: 0, amp: 0, raise: 0, carry: 0, stare: 0, gaze: null, gazeRate: 0.5 };
    /* his gaze: 'follow' (his head slowly turns after the student's eye), 'lock' (on the eye at once: the scares),
       or ahead */
    let gazeMode: 'follow' | 'lock' | 'ahead' = 'follow';
    const eyeAt = { x: 0, y: 0, z: 0 };
    const tick = { last: -1, clock: Math.random() * 20 };
    const updateWorld = group.updateMatrixWorld.bind(group);
    group.updateMatrixWorld = (force?: boolean) => {
        if (group.visible) {
            const now = performance.now() / 1000;
            const dt = tick.last < 0 ? 0 : Math.min(0.1, Math.max(0, now - tick.last));
            tick.last = now;
            tick.clock += dt;
            const e = gazeMode !== 'ahead' && pose.amp < 0.3 ? eye?.() : null;
            if (e) {
                eyeAt.x = e.x;
                eyeAt.y = e.y;
                eyeAt.z = e.z;
                pose.gaze = eyeAt;
                pose.gazeRate = gazeMode === 'lock' ? 40 : 0.45;
            } else {
                pose.gaze = null;
                pose.gazeRate = pose.amp > 0.3 ? 3 : 0.8;
            }
            /* he stands very still; only a slow breath of a lean */
            group.rotation.z = Math.sin(tick.clock * 0.4) * 0.006 * (1 - pose.stare);
            body.pose(pose, dt, tick.clock);
        } else tick.last = -1;
        updateWorld(force);
    };

    /* the walk: a phase that turns once a step pair, driven by distance walked (so the feet never slide) */
    const STEP = 0.45;
    const gait = {
        last: null as null | { x: number; z: number },
        step() {
            const p = group.position;
            if (gait.last) {
                const moved = Math.hypot(p.x - gait.last.x, p.z - gait.last.z);
                pose.phase += (moved / STEP) * Math.PI;
            }
            gait.last = { x: p.x, z: p.z };
            pose.amp = Math.min(1, pose.amp + 0.12);
        },
        /* a turn on the spot: a couple of small steps */
        to(amp: number, seconds: number) {
            const st = { p: pose.phase };
            gsap.to(st, {
                p: pose.phase + Math.PI * 2 * Math.max(0.5, seconds / 0.6),
                duration: seconds,
                ease: 'none',
                onUpdate: () => {
                    pose.phase = st.p;
                    pose.amp = amp;
                },
                onComplete: () => gait.settle(),
            });
        },
        /* back to standing: legs together, arms down */
        settle(seconds = 0.3) {
            gait.last = null;
            if (seconds === 0) {
                gsap.killTweensOf(pose, 'amp');
                pose.amp = 0;
                return;
            }
            gsap.to(pose, { amp: 0, duration: seconds, overwrite: 'auto' });
        },
    };
    /* the scares' stillness (pop) or alive (show) */
    const still = (v: number) => {
        gsap.killTweensOf(pose, 'stare');
        pose.stare = v;
    };

    const self: Felix = {
        group,
        get shown() {
            return vis;
        },
        async show(hold = 5) {
            holdUntil = t + 1.6 + hold;
            still(0);
            gazeMode = 'follow';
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
            /* a scare's cut: dead still, his head on the eye; a new tilt for each cut */
            if (v > 0 && vis === 0) body.reroll();
            if (v > 0) {
                still(1);
                gazeMode = 'lock';
            }
            state.v = v;
            vis = v;
            apply();
        },
        pale(kk) {
            body.pale(kk);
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
            gazeMode = 'ahead';
            if (Math.abs(d) > 0.3) await self.turnTo(yaw, Math.min(0.7, 0.25 + Math.abs(d) * 0.2));
            const seconds = dist / speed;
            /* carrying the ticket: the arm down by his side, the card upright and turned out to his left, so it shows
               beside him as he walks away along the platform */
            if (ticket.visible) gsap.to(pose, { carry: 1, duration: 0.4, ease: 'sine.inOut' });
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
            gsap.killTweensOf(pose, 'raise,carry');
            gsap.killTweensOf(ticket.material);
            if (up) {
                ticket.visible = true;
                pose.carry = 0;
            }
            await Promise.all([
                gsap.to(pose, { raise: up ? 1 : 0, duration: seconds, ease: 'sine.inOut' }),
                gsap.to(ticket.material, {
                    opacity: up ? 1 : 0,
                    duration: seconds * 0.7,
                    delay: up ? 0 : seconds * 0.3,
                }),
            ]);
            if (!up) {
                ticket.visible = false;
                pose.carry = 0;
            }
        },
        still() {
            gsap.killTweensOf(group.position);
            gsap.killTweensOf(group.rotation);
            gait.settle(0);
        },
        frame(dt, look) {
            t += dt;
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

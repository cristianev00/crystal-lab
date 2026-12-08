/* felix.ts  -  Felix, until he has a real model: a dark, slightly see-through figure of a thin schoolboy in a long
   school coat and cap, standing still at the edge of the light. No face, no detail: a shape you are not sure you saw.
   He is made of a few lathed and rounded pieces drawn twice: first only into the depth buffer, then in colour with
   that depth, so where the pieces overlap the figure does not get darker (one even silhouette).

   felix(marker) gives { group, frame, show, hide, shown }: frame(dt) drives his visits. He comes now and then for a
   few seconds and fades; if you turn to look straight at him, he is gone. Never during a close-up. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type { Marker } from '../../../engine/assets/markers.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface Felix {
    group: Three;
    /* how visible he is now, 0..1 */
    readonly shown: number;
    show(hold?: number): Promise<void>;
    hide(fast?: boolean): void;
    /* drive his visits: `away` is false while the student looks his way, `quiet` while he must not come */
    frame(dt: number, look: { away: boolean; quiet: boolean }): void;
}

const lathe = (points: [number, number][], segments = 20) =>
    new THREE.LatheGeometry(
        points.map(([r, y]) => new THREE.Vector2(r, y)),
        segments,
    );

function bodyParts(height: number): Three[] {
    const k = height / 1.45;
    const parts: Three[] = [];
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
    parts.push(coat);
    /* legs and shoes */
    for (const side of [-1, 1]) {
        const leg = new THREE.CylinderGeometry(0.048, 0.05, 0.52, 10);
        leg.translate(side * 0.072, 0.26, 0);
        parts.push(leg);
        const shoe = new THREE.CapsuleGeometry(0.045, 0.09, 4, 8);
        shoe.rotateX(Math.PI / 2);
        shoe.scale(1, 0.55, 1);
        shoe.translate(side * 0.074, 0.03, 0.035);
        parts.push(shoe);
    }
    /* arms hanging close, sleeves a little wide at the cuff, hands in shadow */
    for (const side of [-1, 1]) {
        const arm = new THREE.CylinderGeometry(0.046, 0.054, 0.56, 10);
        arm.translate(0, -0.28, 0);
        arm.rotateZ(side * 0.07);
        arm.translate(side * 0.186, 1.15, 0);
        parts.push(arm);
        const hand = new THREE.SphereGeometry(0.036, 10, 8);
        hand.scale(0.8, 1.2, 0.8);
        hand.translate(side * 0.21, 0.565, 0.01);
        parts.push(hand);
    }
    /* neck, head, school cap with a short peak */
    const neck = new THREE.CylinderGeometry(0.042, 0.048, 0.08, 10);
    neck.translate(0, 1.25, 0);
    parts.push(neck);
    const head = new THREE.SphereGeometry(0.095, 16, 12);
    head.scale(0.92, 1.12, 0.98);
    head.translate(0, 1.345, 0.005);
    parts.push(head);
    const cap = new THREE.CylinderGeometry(0.1, 0.098, 0.06, 16);
    cap.translate(0, 1.43, 0);
    parts.push(cap);
    const peak = new THREE.CylinderGeometry(0.075, 0.075, 0.008, 16, 1, false, -Math.PI / 2, Math.PI);
    peak.scale(1, 1, 0.75);
    peak.translate(0, 1.405, 0.06);
    parts.push(peak);
    for (const p of parts) p.scale(k, k, k);
    return parts;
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

export function felix(marker: Marker | null, { opacity = 0.84 }: { opacity?: number } = {}): Felix {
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
    for (const geo of bodyParts(height)) {
        const pre = new THREE.Mesh(geo, depth);
        pre.renderOrder = 20;
        const body = new THREE.Mesh(geo, tint);
        body.renderOrder = 21;
        group.add(pre, body);
    }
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
            if (holdUntil < 0 && vis === 0 && t > next) {
                if (look.quiet) next = t + 4;
                else self.show(3.5 + Math.random() * 3);
            }
        },
    };
    return self;
}

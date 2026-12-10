/* walker.ts  -  Felix in rooms 1-3: kit/felix.ts's idle boy (small, seen from behind, a slow breath), who can also
   walk a few steps (room 1: once the lanterns light, he walks a little way in along the path). The walk drives the
   rigged model's own gait (felixModel.ts PoseState: phase, amp), easing in and out; when the model did not load,
   kit/felix.ts's plain figure glides instead. On the low tier he holds his pose and a walk is a glide. */
import { gsap } from 'gsap';
import type { Marker } from '../../../engine/assets/markers.ts';
import { idleFelix } from './felix.ts';
import { modelBody, type PoseState } from './felixModel.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface Walker {
    group: Three;
    readonly model: boolean;
    frame(dt: number, still: boolean): void;
    /* walk to (x, z) on the floor in `seconds`, facing the way he goes */
    walk(to: { x: number; z: number }, seconds: number): Promise<void>;
    /* back where he stood */
    reset(): void;
    /* where he stands now is where he stands (after the scene moved him from the marker) */
    home(): void;
}

export function walker(marker: Marker | null): Walker {
    const idle = idleFelix(marker);
    const group = idle.group;
    const base = { x: group.position.x, z: group.position.z, yaw: group.rotation.y };
    /* the rigged body is the first child idleFelix added (its root) */
    const body = idle.model ? group.children.find((c: Three) => c.name === 'felix-model') : null;
    /* our own pose driver for the model: kit/felix.ts's idle frame cannot walk, so it is only used for the figure */
    const own = body ? ownPose(marker) : null;
    if (own && body) {
        group.remove(body);
        group.add(own.root);
    }
    const walking = { amp: 0, speed: 0 };
    return {
        group,
        model: idle.model,
        frame(dt, still) {
            if (own) own.frame(dt, still, walking);
            else idle.frame(dt, still);
        },
        async walk(to, seconds) {
            const dx = to.x - group.position.x;
            const dz = to.z - group.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.01) return;
            const yaw = Math.atan2(dx, dz);
            gsap.to(group.rotation, { y: yaw, duration: 0.6, ease: 'sine.inOut' });
            /* about 1.6 steps a second, the gait easing in and out */
            walking.speed = (Math.PI * 1.6 * dist) / Math.max(0.5, seconds) / 0.9;
            gsap.to(walking, { amp: 1, duration: 0.5, ease: 'sine.out' });
            gsap.to(walking, { amp: 0, duration: 0.6, delay: Math.max(0, seconds - 0.6), ease: 'sine.in' });
            await gsap.to(group.position, { x: to.x, z: to.z, duration: seconds, ease: 'sine.inOut' });
            walking.amp = 0;
        },
        reset() {
            gsap.killTweensOf(group.position);
            gsap.killTweensOf(group.rotation);
            group.position.x = base.x;
            group.position.z = base.z;
            group.rotation.y = base.yaw;
            walking.amp = 0;
        },
        home() {
            Object.assign(base, { x: group.position.x, z: group.position.z, yaw: group.rotation.y });
        },
    };
}

/* the model with a pose we drive (idle breath + walk) */
function ownPose(marker: Marker | null): {
    root: Three;
    frame(dt: number, still: boolean, w: { amp: number; speed: number }): void;
} | null {
    const height = Number(marker?.props.height) || 1.45;
    const body = modelBody(height);
    if (!body) return null;
    body.opacity(0.9);
    const pose: PoseState = { phase: 0, amp: 0, raise: 0, carry: 0, stare: 0, gaze: null, gazeRate: 0.6 };
    let t = Math.random() * 20;
    let posed = false;
    return {
        root: body.root,
        frame(dt, still, w) {
            if (still && posed && w.amp <= 0) return;
            t += dt;
            pose.amp = w.amp;
            pose.phase += dt * w.speed * w.amp;
            body.pose(pose, posed ? dt : 1, t);
            posed = true;
        },
    };
}

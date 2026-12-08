/* camera.ts  -  the camera moves of the 3D window: looking around (drag, hover, arrow keys), close-ups on a device,
   walking through a door, the door shot of a solved room, stepping into a new room, the jolt of a heavy hit.
   Each is a function of the Stage; the Stage keeps methods of the same names that call these, so rooms that call
   stage.doorShot(...) or stage.focus(...) work as before. Moved from src/three/stage.js without changes. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type { Shot } from '../contract.ts';
import { hit } from './picking.ts';
import type { Stage } from './stage.ts';

export interface Point {
    x: number;
    y: number;
    z: number;
}

/* a doorway in the back wall */
export interface Door {
    x: number;
    z: number;
}

/* Look around with the mouse or trackpad: hovering turns the view a little (about 12°),
   dragging looks further (about 35°) and the view eases back when you let go. No walking. */
export function enableLook(stage: Stage): void {
    const g = stage.gaze;
    const el = stage.container;
    g.on = true;
    el.style.cursor = 'grab';
    let drag: { x: number; y: number; yaw: number; pitch: number; t: number } | null = null;
    let keyLook = false;
    const hover = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        return {
            yaw: -((e.clientX - r.left) / r.width - 0.5) * 0.42,
            pitch: -((e.clientY - r.top) / r.height - 0.5) * 0.18,
        };
    };
    el.addEventListener('pointermove', (e: PointerEvent) => {
        if (!drag) {
            /* a hand cursor over things you can touch */
            const now = performance.now();
            if (now - (stage.lastHover || 0) > 60) {
                stage.lastHover = now;
                el.style.cursor = hit(stage, e) ? 'pointer' : 'grab';
            }
        }
        if (drag) {
            if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) >= 6)
                keyLook = false; /* a real drag takes over from the keys */
            g.toYaw = THREE.MathUtils.clamp(drag.yaw - (e.clientX - drag.x) * 0.004, -0.62, 0.62);
            g.toPitch = THREE.MathUtils.clamp(drag.pitch - (e.clientY - drag.y) * 0.003, -0.3, 0.3);
        } else if (!keyLook) {
            const h = hover(e);
            g.toYaw = h.yaw;
            g.toPitch = h.pitch;
        }
    });
    el.addEventListener('pointerdown', (e: PointerEvent) => {
        drag = { x: e.clientX, y: e.clientY, yaw: g.toYaw, pitch: g.toPitch, t: performance.now() };
        el.setPointerCapture?.(e.pointerId);
        el.style.cursor = 'grabbing';
    });
    const release = (e: PointerEvent) => {
        if (!drag) return;
        const click = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6 && performance.now() - drag.t < 450;
        drag = null;
        if (click) {
            const p = hit(stage, e);
            if (p && !p.busy) {
                p.busy = true;
                Promise.resolve(p.react()).finally(() => {
                    p.busy = false;
                });
            }
        }
        el.style.cursor = 'grab';
        if (keyLook) return; /* the keys turned the view: a click keeps it there */
        const h = hover(e);
        g.toYaw = h.yaw;
        g.toPitch = h.pitch;
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('pointerleave', () => {
        if (!drag && !keyLook) {
            g.toYaw = 0;
            g.toPitch = 0;
        }
    });
    /* Arrow keys look around too, as far as dragging does. They are ignored while the student types code
       (the editor needs the arrows for the cursor) or fills in any other field. */
    window.addEventListener('keydown', (e: KeyboardEvent) => {
        const step = (
            { ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] } as Record<
                string,
                [number, number]
            >
        )[e.key];
        if (!step || e.altKey || e.ctrlKey || e.metaKey) return;
        const t = e.target as Element | null;
        if (
            t?.closest?.(
                'input, textarea, select, [contenteditable=""], [contenteditable="true"], .cm-editor, .CodeMirror',
            )
        )
            return;
        if (!el.isConnected || el.offsetParent === null) return;
        e.preventDefault();
        keyLook = true;
        g.toYaw = THREE.MathUtils.clamp(g.toYaw + step[0], -0.62, 0.62);
        g.toPitch = THREE.MathUtils.clamp(g.toPitch + step[1], -0.3, 0.3);
    });
    /* a quiet hint the first time */
    const hint = document.createElement('div');
    hint.className = 'look-hint';
    hint.innerHTML = '拖动画面或按方向键，可以环顾四周<span>drag or use the arrow keys to look around</span>';
    el.appendChild(hint);
    setTimeout(() => hint.classList.add('gone'), 6000);
}

/* Walk the camera forward (through a door), used when a room is solved. */
export async function push(stage: Stage, to: Partial<Point>, duration = 1.4): Promise<void> {
    stage.sway = 0;
    stage.pendingRelease?.kill();
    if (stage.home) {
        /* coming from a close-up: aim back at the room while moving */
        const h = stage.home.look;
        /* a level may be tilting the view itself (looking down at a key); leave its y alone then */
        const aim = gsap.getTweensOf(stage.look).length
            ? { x: h.x, z: h.z }
            : { x: h.x, y: h.y, z: h.z }; /* includes tweens that start this frame */
        gsap.to(stage.look, { ...aim, duration, ease: 'power2.inOut' });
        if (stage.home.fov !== undefined) lens(stage, stage.home.fov, duration);
        stage.home = null;
    }
    await gsap.to(stage.rest, { ...to, duration, ease: 'power2.inOut' });
}

/* First person: turn to the door, walk to it and through it into the corridor (the room is solved).
   door = { x, z } is the doorway in the back wall. */
export async function walkThrough(stage: Stage, door: Door, duration = 3.2): Promise<void> {
    stage.pendingRelease?.kill();
    stage.home = null;
    stage.sway = 0;
    gsap.killTweensOf(stage.rest);
    gsap.killTweensOf(stage.look);
    await Promise.all([
        gsap.to(stage.look, { x: door.x, y: 1.45, z: door.z - 3, duration: 0.9, ease: 'power2.inOut' }),
        gsap.to(stage.rest, { y: 1.6, duration: 0.9 }),
    ]);
    gsap.to(stage, { walking: 1, duration: 0.4 });
    if (stage.renderer)
        gsap.to(stage.renderer, {
            toneMappingExposure: 0.02,
            duration: 0.9,
            delay: duration - 0.9,
            ease: 'power1.in',
        }); /* into the dark corridor */
    await gsap.to(stage.rest, { x: door.x, z: door.z - 0.6, duration, ease: 'sine.inOut' });
    await gsap.to(stage, { walking: 0, duration: 0.3 });
}

/* Shake the view: amount 0..1 (adds up, fades by itself). */
export function shake(stage: Stage, amount = 0.5): void {
    stage.trauma = Math.min(1, (stage.trauma || 0) + amount);
}

/* The room is solved: a little film shot of the door.
   1. the camera pulls back and up for a wide angle on the door, 2. the door opens while we watch,
   3. the camera zooms in through the doorway into the dark corridor.
   door = { x, z } is the doorway in the back wall; open() opens it. */
export async function doorShot(
    stage: Stage,
    door: Door,
    open: () => unknown,
    { toLight = false }: { toLight?: boolean } = {},
): Promise<void> {
    stage.pendingRelease?.kill();
    stage.home = null;
    stage.sway = 0;
    stage.walking = 0;
    gsap.killTweensOf(stage.rest);
    gsap.killTweensOf(stage.look);
    const cam = stage.camera;
    const baseFov = cam.fov;
    const fov = (v: number, duration: number, ease: string) =>
        gsap.to(cam, { fov: v, duration, ease, onUpdate: () => cam.updateProjectionMatrix() });
    const side = door.x > 0 ? -1 : 1; /* stand a little to the other side: a three-quarter view of the door */
    /* 1. pull back */
    await Promise.all([
        gsap.to(stage.rest, { x: door.x * 0.3 + side * 0.9, y: 2.05, z: 1.75, duration: 1.3, ease: 'power2.inOut' }),
        gsap.to(stage.look, { x: door.x, y: 1.15, z: door.z, duration: 1.3, ease: 'power2.inOut' }),
        fov(baseFov + 8, 1.3, 'power2.inOut'),
    ]);
    /* 2. the door opens, the camera drifts very slowly so the shot is not frozen */
    gsap.to(stage.rest, { x: `+=${-side * 0.15}`, duration: 2.5, ease: 'sine.inOut' });
    await open();
    await new Promise((r) => setTimeout(r, 350));
    /* 3. zoom in through the doorway and fade into the dark */
    gsap.killTweensOf(stage.rest);
    const dur = 2.1;
    if (stage.renderer)
        gsap.to(stage.renderer, {
            toneMappingExposure: toLight ? 4 : 0.02,
            duration: toLight ? 1.2 : 0.8,
            delay: dur - (toLight ? 1.2 : 0.8),
            ease: 'power1.in',
        }); /* the last door of a floor: into the light */
    await Promise.all([
        gsap.to(stage.rest, { x: door.x, y: 1.5, z: door.z - 0.5, duration: dur, ease: 'power2.in' }),
        gsap.to(stage.look, { x: door.x, y: 1.4, z: door.z - 3, duration: dur * 0.7, ease: 'power2.inOut' }),
        fov(baseFov - 6, dur, 'power2.in'),
    ]);
    cam.fov = baseFov;
    cam.updateProjectionMatrix();
}

/* First person: step into a new room from the doorway behind you, then settle where you stand. */
export async function enter(stage: Stage, duration = 1.8): Promise<void> {
    if (!stage.room) return;
    const to = { ...stage.rest };
    stage.rest = { ...to, z: to.z + 1.6 };
    stage.sway = 0;
    gsap.to(stage, { walking: 1, duration: 0.3 });
    await gsap.to(stage.rest, { z: to.z, duration, ease: 'power1.out' });
    await gsap.to(stage, { walking: 0, duration: 0.4 });
    stage.sway = 1;
}

/* Close-up on the device the student's code controls, so they see their value arrive there.
   A shot with its own fov (opt-in, Floor 4) changes the lens on the way; release() puts the room's lens back. */
export async function focus(stage: Stage, shot: (Shot & { fov?: number }) | undefined, duration = 0.9): Promise<void> {
    if (!shot) return;
    stage.pendingRelease?.kill();
    if (!stage.home) stage.home = { rest: { ...stage.rest }, look: stage.look.clone() };
    stage.sway = 0.3;
    const moves: gsap.core.Tween[] = [
        gsap.to(stage.rest, { ...shot.camera, duration, ease: 'power2.inOut', overwrite: 'auto' }),
        gsap.to(stage.look, { ...shot.look, duration, ease: 'power2.inOut', overwrite: 'auto' }),
    ];
    if (typeof shot.fov === 'number') {
        if (stage.home.fov === undefined) stage.home.fov = stage.camera.fov;
        moves.push(lens(stage, shot.fov, duration));
    }
    await Promise.all(moves);
}

/* tween the camera's field of view */
function lens(stage: Stage, fov: number, duration: number): gsap.core.Tween {
    const cam = stage.camera;
    return gsap.to(cam, {
        fov,
        duration,
        ease: 'power2.inOut',
        overwrite: 'auto',
        onUpdate: () => cam.updateProjectionMatrix(),
    });
}

/* Back to the room view, after a pause so the result can be read. */
export function release(stage: Stage, delay = 0, duration = 1.1): void {
    stage.pendingRelease?.kill();
    if (!stage.home) return;
    stage.pendingRelease = gsap.delayedCall(delay, () => {
        const h = stage.home;
        if (!h) return;
        stage.home = null;
        stage.sway = 1;
        if (h.fov !== undefined) lens(stage, h.fov, duration);
        gsap.to(stage.rest, { ...h.rest, duration, ease: 'power2.inOut', overwrite: 'auto' });
        gsap.to(stage.look, {
            x: h.look.x,
            y: h.look.y,
            z: h.look.z,
            duration,
            ease: 'power2.inOut',
            overwrite: 'auto',
        });
    });
}

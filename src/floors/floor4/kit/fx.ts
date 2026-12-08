/* fx.ts  -  Floor 4's own finish on the picture and the camera, opted into from Floor 4's code only: Floors 1–3 never
   import this file, so their builds do not change (the engine's Stage is untouched; this adds to the stage object of
   the Floor 4 page).

   1. A last post pass after the stage's grade (stage.composer, which already blooms the tubes and adds the vignette
      and grain): a slight chromatic fringe towards the corners, and the frights' effects: a stronger colour split,
      a barrel "breath" of the lens, a flash, and a black-out. The pass is off whenever it has nothing to do, and on
      the low tier (Stage.lowQuality, the weak lab PCs) the constant fringe is off, so only a fright costs anything.
   2. The camera in the hand: after the stage has placed the camera (its rest point, its slow sway, the look-around),
      a very small handheld drift is added (three slow noises on yaw, pitch and roll), a flinch (a spring kick: a
      fright, the bell) and a lean (the camera creeping in, for the build-up of a fright). Done in the scene's
      onBeforeRender, so it moves the view of this frame and is gone again next frame (the stage sets the camera anew).

   fx(stage) gives the one controller of the page (made on first use). */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { Stage } from '../../../engine/render/stage.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const LensShader = {
    uniforms: {
        tDiffuse: { value: null },
        uEdge: { value: 0 },
        uSplit: { value: 0 },
        uWarp: { value: 0 },
        uFlash: { value: 0 },
        uDark: { value: 0 },
        uTint: { value: new THREE.Vector3(1, 1, 1) },
    },
    vertexShader:
        'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uEdge, uSplit, uWarp, uFlash, uDark; uniform vec3 uTint;
        varying vec2 vUv;
        void main(){
            vec2 c = vUv - 0.5;
            float r2 = dot(c, c);
            vec2 uv = 0.5 + c * (1.0 - uWarp * (0.35 - r2));   /* the lens breathes in (a fright) */
            float k = uEdge * r2 + uSplit * (0.25 + r2);
            vec3 col;
            col.r = texture2D(tDiffuse, uv + c * k).r;
            col.g = texture2D(tDiffuse, uv).g;
            col.b = texture2D(tDiffuse, uv - c * k).b;
            col *= uTint;
            col = mix(col, vec3(0.92, 0.96, 1.0), uFlash);
            col *= 1.0 - uDark;
            gl_FragColor = vec4(col, 1.0);
        }`,
};

export interface Fx {
    /* the colour split, lens breath and flash of a fright: each jumps to its value and falls back over `fall` s */
    kick(o: { split?: number; warp?: number; flash?: number; fall?: number }): void;
    /* black out to k (0 … 1) over `seconds` (the hit cuts to black at once with seconds 0) */
    dark(k: number, seconds?: number): Promise<void>;
    /* tint the picture (1, 1, 1: none) over `seconds` */
    tint(r: number, g: number, b: number, seconds?: number): void;
    /* the camera flinches (0 … 1) */
    flinch(amount: number): void;
    /* the camera creeps forward and down a little (0 … 1), for a build-up */
    lean(k: number, seconds?: number): void;
    /* how much the hand moves (1 normal; less in a close-up) */
    hand(k: number): void;
    /* everything back to rest at once (a room is left, a run starts) */
    reset(): void;
    readonly low: boolean;
    /* QA: what the pass is doing now */
    state(): { enabled: boolean; split: number; dark: number; warp: number; flash: number; edge: number };
}

const made = new WeakMap<Stage, Fx>();
const dir = new THREE.Vector3();

export function fx(stage: Stage): Fx {
    const have = made.get(stage);
    if (have) return have;
    const s = stage as Stage & { composer?: Three; scene: Three };
    const u = { split: 0, warp: 0, flash: 0, dark: 0 };
    const pass: Three = s.composer ? new ShaderPass(LensShader) : null;
    if (pass) {
        pass.enabled = false;
        s.composer.addPass(pass);
    }
    const EDGE = 0.012;
    const tint = new THREE.Vector3(1, 1, 1);
    const sync = () => {
        if (!pass) return;
        const low = !!stage.lowQuality;
        const edge = low ? 0 : EDGE;
        const busy = u.split > 0.001 || u.warp > 0.001 || u.flash > 0.001 || u.dark > 0.001;
        const tinted = Math.abs(tint.x - 1) + Math.abs(tint.y - 1) + Math.abs(tint.z - 1) > 0.003;
        pass.enabled = busy || tinted || edge > 0;
        const un = pass.uniforms;
        un.uEdge.value = edge;
        un.uSplit.value = u.split;
        un.uWarp.value = u.warp;
        un.uFlash.value = u.flash;
        un.uDark.value = u.dark;
        un.uTint.value.copy(tint);
    };
    sync();

    /* the hand: slow noise, a spring for the flinch, a lean */
    const hand = { k: 1 };
    const lean = { k: 0 };
    const spring = { x: 0, v: 0 };
    let last = performance.now();
    let slow = 0;
    let t = Math.random() * 100;
    const prev = s.scene.onBeforeRender;
    s.scene.onBeforeRender = (...args: unknown[]) => {
        prev?.apply(s.scene, args);
        const cam = stage.camera;
        if (!cam) return;
        const now = performance.now();
        const gap = (now - last) / 1000;
        const dt = Math.min(0.05, gap);
        last = now;
        /* a very slow PC: the engine's low-tier watch skips frames over 0.25 s (it takes them for a paused tab), so a
           machine that slow never gets the low tier. Floor 4's atmosphere costs a little more; here, six frames in a
           row under 15 fps while the page is visible switch the low tier on too (the same switch the engine uses, whose
           own threshold is 24 fps). */
        if (!stage.lowQuality && !document.hidden) {
            slow = gap > 0.066 && gap < 2 ? slow + 1 : 0;
            if (slow >= 6) (stage as unknown as { setLowQuality?: () => void }).setLowQuality?.();
        }
        t += dt;
        /* the spring of the flinch (stiff, underdamped: a jolt that settles) */
        spring.v += (-spring.x * 260 - spring.v * 16) * dt;
        spring.x += spring.v * dt;
        const sway = Math.max(0, Math.min(1, stage.sway ?? 1));
        const a = 0.0016 * hand.k * (0.35 + 0.65 * sway);
        const n = (f: number, p: number) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 2.31 + p * 1.7) * 0.4;
        const yaw = n(0.43, 1.1) * a;
        const pitch = n(0.37, 4.2) * a * 0.8 + spring.x * 0.05;
        const roll = n(0.29, 2.7) * a * 0.7 + spring.x * 0.025;
        if (lean.k > 0) {
            cam.getWorldDirection(dir);
            cam.position.addScaledVector(dir, lean.k * 0.22);
            cam.position.y -= lean.k * 0.05;
        }
        cam.rotateY(yaw);
        cam.rotateX(pitch);
        cam.rotateZ(roll);
        cam.updateMatrixWorld();
        sync();
    };

    const fall = (key: keyof typeof u, v: number, seconds: number) => {
        gsap.killTweensOf(u, key);
        u[key] = Math.max(u[key], v);
        gsap.to(u, { [key]: 0, duration: seconds, ease: 'power2.out', onUpdate: sync });
        sync();
    };

    const self: Fx = {
        kick({ split = 0, warp = 0, flash = 0, fall: f = 0.9 }) {
            if (split) fall('split', split, f);
            if (warp) fall('warp', warp, f * 1.2);
            if (flash) fall('flash', flash, f * 0.6);
        },
        dark(k, seconds = 0.4) {
            gsap.killTweensOf(u, 'dark');
            if (seconds <= 0) {
                u.dark = k;
                sync();
                return Promise.resolve();
            }
            return new Promise((done) => {
                gsap.to(u, {
                    dark: k,
                    duration: seconds,
                    ease: 'sine.inOut',
                    onUpdate: sync,
                    onComplete: () => done(),
                });
            });
        },
        tint(r, g, b, seconds = 1) {
            gsap.to(tint, { x: r, y: g, z: b, duration: seconds, ease: 'sine.inOut', onUpdate: sync });
        },
        flinch(amount) {
            spring.v += amount * 9;
        },
        lean(k, seconds = 2) {
            gsap.to(lean, { k, duration: seconds, ease: k > lean.k ? 'sine.in' : 'power2.out' });
        },
        hand(k) {
            gsap.to(hand, { k, duration: 0.8 });
        },
        reset() {
            gsap.killTweensOf(u);
            gsap.killTweensOf(lean);
            gsap.killTweensOf(tint);
            u.split = 0;
            u.warp = 0;
            u.flash = 0;
            u.dark = 0;
            lean.k = 0;
            tint.set(1, 1, 1);
            spring.x = 0;
            spring.v = 0;
            sync();
        },
        get low() {
            return !!stage.lowQuality;
        },
        state: () => ({
            enabled: !!pass?.enabled,
            split: +u.split.toFixed(3),
            dark: +u.dark.toFixed(3),
            warp: +u.warp.toFixed(3),
            flash: +u.flash.toFixed(3),
            edge: pass ? pass.uniforms.uEdge.value : 0,
        }),
    };
    made.set(stage, self);
    return self;
}

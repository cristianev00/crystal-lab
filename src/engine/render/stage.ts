/* stage.ts  -  the 3D window: renderer, soft shadows, glow, a breathing camera, room changes.
   Moved from src/three/stage.js; the camera moves are in camera.ts and the pointer picking in picking.ts.
   Behaviour is unchanged (the golden screenshots check it). */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { LegacyBuiltRoom, Shot } from '../contract.ts';
import {
    type Door,
    doorShot,
    enableLook,
    enter,
    focus,
    type Point,
    push,
    release,
    shake,
    walkThrough,
} from './camera.ts';
import { hit, type Pickable } from './picking.ts';

/* three.js has no types here (see ../env.d.ts): its objects are `any` */
// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

/* Dust hanging in the air of every room: slow drift, slow sinking, wraps round. Catches light faintly. */
function makeDust(count = 220): Three {
    const box = { x0: -2.7, x1: 2.7, y0: 0.15, y1: 2.8, z0: -3.9, z1: -0.6 };
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
        pos[i * 3] = box.x0 + Math.random() * (box.x1 - box.x0);
        pos[i * 3 + 1] = box.y0 + Math.random() * (box.y1 - box.y0);
        pos[i * 3 + 2] = box.z0 + Math.random() * (box.z1 - box.z0);
        seed[i] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    const material = new THREE.PointsMaterial({
        color: '#f4e6c8',
        size: 0.022,
        map: new THREE.CanvasTexture(c),
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    let time = 0;
    points.step = (dt: number) => {
        if (!points.visible) return;
        time += dt;
        for (let i = 0; i < count; i++) {
            const k = seed[i];
            pos[i * 3] += Math.sin(time * 0.25 + k) * 0.012 * dt;
            pos[i * 3 + 1] -= (0.012 + (k % 1) * 0.02) * dt;
            pos[i * 3 + 2] += Math.cos(time * 0.2 + k * 1.7) * 0.01 * dt;
            if (pos[i * 3 + 1] < box.y0) pos[i * 3 + 1] = box.y1;
        }
        geo.attributes.position.needsUpdate = true;
        material.opacity = 0.38 + Math.sin(time * 0.7) * 0.08; /* a slow shimmer */
    };
    return points;
}

/* Display-space horror grade after tone mapping: dark vignette, cold shadows, a little less colour, film grain. */
const VignetteShader = {
    uniforms: { tDiffuse: { value: null }, uStrength: { value: 0.75 }, uSize: { value: 0.72 }, uTime: { value: 0 } },
    vertexShader:
        'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uStrength, uSize, uTime; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
            vec4 c = texture2D(tDiffuse, vUv);
            float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
            c.rgb = mix(vec3(l), c.rgb, 0.78);                                   /* drained colour */
            c.rgb += (vec3(-0.012, 0.0, 0.03)) * (1.0 - smoothstep(0.0, 0.45, l)); /* cold, blue-green shadows */
            c.rgb = max(c.rgb - 0.012, 0.0) * 1.012;                             /* deeper blacks */
            float d = distance(vUv, vec2(0.5));
            c.rgb *= mix(1.0, smoothstep(uSize, uSize - 0.5, d), uStrength);
            c.rgb += (hash(vUv * 731.0 + fract(uTime * 7.3)) - 0.5) * 0.035;     /* film grain */
            gl_FragColor = c;
        }`,
};
/* The low tier for weak PCs (architecture.md §8): it switches on by itself when the first seconds run under
   LOW.onBelowFps. Measured on the --disable-gpu stand-in (scripts/perf/measure.ts): the 4x MSAA of the HDR target
   was the largest cost by far, then the size of that target (the composer kept its full-size buffers when the canvas
   went down to 0.75), then the room itself, which scales with the pixel count. Bloom and shadows are off too; the
   grade pass stays (about 1 ms there, and it carries the mood). While the low tier is on, the frames are watched
   again (the budget is p95 <= 33 ms): when more than LOW.slowShare of them miss 30 fps, the resolution steps down
   once more (0.75 -> 0.6), never up. Not below 0.6: at 0.5 small clue text in the rooms (Floor 2 room 5's sign)
   can no longer be read. */
export const LOW = {
    onBelowFps: 24,
    slowFrame: 1 / 30 + 0.003,
    slowShare: 0.05,
    ratios: [0.75, 0.6] as const,
    watch: 3,
};

/* Mood: the escape room is kept dim and a little scary. Practical lights, screens and clues keep full strength. */
export const MOOD = { exposure: 0.8, env: 0.42, ambient: 0.36, haze: '#08070b', hazeDensity: 0.075 };

/* Opt-in room fields the stage reads beyond LegacyBuiltRoom (a room that leaves them out behaves as Floors 1-3):
     fov             the rest lens in degrees (default 42)
     exposureAtOnce  show room.exposure from the first frame (default: the house exposure until the first flicker)
   A focus shot may carry its own fov too (camera.ts focus/release). */
export interface StageRoom extends LegacyBuiltRoom {
    fov?: number;
    exposureAtOnce?: boolean;
}

interface Gaze {
    yaw: number;
    pitch: number;
    toYaw: number;
    toPitch: number;
    on: boolean;
}

/* fields are `declare`d so the class compiles to the same object as the JavaScript it came from */
export class Stage {
    declare container: HTMLElement;
    declare scene: Three;
    declare camera: Three;
    declare look: Three;
    declare rest: Point;
    declare updaters: Set<(dt: number, t: number) => void>;
    declare clock: Three;
    declare sway: number;
    declare gaze: Gaze;
    declare walking: number;
    declare pickables: Pickable[];
    declare raycaster: Three;
    declare onStep: (() => void) | null;
    declare onFlicker?: () => void;
    declare renderer: Three | null;
    declare exposure: number;
    declare envMap: Three;
    declare composer: Three;
    declare bloom: Three;
    declare vignette: Three;
    declare lowQuality: boolean;
    declare lowStep: number;
    declare lowWatch: { frames: number; time: number; slow: number; wait: number };
    declare nextFlicker: number;
    declare dust: Three;
    declare stepPhase?: number;
    declare lastStep?: number;
    declare trauma?: number;
    declare lastHover?: number;
    declare room: LegacyBuiltRoom | null;
    declare home: { rest: Point; look: Three; fov?: number } | null;
    declare pendingRelease?: { kill(): void };

    constructor(container: HTMLElement) {
        this.container = container;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.05, 60);
        this.look = new THREE.Vector3(0, 1.4, -2);
        this.rest = { x: 0, y: 1.55, z: 3.6 };
        this.camera.position.set(this.rest.x, this.rest.y, this.rest.z);
        this.updaters = new Set();
        this.clock = new THREE.Clock();
        this.sway = 1;
        this.gaze = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, on: false };
        this.walking = 0; /* > 0 while walking in first person: the head bobs with each step */
        this.pickables = []; /* things in the room you can touch: [{ object, react }] */
        this.raycaster = new THREE.Raycaster();
        this.onStep = null;

        /* Some lab PCs have no 3D (WebGL). The code checks still work; only the picture is missing. */
        let renderer = null;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        } catch {
            renderer = null;
        }
        this.renderer = renderer;
        if (!renderer) {
            const note = document.createElement('div');
            note.className = 'no-3d';
            note.innerHTML =
                '这台电脑不能显示 3D 画面。<br>代码检查照常进行，结果看右边的输出。<span>This PC cannot show 3D. Your code is still checked: see the output.</span>';
            container.appendChild(note);
            const tick = () => {
                const dt = Math.min(this.clock.getDelta(), 0.05);
                for (const fn of this.updaters) fn(dt, this.clock.elapsedTime);
                requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
            return;
        }

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.info.autoReset = false; /* count every pass of a frame, for the QA inspector */
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = MOOD.exposure;
        this.exposure = MOOD.exposure;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        container.appendChild(renderer.domElement);

        /* Image-based lighting: metal, brass, glass and ice need something to reflect. */
        const pmrem = new THREE.PMREMGenerator(renderer);
        this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
        this.scene.environment = this.envMap;
        this.scene.environmentIntensity = 0.45;

        /* HDR buffer so only true emissive signals (screens, LEDs, bulbs) bloom, never lit walls. */
        const hdr = new THREE.WebGLRenderTarget(800, 450, { type: THREE.HalfFloatType, samples: 4 });
        this.composer = new EffectComposer(renderer, hdr);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloom = new UnrealBloomPass(new THREE.Vector2(800, 450), 0.42, 0.3, 1.35);
        this.composer.addPass(this.bloom);
        this.composer.addPass(new OutputPass());
        this.vignette = new ShaderPass(VignetteShader);
        this.composer.addPass(this.vignette);

        new ResizeObserver(() => this.resize()).observe(container);
        this.resize();

        /* On a slow PC, drop shadows, glow and resolution once, after watching a few seconds. */
        this.lowQuality = false;
        this.lowStep = 0;
        this.lowWatch = { frames: 0, time: 0, slow: 0, wait: 1.5 };
        this.nextFlicker = 6;
        this.dust = makeDust();
        this.scene.add(this.dust);
        const watch = { frames: 0, time: 0 };
        /* the low tier's own watch; it waits out the switch itself and every room change (both compile shaders) */
        const step = this.lowWatch;
        renderer.setAnimationLoop(() => {
            const raw = this.clock.getDelta();
            const dt = Math.min(raw, 0.05);
            const t = this.clock.elapsedTime;
            /* only count frames while the page is visible and running normally: a hidden or paused tab
               (student switched windows) gives huge gaps that would wrongly look like a slow PC */
            if (!this.lowQuality && t > 1.5 && watch.time < 3 && !document.hidden && raw < 0.25) {
                watch.frames++;
                watch.time += raw;
                if (watch.time >= LOW.watch && watch.frames / watch.time < LOW.onBelowFps) this.setLowQuality();
            } else if (this.lowQuality && this.lowStep < LOW.ratios.length - 1 && !document.hidden && raw < 0.25) {
                if (step.wait > 0) step.wait -= raw;
                else {
                    step.frames++;
                    step.time += raw;
                    if (raw > LOW.slowFrame) step.slow++;
                    if (step.time >= LOW.watch) {
                        if (step.slow / step.frames > LOW.slowShare) {
                            this.lowStep++;
                            this.setResolution(LOW.ratios[this.lowStep] as number);
                            step.wait = 1;
                        }
                        step.frames = 0;
                        step.time = 0;
                        step.slow = 0;
                    }
                }
            }
            for (const fn of this.updaters) fn(dt, t);
            /* the camera breathes a little, so the room feels alive */
            this.camera.position.x = this.rest.x + Math.sin(t * 0.35) * 0.05 * this.sway;
            this.camera.position.y = this.rest.y + Math.sin(t * 0.5) * 0.025 * this.sway;
            this.camera.position.z = this.rest.z;
            if (this.walking > 0) {
                /* first-person steps: the head bobs and rocks a little */
                this.stepPhase = (this.stepPhase || 0) + dt * 7.5 * this.walking;
                this.camera.position.y += Math.abs(Math.sin(this.stepPhase)) * 0.035 * this.walking - 0.017;
                this.camera.position.x += Math.sin(this.stepPhase * 0.5) * 0.02 * this.walking;
                const step = Math.floor(this.stepPhase / Math.PI);
                if (step !== this.lastStep) {
                    this.lastStep = step;
                    this.onStep?.();
                }
            }
            this.camera.lookAt(this.look);
            if (this.gaze.on) {
                /* look around: turn the head a little, never while a close-up is running */
                const g = this.gaze;
                const k = 1 - Math.exp(-dt * 5);
                g.yaw += (g.toYaw - g.yaw) * k;
                g.pitch += (g.toPitch - g.pitch) * k;
                const f = THREE.MathUtils.clamp((this.sway - 0.3) / 0.7, 0, 1);
                this.camera.rotateY(g.yaw * f);
                this.camera.rotateX(g.pitch * f);
            }
            if ((this.trauma as number) > 0) {
                /* a heavy hit (the bell, midnight): the view jolts and settles */
                this.trauma = Math.max(0, (this.trauma as number) - dt * 1.6);
                const q = this.trauma * this.trauma;
                this.camera.rotateZ(Math.sin(t * 61) * 0.012 * q);
                this.camera.rotateX(Math.sin(t * 47 + 1) * 0.01 * q);
                this.camera.rotateY(Math.sin(t * 53 + 2) * 0.01 * q);
            }
            this.vignette.uniforms.uTime.value = t;
            this.dust.step(dt);
            /* now and then the power falters: two or three quick dips of the whole room */
            if (t > this.nextFlicker && this.sway > 0.5) {
                /* never during a close-up or a door shot (it would undo the fade) */
                this.nextFlicker = t + 9 + Math.random() * 14;
                this.onFlicker?.();
                const dips = 2 + Math.floor(Math.random() * 2);
                const tl = gsap.timeline();
                for (let i = 0; i < dips; i++) {
                    tl.to(renderer, {
                        toneMappingExposure: this.exposure * (0.45 + Math.random() * 0.25),
                        duration: 0.04,
                    }).to(renderer, { toneMappingExposure: this.exposure, duration: 0.06 + Math.random() * 0.12 });
                }
            }
            renderer.info.reset();
            this.composer.render();
            const info = renderer.info;
            (window as unknown as { __THREE_GAME_DIAGNOSTICS__: unknown }).__THREE_GAME_DIAGNOSTICS__ = {
                renderer: {
                    calls: info.render.calls,
                    triangles: info.render.triangles,
                    geometries: info.memory.geometries,
                    textures: info.memory.textures,
                },
                lowQuality: this.lowQuality,
                pixelRatio: renderer.getPixelRatio(),
                msaa: this.composer.renderTarget1.samples,
            };
        });
    }

    /* Look around with the mouse or trackpad (camera.ts). */
    enableLook(): void {
        enableLook(this);
    }

    /* Which touchable thing is under the pointer (or null) (picking.ts). */
    hit(e: PointerEvent): Pickable | null {
        return hit(this, e);
    }

    /* QA: render now and return the picture (the WebGL buffer is cleared after each frame). */
    snapshot(): string | null {
        if (!this.renderer) return null;
        this.renderer.info.reset();
        this.composer.render();
        return this.renderer.domElement.toDataURL('image/png');
    }

    /* The low tier (see LOW): no MSAA, no shadows, no glow, a smaller picture. */
    setLowQuality(): void {
        if (!this.renderer || this.lowQuality) return;
        this.lowQuality = true;
        this.lowStep = 0;
        /* the HDR buffers without MSAA (they are made again at their next use) */
        for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) {
            target.samples = 0;
            target.dispose();
        }
        this.setResolution(LOW.ratios[0]);
        this.renderer.shadowMap.enabled = false;
        this.bloom.enabled = false;
        this.scene.environmentIntensity = 0.2; /* the vignette/grade pass stays: it is one cheap full-screen pass and carries the mood */
        this.scene.traverse((o: Three) => {
            if (o.material)
                [].concat(o.material).forEach((m: Three) => {
                    m.needsUpdate = true;
                });
        });
        this.resize();
    }

    /* the picture's resolution: the canvas and the composer's buffers together (the composer keeps its own ratio) */
    setResolution(ratio: number): void {
        if (!this.renderer) return;
        this.renderer.setPixelRatio(ratio);
        this.composer.setPixelRatio(ratio);
        this.resize();
    }

    resize(): void {
        if (!this.renderer) return;
        const w = this.container.clientWidth || 800;
        const h = this.container.clientHeight || 450;
        this.renderer.setSize(w, h, false);
        this.composer.setSize(w, h);
        this.bloom.resolution.set(w, h);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    }

    onFrame(fn: (dt: number, t: number) => void): () => boolean {
        this.updaters.add(fn);
        return () => this.updaters.delete(fn);
    }

    /* Put a new room on stage; the old one is thrown away. */
    show(room: LegacyBuiltRoom): void {
        if (this.room) this.clear();
        this.room = room;
        this.scene.add(room.group);
        this.scene.background = new THREE.Color(room.background || 0x0b0b14);
        const own = room as StageRoom;
        this.exposure = room.exposure ?? MOOD.exposure; /* a room can be brighter than the house mood (Floor 3) */
        this.renderer.toneMappingExposure = this.exposure;
        if (!this.lowQuality) this.scene.environmentIntensity = (room.envIntensity ?? 0.45) * MOOD.env;
        (room.group as Three).traverse((o: Three) => {
            if (o.isHemisphereLight) o.intensity *= MOOD.ambient;
        });
        this.dust.visible = room.dust !== false; /* the frozen room has its own snow */
        this.scene.fog =
            room.fog || new THREE.FogExp2(MOOD.haze, MOOD.hazeDensity); /* dark haze swallows the corners */
        this.pendingRelease?.kill();
        this.home = null;
        gsap.killTweensOf(this.rest);
        gsap.killTweensOf(this.look);
        this.rest = { ...room.camera };
        this.look.copy(room.look);
        this.pickables = room.pickables || [];
        gsap.killTweensOf(this.camera); /* a door shot may have been cut short: normal lens again */
        this.camera.fov = own.fov ?? 42; /* a room may bring its own lens (Floor 4); Floors 1-3 keep 42 */
        this.camera.updateProjectionMatrix();
        if (this.renderer) {
            gsap.killTweensOf(this.renderer);
            /* Floors 1-3: the house exposure until the first power flicker, which then settles on the room's own
               (that is how they have always looked, and the golden shots hold it). A room that sets
               exposureAtOnce (Floor 4) is shown at its own exposure from the first frame. */
            this.renderer.toneMappingExposure = own.exposureAtOnce ? this.exposure : MOOD.exposure;
        }
        this.sway = 1;
        if (this.lowWatch)
            Object.assign(this.lowWatch, { frames: 0, time: 0, slow: 0, wait: 2 }); /* a new room compiles */
        for (const fn of room.frames || []) this.updaters.add(fn);
    }

    clear(): void {
        const room = this.room as LegacyBuiltRoom;
        this.room = null;
        if (room.stop) room.stop();
        for (const fn of room.frames || []) this.updaters.delete(fn);
        this.scene.remove(room.group);
        (room.group as Three).traverse((o: Three) => {
            gsap.killTweensOf(o.position);
            gsap.killTweensOf(o.rotation);
            gsap.killTweensOf(o.scale);
            if (o.material) {
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                for (const m of mats) {
                    gsap.killTweensOf(m);
                    for (const key of ['map', 'emissiveMap', 'roughnessMap', 'alphaMap'])
                        if (m[key] && !m[key].userData.shared) m[key].dispose();
                    m.dispose();
                }
            }
            if (o.isLight) {
                gsap.killTweensOf(o);
                o.shadow?.dispose();
                o.dispose?.();
            } /* frees the light's shadow map on the GPU (it leaked one per room) */
            if (o.geometry) o.geometry.dispose();
        });
    }

    /* The camera moves (camera.ts), kept as methods: the rooms call stage.doorShot(...), stage.focus(...) ... */
    push(to: Partial<Point>, duration?: number): Promise<void> {
        return push(this, to, duration);
    }

    walkThrough(door: Door, duration?: number): Promise<void> {
        return walkThrough(this, door, duration);
    }

    shake(amount?: number): void {
        shake(this, amount);
    }

    doorShot(door: Door, open: () => unknown, options?: { toLight?: boolean }): Promise<void> {
        return doorShot(this, door, open, options);
    }

    enter(duration?: number): Promise<void> {
        return enter(this, duration);
    }

    focus(shot: (Shot & { fov?: number }) | undefined, duration?: number): Promise<void> {
        return focus(this, shot, duration);
    }

    release(delay?: number, duration?: number): void {
        release(this, delay, duration);
    }
}

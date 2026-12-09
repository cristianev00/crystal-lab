/* cinema.ts  -  Floor 4 as one continuous film. Every room's station (kit/station.ts) makes one Film; it does three
   things, all from Floor 4's code (the engine is untouched, so floors 1-3 build byte for byte as before):

   1. The arrival. When a room comes on stage, its first frame decides how it opens:
        title   the first room of the page is the hall: first the opening film (art/opening-station, kit/reel.ts),
                full frame over the dark room; as it ends the room fades up out of it into the opening push from the
                vestibule under the title card 郑州站 · 末班车, the years 1936 → 1996 quietly under it (OPENING in
                kit/arrivals.ts). On the low tier, or when the film fails to load or play, the push alone, as before.
                Skipping the film (the same press or key as below) skips the push too: the rest view at once
        travel  the room before ended with its door shot (the camera walked through that door into the dark): the
                film cuts on that darkness and this room opens with its own establishing move (ARRIVALS), the door
                latching behind you, footsteps, the room's sound rising out of the hush
        jump    any other new room (a level button, teacher mode, opening the floor at a later room): the same move,
                shorter
        none    the same room built again (Run after solving, Reset): nothing, as before
      The move takes over from the engine's walk-in (Stage.enter): it glides through its keys and settles exactly on
      the room's rest view, then the stage's breathing and the student's look-around fade back in. While it plays the
      stage's sway is 0, so the frights' director (dread.ts quiet()) and the flicker wait for it.
      Never blocking: a pointer press in the 3D window or on Run, Esc, or any key (typing in the editor, the arrows)
      cuts straight to the rest view, before the key or the click does its own work (capture listeners), so Run never
      waits on a move and the editor and the task box work throughout. #calm or prefers-reduced-motion: no move at all,
      the room fades up from black at its rest view (the title card still fades in and out).
   2. Life during play, with no cuts: the camera drifts slowly within a few centimetres of the rest view (a translation
      only, so it never turns the view away from where the student drags or arrow-keys it; it fades out in a close-up
      and in #calm), and leans in a touch when code starts running, then back. Light: the room's exposure breathes
      slowly and the night deepens a little over the minutes (more in the later rooms), and now and then a tube
      shimmers, only when nothing else is happening (no run, no fright, no typing).
   3. The hook the engine does not have: exited() marks that this room just ended with its door shot, so the next
      room knows it is a travel.

   QA (window.__F4_CINEMA__): log (every arrival: room, kind, seconds, how it ended), speed (a test may run moves
   faster), active() (the kind playing now, or null), skip(). */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { sound } from '../../../engine/audio/sound.ts';
import { isCalm } from '../../../engine/flags.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import {
    ARRIVALS,
    type ArrivalKind,
    type ArrivalShot,
    arrivalSeconds,
    decideArrival,
    type FloorSeen,
    OPENING,
    TITLE,
} from './arrivals.ts';
import { typedAgo } from './dread.ts';
import type { Fx } from './fx.ts';
import type { StationLights } from './lights.ts';
import { playReel, type Reel } from './reel.ts';
import * as samples from './samples.ts';
import { codeRunning } from './scares.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface RestView {
    camera: { x: number; y: number; z: number };
    look: { x: number; y: number; z: number };
    fov: number;
}

export interface FilmOptions {
    stage: Stage;
    room: number;
    rest: RestView;
    fx: Fx;
    lights: StationLights;
    hum: { level(k: number): void };
    /* how far the dread has grown (1 … 5): the night deepens a little more in the later rooms */
    tier: number;
    /* a fright is playing now */
    frightPlaying(): boolean;
}

export interface Film {
    readonly kind: ArrivalKind;
    /* the arrival is playing (the camera moving, or the title card up) */
    readonly playing: boolean;
    frame(dt: number): void;
    /* this room just ended with its door shot: the next room travels on from it */
    exited(): void;
    /* cut to the rest view now */
    skip(reason: string): void;
    stop(): void;
}

interface LogEntry {
    room: number;
    kind: ArrivalKind;
    seconds: number;
    calm: boolean;
    ended: 'done' | 'skipped' | 'left' | null;
    reason?: string;
    at: number;
}

interface Qa {
    log: LogEntry[];
    speed: number;
    active(): ArrivalKind | null;
    skip(): void;
}

/* what the page remembers between rooms: the room shown last, the room whose door shot ended last, a room shown yet */
const floor: FloorSeen = { last: 0, exited: 0, shown: false };
let active: Film | null = null;

const qa: Qa = {
    log: [],
    speed: 1,
    active: () => (active?.playing ? active.kind : null),
    skip: () => active?.skip('qa'),
};

export function calmMotion(): boolean {
    if (isCalm()) return true;
    try {
        return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    } catch {
        return false;
    }
}

/* ---------------------------------------------------------------- the skip: a press in the 3D window or on Run, any key */

const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn', 'OS']);
let listening = false;
function listen(): void {
    if (listening || typeof window === 'undefined') return;
    listening = true;
    (window as unknown as { __F4_CINEMA__: Qa }).__F4_CINEMA__ = qa;
    window.addEventListener(
        'pointerdown',
        (e) => {
            if (!active?.playing) return;
            const t = e.target as Element | null;
            const scene = document.getElementById('scene');
            if ((scene && t && scene.contains(t)) || t?.closest?.('#run')) active.skip('click');
        },
        true,
    );
    window.addEventListener(
        'keydown',
        (e) => {
            if (!active?.playing || MODIFIERS.has(e.key)) return;
            active.skip(e.key === 'Escape' ? 'esc' : 'key');
        },
        true,
    );
}

/* ---------------------------------------------------------------- the title card */

const CSS = `
.f4-title { position: absolute; inset: 0; display: flex; align-items: flex-end; justify-content: center; z-index: 4;
  pointer-events: none; padding-bottom: 12%; box-sizing: border-box; overflow: hidden; }
.f4-title .card { text-align: center; opacity: 0; transform: translateY(6px); transition: opacity 1.4s ease, transform 2.4s ease;
  padding: 8px 18px 9px; background: rgba(6, 7, 7, 0.55); border-top: 1px solid #4a4a44; border-bottom: 1px solid #4a4a44;
  max-width: 92%; }
.f4-title.on .card { opacity: 1; transform: none; }
.f4-title.off .card { opacity: 0; transition: opacity 1.2s ease; }
.f4-title .zh { margin: 0; font: 700 28px/1.25 system-ui, sans-serif; letter-spacing: 0.12em; color: #eceae2;
  text-shadow: 2px 2px 0 #000; white-space: nowrap; }
.f4-title .years { display: block; margin-top: 3px; font: 400 13px/1.3 var(--mono, monospace); letter-spacing: 0.3em;
  color: #c9c6bb; text-shadow: 1px 1px 0 #000; white-space: nowrap; }
.f4-title .en { display: block; margin-top: 4px; font: 400 11px/1.3 var(--pixel, var(--mono, monospace));
  letter-spacing: 0.14em; color: #a9a69b; white-space: nowrap; }
@media (max-height: 760px) {
  .f4-title .zh { font-size: 23px; } .f4-title .years { font-size: 12px; } .f4-title .en { font-size: 10px; } }
@media (prefers-reduced-motion: reduce) { .f4-title .card { transform: none; } }
`;

function ensureCss(): void {
    if (document.getElementById('f4-title-css')) return;
    const style = document.createElement('style');
    style.id = 'f4-title-css';
    style.textContent = CSS;
    document.head.appendChild(style);
}

function titleCard(): { remove(fast?: boolean): void } | null {
    const scene = typeof document !== 'undefined' ? document.getElementById('scene') : null;
    if (!scene) return null;
    ensureCss();
    scene.querySelector('.f4-title')?.remove();
    const el = document.createElement('div');
    el.className = 'f4-title';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="card"><p class="zh">${TITLE.zh}</p><span class="years">${TITLE.years}</span><span class="en">${TITLE.en}</span></div>`;
    scene.appendChild(el);
    const timers = [
        setTimeout(() => el.classList.add('on'), 900),
        setTimeout(() => el.classList.add('off'), 5200),
        setTimeout(() => el.remove(), 6800),
    ];
    return {
        remove(fast = false) {
            for (const t of timers) clearTimeout(t);
            if (!fast) {
                el.classList.add('off');
                setTimeout(() => el.remove(), 1300);
            } else el.remove();
        },
    };
}

/* ---------------------------------------------------------------- the rig: drift and lean, after the stage placed the camera */

interface Rig {
    drift: { k: number };
    lean: { k: number };
}
const rigs = new WeakMap<Stage, Rig>();
const fwd = new THREE.Vector3();

function rigOf(stage: Stage): Rig {
    const have = rigs.get(stage);
    if (have) return have;
    const r: Rig = { drift: { k: 0 }, lean: { k: 0 } };
    rigs.set(stage, r);
    const scene = stage.scene as Three;
    if (!scene) return r;
    const prev = scene.onBeforeRender;
    let stamp = -1;
    scene.onBeforeRender = (...args: unknown[]) => {
        prev?.apply(scene, args);
        const cam = stage.camera;
        if (!cam) return;
        /* once per frame (a QA snapshot renders the same frame again) */
        const now = stage.clock?.elapsedTime ?? 0;
        if (now === stamp) return;
        stamp = now;
        /* the drift fades out in a close-up (sway 0.3) and in a door shot or a move (sway 0) */
        const sway = Math.max(0, Math.min(1, ((stage.sway ?? 1) - 0.3) / 0.7));
        const d = r.drift.k * sway;
        const l = r.lean.k;
        if (d < 0.001 && l < 0.001) return;
        const t = performance.now() / 1000;
        if (d >= 0.001) {
            /* along the floor: forward (towards what the rest view looks at) and to the side */
            const fx = stage.look.x - stage.rest.x;
            const fz = stage.look.z - stage.rest.z;
            const n = Math.hypot(fx, fz) || 1;
            const ax = fx / n;
            const az = fz / n;
            const side = Math.sin((t * Math.PI * 2) / 47 + 0.7) * 0.085 + Math.sin((t * Math.PI * 2) / 19) * 0.012;
            const dolly = (0.5 - 0.5 * Math.cos((t * Math.PI * 2) / 63)) * 0.13;
            const up = Math.sin((t * Math.PI * 2) / 53 + 2) * 0.022;
            cam.position.x += (-az * side + ax * dolly) * d;
            cam.position.z += (ax * side + az * dolly) * d;
            cam.position.y += up * d;
        }
        if (l >= 0.001) {
            cam.getWorldDirection(fwd);
            cam.position.addScaledVector(fwd, l * 0.1);
            cam.position.y -= l * 0.02;
        }
        cam.updateMatrixWorld();
    };
    return r;
}

/* ---------------------------------------------------------------- the film of one room */

/* slow out of the cut and slow into the rest view: the whole move is seen (most of it after the fade) */
const easeTravel = gsap.parseEase('sine.inOut');
const easeTitle = gsap.parseEase('power1.inOut');

export function film(o: FilmOptions): Film {
    listen();
    const { stage, room, rest } = o;
    const kind = decideArrival(room, floor);
    const calm = calmMotion();
    const rig = rigOf(stage);
    let started = false;
    let moving = false;
    let titled: ReturnType<typeof titleCard> = null;
    let entry: LogEntry | null = null;
    let left = false;
    /* the opening film, while it plays (the title arrival only) */
    let reel: Reel | null = null;
    let reelReason = '';

    /* the move */
    let cam: Three = null;
    let look: Three = null;
    let lens: Three = null;
    let t0 = 0;
    let seconds = 0;
    let walk = 0;
    let ease = easeTravel;
    let phase = 0;
    let lastStep = 0;
    const hum = { k: 1 };

    /* life */
    let lifeOn = false;
    let lifeT = 0;
    let base = 1;
    let nextShimmer = 50 + Math.random() * 30;
    let wasRunning = false;

    const setLens = (fov: number) => {
        const c = stage.camera;
        if (!c || c.fov === fov) return;
        c.fov = fov;
        c.updateProjectionMatrix();
    };

    const toRest = () => {
        Object.assign(stage.rest, rest.camera);
        stage.look.set(rest.look.x, rest.look.y, rest.look.z);
        setLens(rest.fov);
    };

    const life = () => {
        if (lifeOn || left) return;
        lifeOn = true;
        base = stage.exposure ?? 1;
        if (!calm) gsap.to(rig.drift, { k: 1, duration: 5, ease: 'sine.inOut' });
    };

    const end = (how: 'done' | 'skipped', reason?: string) => {
        if (!moving && !titled) return;
        const wasMoving = moving;
        moving = false;
        if (wasMoving) toRest();
        gsap.killTweensOf(hum);
        hum.k = 1;
        o.hum.level(1);
        if (how === 'skipped') {
            /* a cut: the rest view at once, full light, the room's sound up */
            titled?.remove(true);
            titled = null;
            gsap.killTweensOf(stage, 'sway');
            stage.sway = 1;
            void o.fx.dark(0, 0.12);
            samples.hush(1, 0.6);
        } else if (wasMoving) {
            /* settle: the breathing and the look-around fade back in */
            gsap.to(stage, { sway: 1, duration: 1.4, ease: 'sine.inOut' });
        }
        if (entry && !entry.ended) {
            entry.ended = how;
            if (reason) entry.reason = reason;
        }
        if (active === self && !titled) active = null;
        life();
    };

    const begin = () => {
        started = true;
        if (kind === 'title' && !stage.lowQuality) {
            const r = playReel('opening-station', {
                low: () => !!stage.lowQuality,
                skippable: false,
                fadeIn: 0.5,
                fadeOut: 1.8,
                rate: qa.speed,
            });
            if (r.playing) {
                reel = r;
                active = self;
                /* the room waits in the dark under the film, its sound low */
                stage.pendingRelease?.kill();
                stage.home = null;
                gsap.killTweensOf(stage, 'walking,sway');
                stage.walking = 0;
                stage.sway = 0;
                void o.fx.dark(1, 0);
                samples.hush(0.15, 0.05);
                void r.ended.then((how) => {
                    reel = null;
                    if (left) return;
                    /* played through: the room fades up as the film fades out; failed: as if it never was;
                       skipped (a press, a key, a run): the rest view at once */
                    arrive();
                    if (how !== 'done' && how !== 'failed' && how !== 'none') end('skipped', reelReason || how);
                });
                return;
            }
        }
        arrive();
    };

    const arrive = () => {
        if (kind === 'none') {
            life();
            return;
        }
        const shot: ArrivalShot = kind === 'title' ? OPENING : (ARRIVALS[room] ?? OPENING);
        seconds = arrivalSeconds(shot, kind, !!stage.lowQuality) / Math.max(0.05, qa.speed);
        entry = { room, kind, seconds: +seconds.toFixed(2), calm, ended: null, at: performance.now() };
        qa.log.push(entry);
        active = self;
        /* take over from the engine's walk-in (Stage.enter) and anything left of the room before */
        stage.pendingRelease?.kill();
        stage.home = null;
        gsap.killTweensOf(stage.rest);
        gsap.killTweensOf(stage.look);
        gsap.killTweensOf(stage, 'walking,sway');
        stage.walking = 0;
        stage.sway = 0;
        if (stage.camera) gsap.killTweensOf(stage.camera);
        /* out of the dark */
        void o.fx.dark(1, 0);
        void o.fx.dark(0, kind === 'title' ? 2.2 : kind === 'travel' ? 0.9 : 0.6);
        /* the sound: the door behind you (a travel), the room's sound rising out of the hush */
        samples.hush(0.15, 0.05);
        samples.hush(1, Math.min(seconds, 4.5));
        hum.k = 0.25;
        o.hum.level(hum.k);
        gsap.to(hum, { k: 1, duration: Math.min(seconds, 4), ease: 'sine.in', onUpdate: () => o.hum.level(hum.k) });
        if (kind === 'travel') sound('latch', { volume: 0.32, rate: 0.85 });
        if (kind === 'title') titled = titleCard();
        if (calm) {
            /* no move: the room fades up at its rest view; the breathing comes back after the fade */
            toRest();
            moving = true;
            t0 = performance.now();
            walk = 0;
            cam = null;
            seconds = Math.min(seconds, 1.6);
            return;
        }
        const keys = [
            ...shot.keys,
            {
                camera: [rest.camera.x, rest.camera.y, rest.camera.z],
                look: [rest.look.x, rest.look.y, rest.look.z],
                fov: rest.fov,
            },
        ];
        const v = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
        cam = new THREE.CatmullRomCurve3(
            keys.map((key) => v(key.camera)),
            false,
            'centripetal',
        );
        look = new THREE.CatmullRomCurve3(
            keys.map((key) => v(key.look)),
            false,
            'centripetal',
        );
        lens = new THREE.CatmullRomCurve3(
            keys.map((key) => new THREE.Vector3(key.fov, 0, 0)),
            false,
            'catmullrom',
            0.5,
        );
        walk = shot.walk;
        ease = kind === 'title' ? easeTitle : easeTravel;
        phase = 0;
        lastStep = 0;
        moving = true;
        t0 = performance.now();
        place(0, 0);
    };

    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    const f = new THREE.Vector3();
    const place = (u: number, dt: number) => {
        const e = ease(u);
        cam.getPoint(e, p);
        look.getPoint(e, q);
        lens.getPoint(e, f);
        /* walking: the head's small bob and the footsteps, fading out as the walk ends */
        const w = walk > 0 ? Math.max(0, 1 - u / walk) : 0;
        const ww = w * w * (3 - 2 * w);
        if (ww > 0) {
            phase += dt * 7.4;
            p.y += (Math.abs(Math.sin(phase)) * 0.026 - 0.013) * ww;
            p.x += Math.sin(phase * 0.5) * 0.01 * ww;
            const step = Math.floor(phase / Math.PI);
            if (step !== lastStep) {
                lastStep = step;
                if (ww > 0.2)
                    sound(`step${1 + Math.floor(Math.random() * 3)}`, {
                        volume: 0.1 + 0.22 * ww,
                        rate: 0.88 + Math.random() * 0.1,
                    });
            }
        }
        stage.rest.x = p.x;
        stage.rest.y = p.y;
        stage.rest.z = p.z;
        stage.look.copy(q);
        setLens(f.x);
    };

    const self: Film = {
        kind,
        get playing() {
            return moving || !!titled || !!reel;
        },
        frame(dt) {
            if (left) return;
            if (!started) begin();
            const running = codeRunning();
            if (reel) {
                if (running) self.skip('run');
                return;
            }
            if (moving) {
                /* a run that got past the listeners (it never waits on a move) */
                if (running) end('skipped', 'run');
                else {
                    const u = Math.min(1, (performance.now() - t0) / (seconds * 1000));
                    if (cam) place(u, dt);
                    if (u >= 1) end('done');
                }
            }
            if (titled && !moving && entry?.ended) {
                /* the card fades by itself; the arrival counts as playing until it has gone */
                if (performance.now() - entry.at > 7000) {
                    titled = null;
                    if (active === self) active = null;
                }
            }
            /* the camera leans in a touch when code starts running, and back */
            if (running && !wasRunning && !calm) {
                gsap.killTweensOf(rig.lean);
                gsap.to(rig.lean, { k: 1, duration: 0.45, ease: 'sine.out' });
                gsap.to(rig.lean, { k: 0, duration: 1.4, delay: 0.55, ease: 'sine.inOut' });
            }
            wasRunning = running;
            if (!lifeOn) return;
            /* the light: the exposure breathes slowly and the night deepens a little over the minutes */
            lifeT += dt;
            const breath = 0.5 - 0.5 * Math.cos((lifeT * Math.PI * 2) / 75);
            const night = Math.min(1, lifeT / 480) * (0.04 + 0.01 * o.tier);
            stage.exposure = base * (1 - 0.045 * breath - night);
            const r = stage.renderer;
            if (r && stage.sway >= 0.9 && !stage.home && !gsap.isTweening(r)) r.toneMappingExposure = stage.exposure;
            /* now and then a tube shimmers, when nothing else is going on */
            if (lifeT > nextShimmer) {
                nextShimmer = lifeT + 45 + Math.random() * 40;
                if (!running && !o.frightPlaying() && !stage.home && stage.sway >= 0.9 && typedAgo() > 2)
                    o.lights.stutter('shimmer');
            }
        },
        exited() {
            floor.exited = room;
        },
        skip(reason) {
            if (reel) {
                reelReason = reason;
                reel.stop('skipped', 0.35);
                return;
            }
            if (!moving && !titled) return;
            if (!moving) {
                titled?.remove(true);
                titled = null;
                if (active === self) active = null;
                return;
            }
            end('skipped', reason);
        },
        stop() {
            left = true;
            reel?.stop('stopped', 0);
            reel = null;
            if (entry && !entry.ended) entry.ended = 'left';
            moving = false;
            titled?.remove(true);
            titled = null;
            gsap.killTweensOf(hum);
            gsap.killTweensOf(rig.drift);
            gsap.killTweensOf(rig.lean);
            rig.drift.k = 0;
            rig.lean.k = 0;
            if (active === self) active = null;
        },
    };
    return self;
}

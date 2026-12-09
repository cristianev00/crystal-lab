/* glint.ts  -  "you can touch this": now and then something you can click catches the light. A soft four-point star
   blooms and fades on it (about 0.8 s, every 6-9 s, each thing on its own beat), and a faint band of light sweeps
   over its face. Warm white, small, never an arrow or an icon: it reads as light on old paper, brass and glass.

   What glints: every pickable of the room (kit/station.ts hooks this in, and adopts the room's pickables as the room
   adds them), with these rules:
     - a hidden clue (one that nudges: room 5's notice, the bonus room's codebook) is a hunt: it glints only after
       HUNT seconds in the room, or once a hint of the room is open (the #hints box under the task), or in #teacher
     - a clue stops once it has been read (or found); a one-shot thing (userData.glintOnce: room 4's lamp, which only
       slides aside once) stops once used; anything else slows to every 15-20 s after its first use
     - the door to the next room glints only while it stands open
     - a thing that is hidden, or blocked (room 4's note under the lamp), does not glint
   Hover: the pointer over it (the engine's own hit test, so it agrees with the hand cursor) brightens its star and
   holds it, and lifts its surface a touch.
   Never during the arrival (kit/cinema.ts), a film (kit/reel.ts), a close-up, a door shot or a fright: quiet() says so.
   #calm / reduced motion: no bloom, a steady, very faint glow. Low tier: the star only (one sprite, no surface pass).

   Cost: one sprite per thing, drawn only while it shows (one shared canvas texture), and while it blooms or is hovered
   one additive copy of its face (it shares the face's geometry), never on the low tier.

   QA (window.__F4_GLINT__): off (true: nothing is drawn, for screenshots that must not change), warp (time runs this
   many times faster: the tests), list() (every glint of the room now). */
import * as THREE from 'three';
import { isCalm, isTeacher } from '../../../engine/flags.ts';
import { hit } from '../../../engine/render/picking.ts';
import type { Stage } from '../../../engine/render/stage.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

/* seconds in a room before a hidden clue starts to glint */
export const HUNT = 120;
/* one bloom, seconds */
export const BLOOM = 0.8;
/* seconds between blooms: [least, most]; after a repeatable thing's first use */
export const EVERY: readonly [number, number] = [6, 9];
export const EVERY_USED: readonly [number, number] = [15, 20];
/* the star's brightness held on hover, and the steady glow of #calm */
export const HOVER = 0.85;
export const CALM = 0.3;
/* the star's size as a share of the view's height (so it reads the same near and far) */
const SIZE = 0.085;
/* warm white; above 1 so the core passes the stage's bloom threshold (engine/render/stage.ts: 1.35) */
const STAR = new THREE.Color(1.0, 0.9, 0.74).multiplyScalar(2.2);
const SHEEN = new THREE.Color(1.0, 0.88, 0.7);
/* the surface pass: its peak during a bloom, and its level on hover */
const SWEEP = 0.5;
const SHEEN_HOVER = 0.3;

export type GlintKind = 'clue' | 'once' | 'repeat' | 'door';

/* what kit/clue.ts leaves on its hit box (userData.glint) */
export interface ClueGlint {
    clue: { readonly found: boolean; face: Three };
    /* a hunt: the clue nudges until found */
    hidden: boolean;
    blocked?: () => boolean;
    at: { x: number; y: number; z: number };
    normal: { x: number; y: number; z: number };
    /* the face's size, metres */
    w: number;
    h: number;
}

export interface Pickable {
    object: Three;
    react(): unknown;
    busy?: boolean;
}

export interface GlintEnv {
    /* nothing may glint now: an arrival, a film, a close-up, a door shot, a fright */
    quiet(): boolean;
    /* a hint of this room is open */
    hint(): boolean;
    teacher(): boolean;
    calm(): boolean;
    low(): boolean;
    /* the camera, for the star's size and the corner that faces you (none in the tests) */
    camera?(): Three | null;
}

export interface GlintOptions {
    group: Three;
    pickables: Pickable[];
    env: GlintEnv;
    door?: { object: Three; open(): boolean } | null;
    rand?: () => number;
}

export interface GlintInfo {
    name: string;
    kind: GlintKind;
    hidden: boolean;
    eligible: boolean;
    used: number;
    hover: boolean;
    /* the star's brightness now (0..1) */
    level: number;
    /* the star is drawn; the surface copies drawn */
    sprite: boolean;
    sheens: number;
    /* the sprite's scale now, and whether it blooms (calm: never) */
    scale: number;
    blooming: boolean;
}

export interface Glints {
    frame(dt: number): void;
    /* the pickable under the pointer (null: none) */
    hover(p: Pickable | null): void;
    /* a hidden clue may glint now (time, a hint or the teacher) */
    readonly armed: boolean;
    /* seconds in the room (QA warp included) */
    readonly time: number;
    /* draw calls this frame: sprites and surface copies shown */
    readonly drawn: number;
    state(): GlintInfo[];
    stop(): void;
}

/* ---------------------------------------------------------------- QA */

interface Qa {
    off: boolean;
    warp: number;
    list(): GlintInfo[];
    armed(): boolean;
    drawn(): number;
}
let current: Glints | null = null;
const qa: Qa = {
    off: false,
    warp: 1,
    list: () => current?.state() ?? [],
    armed: () => !!current?.armed,
    drawn: () => current?.drawn ?? 0,
};
if (typeof window !== 'undefined') (window as unknown as { __F4_GLINT__: Qa }).__F4_GLINT__ = qa;
export const glintQa = qa;

/* ---------------------------------------------------------------- the pictures (one canvas each, made once) */

let starTex: Three = null;
/* a soft core and four long thin rays, faint shorter diagonals: a point of light caught by a lens */
function starTexture(): Three {
    if (starTex || typeof document === 'undefined') return starTex;
    const S = 128;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d') as CanvasRenderingContext2D | null;
    if (!g) return null;
    g.globalCompositeOperation = 'lighter';
    const core = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    core.addColorStop(0, 'rgba(255,250,240,1)');
    core.addColorStop(0.05, 'rgba(255,240,212,0.75)');
    core.addColorStop(0.16, 'rgba(255,222,176,0.14)');
    core.addColorStop(0.45, 'rgba(255,210,160,0)');
    g.fillStyle = core;
    g.fillRect(0, 0, S, S);
    const ray = (angle: number, len: number, thin: number, a: number) => {
        g.save();
        g.translate(S / 2, S / 2);
        g.rotate(angle);
        g.scale(1, thin);
        const r = g.createRadialGradient(0, 0, 0, 0, 0, (S / 2) * len);
        r.addColorStop(0, `rgba(255,248,232,${a})`);
        r.addColorStop(0.35, `rgba(255,232,196,${a * 0.35})`);
        r.addColorStop(1, 'rgba(255,220,180,0)');
        g.fillStyle = r;
        g.beginPath();
        g.arc(0, 0, (S / 2) * len, 0, Math.PI * 2);
        g.fill();
        g.restore();
    };
    ray(0, 1, 0.035, 1);
    ray(Math.PI / 2, 1, 0.035, 1);
    ray(Math.PI / 4, 0.45, 0.06, 0.35);
    ray(-Math.PI / 4, 0.45, 0.06, 0.35);
    starTex = new THREE.CanvasTexture(c);
    starTex.colorSpace = THREE.SRGBColorSpace;
    return starTex;
}

let bandTex: Three = null;
/* the sweep: a faint floor with a soft bright band in the middle (offset moves it over the face; the edges clamp to the
   floor, so an offset off the face leaves an even lift: the hover) */
function bandTexture(): Three {
    if (bandTex || typeof document === 'undefined') return bandTex;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 4;
    const g = c.getContext('2d') as CanvasRenderingContext2D | null;
    if (!g) return null;
    const grad = g.createLinearGradient(0, 0, 128, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.3)');
    grad.addColorStop(0.38, 'rgba(255,255,255,0.3)');
    grad.addColorStop(0.5, 'rgba(255,255,255,1)');
    grad.addColorStop(0.62, 'rgba(255,255,255,0.3)');
    grad.addColorStop(1, 'rgba(255,255,255,0.3)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 4);
    bandTex = new THREE.CanvasTexture(c);
    bandTex.wrapS = bandTex.wrapT = THREE.ClampToEdgeWrapping;
    return bandTex;
}

/* ---------------------------------------------------------------- the envelope of one bloom */

const smooth = (x: number) => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
};
/* 0 → 1 → 0 over p in [0, 1]: a quick rise, a slower fade */
export function bloomEnvelope(p: number): number {
    if (p <= 0 || p >= 1) return 0;
    return p < 0.3 ? smooth(p / 0.3) : 1 - smooth((p - 0.3) / 0.7);
}

/* ---------------------------------------------------------------- one glint */

const noRaycast = () => {};
const box = new THREE.Box3();
const v = new THREE.Vector3();
const centre = new THREE.Vector3();
const dims = new THREE.Vector3();
const n = new THREE.Vector3();
const up = new THREE.Vector3();
const right = new THREE.Vector3();

interface Glint {
    p: Pickable;
    name: string;
    kind: GlintKind;
    clue: ClueGlint | null;
    hidden: boolean;
    used: number;
    hover: boolean;
    next: number;
    /* seconds into the bloom playing now (-1: none) */
    phase: number;
    level: number;
    sheen: number;
    sprite: Three;
    /* the face(s) the surface pass copies, and the copies once made */
    faces: Three[];
    copies: Three[];
    copyMat: Three;
    anchor: Three;
    blooming: boolean;
}

function visibleUp(o: Three, stopAt: Three): boolean {
    for (let x = o; x && x !== stopAt; x = x.parent) if (x.visible === false) return false;
    return true;
}

function meshesOf(root: Three, skip: Three = null): Three[] {
    const out: Three[] = [];
    root.traverse((m: Three) => {
        if (out.length >= 4 || !m.isMesh || m === skip || m.isSkinnedMesh || m.isInstancedMesh) return;
        if (m.userData?.glintCopy) return;
        const mat = m.material;
        if (!mat || Array.isArray(mat) || mat.visible === false || m.visible === false) return;
        out.push(m);
    });
    return out;
}

export function glints(o: GlintOptions): Glints {
    const rand = o.rand ?? Math.random;
    const list: Glint[] = [];
    const seen = new WeakSet<Pickable>();
    let t = 0;
    let hintSeen = false;
    let drawn = 0;
    let stopped = false;
    let hovered: Pickable | null = null;
    const between = (r: readonly [number, number]) => r[0] + (r[1] - r[0]) * rand();

    const armed = () => o.env.teacher() || hintSeen || t >= HUNT;

    function adopt(p: Pickable): void {
        seen.add(p);
        if (!p.object) return;
        const ud = p.object.userData ?? {};
        const clue = (ud.glint as ClueGlint | undefined) ?? null;
        const kind: GlintKind = clue
            ? 'clue'
            : o.door && p.object === o.door.object
              ? 'door'
              : ud.glintOnce
                ? 'once'
                : 'repeat';
        let faces: Three[];
        if (clue) faces = clue.clue.face ? [clue.clue.face] : [];
        else {
            faces = meshesOf(p.object);
            /* an invisible hit box on a thing (room 4's lamp): the thing's own meshes */
            const parent = p.object.parent;
            if (!faces.length && parent && parent !== o.group && !parent.isScene) faces = meshesOf(parent, p.object);
        }
        const sprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: starTexture(),
                color: STAR,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                fog: false,
            }),
        );
        sprite.visible = false;
        sprite.renderOrder = 31;
        sprite.raycast = noRaycast;
        sprite.name = `glint_${p.object.name || list.length}`;
        o.group.add(sprite);
        const g: Glint = {
            p,
            name: p.object.name || p.object.parent?.name || `${kind}${list.length}`,
            kind,
            clue,
            hidden: !!clue?.hidden,
            used: 0,
            hover: false,
            /* each on its own beat */
            next: 0.6 + rand() * EVERY[1],
            phase: -1,
            level: 0,
            sheen: 0,
            sprite,
            faces,
            copies: [],
            copyMat: null,
            anchor: new THREE.Vector3(),
            blooming: false,
        };
        /* a click counts as a use (the engine calls react on this same object) */
        const react = p.react;
        p.react = function (this: Pickable) {
            g.used++;
            g.next = t + between(EVERY_USED);
            return react.call(this);
        };
        list.push(g);
    }

    /* the thing may glint at all now (before quiet, hover and the beat) */
    function eligible(g: Glint): boolean {
        if (!visibleUp(g.p.object, o.group)) return false;
        if (g.clue) {
            if (g.clue.clue.found && g.hidden) return false;
            if (g.used > 0) return false;
            if (g.clue.blocked?.()) return false;
            if (g.hidden && !armed()) return false;
            return true;
        }
        if (g.kind === 'once' && g.used > 0) return false;
        if (g.kind === 'door' && !o.door?.open()) return false;
        return true;
    }

    /* where the star sits: on a clue card its top right corner, on another small flat card its middle, on anything else the top corner nearest you; a hair towards you */
    function place(g: Glint, cam: Three): void {
        if (g.clue) {
            /* a card: its top right corner, a little in (off the writing, against the darker wall round it) */
            const { at, normal, w, h } = g.clue;
            n.set(normal.x, normal.y, normal.z).normalize();
            up.set(0, 1, 0);
            if (Math.abs(n.y) > 0.8) up.set(0, 0, -1);
            right.crossVectors(up, n).normalize();
            up.crossVectors(n, right).normalize();
            g.anchor
                .set(at.x, at.y, at.z)
                .addScaledVector(right, w * 0.42)
                .addScaledVector(up, h * 0.38)
                .addScaledVector(n, 0.035);
            return;
        }
        box.makeEmpty();
        if (g.faces.length) for (const f of g.faces) box.expandByObject(f);
        else box.expandByObject(g.p.object);
        if (box.isEmpty()) return;
        box.getCenter(centre);
        box.getSize(dims);
        const big = Math.max(dims.x, dims.y, dims.z);
        const small = Math.min(dims.x, dims.y, dims.z);
        if (big < 0.9 && small < big * 0.15) g.anchor.copy(centre);
        else {
            let best = Number.POSITIVE_INFINITY;
            for (const x of [box.min.x, box.max.x])
                for (const z of [box.min.z, box.max.z]) {
                    v.set(x, box.max.y, z);
                    const d = cam ? v.distanceToSquared(cam.position) : -x - z;
                    if (d < best) {
                        best = d;
                        g.anchor.copy(v);
                    }
                }
            /* well in from the very corner, so it sits on the thing, not in the air beside it */
            g.anchor.lerp(v.set(centre.x, box.max.y, centre.z), 0.4);
        }
        if (cam) g.anchor.add(v.copy(cam.position).sub(g.anchor).setLength(0.03));
    }

    function makeCopies(g: Glint): void {
        if (g.copyMat || !g.faces.length) return;
        const band = g.clue ? bandTexture() : null;
        g.copyMat = new THREE.MeshBasicMaterial({
            color: SHEEN,
            map: band ? band.clone() : null,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
            fog: false,
            toneMapped: true,
        });
        if (g.copyMat.map) {
            g.copyMat.map.center.set(0.5, 0.5);
            g.copyMat.map.rotation = -0.45;
        }
        for (const f of g.faces) {
            const c = new THREE.Mesh(f.geometry, g.copyMat);
            c.userData.glintCopy = true;
            c.raycast = noRaycast;
            c.renderOrder = 30;
            c.visible = false;
            f.add(c);
            g.copies.push(c);
        }
    }

    const self: Glints = {
        frame(dtRaw) {
            if (stopped) return;
            const dt = dtRaw * (qa.warp || 1);
            t += dt;
            for (const p of o.pickables) if (!seen.has(p)) adopt(p);
            if (!hintSeen && o.env.hint()) hintSeen = true;
            const quiet = qa.off || o.env.quiet();
            const calm = o.env.calm();
            const low = o.env.low();
            const cam = o.env.camera?.() ?? null;
            const fov = cam?.fov ?? 50;
            drawn = 0;
            for (const g of list) {
                g.hover = !!hovered && g.p === hovered;
                const ok = eligible(g);
                let want = 0;
                let sheenWant = 0;
                g.blooming = false;
                if (!ok || quiet) {
                    g.phase = -1;
                    /* when it may again, it waits a moment of its own (they do not all flash together) */
                    if (g.next < t + 0.5) g.next = t + 0.5 + rand() * 2.5;
                } else if (g.hover) {
                    want = HOVER;
                    sheenWant = SHEEN_HOVER;
                    g.phase = -1;
                } else if (calm) {
                    want = CALM;
                } else {
                    if (g.phase < 0 && t >= g.next) {
                        g.phase = 0;
                        g.next = t + between(g.used > 0 ? EVERY_USED : EVERY);
                    }
                    if (g.phase >= 0) {
                        g.phase += dt;
                        const p = g.phase / BLOOM;
                        if (p >= 1) g.phase = -1;
                        else {
                            want = bloomEnvelope(p);
                            sheenWant = Math.sin(Math.PI * p) * SWEEP;
                            g.blooming = true;
                        }
                    }
                }
                /* a bloom follows its curve; hover, calm and quiet ease in and out */
                const rate = g.blooming ? 40 : quiet ? 14 : 8;
                const k = Math.min(1, dt * rate);
                g.level += (want - g.level) * k;
                g.sheen += (sheenWant - g.sheen) * k;
                if (g.level < 0.004 && want === 0) g.level = 0;
                if (g.sheen < 0.004 && sheenWant === 0) g.sheen = 0;

                const s = g.sprite;
                s.visible = g.level > 0;
                if (s.visible) {
                    place(g, cam);
                    s.position.copy(g.anchor);
                    const dist = cam ? cam.position.distanceTo(g.anchor) : 2.4;
                    const base = dist * 2 * Math.tan(((fov / 2) * Math.PI) / 180) * SIZE;
                    const p = g.blooming ? g.phase / BLOOM : 0;
                    const grow = g.blooming ? 0.5 + 0.5 * bloomEnvelope(p) : calm ? 0.6 : 0.95;
                    s.scale.setScalar(base * grow);
                    s.material.rotation = g.blooming ? 0.5 * p : 0;
                    s.material.opacity = Math.min(1, g.level);
                    drawn++;
                }
                /* the surface pass: never on the low tier, never in #calm unless hovered */
                const sheen = low || (calm && !g.hover) ? 0 : g.sheen;
                if (sheen > 0 && !g.copyMat) makeCopies(g);
                if (g.copyMat) {
                    g.copyMat.opacity = sheen;
                    if (g.copyMat.map) {
                        /* the band crosses the face during a bloom; off the face (an even lift) on hover */
                        g.copyMat.map.offset.x = g.blooming ? 0.75 - 1.5 * (g.phase / BLOOM) : 2;
                    }
                    for (const c of g.copies) {
                        c.visible = sheen > 0;
                        if (c.visible) drawn++;
                    }
                }
            }
        },
        hover(p) {
            hovered = p;
        },
        get armed() {
            return armed();
        },
        get time() {
            return t;
        },
        get drawn() {
            return drawn;
        },
        state: () =>
            list.map((g) => ({
                name: g.name,
                kind: g.kind,
                hidden: g.hidden,
                eligible: eligible(g),
                used: g.used,
                hover: g.hover,
                level: +g.level.toFixed(3),
                sprite: !!g.sprite.visible,
                sheens: g.copies.filter((c) => c.visible).length,
                scale: +g.sprite.scale.x.toFixed(4),
                blooming: g.blooming,
            })),
        stop() {
            if (stopped) return;
            stopped = true;
            for (const g of list) {
                g.sprite.parent?.remove(g.sprite);
                g.sprite.material.dispose();
                for (const c of g.copies) c.parent?.remove(c);
                g.copyMat?.map?.dispose();
                g.copyMat?.dispose();
            }
            list.length = 0;
            if (current === self) current = null;
        },
    };
    for (const p of o.pickables) adopt(p);
    current = self;
    return self;
}

/* ---------------------------------------------------------------- the station's hook */

/* nothing glints now: the arrival or another camera move, a film, a close-up, a door shot, a fright */
export function glintQuiet(s: {
    arrival: boolean;
    film: boolean;
    closeUp: boolean;
    sway: number;
    walking?: number;
    fright: boolean;
}): boolean {
    return s.arrival || s.film || s.closeUp || s.sway < 0.9 || (s.walking ?? 0) > 0 || s.fright;
}

/* #calm or reduced motion: kit/cinema.ts calmMotion(), the same test (not imported: cinema.ts pulls in the audio,
   which needs a window, and the unit tests run without one) */
function calmMotion(): boolean {
    if (isCalm()) return true;
    try {
        return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    } catch {
        return false;
    }
}

const reelPlaying = (): boolean => {
    const r = (globalThis as unknown as { __F4_REEL__?: { active(): string | null } }).__F4_REEL__;
    return !!r?.active();
};

const hintOpen = (): boolean =>
    typeof document !== 'undefined' && (document.getElementById('hints')?.childElementCount ?? 0) > 0;

/* kit/station.ts: the room's glints, with the pointer watched for hover (the engine's own hit test) */
export function stationGlints(o: {
    stage: Stage;
    group: Three;
    pickables: Pickable[];
    door?: { object: Three; open(): boolean } | null;
    arrival(): boolean;
    fright(): boolean;
}): Glints {
    const stage = o.stage;
    const g = glints({
        group: o.group,
        pickables: o.pickables,
        door: o.door,
        env: {
            quiet: () =>
                glintQuiet({
                    arrival: o.arrival(),
                    film: reelPlaying(),
                    closeUp: !!stage.home,
                    sway: stage.sway,
                    walking: stage.walking,
                    fright: o.fright(),
                }),
            hint: hintOpen,
            teacher: isTeacher,
            calm: calmMotion,
            low: () => !!stage.lowQuality,
            camera: () => stage.camera ?? null,
        },
    });
    const el = stage.container as HTMLElement | undefined;
    if (!el?.addEventListener) return g;
    let last = 0;
    const move = (e: PointerEvent) => {
        const now = performance.now();
        if (now - last < 60) return;
        last = now;
        /* only buttons up: a drag is looking around */
        g.hover(e.buttons ? null : (hit(stage, e) as Pickable | null));
    };
    const leave = () => g.hover(null);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    const stop = g.stop;
    return Object.assign(g, {
        stop() {
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerleave', leave);
            stop();
        },
    });
}

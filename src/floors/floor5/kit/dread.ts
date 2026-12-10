/* dread.ts  -  when Floor 5's frights come. A copy of Floor 4's kit/dread.ts (Floor 4 files are never edited): the
   only changes are the 惊吓 key it reads (./scares.ts: escape5.scares, not escape4.scares) and its QA name
   (window.__F5_DREAD__). What follows is Floor 4's text.

   When Floor 4's frights come. One director per room: it keeps a list of the room's frights and starts one
   now and then, only when all of these hold:
   - the 惊吓 switch is on and the URL has no #calm (scares.ts scaresOn); with it off, nothing here ever starts
   - no code is running, and the last run ended more than GRACE seconds ago (the verdict is read in peace)
   - no close-up, door shot or finale (quiet())
   - the student has not typed for a few seconds (a fright in the middle of a line of code is wasted, and unkind)
   The dread grows from room to room (`tier` 1 … 5): small wrong things in the hall, the strong ones on the platform.
   Each fright has its own earliest time in the room, its weight, and whether it may come again in the same visit.

   Looking: look() says where the student is looking (the camera's forward direction) and whether the pointer is on
   the 3D window; frights use it to come where the student is not looking (kit/apparition.ts) and to start only when
   the student is watching the 3D window (`watching`).

   A fright is an async function given a control: ctl.alive() turns false the moment it is cancelled (a run starts, the
   room is left, the switch goes off); ctl.wait(s) waits and says whether it is still alive; ctl.undo(fn) registers what
   puts the room back (lights, Felix, the picture), run at its end or at once when cancelled.

   QA (window.__F5_DREAD__): log (every fright that started: room, id, time), warp (time runs this many times faster,
   for the tests), fire(id) (start one now, even with the switch off: the screenshots), list(). */
import type { Stage } from '../../../engine/render/stage.ts';
import { codeRunning, scaresOn } from './scares.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface Ctl {
    alive(): boolean;
    wait(seconds: number): Promise<boolean>;
    /* started by hand (QA fire, the screenshots): skip the waiting for the right moment */
    readonly forced: boolean;
    undo(fn: () => void): void;
}

export interface Fright {
    id: string;
    /* the earliest tier (room) it belongs to; informational */
    tier?: number;
    /* seconds of quiet time in the room before it may come */
    after?: number;
    /* how likely, against the others that may come now */
    weight?: number;
    /* once per visit (default true) */
    once?: boolean;
    /* only when the student is watching the 3D window (the pointer on it lately) */
    watching?: boolean;
    /* an extra condition (e.g. "looking at the carriage") */
    when?: () => boolean;
    run(ctl: Ctl): Promise<void>;
}

export interface DreadOptions {
    stage: Stage;
    room: number;
    quiet(): boolean;
    frights: Fright[];
    /* seconds of quiet time before the first fright, and between frights */
    first: number;
    gap: [number, number];
}

export interface Dread {
    frame(dt: number): void;
    /* stop the fright that is playing (it puts the room back), and wait a little before the next */
    cancel(): void;
    /* start one by id now (QA and the screenshots; ignores the switch) */
    fire(id: string): Promise<void>;
    readonly playing: string | null;
    stop(): void;
}

/* ---------------------------------------------------------------- the page-wide watch on the student */

const GRACE = 7;
const page = { lastKey: -1e9, lastScene: -1e9, lastRun: -1e9, running: false };
const nowS = () => performance.now() / 1000;
let watched = false;
function watchPage(): void {
    if (watched || typeof window === 'undefined') return;
    watched = true;
    window.addEventListener(
        'keydown',
        (e) => {
            const t = e.target as Element | null;
            if (/^Arrow/.test(e.key) && !t?.closest?.('.cm-editor, input, textarea')) page.lastScene = nowS();
            else page.lastKey = nowS();
        },
        true,
    );
    window.addEventListener(
        'pointermove',
        (e) => {
            const scene = document.getElementById('scene');
            if (scene?.contains(e.target as Node)) page.lastScene = nowS();
        },
        { passive: true },
    );
}

/* seconds since the student last typed, and since the pointer was last on the 3D window */
export const typedAgo = (): number => nowS() - page.lastKey;
export const sceneAgo = (): number => nowS() - page.lastScene;

/* ---------------------------------------------------------------- where the student looks */

const fwd = new (class {
    x = 0;
    y = 0;
    z = -1;
})();
/* the camera's forward direction (unit), and the angle (radians) from it to a point */
export function lookDir(stage: Stage): { x: number; y: number; z: number } {
    const cam = stage.camera as Three;
    if (!cam) return fwd;
    const e = cam.matrixWorld.elements as number[];
    const x = -(e[8] as number);
    const y = -(e[9] as number);
    const z = -(e[10] as number);
    const n = Math.hypot(x, y, z) || 1;
    fwd.x = x / n;
    fwd.y = y / n;
    fwd.z = z / n;
    return fwd;
}
export function angleTo(stage: Stage, p: { x: number; y: number; z: number }): number {
    const cam = stage.camera as Three;
    if (!cam) return Math.PI;
    const d = lookDir(stage);
    const c = cam.position;
    const vx = p.x - c.x;
    const vy = p.y - c.y;
    const vz = p.z - c.z;
    const n = Math.hypot(vx, vy, vz) || 1;
    return Math.acos(Math.max(-1, Math.min(1, (vx * d.x + vy * d.y + vz * d.z) / n)));
}
/* where a world point is around your head, for spook.place's `at` (x right, y up, z behind you) */
export function heard(stage: Stage, p: { x: number; y: number; z: number }): [number, number, number] {
    const cam = stage.camera as Three;
    if (!cam) return [0, 0, -2];
    const e = cam.matrixWorldInverse.elements as number[];
    return [
        (e[0] as number) * p.x + (e[4] as number) * p.y + (e[8] as number) * p.z + (e[12] as number),
        (e[1] as number) * p.x + (e[5] as number) * p.y + (e[9] as number) * p.z + (e[13] as number),
        (e[2] as number) * p.x + (e[6] as number) * p.y + (e[10] as number) * p.z + (e[14] as number),
    ];
}
/* is p inside the camera's view (with a margin in radians: positive = well inside) */
export function inView(stage: Stage, p: { x: number; y: number; z: number }, margin = 0): boolean {
    const cam = stage.camera as Three;
    if (!cam) return false;
    const v = p;
    /* in camera space: project with the camera's own matrices */
    const e = cam.matrixWorldInverse.elements as number[];
    const x = (e[0] as number) * v.x + (e[4] as number) * v.y + (e[8] as number) * v.z + (e[12] as number);
    const y = (e[1] as number) * v.x + (e[5] as number) * v.y + (e[9] as number) * v.z + (e[13] as number);
    const z = (e[2] as number) * v.x + (e[6] as number) * v.y + (e[10] as number) * v.z + (e[14] as number);
    if (z >= -0.05) return false;
    const half = ((cam.fov as number) * Math.PI) / 360;
    const ax = Math.atan2(Math.abs(x), -z);
    const ay = Math.atan2(Math.abs(y), -z);
    const hx = Math.atan(Math.tan(half) * (cam.aspect as number));
    return ax < hx - margin && ay < half - margin;
}

/* ---------------------------------------------------------------- QA */

interface Qa {
    log: { room: number; id: string; at: number }[];
    warp: number;
    fire(id: string): Promise<void>;
    list(): string[];
    playing(): string | null;
}
const qa: Qa = {
    log: [],
    warp: 1,
    fire: async () => {},
    list: () => [],
    playing: () => null,
};
if (typeof window !== 'undefined') (window as unknown as { __F5_DREAD__: Qa }).__F5_DREAD__ = qa;

/* ---------------------------------------------------------------- the director */

export function dread(o: DreadOptions): Dread {
    watchPage();
    let t = 0;
    let quietT = 0;
    let next = o.first;
    let playing: { id: string; forced: boolean; cancel(): void } | null = null;
    const done = new Set<string>();
    let stopped = false;

    const start = (f: Fright, forced = false): Promise<void> => {
        if (playing) playing.cancel();
        let alive = true;
        const undos: (() => void)[] = [];
        const finish = () => {
            alive = false;
            for (const fn of undos.splice(0).reverse()) {
                try {
                    fn();
                } catch {
                    /* keep going: the rest still puts the room back */
                }
            }
        };
        const ctl: Ctl = {
            forced,
            alive: () => alive && !stopped && (forced || scaresOn()),
            wait: (s) =>
                new Promise((ok) => {
                    const end = nowS() + s / Math.max(1, qa.warp);
                    const tick = () => {
                        if (!ctl.alive()) ok(false);
                        else if (nowS() >= end) ok(true);
                        else setTimeout(tick, 30);
                    };
                    tick();
                }),
            undo: (fn) => {
                undos.push(fn);
            },
        };
        const me = { id: f.id, forced, cancel: finish };
        playing = me;
        done.add(f.id);
        qa.log.push({ room: o.room, id: f.id, at: Math.round(t * 10) / 10 });
        return f
            .run(ctl)
            .catch(() => {})
            .finally(() => {
                finish();
                if (playing === me) playing = null;
            });
    };

    const self: Dread = {
        frame(dt) {
            if (stopped) return;
            const w = Math.max(1, qa.warp);
            t += dt * w;
            if (codeRunning()) page.lastRun = nowS();
            if (playing) {
                /* the switch went off, or code runs: stop at once */
                if ((!scaresOn() && !playing.forced) || codeRunning()) self.cancel();
                return;
            }
            if (!scaresOn()) return;
            const graced = nowS() - page.lastRun > GRACE / w;
            if (o.quiet() || !graced) return;
            const typing = typedAgo() < 3 / w;
            if (typing) return;
            quietT += dt * w;
            if (quietT < next) return;
            const watching = sceneAgo() < 6 / w;
            const can = o.frights.filter(
                (f) =>
                    !(f.once !== false && done.has(f.id)) &&
                    quietT >= (f.after ?? 0) &&
                    (!f.watching || watching) &&
                    (!f.when || f.when()),
            );
            if (!can.length) {
                next = quietT + 4;
                return;
            }
            let r = Math.random() * can.reduce((s, f) => s + (f.weight ?? 1), 0);
            const pick =
                can.find((f) => {
                    r -= f.weight ?? 1;
                    return r <= 0;
                }) ?? (can[0] as Fright);
            next = quietT + o.gap[0] + Math.random() * (o.gap[1] - o.gap[0]);
            start(pick);
        },
        cancel() {
            const p = playing;
            playing = null;
            p?.cancel();
            next = Math.max(next, quietT + 8);
        },
        fire(id) {
            const f = o.frights.find((x) => x.id === id);
            return f ? start(f, true) : Promise.resolve();
        },
        get playing() {
            return playing?.id ?? null;
        },
        stop() {
            stopped = true;
            self.cancel();
            if (qa.fire === self.fire) {
                qa.fire = async () => {};
                qa.list = () => [];
                qa.playing = () => null;
            }
        },
    };
    qa.fire = (id) => self.fire(id);
    qa.list = () => o.frights.map((f) => f.id);
    qa.playing = () => self.playing;
    return self;
}

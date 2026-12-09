/* reach.ts  -  every Floor 4 pickable is easy to hit. In the small 3D window a ticket, a note or a luggage label is a
   few pixels across, and the engine's picking (engine/render/picking.ts) only takes a click that lands exactly on its
   geometry. Here each pickable gets a reach on the screen: its projected bounding box, padded (more for small things,
   less for big ones) to at least MIN px each way from its middle.

   How, without touching the engine: each pickable's object gets one invisible child (an Object3D named 'reach', no
   geometry, so nothing draws it and nothing measures it) whose raycast() answers for the whole room. On the stage's
   own raycaster (the engine's hit test: the click, the hand cursor, the glint's hover) the first such call of a ray
   decides once which thing the pointer means, and only that thing's child reports a hit, nearer than anything else
   (distance -1), so the engine's "first hit, walk up to its pickable" lands on it. Any other raycaster (kit/props.ts
   looking for the baked wall) gets nothing from it.

   Which thing: of the things whose reach holds the pointer, the one with the lowest score: its distance from the
   pointer to its own (unpadded) box plus a share of its size, so the nearer thing wins where reaches overlap, and a
   small thing beats a big one round it. What the pointer is exactly on (the real geometry, as before) still counts:
   a thing more than BEHIND metres behind that surface cannot reach through it, and the thing under the pointer is
   always in the running. Not given a reach: a thing that is hidden (it or a parent; an invisible hit box - a mesh with
   an invisible material - counts as shown, as it always has), or a clue that is blocked (room 4's note under the lamp).
   Where no thing reaches, the engine's own hit stands.

   kit/station.ts adopts every pickable of the room (once built, and each frame for ones added later), so a new
   pickable gets its reach with no code of its own. */
import * as THREE from 'three';
import type { Stage } from '../../../engine/render/stage.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

/* px added round a small thing, and round a big one (between, it eases from one to the other) */
export const PAD = 22;
export const PAD_BIG = 6;
/* the half-size (px) up to which a thing counts as small, and from which it counts as big */
const SMALL = 40;
const LARGE = 160;
/* least half-size of a reach, px: a thing a few pixels across still takes a click about MIN px off its middle */
export const MIN = 32;
/* how much a thing's size (sqrt of its area, px) adds to its score: the smaller of two things under the pointer wins */
export const SIZE = 0.25;
/* metres: a thing further than this behind the surface under the pointer does not reach through it */
export const BEHIND = 0.12;

export interface Rect {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

/* the padding round a thing of this (unpadded) box, px */
export function padFor(r: Rect): number {
    const half = Math.max(r.x1 - r.x0, r.y1 - r.y0) / 2;
    if (half <= SMALL) return PAD;
    if (half >= LARGE) return PAD_BIG;
    return PAD + ((PAD_BIG - PAD) * (half - SMALL)) / (LARGE - SMALL);
}

/* the reach of a thing: its box padded, at least MIN px each way from its middle */
export function reachOf(r: Rect): Rect {
    const pad = padFor(r);
    const cx = (r.x0 + r.x1) / 2;
    const cy = (r.y0 + r.y1) / 2;
    const hw = Math.max((r.x1 - r.x0) / 2 + pad, MIN);
    const hh = Math.max((r.y1 - r.y0) / 2 + pad, MIN);
    return { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh };
}

/* px from a point to a box (0 inside it) */
export function gap(r: Rect, x: number, y: number): number {
    const dx = Math.max(r.x0 - x, 0, x - r.x1);
    const dy = Math.max(r.y0 - y, 0, y - r.y1);
    return Math.hypot(dx, dy);
}

export function inside(r: Rect, x: number, y: number): boolean {
    return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
}

export interface Candidate {
    /* its box on the screen, px (unpadded) */
    rect: Rect;
    /* metres from the camera to the nearest point of its box */
    near: number;
}

/* Which candidate the pointer at (x, y) means (its index, -1: none). `under` is what the pointer is exactly on (the
   real geometry): its index and how far away that surface is; null when it is on nothing. */
export function choose(
    cands: readonly (Candidate | null)[],
    x: number,
    y: number,
    under: { index: number; distance: number } | null = null,
): number {
    let best = -1;
    let bestScore = Number.POSITIVE_INFINITY;
    cands.forEach((c, i) => {
        if (!c) return;
        const isUnder = under?.index === i;
        if (!isUnder && !inside(reachOf(c.rect), x, y)) return;
        if (!isUnder && under && c.near > under.distance + BEHIND) return;
        const w = c.rect.x1 - c.rect.x0;
        const h = c.rect.y1 - c.rect.y0;
        const score = (isUnder ? 0 : gap(c.rect, x, y)) + SIZE * Math.sqrt(Math.max(0, w * h));
        if (score < bestScore) {
            bestScore = score;
            best = i;
        }
    });
    if (best < 0 && under) return under.index;
    return best;
}

/* ---------------------------------------------------------------- the room's reaches */

interface Pickable {
    object: Three;
    react(): unknown;
    busy?: boolean;
}

export interface Reach {
    /* give every pickable not seen yet its reach (cheap: call it each frame) */
    adopt(): void;
    /* QA: which pickable (index) the pointer at client px (x, y) would hit now, as the engine would */
    pick(x: number, y: number): number;
    stop(): void;
}

/* is it shown? (an invisible hit box - a mesh whose material is invisible - counts as shown: it is meant unseen) */
function shown(o: Three): boolean {
    const hitBox = o.isMesh && o.material && !Array.isArray(o.material) && o.material.visible === false;
    if (!hitBox && o.visible === false) return false;
    for (let x = o.parent; x; x = x.parent) if (x.visible === false) return false;
    return true;
}

const box = new THREE.Box3();
const part = new THREE.Box3();
const corner = new THREE.Vector3();
const eye = new THREE.Vector3();

/* the thing's box on the screen (client px) and how near it is, or null (nothing to measure, or partly behind you) */
function measure(o: Three, cam: Three, view: DOMRect): Candidate | null {
    box.makeEmpty();
    o.updateWorldMatrix(true, true);
    o.traverse((m: Three) => {
        if (!m.geometry || m.userData?.glintCopy || m.isSprite) return;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        if (!m.geometry.boundingBox) return;
        part.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
        box.union(part);
    });
    if (box.isEmpty()) return null;
    const rect: Rect = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (let k = 0; k < 8; k++) {
        corner.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z);
        /* a corner behind the lens: its projection means nothing */
        eye.copy(corner).applyMatrix4(cam.matrixWorldInverse);
        if (eye.z > -(cam.near ?? 0.01)) return null;
        corner.project(cam);
        const px = view.left + ((corner.x + 1) / 2) * view.width;
        const py = view.top + ((1 - corner.y) / 2) * view.height;
        rect.x0 = Math.min(rect.x0, px);
        rect.y0 = Math.min(rect.y0, py);
        rect.x1 = Math.max(rect.x1, px);
        rect.y1 = Math.max(rect.y1, py);
    }
    cam.getWorldPosition(eye);
    return { rect, near: box.distanceToPoint(eye) };
}

const blocked = (o: Three): boolean => !!o.userData?.glint?.blocked?.();

export function reach(stage: Stage, pickables: Pickable[]): Reach {
    const seen = new WeakSet<Pickable>();
    const proxies: Three[] = [];
    let stopped = false;
    /* the decision for the ray now: [origin, direction], when, and which pickable */
    const lastO = new THREE.Vector3(Number.NaN, 0, 0);
    const lastD = new THREE.Vector3();
    let lastAt = 0;
    let winner: Pickable | null = null;
    let deciding = false;
    const ndc = new THREE.Vector3();

    function decide(raycaster: Three): Pickable | null {
        const cam = raycaster.camera ?? stage.camera;
        const el = stage.container as HTMLElement | undefined;
        if (!cam || !el?.getBoundingClientRect) return null;
        const view = el.getBoundingClientRect();
        if (!view.width || !view.height) return null;
        cam.updateMatrixWorld();
        /* where the ray points on the screen */
        ndc.copy(raycaster.ray.origin).add(raycaster.ray.direction).project(cam);
        const x = view.left + ((ndc.x + 1) / 2) * view.width;
        const y = view.top + ((1 - ndc.y) / 2) * view.height;
        /* what the pointer is exactly on (the engine's own test, the reaches left out) */
        let under: { index: number; distance: number } | null = null;
        deciding = true;
        try {
            const hits = raycaster.intersectObjects(pickables.map((p) => p.object).filter(Boolean), true);
            for (const h of hits) {
                let found = -1;
                for (let o = h.object; o && found < 0; o = o.parent) found = pickables.findIndex((p) => p.object === o);
                if (found >= 0) {
                    under = { index: found, distance: h.distance };
                    break;
                }
            }
        } finally {
            deciding = false;
        }
        const cands = pickables.map((p) =>
            p.object && shown(p.object) && !blocked(p.object) ? measure(p.object, cam, view) : null,
        );
        const i = choose(cands, x, y, under);
        return i >= 0 ? (pickables[i] ?? null) : null;
    }

    function proxyFor(p: Pickable): Three {
        const proxy = new THREE.Object3D();
        proxy.name = 'reach';
        proxy.userData.reach = true;
        proxy.raycast = (raycaster: Three, intersects: Three[]) => {
            if (stopped || deciding || raycaster !== stage.raycaster) return;
            const now = performance.now();
            const ray = raycaster.ray;
            if (!ray.origin.equals(lastO) || !ray.direction.equals(lastD) || now - lastAt > 30) {
                lastO.copy(ray.origin);
                lastD.copy(ray.direction);
                lastAt = now;
                winner = decide(raycaster);
            }
            if (winner !== p) return;
            intersects.push({ distance: -1, point: ray.origin.clone(), object: proxy });
        };
        return proxy;
    }

    function adopt(): void {
        if (stopped) return;
        for (const p of pickables) {
            if (seen.has(p) || !p.object?.add) continue;
            seen.add(p);
            const proxy = proxyFor(p);
            p.object.add(proxy);
            proxies.push(proxy);
        }
    }

    return {
        adopt,
        pick(x, y) {
            const el = stage.container as HTMLElement;
            const cam = stage.camera;
            if (!el || !cam) return -1;
            const r = el.getBoundingClientRect();
            const v = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
            stage.raycaster.setFromCamera(v, cam);
            lastAt = 0;
            const p = decide(stage.raycaster);
            return p ? pickables.indexOf(p) : -1;
        },
        stop() {
            stopped = true;
            for (const p of proxies) p.parent?.remove(p);
            proxies.length = 0;
        },
    };
}

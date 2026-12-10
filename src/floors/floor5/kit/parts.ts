/* parts.ts  -  the pieces every Floor 5 room scene takes from its baked room (first written for room 4, now shared by
   rooms 4, 5 and 6):
   - face(): a face of the baked room whose picture is drawn here, on a canvas (its own material: the bake shares one
     per kind);
   - hitBox(): an invisible click box of w × h × d metres, square to the world, hung under the thing it stands for;
   - lanterns(): the red paper lanterns of the room (marker role `lantern`: props mesh, glow), each with a level
     0 (out) … 1 (lit) and the candle's flutter, drawn by frame();
   - flame(): an oil lamp's flame (marker role `flame`), that flickers and can gutter;
   - leaves(): a door of two leaves (marker role `door`: props leaf / open and leaf2 / open2), as one BakedDoor that
     the door shot (Floor 4's kit/doorShot.ts) opens.
   Moving parts turn about their node's origin: the Blender rooms put each one's origin where it hangs from (the
   marker's `hang`: a hook, the top, the hinge), so nothing here moves an origin. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type { BakedDoor, BakedRoom } from '../../../engine/assets/bakedRoom.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface Face {
    canvas: HTMLCanvasElement;
    g: CanvasRenderingContext2D;
    mesh: Three;
    material: Three;
    redraw(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): void;
}

export function face(node: Three, w: number, h: number, tint = 1): Face | null {
    let mesh: Three = null;
    node?.traverse((o: Three) => {
        if (!mesh && o.isMesh) mesh = o;
    });
    if (!mesh) return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d') as CanvasRenderingContext2D;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false; /* glTF UVs: v = 0 at the top */
    tex.anisotropy = 8;
    const mat = mesh.material.clone();
    mat.userData = { ...mesh.material.userData };
    mat.map = tex;
    mat.color.setScalar(tint);
    mat.needsUpdate = true;
    mesh.material = mat;
    return {
        canvas,
        g,
        mesh,
        material: mat,
        redraw(draw) {
            g.clearRect(0, 0, w, h);
            draw(g, w, h);
            tex.needsUpdate = true;
        },
    };
}

/* an invisible hit box of w × h × d metres centred at a world point, square to the world, hung under `parent` (so the
   glint finds the thing's own meshes beside it: Floor 4's kit/glint.ts looks at the hit box's parent) */
export function hitBox(parent: Three, at: { x: number; y: number; z: number }, w: number, h: number, d: number): Three {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    parent.updateWorldMatrix(true, false);
    box.position.copy(parent.worldToLocal(new THREE.Vector3(at.x, at.y, at.z)));
    const q = new THREE.Quaternion();
    parent.getWorldQuaternion(q);
    box.quaternion.copy(q.invert());
    const s = new THREE.Vector3();
    parent.getWorldScale(s);
    box.scale.set(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1));
    parent.add(box);
    return box;
}

/* ------------------------------------------------------------------ the lanterns */

export interface Lantern {
    id: string;
    /* where it hangs (world) */
    at: { x: number; y: number; z: number };
    /* 0 out … 1 lit */
    on: { k: number };
    mat: Three;
    base: Three;
    glow: Three | null;
    glowBase: number;
    seed: number;
}

export interface Lanterns {
    list: Lantern[];
    byId(id: string): Lantern | undefined;
    /* the candles' flutter and the levels, every frame (`still`: the low tier holds them steady) */
    frame(t: number, still: boolean): void;
    /* every lantern lit again at once */
    relight(): void;
}

/* `brightest`: the paper's brightest channel (the stage blooms above 1.35) */
export function lanterns(room: BakedRoom, ids: readonly string[], brightest = 0.85): Lanterns {
    const list: Lantern[] = ids.map((id, k) => {
        const m = room.markers.require('lantern', id);
        const lm = room.node(String(m.props.mesh));
        const mat = lm.material.clone();
        mat.userData = { ...lm.material.userData };
        const base = (mat.userData.colorBase ?? mat.color).clone();
        /* a deeper red than the paper's own colour, so it stays red under the tone mapping */
        base.g *= 0.42;
        base.b *= 0.3;
        base.multiplyScalar(brightest / Math.max(0.001, ...base.toArray()));
        lm.material = mat;
        const gn = room.node(String(m.props.glow));
        let glow: Three = null;
        if (gn?.material) {
            glow = gn.material.clone();
            glow.userData = { ...gn.material.userData };
            glow.depthWrite = false;
            glow.polygonOffset = true;
            glow.polygonOffsetFactor = -2;
            glow.polygonOffsetUnits = -2;
            gn.material = glow;
            gn.renderOrder = 2;
        }
        return {
            id,
            at: { ...m.position },
            on: { k: 1 },
            mat,
            base,
            glow,
            glowBase: glow?.opacity ?? 1,
            seed: k * 1.7 + 0.3,
        };
    });
    return {
        list,
        byId: (id) => list.find((l) => l.id === id),
        frame(t, still) {
            for (const l of list) {
                /* a candle behind paper: a slow breathing and a quick small flutter */
                const f = still
                    ? 1
                    : 1 + 0.05 * Math.sin(t * 2.1 + l.seed * 3) + 0.035 * Math.sin(t * 9.7 + l.seed * 11);
                const k = l.on.k;
                l.mat.color.copy(l.base).multiplyScalar(0.05 + 0.95 * k * f);
                if (l.glow) {
                    l.glow.opacity = l.glowBase * k * (still ? 1 : 0.92 + 0.08 * f);
                    l.glow.visible = l.glow.opacity > 0.003;
                }
            }
        },
        relight() {
            for (const l of list) {
                gsap.killTweensOf(l.on);
                l.on.k = 1;
            }
        },
    };
}

/* ------------------------------------------------------------------ an oil lamp's flame */

export interface Flame {
    node: Three;
    /* 1 burning … 0 out; the flicker rides on it */
    level: { k: number };
    frame(t: number, still: boolean): void;
    /* the flame shrinks and shudders, as in a draught, then steadies (seconds) */
    gutter(seconds?: number): Promise<void>;
}

export function flame(room: BakedRoom, id: string): Flame | null {
    const m = room.markers.get('flame', id);
    const node = m ? room.node(String(m.props.node)) : null;
    if (!node?.material) return null;
    node.material = node.material.clone();
    const base = node.material.color.clone();
    const level = { k: 1 };
    return {
        node,
        level,
        frame(t, still) {
            const f = still ? 1 : 1 + 0.08 * Math.sin(t * 13.3) + 0.05 * Math.sin(t * 7.1 + 1);
            const k = level.k;
            node.scale.set(0.6 + 0.4 * k, Math.max(0.05, k) * f, 0.6 + 0.4 * k);
            node.material.color.copy(base).multiplyScalar((0.92 + 0.12 * f) * Math.max(0.05, k));
            node.visible = k > 0.02;
        },
        async gutter(seconds = 2.2) {
            gsap.killTweensOf(level);
            await gsap
                .timeline()
                .to(level, { k: 0.25, duration: 0.25, ease: 'power2.in' })
                .to(level, { k: 0.7, duration: 0.18 })
                .to(level, { k: 0.15, duration: 0.3 })
                .to(level, { k: 0.5, duration: 0.25 })
                .to(level, { k: 1, duration: Math.max(0.3, seconds - 1), ease: 'sine.out' });
        },
    };
}

/* ------------------------------------------------------------------ a door of two leaves */

export function leaves(room: BakedRoom, id: string): BakedDoor {
    const m = room.markers.require('door', id);
    const one = room.node(String(m.props.leaf));
    const two = m.props.leaf2 ? room.node(String(m.props.leaf2)) : null;
    if (!one) throw new Error(`${room.name}: door ${id} names leaf ${m.props.leaf}, which is not in the room`);
    const open1 = Number(m.props.open) || 1.4;
    const open2 = Number(m.props.open2) || -open1;
    /* k: 0 shut … 1 open */
    const swing = { k: 0 };
    const apply = () => {
        one.rotation.set(0, swing.k * open1, 0);
        two?.rotation.set(0, swing.k * open2, 0);
    };
    const to = (k: number, duration: number, ease: string) =>
        gsap.to(swing, { k, duration, ease, onUpdate: apply }) as unknown as Promise<void>;
    return {
        marker: m,
        leaf: one,
        at: { x: m.position.x, z: m.position.z },
        get angle() {
            return one.rotation.y;
        },
        set(angle: number) {
            swing.k = open1 ? angle / open1 : 0;
            apply();
        },
        open: async (duration = 1.6) => {
            await to(1, duration, 'power2.inOut');
        },
        close: async (duration = 0.8) => {
            await to(0, duration, 'power2.in');
        },
        rattle: async () => {
            const k = swing.k;
            await gsap
                .timeline({ onUpdate: apply })
                .to(swing, { k: k + 0.025, duration: 0.05 })
                .to(swing, { k: Math.max(0, k - 0.008), duration: 0.05 })
                .to(swing, { k: k + 0.018, duration: 0.05 })
                .to(swing, { k, duration: 0.08 });
        },
    };
}

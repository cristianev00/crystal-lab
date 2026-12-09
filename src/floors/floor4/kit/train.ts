/* train.ts  -  the last train of the finale: one old green passenger carriage (绿皮车).

   The carriage is the generated YZ22 model (art/train-car.glb, kit/art.ts: 14.9 m long, 4.43 m from the rail to its
   roof, 24k triangles, one 2048 px colour map) when it loaded: modelTrain() below. Its blank plate under the windows
   carries the 水牌 (郑州 → 巩县); its front door gets a sliding leaf and a lit doorway; it is painted unlit like the
   baked rooms, its colour lit in the shader by a soft light from above and the platform side (its own normals), grime
   towards the bottom, and its curtained windows glowing warm (the pale, unsaturated texels in the window band). Draw
   calls: the body, the leaf, the board, the two halos, the spill of window light: six, as before.

   Without the model (it failed to load), the carriage made in code, as before:
   Unlit like the baked rooms, so its shape is painted into vertex colours: a soft light from above and from the
   platform side, the rounded roof getting darker over its curve, grime towards the bottom. Dark green body with a cream
   band and two yellow lines, a row of lit windows (seat backs and a valance inside), sliding doors at both ends with
   steps, a grey roof with vents, bogies with four wheels each, the underframe, a cab end with two windows, one headlamp
   over them and two marker lamps, and red tail lamps at the back. A 水牌 (destination board) on the side.

   Draw calls: the whole body is ONE merged mesh (vertex colours); the sliding door leaf a second; the destination board
   a third; one halo sprite for the headlamp and one for the tail lamps; a soft strip of window light on the platform.
   Six in all.

   It runs along the x axis: its front (the cab) is at local x = 0 and the body goes back along +x, so it comes in from
   +x (path.train0, in the dark beyond the platform's open end) to its stop and leaves towards −x, into the tunnel mouth
   the room adds at the platform's far end (tunnelMouth()). While it leaves it also fades to dark, so it is gone before
   its front could reach anything solid.

   arrive(from, to) drives it in and brakes; openDoor(), closeDoor(); leave() takes it out along −x. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Trip } from '../data.ts';
import { model } from './art.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface Train {
    group: Three;
    /* where its door is, along x from the front (the boy walks to it) */
    doorX: number;
    /* the side of the body at the door, along z from the track centre (the doorway's sill) */
    halfWidth: number;
    arrive(from: Three, to: Three, seconds?: number): Promise<void>;
    openDoor(seconds?: number): Promise<void>;
    closeDoor(seconds?: number): Promise<void>;
    leave(distance?: number, seconds?: number): Promise<void>;
    /* jump to the end: gone */
    gone(): void;
}

/* the soft round glow of a lamp */
function glowTexture(): Three {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,250,230,1)');
    grad.addColorStop(0.18, 'rgba(255,236,200,0.6)');
    grad.addColorStop(0.5, 'rgba(255,220,170,0.12)');
    grad.addColorStop(1, 'rgba(255,220,170,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* the destination board (水牌): white enamel, black characters, like the boards hung on the side of old carriages:
   郑州 → 巩县 large, the pinyin small under it (ZHENGZHOU — GONGXIAN; no year, a board names only the stations); with
   no trip, just 末班车 → 家 */
export function boardTexture(trip: Trip | null, h = 96): Three {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = h;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const k = h / 96;
    g.fillStyle = '#e9e6dc';
    g.fillRect(0, 0, 512, h);
    g.strokeStyle = '#2a2a28';
    g.lineWidth = 5;
    g.strokeRect(5, 5, 502, h - 10);
    g.fillStyle = '#1c1c1a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const CJK = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    if (!trip) {
        g.font = `700 ${Math.round(46 * Math.min(k, 1.3))}px ${CJK}`;
        g.fillText('末班车 → 家', 256, h * 0.52, 480);
    } else {
        g.font = `700 ${Math.round(44 * Math.min(k, 1.35))}px ${CJK}`;
        g.fillText(`${trip.from.zh} → ${trip.to.zh}`, 256, h * 0.41, 480);
        g.font = `700 ${Math.round(21 * Math.min(k, 1.3))}px "DIN Condensed","Arial Narrow",Arial,sans-serif`;
        g.fillText(`${trip.from.pinyin}  —  ${trip.to.pinyin}`, 256, h * 0.78, 470);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

/* a soft strip of warm window light on the platform beside the train (moves with it) */
function spillTexture(windows: number[], length: number): Three {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 32;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    for (const x of windows) {
        const px = (x / length) * 512;
        const grad = g.createRadialGradient(px, 0, 2, px, 0, 26);
        grad.addColorStop(0, 'rgba(255,214,150,0.55)');
        grad.addColorStop(1, 'rgba(255,214,150,0)');
        g.fillStyle = grad;
        g.fillRect(px - 30, 0, 60, 32);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* Paint a part: every vertex gets the part's colour times a little fake light (unlit material, so this is all the
   shading it has). Non-indexed, position + normal + color only, so all parts merge. */
const LIGHT = new THREE.Vector3(0.25, 1, 0.75).normalize();
function painted(
    geo: Three,
    color: string | number,
    { glow = 1, flat = false }: { glow?: number; flat?: boolean } = {},
) {
    const g = (geo.index ? geo.toNonIndexed() : geo) as Three;
    g.deleteAttribute('uv');
    g.deleteAttribute('uv1');
    if (!g.attributes.normal) g.computeVertexNormals();
    const base = new THREE.Color(color);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    const n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
        n.fromBufferAttribute(nor, i);
        const y = pos.getY(i);
        /* glow > 1: a lamp or a lit window, no shading */
        let k = glow;
        if (!flat && glow <= 1) {
            const lambert = Math.max(0, n.dot(LIGHT));
            k = 0.42 + 0.58 * lambert;
            /* grime and the dark under the platform towards the bottom, a little sheen near the eaves */
            k *= THREE.MathUtils.clamp(0.62 + 0.13 * (y + 0.9), 0.5, 1.08);
        }
        col[i * 3] = base.r * k;
        col[i * 3 + 1] = base.g * k;
        col[i * 3 + 2] = base.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
}

/* a box from its size and its centre */
const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number) =>
    new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);

/* a flat quad on the side of the body (facing +z or −z), at depth z */
const sideQuad = (w: number, h: number, x: number, y: number, z: number, side: number) => {
    const q = new THREE.PlaneGeometry(w, h);
    if (side < 0) q.rotateY(Math.PI);
    return q.translate(x, y, z);
};

export function train({
    length = 16,
    width = 3.0,
    side = 1,
    trip = null,
}: {
    length?: number;
    width?: number;
    side?: 1 | -1;
    /* where the destination board says it goes */
    trip?: Trip | null;
} = {}): Train {
    const carriage = model('train-car');
    if (carriage) return modelTrain(carriage, side, trip);
    const group = new THREE.Group();
    group.name = 'last_train';
    const L = length;
    const hw = width / 2;
    const RAIL = -0.95; /* the rail top, below the platform (y 0) */
    const BOTTOM = -0.55; /* the bottom of the body side */
    const EAVE = 2.55;
    const CROWN = 3.05;
    const GREEN = '#1f4a33';
    const CREAM = '#cdbf94';
    const YELLOW = '#c9a43a';
    const ROOF = '#5b605c';
    const DARK = '#151816';
    const parts: Three[] = [];

    /* the body and its rounded roof: one cross-section, extruded along x */
    const shape = new THREE.Shape();
    shape.moveTo(-hw, BOTTOM);
    shape.lineTo(hw, BOTTOM);
    shape.lineTo(hw, EAVE);
    const arc = 14;
    for (let i = 1; i <= arc; i++) {
        const a = (i / arc) * Math.PI;
        /* a flattened arch: steeper at the eaves, nearly flat on top */
        shape.lineTo(Math.cos(a) * hw, EAVE + Math.sin(a) ** 0.7 * (CROWN - EAVE));
    }
    shape.lineTo(-hw, BOTTOM);
    const shell = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: false, steps: 1, curveSegments: 1 });
    /* extruded along +z; this turn puts the extrusion along +x (the section is symmetric, so its x may become −z) */
    shell.rotateY(Math.PI / 2);
    {
        /* body green below the eaves, roof grey above */
        const g = shell.toNonIndexed();
        g.computeVertexNormals();
        const pos = g.attributes.position;
        const roofIdx: number[] = [];
        const bodyIdx: number[] = [];
        for (let t = 0; t < pos.count; t += 3) {
            const y = (pos.getY(t) + pos.getY(t + 1) + pos.getY(t + 2)) / 3;
            (y > EAVE + 0.01 ? roofIdx : bodyIdx).push(t);
        }
        const pick = (idx: number[]) => {
            const out = new THREE.BufferGeometry();
            const p = new Float32Array(idx.length * 9);
            const n = new Float32Array(idx.length * 9);
            idx.forEach((t, k) => {
                for (let j = 0; j < 9; j++) {
                    p[k * 9 + j] = (g.attributes.position.array as Float32Array)[t * 3 + j] as number;
                    n[k * 9 + j] = (g.attributes.normal.array as Float32Array)[t * 3 + j] as number;
                }
            });
            out.setAttribute('position', new THREE.BufferAttribute(p, 3));
            out.setAttribute('normal', new THREE.BufferAttribute(n, 3));
            return out;
        };
        parts.push(painted(pick(bodyIdx), GREEN), painted(pick(roofIdx), ROOF));
    }

    const zs = side * (hw + 0.004); /* on the platform side of the body */
    const zs2 = side * (hw + 0.008);
    /* the cream band behind the windows, a yellow line under it and one over it */
    parts.push(painted(sideQuad(L - 0.1, 1.05, L / 2, 1.42, zs, side), CREAM, { flat: true, glow: 0.62 }));
    parts.push(painted(sideQuad(L - 0.1, 0.06, L / 2, 0.78, zs, side), YELLOW, { flat: true, glow: 0.7 }));
    parts.push(painted(sideQuad(L - 0.1, 0.05, L / 2, 2.08, zs, side), YELLOW, { flat: true, glow: 0.7 }));
    /* the same lines on the far side (seen when it comes round) */
    parts.push(painted(sideQuad(L - 0.1, 0.06, L / 2, 0.78, -zs, -side), YELLOW, { flat: true, glow: 0.45 }));

    /* the doors: one near each end; the front one (by the cab) is the one that opens */
    const doorX = 2.1;
    const doorW = 0.9;
    const backDoorX = L - 1.2;
    /* windows: between the doors, lit, each with seat backs and a valance inside */
    const windows: number[] = [];
    const pitch = 1.28;
    const first = doorX + 1.25;
    for (let x = first; x < backDoorX - 0.9; x += pitch) windows.push(x);
    const WIN = { w: 0.98, h: 0.82, y: 1.46 };
    for (const x of windows) {
        parts.push(
            painted(sideQuad(WIN.w + 0.1, WIN.h + 0.1, x, WIN.y, zs2, side), '#2a2d28', { flat: true, glow: 0.7 }),
        );
        parts.push(painted(sideQuad(WIN.w, WIN.h, x, WIN.y, zs2 + side * 0.003, side), '#eaa960', { glow: 0.98 }));
        /* seat backs, and a dark valance at the top */
        parts.push(
            painted(sideQuad(WIN.w, WIN.h * 0.3, x, WIN.y - WIN.h * 0.35, zs2 + side * 0.006, side), '#3a2f22', {
                glow: 0.9,
            }),
        );
        parts.push(
            painted(sideQuad(WIN.w, 0.1, x, WIN.y + WIN.h / 2 - 0.05, zs2 + side * 0.006, side), '#4a3a28', {
                glow: 0.9,
            }),
        );
    }
    /* the doorways: the front one lit inside (seen when the leaf slides away), the back one shut */
    parts.push(painted(sideQuad(doorW, 1.95, doorX, 0.98, zs, side), '#d99f5e', { glow: 0.95 }));
    parts.push(painted(sideQuad(doorW + 0.08, 2.03, backDoorX, 0.98, zs2, side), '#18392a', { flat: true, glow: 0.8 }));
    parts.push(painted(sideQuad(0.42, 0.5, backDoorX, 1.55, zs2 + side * 0.003, side), '#eaa960', { glow: 0.98 }));
    /* steps under the doors */
    for (const x of [doorX, backDoorX]) parts.push(painted(box(doorW, 0.06, 0.3, x, -0.28, side * (hw - 0.1)), DARK));

    /* the roof: vents along the top and a rain gutter at each eave */
    for (let x = 1.8; x < L - 1; x += 2.6) {
        parts.push(painted(new THREE.CylinderGeometry(0.16, 0.2, 0.2, 10).translate(x, CROWN + 0.08, 0), '#6a6f6a'));
        parts.push(painted(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 10).translate(x, CROWN + 0.19, 0), '#6a6f6a'));
    }
    for (const s of [-1, 1]) parts.push(painted(box(L, 0.05, 0.06, L / 2, EAVE + 0.02, s * (hw + 0.02)), '#2a2e2b'));

    /* the underframe, its boxes, and the two bogies with four wheels each */
    parts.push(painted(box(L - 1.2, 0.32, width - 0.5, L / 2, BOTTOM - 0.16, 0), DARK));
    for (const x of [L * 0.38, L * 0.55])
        parts.push(painted(box(1.6, 0.42, width - 0.9, x, BOTTOM - 0.3, 0), '#20231f'));
    const wheel = (x: number, z: number) =>
        painted(
            new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16).rotateX(Math.PI / 2).translate(x, RAIL + 0.42, z),
            '#2b2a27',
        );
    for (const bx of [2.6, L - 2.6]) {
        parts.push(painted(box(2.5, 0.28, width - 0.7, bx, RAIL + 0.6, 0), '#1b1d1b'));
        for (const s of [-1, 1]) {
            parts.push(painted(box(2.6, 0.22, 0.12, bx, RAIL + 0.48, s * 0.86), '#232522'));
            for (const ax of [-0.9, 0.9]) parts.push(wheel(bx + ax, s * 0.72));
            /* the springs: two short coils on each side */
            for (const ax of [-0.35, 0.35])
                parts.push(
                    painted(
                        new THREE.CylinderGeometry(0.11, 0.11, 0.24, 8).translate(bx + ax, RAIL + 0.78, s * 0.86),
                        '#3a3c38',
                    ),
                );
        }
    }

    /* the cab end at x = 0: two dark windows, a headlamp over them, two marker lamps, a buffer beam and coupler */
    const cabSide = (w: number, h: number, y: number, z: number, color: string, glow = 0.85) => {
        const q = new THREE.PlaneGeometry(w, h).rotateY(-Math.PI / 2).translate(-0.006, y, z);
        return painted(q, color, { glow });
    };
    parts.push(cabSide(width - 0.08, 0.06, 0.78, 0, YELLOW, 0.7));
    for (const z of [-0.68, 0.68]) {
        parts.push(cabSide(1.0, 0.72, 1.72, z, '#22282a', 0.85));
        parts.push(cabSide(0.92, 0.64, 1.72, z, '#0b0f12', 1));
    }
    parts.push(cabSide(0.5, 0.5, 2.62, 0, '#101312', 1));
    parts.push(painted(box(0.24, 0.42, width - 0.2, -0.12, BOTTOM + 0.05, 0), '#2c1a14'));
    parts.push(painted(box(0.5, 0.18, 0.28, -0.3, BOTTOM - 0.05, 0), DARK));
    /* the lamps themselves: bright (they bloom) */
    const lampDisc = (r: number, y: number, z: number, x = -0.012) =>
        new THREE.CircleGeometry(r, 18).rotateY(-Math.PI / 2).translate(x, y, z);
    {
        const head = painted(lampDisc(0.17, 2.62, 0), '#ffffff', { glow: 1 });
        const c = head.attributes.color.array as Float32Array;
        for (let i = 0; i < c.length; i += 3) {
            c[i] = 5;
            c[i + 1] = 4.7;
            c[i + 2] = 4;
        }
        parts.push(head);
        for (const z of [-1.1, 1.1]) {
            const m = painted(lampDisc(0.07, 0.4, z), '#ffffff', { glow: 1 });
            (m.attributes.color.array as Float32Array).fill(3.2);
            parts.push(m);
        }
    }
    /* the back end: a gangway, the tail lamps */
    parts.push(painted(box(0.25, 2.2, 1.2, L + 0.12, 1.0, 0), '#101210'));
    for (const z of [-1.1, 1.1]) {
        const tail = new THREE.CircleGeometry(0.08, 14).rotateY(Math.PI / 2).translate(L + 0.012, 0.4, z);
        const m = painted(tail, '#ffffff', { glow: 1 });
        const c = m.attributes.color.array as Float32Array;
        for (let i = 0; i < c.length; i += 3) {
            c[i] = 3.4;
            c[i + 1] = 0.25;
            c[i + 2] = 0.15;
        }
        parts.push(m);
    }

    const bodyMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const body = new THREE.Mesh(mergeGeometries(parts, false), bodyMat);
    body.name = 'train_body';
    for (const p of parts) p.dispose();
    group.add(body);

    /* the front door's leaf: green with a small lit window; it slides back along the body */
    const leafParts = [
        painted(box(doorW + 0.04, 2.0, 0.04, 0, 0, 0), '#1d4430'),
        painted(sideQuad(0.4, 0.5, 0, 0.55, side * 0.022, side), '#eaa960', { glow: 0.98 }),
        painted(sideQuad(doorW - 0.1, 0.05, 0, -0.2, side * 0.022, side), YELLOW, { flat: true, glow: 0.7 }),
    ];
    const leaf = new THREE.Mesh(mergeGeometries(leafParts, false), bodyMat);
    leaf.position.set(doorX, 0.98, side * (hw + 0.035));
    group.add(leaf);

    /* the destination board, hung on the side under the middle windows (where the old green carriages carry it), in
       the finale camera's view */
    const boardMat = new THREE.MeshBasicMaterial({
        map: boardTexture(trip),
        color: new THREE.Color(0.85, 0.85, 0.82),
    });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.32), boardMat);
    if (side < 0) board.rotation.y = Math.PI;
    board.position.set(L * 0.5, 0.47, side * (hw + 0.02));
    group.add(board);

    const { halo, red } = halos(group, [-0.2, 2.62], [L + 0.2, 0.4]);
    const spill = windowSpill(group, windows, L, side, hw);

    group.visible = false;

    /* the fade to dark as it goes: 1 = as built, 0 = black and its lamps out */
    const applyFade = (k: number) => {
        bodyMat.color.setScalar(k);
        boardMat.color.setRGB(0.85 * k, 0.85 * k, 0.82 * k);
        halo.material.opacity = 0.95 * k;
        red.material.opacity = 0.85 * Math.min(1, k * 1.6);
        spill.material.opacity = 0.85 * k;
    };
    return motion({ group, leaf, doorX, doorW, halfWidth: hw, applyFade });
}

/* what both carriages do: come in and brake, slide the door, leave fading to dark, be gone */
function motion(o: {
    group: Three;
    leaf: Three;
    doorX: number;
    doorW: number;
    halfWidth: number;
    applyFade(k: number): void;
}): Train {
    const { group, leaf, doorW } = o;
    const leafAt = leaf.position.x;
    const fade = { k: 1 };
    const applyFade = () => o.applyFade(fade.k);
    const self: Train = {
        group,
        doorX: o.doorX,
        halfWidth: o.halfWidth,
        async arrive(from, to, seconds = 6) {
            gsap.killTweensOf(fade);
            fade.k = 1;
            applyFade();
            group.position.set(from.x, 0, from.z);
            group.visible = true;
            await gsap.to(group.position, { x: to.x, duration: seconds, ease: 'power3.out' });
        },
        async openDoor(seconds = 0.9) {
            await gsap.to(leaf.position, { x: leafAt + doorW + 0.02, duration: seconds, ease: 'power2.inOut' });
        },
        async closeDoor(seconds = 0.7) {
            await gsap.to(leaf.position, { x: leafAt, duration: seconds, ease: 'power2.inOut' });
        },
        async leave(distance = 30, seconds = 4.5) {
            /* away along −x, faster and faster; it fades to dark in the second half, so it is gone (black, lamps
               out) before its front reaches the end of the platform */
            gsap.to(fade, {
                k: 0,
                duration: seconds * 0.55,
                delay: seconds * 0.45,
                ease: 'power1.in',
                onUpdate: applyFade,
            });
            await gsap.to(group.position, { x: `-=${distance}`, duration: seconds, ease: 'power2.in' });
            group.visible = false;
        },
        gone() {
            gsap.killTweensOf(group.position);
            gsap.killTweensOf(leaf.position);
            gsap.killTweensOf(fade);
            leaf.position.x = leafAt;
            group.visible = false;
        },
    };
    return self;
}

/* the halos: one sprite for the headlamp, one for the pair of tail lamps */
function halos(group: Three, front: [number, number], back: [number, number]): { halo: Three; red: Three } {
    const glow = glowTexture();
    const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: glow,
            color: new THREE.Color(1, 0.95, 0.85),
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }),
    );
    halo.scale.set(2.6, 2.6, 1);
    halo.position.set(front[0], front[1], 0);
    group.add(halo);
    const red = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: glow,
            color: new THREE.Color(1, 0.12, 0.08),
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }),
    );
    red.scale.set(3.2, 0.9, 1);
    red.position.set(back[0], back[1], 0);
    group.add(red);
    return { halo, red };
}

/* the window light falling on the platform beside it */
function windowSpill(group: Three, windows: number[], L: number, side: number, hw: number): Three {
    const spill = new THREE.Mesh(
        new THREE.PlaneGeometry(L, 1.1),
        new THREE.MeshBasicMaterial({
            map: spillTexture(windows, L),
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }),
    );
    spill.rotation.x = -Math.PI / 2;
    if (side < 0) spill.rotation.z = Math.PI;
    spill.position.set(L / 2, 0.012, side * (hw + 0.55));
    group.add(spill);
    return spill;
}

/* ---------------------------------------------------------------- the carriage model (art/train-car.glb) */

/* its own measures (scripts/assets: measured on the converted GLB, metres; y from the rail up, x from its front end):
   the front door, the plate under the windows, the windows' centres and band, the side's face */
const CAR = {
    rail: -0.95,
    door: { x: 0.92, w: 0.75, y0: 1.1, y1: 3.18 },
    plate: { x: 7.57, y: 1.48, w: 1.42, h: 0.4, z: 1.505 },
    side: 1.46,
    windows: [2.13, 3.43, 4.73, 5.87, 6.92, 8.2, 9.85, 11.15, 12.58],
    band: [1.97, 2.86] as const,
};

/* the carriage's paint: its colour, lit in the shader (unlit material: no scene lights), the curtained windows warm */
function carriagePaint(src: Three): Three {
    const m = new THREE.MeshBasicMaterial({ map: src.map ?? null, color: new THREE.Color(1, 1, 1) });
    m.name = 'train-car';
    m.onBeforeCompile = (shader: Three) => {
        shader.vertexShader = `varying vec3 f4N;\nvarying float f4Y;\n${shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n f4N = normal;\n f4Y = position.y;',
        )}`;
        shader.fragmentShader = `varying vec3 f4N;\nvarying float f4Y;\n${shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            {
                vec3 n = normalize( f4N );
                float k = 0.42 + 0.58 * max( 0.0, dot( n, normalize( vec3( 0.25, 1.0, 0.75 ) ) ) );
                k *= clamp( 0.62 + 0.13 * ( f4Y - 0.05 ), 0.5, 1.08 );
                vec3 c = diffuseColor.rgb;
                float hi = max( c.r, max( c.g, c.b ) );
                float lo = min( c.r, min( c.g, c.b ) );
                float sat = hi > 0.001 ? ( hi - lo ) / hi : 0.0;
                float win = smoothstep( 0.32, 0.5, hi / max( diffuse.r, 0.001 ) ) * ( 1.0 - smoothstep( 0.12, 0.24, sat ) )
                    * step( ${CAR.band[0].toFixed(2)}, f4Y ) * step( f4Y, ${CAR.band[1].toFixed(2)} ) * step( 0.2, n.z * n.z );
                vec3 warm = vec3( 1.0, 0.6, 0.28 ) * ( 0.95 + 0.9 * hi / max( diffuse.r, 0.001 ) ) * diffuse.r;
                diffuseColor.rgb = mix( c * k, warm, win );
            }`,
        )}`;
    };
    m.customProgramCacheKey = () => 'f4-train-car';
    return m;
}

function modelTrain(src: Three, side: 1 | -1, trip: Trip | null): Train {
    const group = new THREE.Group();
    group.name = 'last_train';
    let mesh: Three = null;
    src.traverse((o: Three) => {
        if (o.isMesh && !mesh) mesh = o;
    });
    const bodyMat = carriagePaint(mesh.material);
    const body = new THREE.Mesh(mesh.geometry, bodyMat);
    body.name = 'train_body';
    mesh.updateWorldMatrix(true, false);
    body.applyMatrix4(mesh.matrixWorld);
    mesh.geometry.computeBoundingBox();
    const L = mesh.geometry.boundingBox.max.x;
    const hw = CAR.side;
    /* the model's +z side faces the platform; on the other side it is turned about its middle */
    const car = new THREE.Group();
    car.add(body);
    car.position.y = CAR.rail;
    if (side < 0) {
        car.rotation.y = Math.PI;
        car.position.x = L;
    }
    group.add(car);
    const sideX = (x: number) => (side < 0 ? L - x : x);
    const D = CAR.door;
    const doorX = sideX(D.x);
    const doorW = D.w;
    const doorH = D.y1 - D.y0;
    const doorY = CAR.rail + (D.y0 + D.y1) / 2;
    /* the lit doorway behind the leaf, and the leaf: green, its small window lit, it slides back along the body */
    const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const doorway = new THREE.Mesh(
        painted(sideQuad(doorW - 0.04, doorH - 0.06, 0, 0, 0, side), '#d99f5e', { glow: 0.95 }),
        lightMat,
    );
    doorway.position.set(doorX, doorY, side * (hw - 0.03));
    group.add(doorway);
    const leafParts = [
        painted(box(doorW + 0.04, doorH, 0.04, 0, 0, 0), '#1b3f2c'),
        painted(sideQuad(0.4, 0.5, 0, doorH * 0.5 - 0.47, side * 0.022, side), '#eaa960', { glow: 0.98 }),
    ];
    const leaf = new THREE.Mesh(mergeGeometries(leafParts, false), lightMat);
    leaf.position.set(doorX, doorY, side * (hw + 0.02));
    group.add(leaf);
    /* the 水牌 on the blank plate under the windows */
    const P = CAR.plate;
    const boardMat = new THREE.MeshBasicMaterial({
        map: boardTexture(trip, Math.round((512 * P.h) / P.w)),
        color: new THREE.Color(0.85, 0.85, 0.82),
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
    });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(P.w - 0.04, P.h - 0.03), boardMat);
    if (side < 0) board.rotation.y = Math.PI;
    board.position.set(sideX(P.x), CAR.rail + P.y, side * (P.z + 0.004));
    group.add(board);
    const { halo, red } = halos(group, [-0.3, 1.5], [L + 0.2, 0.15]);
    const spill = windowSpill(group, CAR.windows.map(sideX), L, side, hw);
    group.visible = false;
    const applyFade = (k: number) => {
        bodyMat.color.setScalar(k);
        lightMat.color.setScalar(k);
        boardMat.color.setRGB(0.85 * k, 0.85 * k, 0.82 * k);
        halo.material.opacity = 0.95 * k;
        red.material.opacity = 0.85 * Math.min(1, k * 1.6);
        spill.material.opacity = 0.85 * k;
    };
    return motion({ group, leaf, doorX, doorW, halfWidth: hw, applyFade });
}

/* The tunnel mouth at the far (left) end of the platform: a black opening over the track in an arched concrete frame,
   standing just in front of the end wall, so the train goes into the dark instead of into a wall. Two draw calls. */
export function tunnelMouth({
    x,
    z,
    width = 4.0,
    top = 3.4,
    bottom = -1.4,
    facing = 1,
}: {
    x: number;
    z: number;
    width?: number;
    top?: number;
    bottom?: number;
    /* the side the platform is on along x: +1 when the mouth faces +x */
    facing?: 1 | -1;
}): Three {
    const g = new THREE.Group();
    g.name = 'tunnel_mouth';
    const hw = width / 2;
    const spring = top - hw * 0.55;
    /* the opening: a rectangle under a segmental arch */
    const hole = new THREE.Shape();
    hole.moveTo(-hw, bottom);
    hole.lineTo(hw, bottom);
    hole.lineTo(hw, spring);
    for (let i = 1; i <= 16; i++) {
        const a = (i / 16) * Math.PI;
        hole.lineTo(Math.cos(a) * hw, spring + Math.sin(a) * (top - spring));
    }
    hole.lineTo(-hw, bottom);
    const dark = new THREE.Mesh(new THREE.ShapeGeometry(hole), new THREE.MeshBasicMaterial({ color: '#000000' }));
    /* the frame: a wider arch with the opening cut out */
    const frame = new THREE.Shape();
    const fw = hw + 0.35;
    frame.moveTo(-fw, bottom);
    frame.lineTo(fw, bottom);
    frame.lineTo(fw, top + 0.45);
    frame.lineTo(-fw, top + 0.45);
    frame.lineTo(-fw, bottom);
    frame.holes.push(hole);
    const ring = new THREE.Mesh(
        new THREE.ShapeGeometry(frame),
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#3b3d3a').multiplyScalar(0.55) }),
    );
    ring.position.z = 0.004;
    g.add(dark, ring);
    /* the shapes are drawn in (z, y); turn them to face along x */
    g.rotation.y = facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.position.set(x, 0, z);
    return g;
}

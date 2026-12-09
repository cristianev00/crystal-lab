/* clue.ts  -  a room's hidden clue, drawn per PC on the clue face the Blender room carries (marker role `clue`: the
   node clue_<id> with its own baked material clue_<id>_d, uv 0..1 over the face, u along the width, v up).

   The face keeps its baked lightmap (it is lit like the wall it hangs on); only its picture changes: a canvas drawn
   from this PC's data (draw(g, w, h)). Click it: the camera moves in close enough to read it, and the clue is written
   into the notebook (kit/notebook.ts). Until it is found it glows now and then: first after the marker's nudge_after
   seconds (about a minute), then every 45 s, never while code runs and never during a close-up. Like Floor 3's
   clue() (src/levels/floor3/hall.js), whose glow and notebook event this follows. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import type { Lens, LensShot } from './lens.ts';
import { codeRunning } from './scares.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export interface ClueOptions {
    draw: Draw;
    /* canvas width in pixels (the height follows the face) */
    px?: number;
    /* the close-up (default: straight in front of the face, filling about 70 % of the view) */
    focus?: LensShot;
    /* seconds before the first glow (default: the marker's nudge_after; 0 = never glows) and between glows */
    nudgeAfter?: number;
    every?: number;
    /* already found on this PC (no glow) */
    found?: boolean;
    /* the face cannot be clicked yet (room 4: under the lamp) */
    blocked?: () => boolean;
    /* found now (write the notebook) */
    onFound?: () => void;
    /* read (every click) */
    onRead?: () => void;
    /* the face's brightness under its baked light (1 = as baked; less for a face in a lamp's hot spot) */
    tint?: number;
    /* drop the face's baked light (its bake has a shadow of something the room moves away: room 4's lamp) */
    unlit?: boolean;
    /* seconds the close-up holds before the camera steps back */
    hold?: number;
}

export interface Clue {
    marker: Three;
    face: Three;
    readonly found: boolean;
    shot: LensShot;
    pickable: { object: Three; react(): unknown };
    read(): Promise<void>;
    redraw(draw?: Draw): void;
    nudge(): void;
    frame(dt: number): void;
}

/* a soft round glow, for the halo */
function haloTexture(): Three {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,226,170,0.85)');
    grad.addColorStop(0.35, 'rgba(255,210,140,0.35)');
    grad.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* a close-up straight in front of a face of w × h metres, about 70 % of the 16:9 view, at vertical fov `fov` */
export function faceShot(
    at: { x: number; y: number; z: number },
    normal: { x: number; y: number; z: number },
    w: number,
    h: number,
    fov = 30,
): LensShot {
    const t = Math.tan(((fov / 2) * Math.PI) / 180);
    const d = Math.max(h / 0.7, w / (0.7 * 1.78)) / (2 * t);
    const n = new THREE.Vector3(normal.x, normal.y, normal.z).normalize();
    const cam = new THREE.Vector3(at.x, at.y, at.z).addScaledVector(n, d);
    /* a face that looks up (on a desk): look down at it from a little in front, never straight down */
    if (Math.abs(n.y) > 0.8) cam.z += d * 0.45;
    return { camera: { x: cam.x, y: cam.y, z: cam.z }, look: { ...at }, fov };
}

export function clue(stage: Stage, lensOf: Lens, room: BakedRoom, id: string, o: ClueOptions): Clue {
    const marker = room.markers.require('clue', id);
    const p = marker.props;
    const node = room.node(String(p.node));
    let face: Three = null;
    node?.traverse((x: Three) => {
        if (!face && x.isMesh) face = x;
    });
    if (!face) throw new Error(`${room.name}: clue ${id} has no face mesh ${p.node}`);
    const w = Number(p.w) || 0.2;
    const h = Number(p.h) || 0.14;
    const normalArr = Array.isArray(p.normal) ? (p.normal as number[]) : [0, 0, 1];
    const normal = { x: Number(normalArr[0]), y: Number(normalArr[1]), z: Number(normalArr[2]) };
    const at = marker.position;

    /* the picture: this PC's clue on a canvas, mapped over the face (glTF UVs: v = 0 at the top, so no flip) */
    const px = o.px ?? 512;
    const canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = Math.max(8, Math.round((px * h) / w));
    const g = canvas.getContext('2d') as CanvasRenderingContext2D;
    let draw = o.draw;
    draw(g, canvas.width, canvas.height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.anisotropy = 8;
    const mat = face.material;
    mat.map = tex;
    if (o.unlit) mat.lightMap = null;
    mat.color.setScalar(o.tint ?? 1);
    mat.needsUpdate = true;
    const glowBase = o.tint ?? 1;

    /* the halo, a hair in front of the face */
    const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: haloTexture(),
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }),
    );
    const size = Math.max(w, h) * 2.4 + 0.12;
    halo.scale.set(size, size, 1);
    halo.position.set(at.x + normal.x * 0.03, at.y + normal.y * 0.03, at.z + normal.z * 0.03);
    halo.renderOrder = 30;
    room.group.add(halo);

    /* an easy-to-click box over the face */
    const hit = new THREE.Mesh(
        new THREE.BoxGeometry(w * 1.5 + 0.04, h * 1.5 + 0.04, 0.08),
        new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.set(at.x, at.y, at.z);
    hit.lookAt(at.x + normal.x, at.y + normal.y, at.z + normal.z);
    hit.name = `clue_${id}_hit`;
    room.group.add(hit);

    const shot = o.focus ?? faceShot(at, normal, w, h);
    let found = !!o.found;
    let t = 0;
    const first = o.nudgeAfter ?? Number(p.nudge_after ?? 60);
    const every = o.every ?? 45;
    let next = first > 0 ? first : Number.POSITIVE_INFINITY;

    const glow = { k: 0 };
    const applyGlow = () => {
        mat.color.setScalar(glowBase + glow.k * 0.9);
        halo.material.opacity = glow.k * 0.75;
    };

    const self: Clue = {
        marker,
        face,
        get found() {
            return found;
        },
        shot,
        pickable: {
            object: hit,
            react: () => self.read(),
        },
        async read() {
            if (o.blocked?.()) return;
            const first = !found;
            found = true;
            gsap.killTweensOf(glow);
            glow.k = 0;
            applyGlow();
            sound('page', { volume: 0.5 });
            if (first) {
                sound('key', { volume: 0.3 });
                o.onFound?.();
            }
            o.onRead?.();
            await lensOf.focus(shot, o.hold ?? 4.5);
        },
        redraw(d) {
            if (d) draw = d;
            g.clearRect(0, 0, canvas.width, canvas.height);
            draw(g, canvas.width, canvas.height);
            tex.needsUpdate = true;
        },
        nudge() {
            sound('creakFar', { volume: 0.22, rate: 1.15 });
            gsap.killTweensOf(glow);
            gsap.timeline({ onUpdate: applyGlow, onComplete: applyGlow })
                .to(glow, { k: 1, duration: 0.6 })
                .to(glow, { k: 0.3, duration: 0.9, repeat: 3, yoyo: true })
                .to(glow, { k: 0, duration: 0.9 });
        },
        frame(dt) {
            if (found) return;
            t += dt;
            if (t < next) return;
            if (codeRunning() || stage.home || stage.sway < 0.9) {
                next = t + 3;
                return;
            }
            next = t + every;
            self.nudge();
        },
    };
    /* for the glint (kit/glint.ts): a clue that nudges is a hunt; the note under room 4's lamp is blocked until it moves */
    hit.userData.glint = { clue: self, hidden: first > 0 && !o.found, blocked: o.blocked, at, normal, w, h };
    return self;
}

/* ------------------------------------------------------------------ paper drawing helpers */

/* a paper ground with a faint vignette and a few stains; `tint` the paper colour */
export function paper(g: CanvasRenderingContext2D, w: number, h: number, tint = '#e9dfc4', seed = 3): void {
    g.fillStyle = tint;
    g.fillRect(0, 0, w, h);
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(255,250,235,0)');
    v.addColorStop(1, 'rgba(110,85,50,0.32)');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
    let s = seed * 9301 + 49297;
    const rnd = () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
    };
    for (let k = 0; k < 5; k++) {
        g.fillStyle = `rgba(120,95,55,${0.04 + rnd() * 0.05})`;
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, (0.05 + rnd() * 0.12) * Math.min(w, h), 0, Math.PI * 2);
        g.fill();
    }
}

/* text centred at (x, y), shrunk to fit maxW */
export function text(
    g: CanvasRenderingContext2D,
    s: string,
    x: number,
    y: number,
    size: number,
    { font = 'sans-serif', weight = '700', color = '#1d1a16', maxW = 0, align = 'center' as CanvasTextAlign } = {},
): void {
    let px = size;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.font = `${weight} ${px}px ${font}`;
    if (maxW > 0)
        while (g.measureText(s).width > maxW && px > 6) {
            px -= 1;
            g.font = `${weight} ${px}px ${font}`;
        }
    g.fillText(s, x, y);
}

/* text wrapped to lines of at most maxW (Chinese breaks between any two characters, English between words);
   returns the y under the last line */
export function wrap(
    g: CanvasRenderingContext2D,
    s: string,
    x: number,
    y: number,
    size: number,
    maxW: number,
    { font = 'sans-serif', weight = '700', color = '#1d1a16', lineH = 1.3 } = {},
): number {
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.font = `${weight} ${size}px ${font}`;
    const parts = /[\u4e00-\u9fff]/.test(s) ? [...s] : s.split(/(?<= )/);
    let line = '';
    let at = y;
    for (const p of parts) {
        if (line && g.measureText(line + p).width > maxW) {
            g.fillText(line.trimEnd(), x, at);
            at += size * lineH;
            line = p.trimStart();
        } else line += p;
    }
    if (line) g.fillText(line, x, at);
    return at + size * lineH;
}

export const HAND = '"Kaiti SC","STKaiti",KaiTi,"Songti SC",serif';
export const SANS = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
export const MONO = '"IBM Plex Mono","Courier New",monospace';

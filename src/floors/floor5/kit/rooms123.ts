/* rooms123.ts  -  what the scenes of rooms 1 (门房), 2 (账房) and 3 (祠堂) share, in the manner of room 4's scene:
   - face(): a baked face (display.*) whose picture is drawn here on a canvas (its own material)
   - hitBox(): an invisible, square-to-the-world click box hung under a node
   - twinDoor(): a two-leaf door marker (leaf + leaf2, open + open2) as one BakedDoor, for the door shot
   - lanterns(): paper lanterns with their ground glows, lit 0 … 1 (room 1's path lanterns are baked off)
   - flames(): the oil lamp's and the candles' small flames, breathing (held still on the low tier)
   - the one-shots: the recorded sample when it is decoded (kit/samples.ts play), else a sound made here in code
     (a lantern catching, an abacus bead, a match for the incense, a door knocker)
   (the notebook line of rooms 1-3 is ./notes123.ts)
   The low tier (stage.lowQuality) adds no lights and holds the flicker still. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type { BakedDoor, BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { audioOut, soundOn } from '../../../engine/audio/sound.ts';
import { SAMPLE } from './sampleNames.ts';
import { type Playing, play } from './samples.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export const wait = (s: number): Promise<void> => new Promise((r) => setTimeout(r, s * 1000));
export const tween = (target: object, vars: Record<string, unknown>): Promise<void> =>
    gsap.to(target, vars) as unknown as Promise<void>;

/* ------------------------------------------------------------------ faces drawn in code */

export interface Face {
    canvas: HTMLCanvasElement;
    g: CanvasRenderingContext2D;
    mesh: Three;
    mat: Three;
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
        mat,
        redraw(draw) {
            g.clearRect(0, 0, w, h);
            draw(g, w, h);
            tex.needsUpdate = true;
        },
    };
}

/* an invisible hit box of w × h × d metres centred at a world point, square to the world, hung under `parent` */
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

/* ------------------------------------------------------------------ the two-leaf doors */

/* door markers with `leaf2`: hingeL turns by `open`, hingeR by `open2`, together */
export function twinDoor(room: BakedRoom, id: string): BakedDoor {
    const one = room.door(id);
    const m = one.marker;
    const open = Number(m.props.open) || 1.35;
    const open2 = Number(m.props.open2) || -open;
    const leaf2 = m.props.leaf2 ? room.node(String(m.props.leaf2)) : null;
    const state = { a: 0 };
    const set = (a: number) => {
        state.a = a;
        one.leaf.rotation.set(0, a, 0);
        leaf2?.rotation.set(0, (a / open) * open2, 0);
    };
    const to = (a: number, duration: number, ease: string) =>
        gsap.to(state, { a, duration, ease, onUpdate: () => set(state.a) }) as unknown as Promise<void>;
    return {
        marker: m,
        leaf: one.leaf,
        at: one.at,
        get angle() {
            return state.a;
        },
        set,
        open: async (duration = 1.6) => {
            await to(open, duration, 'power2.inOut');
        },
        close: async (duration = 0.8) => {
            await to(0, duration, 'power2.in');
        },
        rattle: async () => {
            const a = state.a;
            await gsap
                .timeline({ onUpdate: () => set(state.a) })
                .to(state, { a: a + 0.03, duration: 0.05 })
                .to(state, { a: a - 0.01, duration: 0.05 })
                .to(state, { a, duration: 0.08 });
        },
    };
}

/* ------------------------------------------------------------------ lanterns and their glows */

export interface Lantern {
    id: string;
    /* 0 out … 1 lit */
    on: { k: number };
    mat: Three;
    off: Three;
    lit: Three;
    glow: Three | null;
    glowBase: number;
    seed: number;
}

/* the paper's brightest channel when lit (the stage blooms above 1.35) */
const PAPER = 0.85;

export function lantern(room: BakedRoom, id: string, k: number, lit = true): Lantern {
    const m = room.markers.require('lantern', id);
    const lm = room.node(String(m.props.mesh));
    const mat = lm.material.clone();
    mat.userData = { ...lm.material.userData };
    lm.material = mat;
    /* unlit: the paper as baked, a little darker, so lit and unlit read apart at a glance */
    const off = (mat.userData.colorBase ?? mat.color).clone().multiplyScalar(lit ? 1 : 0.5);
    const c = Array.isArray(m.props.color) ? (m.props.color as number[]) : [1, 0.36, 0.14];
    const on = new THREE.Color(c[0], (c[1] ?? 0.36) * 0.5, (c[2] ?? 0.14) * 0.35);
    on.multiplyScalar(PAPER / Math.max(0.001, on.r, on.g, on.b));
    let glow: Three = null;
    let glowBase = 0;
    const gn = m.props.glow ? room.node(String(m.props.glow)) : null;
    if (gn?.material) {
        glow = gn.material.clone();
        glow.userData = { ...gn.material.userData };
        glow.depthWrite = false;
        glow.polygonOffset = true;
        glow.polygonOffsetFactor = -2;
        glow.polygonOffsetUnits = -2;
        gn.material = glow;
        gn.renderOrder = 2;
        glowBase = glow.opacity ?? 1;
    }
    return { id, on: { k: lit ? 1 : 0 }, mat, off, lit: on, glow, glowBase, seed: k * 1.7 + 0.3 };
}

const tmp = new THREE.Color();
/* one frame of a lantern: a candle behind paper breathes and flutters (held still on the low tier) */
export function lanternFrame(l: Lantern, t: number, low: boolean): void {
    const f = low ? 1 : 1 + 0.05 * Math.sin(t * 2.1 + l.seed * 3) + 0.035 * Math.sin(t * 9.7 + l.seed * 11);
    const k = Math.max(0, Math.min(1.2, l.on.k));
    tmp.copy(l.off).lerp(l.lit, Math.min(1, k * f));
    l.mat.color.copy(tmp);
    if (l.glow) {
        l.glow.opacity = l.glowBase * k * (low ? 1 : 0.92 + 0.08 * f);
        l.glow.visible = l.glow.opacity > 0.003;
    }
}

/* ------------------------------------------------------------------ small flames */

export interface Flame {
    node: Three;
    base: Three;
    /* 0 out … 1 */
    on: { k: number };
}

export function flame(room: BakedRoom, id: string): Flame | null {
    const m = room.markers.get('flame', id);
    const node = m ? room.node(String(m.props.node)) : null;
    if (!node?.material) return null;
    node.material = node.material.clone();
    return { node, base: node.material.color.clone(), on: { k: 1 } };
}

export function flameFrame(f: Flame | null, t: number, low: boolean, seed = 0): void {
    if (!f) return;
    const k = f.on.k;
    const s = low ? 1 : 1 + 0.08 * Math.sin(t * 13.3 + seed) + 0.05 * Math.sin(t * 7.1 + 1 + seed);
    f.node.scale.set(Math.max(0.01, k), Math.max(0.01, s * k), Math.max(0.01, k));
    f.node.visible = k > 0.02;
    f.node.material.color.copy(f.base).multiplyScalar((0.92 + 0.12 * s) * (0.3 + 0.7 * k));
}

/* ------------------------------------------------------------------ sounds: the recording, else made here */

let noise: AudioBuffer | null = null;
function noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (noise) return noise;
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noise = b;
    return b;
}
function out(): { ctx: AudioContext; out: GainNode } | null {
    if (!soundOn()) return null;
    const o = audioOut();
    return o?.ctx.state === 'running' ? o : null;
}

/* a burst of filtered noise: the shape of every sound below */
function burst(
    o: { ctx: AudioContext; out: GainNode },
    at: number,
    type: BiquadFilterType,
    f0: number,
    f1: number,
    q: number,
    peak: number,
    attack: number,
    length: number,
): void {
    const { ctx } = o;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const band = ctx.createBiquadFilter();
    band.type = type;
    band.frequency.setValueAtTime(f0, at);
    band.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + length);
    band.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0005, at + length);
    src.connect(band).connect(g).connect(o.out);
    src.start(at, Math.random());
    src.stop(at + length + 0.05);
}

function tone(o: { ctx: AudioContext; out: GainNode }, at: number, freq: number, peak: number, decay: number): void {
    const osc = o.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = o.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0005, at + decay);
    osc.connect(g).connect(o.out);
    osc.start(at);
    osc.stop(at + decay + 0.05);
}

/* a candle catching inside a paper lantern: a soft breath, then a low flutter */
export function lanternLight({ volume = 0.5, delay = 0 } = {}): void {
    if (play(SAMPLE.lanternLight, { volume, delay })) return;
    const o = out();
    if (!o) return;
    const t = o.ctx.currentTime + delay;
    burst(o, t, 'bandpass', 1800, 500, 0.7, volume * 0.08, 0.02, 0.35);
    burst(o, t + 0.05, 'lowpass', 400, 160, 0.5, volume * 0.06, 0.08, 0.7);
}

/* one abacus bead against another: a dry wooden click */
export function bead({ volume = 0.5, delay = 0 } = {}): void {
    const o = out();
    if (!o) return;
    const t = o.ctx.currentTime + delay;
    burst(o, t, 'bandpass', 2600 + Math.random() * 600, 1800, 4, volume * 0.22, 0.001, 0.045);
    tone(o, t, 1500 + Math.random() * 300, volume * 0.04, 0.05);
}
/* the beads run: the recording, else a quick run of clicks */
export function abacusRun({ volume = 0.5, clicks = 8 } = {}): void {
    if (play(SAMPLE.abacus, { volume })) return;
    for (let k = 0; k < clicks; k++)
        bead({ volume: volume * (0.6 + Math.random() * 0.4), delay: k * 0.07 + Math.random() * 0.03 });
}

/* the brush writing (the recording, 3 s of strokes; else null, and kit/sound.ts's breath of noise is the caller's).
   Start it once for a whole piece of writing and stop() it when the writing ends: one per character piles up and
   goes on for seconds after the brush has left the page */
export const brushSample = (volume = 0.5): Playing | null => play(SAMPLE.brush, { volume });

/* a match struck and the incense catching */
export function incenseLight({ volume = 0.5, delay = 0 } = {}): void {
    if (play(SAMPLE.incense, { volume, delay })) return;
    const o = out();
    if (!o) return;
    const t = o.ctx.currentTime + delay;
    burst(o, t, 'highpass', 3000, 2000, 0.7, volume * 0.1, 0.005, 0.18);
    burst(o, t + 0.12, 'bandpass', 900, 300, 0.6, volume * 0.05, 0.1, 1.1);
}

/* the gate's iron knocker, tapped once */
export function knock({ volume = 0.5, delay = 0 } = {}): void {
    const o = out();
    if (!o) return;
    const t = o.ctx.currentTime + delay;
    burst(o, t, 'bandpass', 900, 500, 2, volume * 0.3, 0.001, 0.12);
    for (const [f, l, d] of [
        [310, 0.12, 0.5],
        [742, 0.05, 0.3],
        [1310, 0.025, 0.18],
    ] as const)
        tone(o, t, f, volume * l, d);
}

/* a breath blown out: the incense going out at once */
export function puff({ volume = 0.5, delay = 0 } = {}): void {
    const o = out();
    if (!o) return;
    burst(o, o.ctx.currentTime + delay, 'lowpass', 1200, 200, 0.5, volume * 0.07, 0.03, 0.5);
}

/* the recorded bead run, 2.8 s, if it is decoded (else null: the caller clicks bead by bead). stop() it when the
   beads stand still */
export const abacusSample = (volume = 0.5): Playing | null => play(SAMPLE.abacus, { volume });

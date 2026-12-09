/* belongings.ts  -  Felix's lost things on room 4's counter (kit/dress.ts puts them there) made clickable, and the one
   that comes back with him at the end.

   - the 1936 photograph (art_photo-felix-clara): a close-up looking down on it. The first time on this page the
     flashback film (flashback-1936, kit/reel.ts) plays inside the photograph's own frame (a video texture over its
     picture, cropped to its 4:3), then the still comes back. On the low tier, when the film fails or is skipped, or
     while code runs, the still is what shows; the line is the same either way. #calm does not stop it (it is not a
     fright).
   - the open suitcase (model_suitcase-open): a close-up on its tags; the middle one carries his name in ink
     (tagCanvas). Looking at it is "bringing it to him": hasSuitcase() is then true on this PC (localStorage, inside the
     floor's save slot 'escape4.', so the teacher's 清除进度 and the 6-hour fresh start drop it with the progress).
     Each run finds it for itself (freshSuitcase, called as rooms 1 and 4 are built): the flag is dropped when room 4
     is built while it is not solved yet, or room 1 with nothing solved, unless it was set during this visit of the
     page (sessionStorage: a reload keeps it, a new browser window does not). So the next student on the PC, or a
     student who plays room 4 again from scratch, must look at the suitcase again; a reload in the middle keeps it.
   - the thermos (model_thermos): a close-up, and a wisp of steam from its cork while you look.
   - in the finale (rooms/room6.scene.ts), carrySuitcase(): when the flag is set, Felix carries a small closed suitcase
     in his right hand (fixed to the rig's right-hand bone, felixModel.ts JOINT['Hand.R']), hanging upright.

   Nothing here touches room 4's code puzzle or its data. Each piece is left out when its model did not load. */
import * as THREE from 'three';
import { sound } from '../../../engine/audio/sound.ts';
import { subtitle } from '../../../engine/audio/subtitles.ts';
import type { Bilingual } from '../../../engine/contract.ts';
import { model } from './art.ts';
import { HAND, paper, text } from './clue.ts';
import type { Felix } from './felix.ts';
import { JOINT } from './felixModel.ts';
import type { LensShot } from './lens.ts';
import { SLOT, solvedRooms } from './notebook.ts';
import { lit } from './props.ts';
import { playReel, type Reel, type ReelEnd } from './reel.ts';
import { codeRunning } from './scares.ts';
import type { Station } from './station.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

/* ------------------------------------------------------------------ the flag */

export const SUITCASE_KEY = `${SLOT}suitcase`;

/* has the student looked at his suitcase on this PC (since the last clear)? */
export function hasSuitcase(): boolean {
    try {
        return localStorage.getItem(SUITCASE_KEY) === 'true';
    } catch {
        return false;
    }
}

export function keepSuitcase(): void {
    try {
        localStorage.setItem(SUITCASE_KEY, 'true');
        sessionStorage.setItem(SUITCASE_KEY, 'true');
    } catch {
        /* private window: the finale is as it always was */
    }
}

/* was the flag set during this visit of the page (this tab; a reload keeps it)? */
function setThisVisit(): boolean {
    try {
        return sessionStorage.getItem(SUITCASE_KEY) === 'true';
    } catch {
        return false;
    }
}

/* Is a flag left over from an earlier run? Room 4 being built while it is not solved (it is played from scratch:
   the suitcase must be found again), or room 1 with nothing solved (a fresh run). Never when it was set in this
   visit: a reload in the middle of room 4 keeps it. */
export function suitcaseStale(room: number, solved: readonly number[], thisVisit: boolean): boolean {
    if (thisVisit) return false;
    return (room === 4 && !solved.includes(4)) || (room === 1 && solved.length === 0);
}

/* rooms 1 and 4 call this as they are built: drop a flag left over from an earlier run (true: it was dropped) */
export function freshSuitcase(room: number, solved: readonly number[] = solvedRooms()): boolean {
    if (!hasSuitcase() || !suitcaseStale(room, solved, setThisVisit())) return false;
    try {
        localStorage.removeItem(SUITCASE_KEY);
    } catch {
        /* private window */
    }
    return true;
}

/* ------------------------------------------------------------------ the lines */

export const LINES = {
    photo: { zh: '1936 年冬天，郑州站。妈妈、爸爸和我。', en: 'Winter 1936, Zhengzhou station. Mum, Dad and me.' },
    suitcase: {
        zh: '他的箱子。他一直在等人来拿。',
        en: 'His suitcase. He has been waiting for someone to bring it.',
    },
    thermos: { zh: '妈妈的暖水瓶，还是温的。', en: "Mum's thermos. Still warm." },
    /* the middle tag read out under the suitcase's line (its English is small on the card) */
    tag: { zh: '菲利克斯 · 郑州 → 巩县', en: 'His tag: Felix · Zhengzhou → Gongxian, 1936' },
} satisfies Record<string, Bilingual>;
/* the suitcase's close-up: seconds in all, and when its line gives way to the tag's */
export const SUITCASE_HOLD = 7;
export const TAG_AT = 3.2;

/* ------------------------------------------------------------------ the tag */

/* his luggage tag, handwritten in ink on aged card: 菲利克斯 · 郑州 → 巩县, and small under it the pinyin and the year.
   Portrait, the string hole at the top. */
export function drawTag(g: CanvasRenderingContext2D, w: number, h: number): void {
    paper(g, w, h, '#dcc9a0', 7);
    /* the card's edge, darker with handling */
    g.strokeStyle = 'rgba(90,64,30,0.45)';
    g.lineWidth = w * 0.03;
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
    /* the reinforced hole and its string */
    g.fillStyle = '#b89c6a';
    g.beginPath();
    g.arc(w / 2, h * 0.08, w * 0.09, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a2118';
    g.beginPath();
    g.arc(w / 2, h * 0.08, w * 0.045, 0, Math.PI * 2);
    g.fill();
    const ink = '#1d2140';
    text(g, '菲利克斯', w / 2, h * 0.3, w * 0.24, { font: HAND, color: ink, maxW: w * 0.86 });
    g.strokeStyle = 'rgba(29,33,64,0.5)';
    g.lineWidth = w * 0.008;
    g.beginPath();
    g.moveTo(w * 0.12, h * 0.4);
    g.lineTo(w * 0.88, h * 0.4);
    g.stroke();
    text(g, '郑州', w / 2, h * 0.5, w * 0.2, { font: HAND, color: ink, maxW: w * 0.8 });
    /* the arrow, in the same pen: 郑州 → 巩县, written downwards */
    g.strokeStyle = ink;
    g.lineWidth = w * 0.02;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(w / 2, h * 0.565);
    g.lineTo(w / 2 + w * 0.005, h * 0.64);
    g.moveTo(w / 2 - w * 0.05, h * 0.61);
    g.lineTo(w / 2 + w * 0.005, h * 0.642);
    g.lineTo(w / 2 + w * 0.055, h * 0.606);
    g.stroke();
    text(g, '巩县', w / 2, h * 0.7, w * 0.2, { font: HAND, color: ink, maxW: w * 0.8 });
    /* the English in two lines, so it is big enough to read in the close-up (the subtitle reads it out too) */
    const en = { font: 'Georgia,serif', weight: 'italic 600', color: ink, maxW: w * 0.9 };
    text(g, 'Felix', w / 2, h * 0.795, w * 0.12, en);
    text(g, 'Zhengzhou → Gongxian', w / 2, h * 0.863, w * 0.12, en);
    text(g, '1936', w / 2, h * 0.928, w * 0.08, { ...en, weight: 'italic 400' });
}

let tagTex: Three = null;
export function tagTexture(): Three {
    if (tagTex) return tagTex;
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 560;
    drawTag(c.getContext('2d') as CanvasRenderingContext2D, c.width, c.height);
    tagTex = new THREE.CanvasTexture(c);
    tagTex.colorSpace = THREE.SRGBColorSpace;
    tagTex.anisotropy = 8;
    tagTex.userData.shared = true;
    return tagTex;
}
const TAG = { w: 0.046, h: 0.0805 };

/* ------------------------------------------------------------------ the photograph's film */

/* the flashback played over a picture's material: a video texture (cropped to the picture's aspect) in place of its
   map while the film plays, the picture again after. Resolves with how the film ended; 'none' on the low tier. */
export function filmOver(
    mat: Three,
    o: { aspect: number; low?: () => boolean; rate?: number; onPlaying?: () => void },
): { reel: Reel; done: Promise<ReelEnd> } {
    const scene = typeof document !== 'undefined' ? document.getElementById('scene') : null;
    /* the film's element lives out of sight: what shows is its picture on the photograph */
    const holder = scene ? document.createElement('div') : null;
    if (holder && scene) {
        holder.className = 'f4-photo-film';
        holder.style.cssText =
            'position:absolute;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none';
        scene.appendChild(holder);
    }
    const reel = playReel('flashback-1936', {
        parent: holder,
        low: o.low,
        rate: o.rate,
        fadeIn: 0.01,
        fadeOut: 0.01,
    });
    const still = mat.map;
    const colour = mat.color.clone();
    let tex: Three = null;
    const onPlaying = () => {
        if (!reel.playing || !reel.video) return;
        tex = new THREE.VideoTexture(reel.video);
        tex.colorSpace = THREE.SRGBColorSpace;
        /* cover: the 16:9 film cropped to the picture's own shape */
        const film = 16 / 9;
        if (o.aspect < film) {
            tex.repeat.set(o.aspect / film, 1);
            tex.offset.set((1 - o.aspect / film) / 2, 0);
        } else {
            tex.repeat.set(1, film / o.aspect);
            tex.offset.set(0, (1 - film / o.aspect) / 2);
        }
        mat.map = tex;
        /* the film is brighter than the old print: bring it to the photograph's light */
        mat.color.copy(colour).multiplyScalar(0.95);
        mat.needsUpdate = true;
        o.onPlaying?.();
    };
    reel.video?.addEventListener('playing', onPlaying, { once: true });
    const done = reel.ended.then((how) => {
        reel.video?.removeEventListener('playing', onPlaying);
        mat.map = still;
        mat.color.copy(colour);
        mat.needsUpdate = true;
        tex?.dispose();
        holder?.remove();
        return how;
    });
    return { reel, done };
}

/* ------------------------------------------------------------------ the thermos's steam */

function wispTexture(): Three {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(235,235,230,0.8)');
    grad.addColorStop(0.5, 'rgba(225,225,220,0.3)');
    grad.addColorStop(1, 'rgba(220,220,215,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

interface Steam {
    group: Three;
    on(seconds: number): void;
    frame(dt: number): void;
    readonly active: boolean;
}

/* a few soft puffs rising from `at`, drifting and spreading, for `seconds` */
function steam(at: Three): Steam {
    const group = new THREE.Group();
    group.position.copy(at);
    const map = wispTexture();
    const puffs = Array.from({ length: 7 }, (_, k) => {
        const s = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map,
                color: new THREE.Color(0.55, 0.55, 0.53),
                transparent: true,
                opacity: 0,
                depthWrite: false,
                fog: false,
                blending: THREE.AdditiveBlending,
            }),
        );
        s.renderOrder = 24;
        s.userData.t = k / 7;
        group.add(s);
        return s;
    });
    group.visible = false;
    let left = 0;
    let fade = 0;
    return {
        group,
        get active() {
            return group.visible;
        },
        on(seconds) {
            left = seconds;
            group.visible = true;
        },
        frame(dt) {
            if (!group.visible) return;
            left -= dt;
            fade = Math.max(0, Math.min(1, left > 0 ? fade + dt * 1.5 : fade - dt * 1.2));
            if (left <= 0 && fade <= 0) {
                group.visible = false;
                return;
            }
            for (const s of puffs) {
                const t = (s.userData.t + dt / 2.4) % 1;
                s.userData.t = t;
                s.position.set(Math.sin(t * 5 + s.id) * 0.012 * t, t * 0.12, Math.cos(t * 4 + s.id) * 0.008 * t);
                const size = 0.025 + t * 0.07;
                s.scale.set(size, size * 1.3, 1);
                s.material.opacity = fade * Math.sin(Math.PI * t) * 0.75;
            }
        },
    };
}

/* ------------------------------------------------------------------ room 4 */

/* a module flag: the flashback plays the first time the photograph is looked at on this page */
let filmShown = false;
/* the tests: as if the page had just loaded */
export function resetBelongings(): void {
    filmShown = false;
}

export interface Belongings {
    qa: {
        state(): { photo: boolean; suitcase: boolean; thermos: boolean; flag: boolean; film: string; steam: boolean };
        photo(): Promise<void>;
        suitcase(): Promise<void>;
        thermos(): Promise<void>;
    };
}

/* an invisible box over a thing, easy to click */
function hitBox(w: number, h: number, d: number): Three {
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
}

const up = new THREE.Vector3(0, 1, 0);

export function belongings(st: Station): Belongings {
    const { room, lens, stage } = st;
    room.group.updateMatrixWorld(true);
    const photo = room.group.getObjectByName('art_photo-felix-clara') ?? null;
    const thermos = room.group.getObjectByName('model_thermos') ?? null;
    const suitcase = room.group.getObjectByName('model_suitcase-open') ?? null;
    const looked = { photo: false, suitcase: false, thermos: false };
    let film = '';
    const low = () => !!stage.lowQuality;

    /* the close-up, then back after `hold` seconds; the line under it */
    const look = async (shot: LensShot, line: Bilingual, hold = 4.5) => {
        sound('page', { volume: 0.25, rate: 0.9 });
        subtitle(line, { hold: hold + 0.6 });
        await lens.focus(shot, hold);
    };

    /* --- the photograph, lying on the counter: looked down on, upright in the view */
    let photoLook: (() => Promise<void>) | null = null;
    if (photo) {
        const p = photo.geometry.parameters as { width: number; height: number };
        const at = photo.getWorldPosition(new THREE.Vector3());
        /* the picture's own "down" on the counter (its local -y), the way the camera comes from */
        const down = new THREE.Vector3(0, -1, 0).applyQuaternion(photo.getWorldQuaternion(new THREE.Quaternion()));
        down.y = 0;
        down.normalize();
        const fov = 30;
        /* about half the room window's height (it is wider than 16:9 on the lab screens) */
        const d = Math.max(p.height / 0.52, p.width / (0.52 * 1.78)) / (2 * Math.tan(((fov / 2) * Math.PI) / 180));
        /* aimed a little nearer than its middle, so it sits above the subtitle bar */
        const aim = at.clone().addScaledVector(down, d * 0.11);
        const cam = at
            .clone()
            .addScaledVector(up, d * 0.94)
            .addScaledVector(down, d * 0.34);
        const shot: LensShot = {
            camera: { x: cam.x, y: cam.y, z: cam.z },
            look: { x: aim.x, y: aim.y, z: aim.z },
            fov,
        };
        const hit = hitBox(p.width * 1.4 + 0.03, p.height * 1.4 + 0.03, 0.04);
        hit.name = 'belongings_photo_hit';
        /* on the photograph itself, so its glint (kit/glint.ts) lights the picture */
        photo.add(hit);
        photoLook = async () => {
            looked.photo = true;
            const first = !filmShown && !codeRunning() && !low();
            if (!first) {
                await look(shot, LINES.photo);
                return;
            }
            /* the first time: the film inside the picture, the still again after it, then back */
            sound('page', { volume: 0.25, rate: 0.9 });
            subtitle(LINES.photo, { hold: 4 });
            await lens.focus(shot, undefined, 1.0);
            if (codeRunning() || !stage.home) return;
            const { done } = filmOver(photo.material, {
                aspect: p.width / p.height,
                low,
                onPlaying: () => {
                    filmShown = true;
                },
            });
            film = 'playing';
            const how = await done;
            film = how;
            /* a run took the camera to the device meanwhile: leave it there */
            if (codeRunning() || !stage.home) return;
            if (how !== 'none' && how !== 'failed') subtitle(LINES.photo, { hold: 3.6 });
            stage.release(how === 'none' || how === 'failed' ? 3.5 : 3);
        };
        st.pickables.push({ object: hit, react: () => photoLook?.() });
    }

    /* --- the suitcase on the floor: his name on the middle tag; looking at it keeps the flag */
    let suitcaseLook: (() => Promise<void>) | null = null;
    if (suitcase) {
        /* the middle of its three tags (art/suitcase-open.glb: hanging off the front, about x 0, y 0.10 … 0.17,
           z 0.21, facing +z and a little up) */
        const card = new THREE.Mesh(
            new THREE.PlaneGeometry(TAG.w, TAG.h),
            lit(room, { map: tagTexture(), light: 0.78, side: THREE.DoubleSide }),
        );
        card.name = 'belongings_tag';
        card.position.set(0.003, 0.128, 0.226);
        card.rotation.set(-0.2, 0.06, 0.03);
        suitcase.add(card);
        suitcase.updateMatrixWorld(true);
        const at = card.getWorldPosition(new THREE.Vector3());
        const front = new THREE.Vector3(0, 0, 1).applyQuaternion(suitcase.getWorldQuaternion(new THREE.Quaternion()));
        const cam = at.clone().addScaledVector(front, 0.3).addScaledVector(up, 0.14);
        const shot: LensShot = {
            camera: { x: cam.x, y: cam.y, z: cam.z },
            /* aimed under the tag, so the tag sits above the subtitle bar */
            look: { x: at.x, y: at.y - 0.03, z: at.z },
            fov: 30,
        };
        const hit = hitBox(0.7, 0.5, 0.55);
        hit.name = 'belongings_suitcase_hit';
        hit.position.set(0, 0.2, 0);
        suitcase.add(hit);
        /* it glints until he has it back (kit/glint.ts: one-shot); once the flag is set on this PC it no longer does
           (a hidden hit box still takes the click: the raycaster does not look at visibility) */
        hit.userData.glintOnce = true;
        hit.visible = !hasSuitcase();
        let tagTimer: ReturnType<typeof setTimeout> | undefined;
        suitcaseLook = async () => {
            looked.suitcase = true;
            keepSuitcase();
            hit.visible = false;
            /* his line, then what the tag says, while the close-up holds (look() resolves once the camera is there; not
               if the close-up was left meanwhile, or code runs) */
            clearTimeout(tagTimer);
            tagTimer = setTimeout(() => {
                if (stage.home && !codeRunning()) subtitle(LINES.tag, { hold: SUITCASE_HOLD - TAG_AT + 0.6 });
            }, TAG_AT * 1000);
            await look(shot, LINES.suitcase, SUITCASE_HOLD);
        };
        st.pickables.push({ object: hit, react: () => suitcaseLook?.() });
    }

    /* --- the thermos on the counter, and its steam */
    let thermosLook: (() => Promise<void>) | null = null;
    let wisp: Steam | null = null;
    if (thermos) {
        const base = thermos.getWorldPosition(new THREE.Vector3());
        const front = new THREE.Vector3(0, 0, 1).applyQuaternion(thermos.getWorldQuaternion(new THREE.Quaternion()));
        /* framed from its waist up, with room over the cork for the steam */
        const at = base.clone().add(new THREE.Vector3(0, 0.25, 0));
        const cam = at.clone().addScaledVector(front, 1.2).addScaledVector(up, 0.1);
        const shot: LensShot = {
            camera: { x: cam.x, y: cam.y, z: cam.z },
            /* aimed under its middle: it sits above the subtitle bar, with the steam over it */
            look: { x: at.x, y: at.y - 0.08, z: at.z },
            fov: 30,
        };
        wisp = steam(base.clone().add(new THREE.Vector3(0, 0.325, 0)));
        room.group.add(wisp.group);
        const w = wisp;
        st.frames.push((dt) => w.frame(dt));
        const hit = hitBox(0.17, 0.36, 0.17);
        hit.name = 'belongings_thermos_hit';
        hit.position.set(0, 0.17, 0);
        thermos.add(hit);
        thermosLook = async () => {
            looked.thermos = true;
            w.on(4.6);
            await look(shot, LINES.thermos);
        };
        st.pickables.push({ object: hit, react: () => thermosLook?.() });
    }

    st.onStop(() => {
        if (wisp) wisp.group.visible = false;
    });

    return {
        qa: {
            state: () => ({
                ...looked,
                flag: hasSuitcase(),
                film,
                steam: !!wisp?.active,
            }),
            photo: async () => {
                await photoLook?.();
            },
            suitcase: async () => {
                await suitcaseLook?.();
            },
            thermos: async () => {
                await thermosLook?.();
            },
        },
    };
}

/* ------------------------------------------------------------------ the finale: his suitcase, closed, in his hand */

/* the leather panel of the open suitcase's colour map (art/suitcase-open.glb: a clean lid panel with its brass
   corners, pixels 205…395 × 725…1005 of 1024), in glTF uv (v down) */
const PANEL = { u0: 205 / 1024, u1: 395 / 1024, v0: 725 / 1024, v1: 1005 / 1024 };

/* soft light from above and in front, as kit/models.ts shades its props */
function shade(geo: Three, base: number): void {
    const key = new THREE.Vector3(0.3, 1, 0.55).normalize();
    const nor = geo.attributes.normal;
    const col = new Float32Array(nor.count * 3);
    const n = new THREE.Vector3();
    for (let i = 0; i < nor.count; i++) {
        n.fromBufferAttribute(nor, i);
        const k = base * (0.55 + 0.6 * Math.max(0, n.dot(key)));
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/* a small closed 1930s suitcase, made in code (the generated model is open and one mesh: its lid cannot close): the
   case in the leather of the open one's map, two straps, brass corners and latches, the handle on top and his tag
   hanging from it. Its origin is the top of the handle (where the hand holds it); long side along x, 1 m long before
   scaling. */
export function closedSuitcase(): { group: Three; materials: Three[] } {
    const src = model('suitcase-open');
    let map: Three = null;
    src?.traverse((o: Three) => {
        if (!map && o.isMesh) map = o.material?.map ?? null;
    });
    const L = 1;
    const H = 0.66;
    const T = 0.27;
    const leather = new THREE.MeshBasicMaterial({
        map,
        color: map ? new THREE.Color(1, 1, 1) : new THREE.Color('#4a2a1c'),
        vertexColors: true,
        transparent: true,
    });
    const dark = new THREE.MeshBasicMaterial({ color: '#2a1a12', vertexColors: true, transparent: true });
    const brass = new THREE.MeshBasicMaterial({ color: '#8a6a32', vertexColors: true, transparent: true });
    const tagMat = new THREE.MeshBasicMaterial({
        map: tagTexture(),
        color: new THREE.Color(0.8, 0.8, 0.78),
        transparent: true,
        side: THREE.DoubleSide,
    });
    const group = new THREE.Group();
    group.name = 'felix-suitcase';
    const below = -0.13; /* the case's top, under the handle */
    const box = new THREE.BoxGeometry(L, H, T);
    /* every face shows the leather panel (the big faces whole, the narrow ones a strip of it) */
    const uv = box.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
        const face = Math.floor(i / 4);
        const narrow = face !== 4 && face !== 5;
        const u = uv.getX(i);
        const v = uv.getY(i);
        const uu = PANEL.u0 + (PANEL.u1 - PANEL.u0) * u;
        const vv = narrow
            ? PANEL.v0 + (PANEL.v1 - PANEL.v0) * (0.45 + 0.1 * v)
            : PANEL.v0 + (PANEL.v1 - PANEL.v0) * (1 - v);
        uv.setXY(i, uu, vv);
    }
    box.translate(0, below - H / 2, 0);
    shade(box, 0.9);
    group.add(new THREE.Mesh(box, leather));
    const piece = (geo: Three, mat: Three, x: number, y: number, z: number, base = 0.9) => {
        geo.translate(x, y, z);
        shade(geo, base);
        const m = new THREE.Mesh(geo, mat);
        group.add(m);
        return m;
    };
    /* the straps round the case */
    for (const x of [-0.27, 0.27]) piece(new THREE.BoxGeometry(0.07, H + 0.012, T + 0.012), dark, x, below - H / 2, 0);
    /* brass corners and the two latches */
    for (const x of [-L / 2 + 0.03, L / 2 - 0.03])
        for (const y of [below - 0.03, below - H + 0.03])
            piece(new THREE.BoxGeometry(0.07, 0.07, T + 0.016), brass, x, y, 0, 1.1);
    for (const x of [-0.14, 0.14])
        piece(new THREE.BoxGeometry(0.07, 0.05, 0.02), brass, x, below - 0.05, T / 2 + 0.005, 1.1);
    /* the handle: a leather loop on two brass lugs */
    const handle = new THREE.TorusGeometry(0.1, 0.022, 8, 16, Math.PI);
    piece(handle, dark, 0, below + 0.005, 0, 0.8);
    for (const x of [-0.1, 0.1]) piece(new THREE.BoxGeometry(0.05, 0.03, 0.06), brass, x, below + 0.005, 0, 1.1);
    /* his tag, hanging from the handle on its string */
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.19), tagMat);
    tag.position.set(0.06, below - 0.06, T / 2 + 0.03);
    tag.rotation.set(-0.08, 0.15, 0.12);
    group.add(tag);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 4), dark);
    string.position.set(0.05, below + 0.03, T / 2 + 0.02);
    string.rotation.z = 0.3;
    group.add(string);
    for (const o of group.children) o.renderOrder = 22;
    return { group, materials: [leather, dark, brass, tagMat] };
}

export interface Carry {
    readonly group: Three;
    /* carried or not (the flag, read when the finale starts) */
    on: boolean;
    /* the bone it hangs from: 'RightHand' on the rigged model, null on the low tier's figure */
    readonly bone: string | null;
}

/* Felix carries his suitcase in his right hand: fixed to the rig's right-hand bone (felixModel.ts JOINT), hanging
   straight down from it whatever the arm does, broadside along his body, fading with him. */
export function carrySuitcase(boy: Felix, size = 0.58): Carry {
    const { group: kase, materials } = closedSuitcase();
    const name = JOINT['Hand.R'] ?? 'RightHand';
    let bone: Three = null;
    boy.group.traverse((o: Three) => {
        if (!bone && o.isBone && o.name === name) bone = o;
    });
    /* the low tier's figure has no bones: the case stands in for his hand at his right side */
    (bone ?? boy.group).add(kase);
    kase.visible = false;
    const state = { on: false };
    const hand = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const qb = new THREE.Quaternion();
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
    const sb = new THREE.Vector3();
    const side = new THREE.Vector3();
    const place = () => {
        if (!state.on) return;
        const parent = kase.parent;
        if (bone) bone.getWorldPosition(hand);
        else boy.group.localToWorld(hand.set(-0.2, 0.62, 0.02));
        hand.y -= 0.045;
        /* held a little out from his side, so it clears his coat (his right is his own -x) */
        boy.group.getWorldQuaternion(q);
        hand.addScaledVector(side.set(-1, 0, 0).applyQuaternion(q), size * 0.17);
        /* upright, its long side along the way he faces */
        boy.group.getWorldQuaternion(q).multiply(turn);
        parent.getWorldQuaternion(qb);
        kase.quaternion.copy(qb.invert().multiply(q));
        kase.position.copy(parent.worldToLocal(hand.clone()));
        parent.getWorldScale(sb);
        kase.scale.set(size / sb.x, size / sb.y, size / sb.z);
        for (const m of materials) m.opacity = Math.min(1, boy.shown * 1.05);
        kase.updateMatrixWorld(true);
    };
    /* after the body has posed (felix.ts poses him inside his group's updateMatrixWorld) */
    const pose = boy.group.updateMatrixWorld.bind(boy.group);
    boy.group.updateMatrixWorld = (force?: boolean) => {
        pose(force);
        if (boy.group.visible) place();
    };
    return {
        group: kase,
        get on() {
            return state.on;
        },
        set on(v: boolean) {
            state.on = v;
            kase.visible = v;
        },
        bone: bone ? name : null,
    };
}

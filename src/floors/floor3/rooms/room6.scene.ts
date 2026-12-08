/* Floor 3 · Bonus ★★★★  The stage: the scene. The rules (what the starter does, what is right, the messages) are in
   room6.logic.ts, the riddles in ../riddles.ts. Her concert programme lies on the music stand, locked behind a character
   riddle; the finale is the longest scene of the floor. Scene: blender/rooms3/room6.py */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type {
    Bilingual,
    BuiltRoom,
    CheckResult,
    PlayContext,
    RoomScene,
    SceneContext,
} from '../../../engine/contract.ts';
import { isLock } from '../../../engine/flags.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import {
    handBell,
    musicBox,
    organ,
    piano,
    SONG,
    sfx,
    sourChord,
    voice,
    winSting,
} from '../../../levels/floor3/music.js';
import { sound } from '../../../sound.js';
import { sparks, wait } from '../../../three/kit.js';
import type { Floor3Data } from '../data.ts';
import { RIDDLES, type Riddle } from '../riddles.ts';
import {
    type Any,
    bakedRoom,
    beam,
    blackout,
    candles,
    clara3d,
    clue,
    glow,
    jot,
    numberRow,
    paper,
    plate,
    presence,
    showStopped,
    startle,
} from '../scene-kit.ts';
import { PROGRAMME_STILL_HIDDEN, type Room6Step } from './room6.logic.ts';

const SX = -0.625;
const MZ = -3.1;
/* which rooms this PC has solved (the game keeps the list): the programme only shows a room's number once it is solved */
const solvedRooms = (): number[] => {
    try {
        return JSON.parse(String(localStorage.getItem('escape3.solved'))) || [];
    } catch {
        return [];
    }
};
/* a number -> a note she can sing (1..8) */
const note = (v: number): number => ((((Math.abs(v) - 1) % 8) + 8) % 8) + 1;
const ACTS = [
    { zh: '第一幕 · 钢琴', en: 'I · the piano' },
    { zh: '第二幕 · 音乐盒', en: 'II · the music box' },
    { zh: '第三幕 · 票房', en: 'III · the ticket box' },
    { zh: '第四幕 · 管风琴', en: 'IV · the organ' },
    { zh: '第五幕 · 铃铛', en: 'V · the bells' },
];

/* one of the riddle's eight characters on its brass plate */
interface Tile {
    ch: string;
    p: Any;
}

/* what play() asks of the built room (and the QA riddle object the browser tests use) */
interface Room6 {
    reset(): void;
    show(arr: number[]): void;
    sing(v: number, k: number, of: number): Promise<void>;
    wrong(): Promise<void>;
    reveal(): Promise<void>;
    riddle: { open(): boolean };
}

export const room6Scene: RoomScene<Floor3Data> = {
    markers: [],

    build(ctx: SceneContext, d: Floor3Data): BuiltRoom {
        const stage = ctx.stage as Stage;
        const teacher = ctx.teacher;
        const P = d.room6;
        const PROGRAMME = P.programme; /* one number from each room: this PC's own */
        const RIDDLE = RIDDLES[P.riddle] as Riddle;
        const TILES = P.order.map((k) => RIDDLE.chars[k] as string); /* this PC's order on the backdrop */
        const ANSWER_CHAR = RIDDLE.chars.charAt(0);
        const group = new THREE.Group();
        const baked = bakedRoom('room6', { light: 12 }) /* the stage is lit by one soft spot: lift it */;
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes;
        const row = numberRow(group, {
            x: SX,
            y: 2.2,
            z: -3.5,
            /* in front of the backdrop curtains */ cell: 0.16,
            gap: 0.05,
            max: 8,
        });
        const flames = candles(group, n);
        const voiceFrame = presence(group, { flames, first: 4 });
        const clara = clara3d(group, {
            at: [SX - 0.45, 0.36, MZ - 0.1],
            height: 1.7,
        }); /* the 3D Clara, on the stage just left of her music stand */

        /* the programme on the music stand. Its numbers are hidden at first: the card shows her riddle instead. The answer
           is one of eight characters hanging on the backdrop; click the right one and the programme appears (and stays) */
        const done = solvedRooms();
        const RKEY = 'escape3.riddle';
        /* #teacher opens the riddle at once; #teacher&lock keeps it closed (and forgets any earlier solve) so the teacher can try it */
        const preview = teacher && isLock();
        const state = {
            level: 0,
            lockedUntil: 0,
            open:
                !preview &&
                (teacher ||
                    (() => {
                        try {
                            return localStorage.getItem(RKEY) === String(P.riddle);
                        } catch {
                            return false;
                        }
                    })()),
            wrong: 0,
        };
        const LOCK = 15; /* seconds the curtain stays locked after three wrong guesses */
        const wrap = (g: Any, text: string, x: number, y: number, maxW: number, lineH: number, cjk: boolean) => {
            const parts = cjk ? [...text] : text.split(' ');
            let line = '';
            for (const p of parts) {
                const next = line + (cjk || !line ? '' : ' ') + p;
                const stick = cjk && /[，。：；、！？”’）]/.test(p); /* Chinese punctuation never starts a line */
                if (g.measureText(next).width > maxW && line && !stick) {
                    const carry =
                        cjk && /[“‘（]$/.test(line) ? line.slice(-1) : ''; /* nor does an opening quote end one */
                    g.fillText(carry ? line.slice(0, -1) : line, x, y);
                    y += lineH;
                    line = carry + p;
                } else line = next;
            }
            if (line) g.fillText(line, x, y);
            return y + lineH;
        };
        const programme = clue(group, stage, {
            note: () => (state.open ? programmeNote() : null),
            at: [SX, 1.43, MZ + 0.15],
            rot: [-0.28, 0, 0],
            w: 0.21,
            h: 0.29,
            px: 420,
            flames,
            nudgeAfter: 40,
            focus: { camera: { x: SX, y: 1.62, z: MZ + 0.62 }, look: { x: SX, y: 1.43, z: MZ + 0.15 } },
            draw(g: Any, w: number, h: number) {
                paper(g, w, h, '#efe2c0');
                g.fillStyle = '#2a1b10';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.font = `600 ${w * 0.085}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                g.fillText('音乐会节目单', w / 2, h * 0.09);
                g.font = `italic ${w * 0.055}px Georgia, serif`;
                g.fillText('Concert programme · Clara', w / 2, h * 0.145);
                g.strokeStyle = 'rgba(90,60,30,0.6)';
                g.lineWidth = 2;
                g.beginPath();
                g.moveTo(w * 0.15, h * 0.18);
                g.lineTo(w * 0.85, h * 0.18);
                g.stroke();
                if (!state.open) {
                    /* hidden: her riddle */
                    g.fillStyle = '#a2261a';
                    g.font = `700 ${w * 0.068}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                    g.fillText('节目单藏起来了。猜我的字：', w / 2, h * 0.25);
                    g.font = `italic ${w * 0.05}px Georgia, serif`;
                    g.fillText('Guess my character:', w / 2, h * 0.3);
                    const parts = RIDDLE.zh.split(
                        RIDDLE.zh.includes('；') ? /(?<=；)/ : /(?<=，)/,
                    ); /* a long riddle breaks only at its ； */ /* the riddle: the biggest thing on the card, one phrase per line */
                    const hinted = state.level > 0; /* with a hint the card gets busy: a smaller riddle, no footer */
                    const size =
                        w * Math.min(0.12, 0.84 / Math.max(...parts.map((p) => p.length))) * (hinted ? 0.72 : 1);
                    g.fillStyle = '#1b120a';
                    g.font = `700 ${size}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                    let y = h * (hinted ? 0.39 : 0.44);
                    for (const part of parts) y = wrap(g, part, w / 2, y, w * 0.9, size * 1.25, true);
                    g.fillStyle = 'rgba(27,18,10,0.85)';
                    g.font = `italic 600 ${w * (hinted ? 0.048 : 0.06)}px Georgia, serif`;
                    y = wrap(
                        g,
                        RIDDLE.en,
                        w / 2,
                        y + h * (hinted ? 0.0 : 0.03),
                        w * 0.84,
                        h * (hinted ? 0.048 : 0.06),
                        false,
                    );
                    if (state.level > 0) {
                        /* a hint after each lock: a step of thinking, never the answer at once */
                        const hint = RIDDLE.hints[state.level - 1];
                        g.strokeStyle = 'rgba(122,59,18,0.5)';
                        g.lineWidth = 2;
                        g.beginPath();
                        g.moveTo(w * 0.2, y + h * 0.005);
                        g.lineTo(w * 0.8, y + h * 0.005);
                        g.stroke();
                        g.fillStyle = '#7a3b12';
                        g.font = `700 ${w * 0.058}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                        y = wrap(
                            g,
                            `提示：${hint.zh}`,
                            w / 2,
                            y + h * 0.05,
                            w * 0.78,
                            h * 0.058,
                            true,
                        ); /* room for punctuation that sticks to a line */
                        g.font = `italic ${w * 0.044}px Georgia, serif`;
                        wrap(g, `Hint: ${hint.en}`, w / 2, y - h * 0.008, w * 0.86, h * 0.043, false);
                        return;
                    }
                    g.fillStyle = '#a2261a';
                    g.font = `700 ${w * 0.062}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                    g.fillText('点幕布上的那个字', w / 2, h * 0.86);
                    g.font = `italic ${w * 0.05}px Georgia, serif`;
                    g.fillText('click that character on the curtain', w / 2, h * 0.915);
                    return;
                }
                ACTS.forEach((act, k) => {
                    const y = h * (0.26 + k * 0.125);
                    const known = teacher || done.includes(k + 1);
                    g.textAlign = 'left';
                    g.fillStyle = '#2a1b10';
                    g.font = `600 ${w * 0.058}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                    g.fillText(act.zh, w * 0.1, y);
                    g.font = `italic ${w * 0.042}px Georgia, serif`;
                    g.fillText(act.en, w * 0.1, y + h * 0.045);
                    g.textAlign = 'center';
                    g.fillStyle = known ? '#a2261a' : 'rgba(42,27,16,0.45)';
                    g.font = `700 ${w * 0.1}px Georgia, serif`;
                    g.fillText(known ? String(PROGRAMME[k]) : '—', w * 0.82, y + h * 0.015);
                });
                g.fillStyle = '#2a1b10';
                g.textAlign = 'center';
                g.font = `600 ${w * 0.055}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                g.fillText('倒着唱 · sing it backwards', w / 2, h * 0.9);
            },
        });

        /* the riddle's eight characters on brass plates, where the number row hangs (the row comes back once it is solved) */
        const tiles: Tile[] = TILES.map((ch, k) => {
            const p = plate(0.17, 0.17, { pxW: 160, pxH: 160, glow: 0.7 });
            p.material.color.set(
                '#000000',
            ); /* under the stage spot: the face shows only its own picture, so it never washes out */
            p.group.children[0].material = new THREE.MeshStandardMaterial({
                color: '#3a2a14',
                roughness: 0.7,
                metalness: 0.3,
            }); /* a dark bronze rim, no glare */
            p.group.position.set(SX + (k - 3.5) * 0.21, 2.2, -3.5);
            p.show(ch);
            group.add(p.group);
            return { ch, p };
        });
        const programmeNote = () => {
            const v = PROGRAMME.map((x, k) => (teacher || done.includes(k + 1) ? x : '?')).join(', ');
            return { zh: `节目单：{${v}}`, en: `the programme: {${v}}` };
        };
        const showRow = () =>
            row.set(
                PROGRAMME.map((v, k) => (teacher || done.includes(k + 1) ? v : '?')),
            ); /* a room's number shows once it is solved */
        const setTiles = (on: boolean) =>
            tiles.forEach((t) => {
                gsap.killTweensOf(t.p.group.scale);
                t.p.group.visible = on;
                t.p.group.scale.set(1, 1, 1);
                t.p.light(false);
                t.p.show(t.ch);
            });
        const pick = async (t: Tile) => {
            if (state.open || !t.p.group.visible) return;
            if (performance.now() < state.lockedUntil) {
                sound('click', { volume: 0.2, rate: 0.6 });
                return;
            } /* locked: nothing happens */
            if (t.ch === ANSWER_CHAR) {
                state.open = true;
                try {
                    localStorage.setItem(RKEY, String(P.riddle));
                } catch {
                    /* private window */
                }
                t.p.light(true);
                t.p.show(t.ch, true);
                sound('key', { volume: 0.5 });
                sfx('whisper', { volume: 0.3, delay: 0.3 });
                tiles.forEach((o) => {
                    if (o !== t) gsap.to(o.p.group.scale, { x: 0, y: 0, duration: 0.5, delay: 0.2 });
                });
                await gsap.to(t.p.group.scale, { x: 1.6, y: 1.6, duration: 0.8, ease: 'back.out(2)' });
                await wait(0.8);
                await gsap.to(t.p.group.scale, { x: 0, y: 0, duration: 0.4 });
                setTiles(false);
                showRow();
                jot(programmeNote());
                programme.redraw(); /* the programme appears on the card */
                sparks(group, new THREE.Vector3(SX, 1.45, MZ + 0.15), {
                    count: 24,
                    color: '#ffe2a0',
                    speed: 0.3,
                    size: 0.03,
                    life: 1,
                });
                await programme.read();
                return;
            }
            /* a wrong guess costs: a candle goes out and she whispers 不对. Three wrong and the curtain locks for a while,
               the characters change places, and the card shows a hint (clicking them all is slower than thinking) */
            state.wrong++;
            sourChord();
            flames.snuff();
            sfx('whisper', { volume: 0.35 });
            t.p.show(t.ch, true);
            gsap.delayedCall(0.8, () => t.p.show(t.ch));
            gsap.fromTo(
                t.p.group.position,
                { x: t.p.group.position.x - 0.015 },
                { x: t.p.group.position.x, duration: 0.4, ease: 'elastic.out(1, 0.3)' },
            );
            if (state.wrong % 3 !== 0) return;
            state.lockedUntil = performance.now() + LOCK * 1000;
            sound('creakFar', { volume: 0.4, rate: 0.6 });
            tiles.forEach((o) => {
                o.p.material.emissiveIntensity = 0.15;
            }); /* locked: the characters go dark */
            await wait(1.0);
            const xs = tiles.map((o) => o.p.group.position.x); /* they change places */
            for (let i = xs.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [xs[i], xs[j]] = [xs[j], xs[i]];
            }
            tiles.forEach((o, k) => {
                gsap.to(o.p.group.position, { x: xs[k], duration: 0.8, ease: 'power2.inOut' });
            });
            state.level = Math.min(RIDDLE.hints.length, state.level + 1);
            programme.redraw(); /* the hint appears on the card */
            programme.read(); /* and the camera shows it */
            await wait(LOCK - 1);
            if (state.open) return;
            tiles.forEach((o) => {
                o.p.material.emissiveIntensity = 0.7;
            });
            flames.relight();
            sound('click', { volume: 0.4 });
        };

        /* her: a column of warm light on the stage, which grows as she sings */
        const column = beam([SX, 3.0, MZ], [SX, 0.36, MZ], { radius: 0.55, top: 0.25, color: '#ffd8a0', opacity: 0 });
        const heart = glow(1.1, '#ffd08a', 0);
        heart.position.set(SX, 1.35, MZ);
        group.add(column, heart);
        const light = { v: 0 };
        const setLight = () => {
            column.material.uniforms.uOpacity.value = 0.3 * light.v;
            heart.material.opacity = 0.75 * light.v;
        };
        const roomMats: Any[] = [];
        for (const node of ['room_static', 'room_detail'])
            baked.nodes[node]?.traverse((m: Any) => {
                if (m.isMesh && m.material.lightMap) roomMats.push(m.material);
            });
        roomMats.forEach((m) => {
            if (/^paper/.test(m.name)) m.color.multiplyScalar(0.24);
        }); /* her sheet music: not a lamp */
        const base = roomMats[0]?.lightMapIntensity ?? 6.5;
        const bright = { v: 0 };
        const setBright = () =>
            roomMats.forEach((m) => {
                m.lightMapIntensity = base * (1 + 0.7 * bright.v);
            });
        /* pages of music drifting up around her at the end */
        const pages = Array.from({ length: 8 }, (_, k) => {
            const p = new THREE.Mesh(
                new THREE.PlaneGeometry(0.16, 0.21),
                new THREE.MeshStandardMaterial({
                    color: '#efe4c8',
                    emissive: '#ffd08a',
                    emissiveIntensity: 0.3,
                    transparent: true,
                    opacity: 0,
                    side: THREE.DoubleSide,
                }),
            );
            p.position.set(SX + Math.cos(k) * 0.5, 0.6, MZ + Math.sin(k) * 0.4);
            group.add(p);
            return p;
        });

        /* finale helpers: golden music notes floating up across the stage, and her light drifting to the roof door */
        const noteTex = (() => {
            const c = document.createElement('canvas');
            c.width = c.height = 128;
            const g = c.getContext('2d') as CanvasRenderingContext2D;
            g.fillStyle = '#ffe2a0';
            g.shadowColor = '#ffb84a';
            g.shadowBlur = 18;
            g.font = '96px Georgia, serif';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText('♪', 64, 70);
            const t = new THREE.CanvasTexture(c);
            t.colorSpace = THREE.SRGBColorSpace;
            return t;
        })();
        const noteTex2 = (() => {
            const c = document.createElement('canvas');
            c.width = c.height = 128;
            const g = c.getContext('2d') as CanvasRenderingContext2D;
            g.fillStyle = '#ffe9c0';
            g.shadowColor = '#ffb84a';
            g.shadowBlur = 18;
            g.font = '92px Georgia, serif';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText('♫', 64, 70);
            const t = new THREE.CanvasTexture(c);
            t.colorSpace = THREE.SRGBColorSpace;
            return t;
        })();
        const finaleParts: Any[] = []; /* the light behind the roof door: removed on reset */
        const floatNotes = (count: number) => {
            for (let i = 0; i < count; i++) {
                const m = new THREE.SpriteMaterial({
                    map: i % 2 ? noteTex : noteTex2,
                    transparent: true,
                    opacity: 0,
                    depthWrite: false,
                    blending: THREE.AdditiveBlending,
                });
                const sp = new THREE.Sprite(m);
                const sz = 0.12 + Math.random() * 0.1;
                sp.scale.set(sz, sz, 1);
                sp.position.set(
                    SX + (Math.random() - 0.5) * 2.6,
                    0.5 + Math.random() * 0.6,
                    MZ + 0.2 + (Math.random() - 0.5) * 0.9,
                );
                group.add(sp);
                const d = 3.4 + Math.random() * 1.4,
                    delay = i * 0.14;
                gsap.to(sp.position, {
                    y: sp.position.y + 1.6 + Math.random() * 0.6,
                    x: sp.position.x + (Math.random() - 0.5) * 0.5,
                    duration: d,
                    delay,
                    ease: 'sine.out',
                });
                gsap.timeline({
                    delay,
                    onComplete: () => {
                        group.remove(sp);
                        m.dispose();
                    },
                })
                    .to(m, { opacity: 0.95, duration: 0.6 })
                    .to(m, { opacity: 0, duration: 1.2, delay: d - 1.8 });
            }
        };
        const toTheDoor = (count: number) => {
            const from = new THREE.Vector3(SX - 0.45, 1.2, MZ - 0.1),
                door = new THREE.Vector3(2.3, 1.3, -3.85);
            for (let i = 0; i < count; i++) {
                const mote = glow(0.07 + Math.random() * 0.06, i % 3 ? '#ffd08a' : '#fff3d6', 0);
                const start = from
                    .clone()
                    .add(
                        new THREE.Vector3(
                            (Math.random() - 0.5) * 0.4,
                            (Math.random() - 0.3) * 1.0,
                            (Math.random() - 0.5) * 0.3,
                        ),
                    );
                mote.position.copy(start);
                group.add(mote);
                const mid = start
                    .clone()
                    .lerp(door, 0.5)
                    .add(new THREE.Vector3(0, 0.5 + Math.random() * 0.5, 0.3));
                const o = { t: 0 },
                    delay = i * 0.05;
                const at = (t: number) => {
                    const a = start.clone().lerp(mid, t),
                        b = mid.clone().lerp(door, t);
                    mote.position.copy(a.lerp(b, t));
                };
                gsap.timeline({
                    delay,
                    onComplete: () => {
                        group.remove(mote);
                        mote.material.dispose();
                    },
                })
                    .to(mote.material, { opacity: 0.9, duration: 0.4 })
                    .to(
                        o,
                        { t: 1, duration: 2.2 + Math.random() * 0.6, ease: 'sine.inOut', onUpdate: () => at(o.t) },
                        0,
                    )
                    .to(mote.material, { opacity: 0, duration: 0.5 }, '-=0.5');
            }
        };

        const r = {
            group,
            fog: new THREE.FogExp2('#0a0605', 0.045),
            camera: { x: 0.2, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(-0.4, 1.5, -3.6),
            focus: { camera: { x: -0.6, y: 1.75, z: -0.7 }, look: { x: -0.6, y: 1.7, z: -3.8 } },
            background: '#0a0605',
            envIntensity: 1.6 /* moving parts are not baked: light them so they read */,
            exposure: 1.3 /* Floor 3 is meant to be seen: brighter than the house mood */,
            clara /* QA: lets a test show her */,
            clue: { read: programme.read } /* QA */,
            frames: [
                exit.frame,
                flames,
                voiceFrame,
                clara.frame,
                programme.frame,
                startle(
                    async () => {
                        const dark = blackout(flames, roomMats, { dark: 2.6 });
                        sfx('whisper', { volume: 0.35, delay: 0.4 });
                        PROGRAMME.slice()
                            .reverse()
                            .forEach((v, j) => {
                                voice(note(v), { volume: 0.35, delay: 0.3 + j * 0.28, dur: 0.3 });
                            }); /* in the dark, her song, backwards, fast */
                        await dark;
                    },
                    { after: 15 },
                ),
                (_dt: number, t: number) =>
                    pages.forEach((p, k) => {
                        p.rotation.y = t * 0.6 + k;
                    }),
            ],
            pickables: [
                programme.pickable,
                ...tiles.map((t) => ({ object: t.p.group, react: () => pick(t) })),
                exit.pickable,
            ],
            riddle: {
                level: () => state.level,
                setLevel: (v: number) => {
                    state.level = v;
                    programme.redraw();
                },
                locked: () => performance.now() < state.lockedUntil,
                answer: ANSWER_CHAR,
                pick: (ch: string) => pick(tiles.find((t) => t.ch === ch) as Tile),
                open: () => state.open,
            } /* QA */,
            reset() {
                gsap.killTweensOf(light);
                gsap.killTweensOf(bright);
                finaleParts.splice(0).forEach((o) => {
                    gsap.killTweensOf(o.material);
                    group.remove(o);
                    o.material.dispose();
                });
                light.v = 0;
                setLight();
                bright.v = 0;
                setBright();
                pages.forEach((p) => {
                    gsap.killTweensOf(p.position);
                    gsap.killTweensOf(p.material);
                    p.material.opacity = 0;
                    p.position.y = 0.6;
                });
                setTiles(!state.open);
                if (state.open) showRow();
                else row.set([]);
                exit.close();
            },
            show(arr: number[]) {
                setTiles(false);
                row.set(arr);
                light.v = 0;
                setLight();
            },
            async sing(v: number, k: number, of: number) {
                if (k >= 0) row.light(k, true);
                if (Number.isFinite(v)) {
                    voice(note(v), { volume: 0.9, dur: 0.5 });
                    piano(note(v), { volume: 0.35 });
                }
                gsap.to(light, {
                    v: Math.min(1, (k >= 0 ? 0.3 : 0) + 0.7 * (of || 0)),
                    duration: 0.3,
                    onUpdate: setLight,
                });
                await wait(0.5);
            },
            async wrong() {
                gsap.to(light, { v: 0, duration: 0.6, onUpdate: setLight });
                sourChord();
                await exit.rattle();
            },
            async reveal() {
                /* The finale, about 18 s, in four beats. 1: the five acts come back, last to first (the loop the students wrote),
                   each in the instrument of the room it came from. 2: Clara sings her whole song at last, ending included (in
                   room 5 the last notes were missing), and the theatre wakes: candles flare, the hall brightens, music floats up.
                   3: she bows and thanks them. 4: she turns into light that drifts to the roof door, and the door opens. */
                const low = stage.lowQuality;
                setTiles(false);
                row.set(PROGRAMME);
                row.dim(); /* her real programme, not the last test */
                stage.focus(
                    { camera: { x: SX + 0.2, y: 1.72, z: MZ + 2.5 }, look: { x: SX, y: 1.55, z: MZ - 0.3 } },
                    1.4,
                );
                await wait(1.2);

                /* 1. the five acts, backwards */
                const PLAY: ((v: number) => void)[] = [
                    (v) => piano(v, { volume: 0.7 }),
                    (v) => musicBox(v, { volume: 0.85 }),
                    () => {
                        sfx('counterClick', { volume: 0.7 });
                        sfx('applause', { volume: 0.3 });
                    },
                    (v) => organ(v, { volume: 0.6, hold: 0.5 }),
                    (v) => handBell(v, { volume: 0.75 }),
                ];
                for (let k = PROGRAMME.length - 1; k >= 0; k--) {
                    const v = note(PROGRAMME[k] as number);
                    row.light(k, true);
                    (PLAY[k] as (v: number) => void)(v);
                    voice(v, { volume: 0.8, dur: 0.6 });
                    sparks(group, row.worldOf(k), {
                        count: low ? 10 : 26,
                        color: '#ffe2a0',
                        speed: 0.35,
                        size: 0.035,
                        gravity: 0.25,
                        life: 1.3,
                    });
                    flames.bow();
                    const step = (PROGRAMME.length - k) / PROGRAMME.length;
                    gsap.to(light, { v: 0.6 * step, duration: 0.5, onUpdate: setLight });
                    gsap.to(bright, { v: 0.5 * step, duration: 0.5, onUpdate: setBright });
                    await wait(0.85);
                }

                /* 2. her whole song, and the theatre wakes up */
                clara.sing();
                clara.show(1.4);
                stage.release(0.3, 2.6); /* pull back: the whole theatre wakes up */
                gsap.to(light, { v: 1, duration: 1.2, onUpdate: setLight });
                gsap.to(bright, { v: 1, duration: 3, onUpdate: setBright });
                flames.relight();
                flames.flames.forEach((f: Any, j: number) => {
                    gsap.timeline({ delay: j * 0.05 })
                        .to(f, { bow: 1.8, duration: 0.5 })
                        .to(f, { bow: 1.25, duration: 2 });
                }); /* every candle flares */
                floatNotes(low ? 8 : 22);
                await wait(0.6);
                for (let j = 0; j < SONG.length; j++) {
                    const last = j === SONG.length - 1;
                    voice(SONG[j], { volume: 1, dur: last ? 1.6 : 0.7 });
                    piano(SONG[j], { volume: 0.4 });
                    if (last) {
                        organ(1, { volume: 0.45, hold: 1.6 });
                        musicBox(8, { volume: 0.6 });
                        handBell(8, { volume: 0.55, delay: 0.1 });
                    }
                    if (j === 4) row.dim();
                    await wait(last ? 0.4 : 0.6);
                }
                pages.forEach((p, k) => {
                    gsap.to(p.material, { opacity: 0.9, duration: 0.4, delay: k * 0.08 });
                    gsap.to(p.position, { y: 2.6 + (k % 3) * 0.2, duration: 3.2, delay: k * 0.08, ease: 'power1.out' });
                    gsap.to(p.material, { opacity: 0, duration: 0.8, delay: 2.6 + k * 0.08 });
                });
                sparks(group, new THREE.Vector3(SX - 0.45, 1.4, MZ), {
                    count: low ? 25 : 70,
                    color: '#ffe2a0',
                    speed: 0.6,
                    size: 0.04,
                    gravity: 0.4,
                    life: 2.2,
                });
                stage.shake(0.2);
                await wait(1.4);

                /* 3. she bows and thanks them (close on her) */
                stage.focus(
                    { camera: { x: SX - 0.2, y: 1.62, z: MZ + 1.9 }, look: { x: SX - 0.45, y: 1.45, z: MZ - 0.1 } },
                    1.2,
                );
                await wait(1.0);
                await clara.bow();
                sfx('clara_thanks', { volume: 1 }); /* 谢谢你，把我的歌还给我。 */
                await wait(2.4);

                /* 4. she becomes light, the light drifts to the roof door, and the door opens onto light */
                stage.release(0, 1.4); /* wide again, so the light can be followed */
                await wait(0.6);
                toTheDoor(low ? 14 : 36);
                clara.hide(2.0);
                sfx('sigh', { volume: 0.45, delay: 0.6 });
                gsap.to(light, { v: 0, duration: 2.4, ease: 'power1.in', onUpdate: setLight });
                await wait(3.6);
                /* behind the roof door: warm light instead of the dark corridor */
                const beyond = new THREE.Mesh(
                    new THREE.PlaneGeometry(3, 3),
                    new THREE.MeshBasicMaterial({
                        color: '#fff0d0',
                        transparent: true,
                        opacity: 0,
                        toneMapped: false,
                        depthWrite: false,
                    }),
                );
                beyond.position.set(2.4, 1.4, -4.7);
                group.add(beyond);
                finaleParts.push(beyond);
                const halo = glow(2.6, '#ffe2a8', 0);
                halo.position.set(2.4, 1.4, -4.6);
                group.add(halo);
                finaleParts.push(halo);
                await stage.doorShot(
                    { x: 2.4, z: -4 },
                    async () => {
                        gsap.to(beyond.material, { opacity: 1, duration: 1.4 });
                        gsap.to(halo.material, { opacity: 0.9, duration: 1.4 });
                        sparks(group, new THREE.Vector3(2.4, 1.4, -4.3), {
                            count: low ? 15 : 40,
                            color: '#fff3d6',
                            speed: 0.4,
                            size: 0.035,
                            gravity: -0.1,
                            life: 2,
                        });
                        await exit.open();
                    },
                    { toLight: true },
                );
            },
        };
        r.reset();
        return r;
    },

    /* what the room did for each run of the check (the rows sung by sing(), then main), then the verdict (the engine
       shows that itself). What the function printed and the call line appear together once a row has been sung
       (reveal); main's call line comes before the room shows what main sang. */
    async play(result: CheckResult, room: BuiltRoom, ctx: PlayContext): Promise<void> {
        const r = room as unknown as Room6;
        r.reset();
        for (const [i, step] of (result.steps as Room6Step[]).entries()) {
            if (step.main) {
                ctx.reveal(i);
                if (step.good) break;
                r.show(step.arr);
                await r.wrong();
                return;
            }
            r.show(step.arr);
            await wait(0.4);
            const want = step.arr.slice().reverse();
            for (let k = 0; k < Math.min(step.notes.length, step.arr.length + 2); k++) {
                const idx = step.notes[k] === want[k] ? step.arr.length - 1 - k : -1;
                await r.sing(step.notes[k] as number, idx, (k + 1) / step.arr.length);
            }
            ctx.reveal(i);
            if (!step.good) {
                await r.wrong();
                return;
            }
            await wait(0.4);
        }
        if (result.error !== undefined) return showStopped(result, (arr) => r.show(arr), 0.4);
        winSting();
        await r.reveal();
    },

    /* Main sang only zeros (nothing was copied in) and the riddle on the programme card is still unsolved: the numbers
       are hidden, so the message says to solve the riddle first. Only the room knows whether the riddle is solved. */
    verdictMessage(result: CheckResult, room: BuiltRoom): Bilingual | undefined {
        const last = result.steps.at(-1) as Room6Step | undefined;
        if (last?.main && !last.good && last.blank && !(room as unknown as Room6).riddle.open())
            return PROGRAMME_STILL_HIDDEN;
        return undefined;
    },
};

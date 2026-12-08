/* Floor 3 · Room 5 ★★★  The bells: the scene. The rules (what the starter does, what is right) are in room5.logic.ts.
   Each hand bell is marked with the note it plays. One note is sour: every bell that plays it is out of tune. WHICH note
   is not in the task: Clara writes it in the mist on her mirror, so students explore the room to find it (each PC has
   its own: 2, 3 or 4). If nobody looks after a minute, the room shows the way. Scene: blender/rooms3/room5.py */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { handBell, SONG, sfx, sourChord, voice, winSting } from '../../../levels/floor3/music.js';
import { sound } from '../../../sound.js';
import { sparks, wait } from '../../../three/kit.js';
import type { Floor3Data } from '../data.ts';
import {
    type Any,
    bakedRoom,
    candles,
    jot,
    numberRow,
    passer3d,
    plate,
    presence,
    showStopped,
    startle,
} from '../scene-kit.ts';
import type { Room5Step } from './room5.logic.ts';

const TX = 0.55;
/* her face for the reflection in the mirror (the drawing of her singing) */
const FACE_URL = Object.values(
    import.meta.glob('../../../models3/ghost_sing.jpg', { eager: true, query: '?url', import: 'default' }),
)[0];

/* what play() asks of the built room */
interface Room5 {
    reset(): void;
    show(arr: number[]): void;
    ringAll(arr: number[]): Promise<void>;
    verdict(value: number): Promise<void>;
    wrong(): Promise<void>;
    reveal(): Promise<void>;
}

export const room5Scene: RoomScene<Floor3Data> = {
    markers: [],

    build(ctx: SceneContext, d: Floor3Data): BuiltRoom {
        const stage = ctx.stage as Stage;
        /* this PC's sour note and bells (the other notes are never 2, 3 or 4, so only the right number counts) */
        const SOUR = d.room5.sour;
        const TESTS = d.room5.tests;
        const group = new THREE.Group();
        const baked = bakedRoom('room5', { light: 8.5 });
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes as Record<string, Any>;
        const bells = Array.from({ length: 7 }, (_, k) => n[`bell_${k}`]);
        const homes = bells.map((b) => ({ p: b.position.clone(), r: b.rotation.clone() }));
        const homeAt = (k: number) => homes[k] as { p: Any; r: Any };
        const cups: Any[][] = bells.map((b) => {
            const m: Any[] = [];
            b.traverse((o: Any) => {
                if (o.isMesh && /brass/i.test(o.material.name)) {
                    o.material = o.material.clone();
                    m.push(o.material);
                }
            });
            return m;
        });
        const cupsAt = (k: number) => cups[k] as Any[];
        const row = numberRow(group, { x: TX, y: 1.33, z: -3.27, cell: 0.16, gap: 0.1, max: 7 });
        /* the count, on a plate clipped to the front of the music stand (in front of its sheet, not inside it) */
        const tally = plate(0.36, 0.24, { pxW: 192, pxH: 128 });
        tally.group.position.set(-0.75, 1.17, -3.015);
        tally.group.rotation.x = -0.2;
        group.add(tally.group);
        /* the mirror: dark old glass over the model's painted reflection, a faint sheen from the candles */
        const glass = (() => {
            const w = 0.21;
            const h = 0.56;
            const s = new THREE.Shape();
            s.moveTo(-w, 0);
            s.lineTo(w, 0);
            s.lineTo(w, h);
            s.absarc(0, h, w, 0, Math.PI, false);
            s.lineTo(-w, 0);
            const c = document.createElement('canvas');
            c.width = 64;
            c.height = 128;
            const g = c.getContext('2d') as CanvasRenderingContext2D;
            const grad = g.createLinearGradient(0, 0, 64, 128);
            grad.addColorStop(0, '#3a2c26');
            grad.addColorStop(0.45, '#120c0b');
            grad.addColorStop(1, '#1d1412');
            g.fillStyle = grad;
            g.fillRect(0, 0, 64, 128);
            const t = new THREE.CanvasTexture(c);
            t.colorSpace = THREE.SRGBColorSpace;
            const geo = new THREE.ShapeGeometry(s, 24);
            geo.computeBoundingBox();
            const bb = geo.boundingBox;
            const uv = geo.attributes.uv;
            const p = geo.attributes.position;
            for (let k = 0; k < uv.count; k++)
                uv.setXY(
                    k,
                    (p.getX(k) - bb.min.x) / (bb.max.x - bb.min.x),
                    (p.getY(k) - bb.min.y) / (bb.max.y - bb.min.y),
                );
            const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t }));
            m.position.set(1.45, 1.43, -3.935);
            m.scale.set(1.22, 1.06, 1); /* fitted to the mirror's glass in the game view */
            group.add(m);
            return m;
        })();
        /* the clue: click the mirror and mist forms on the glass, and a finger writes the sour note in it, as if someone
           standing beside you breathed on the mirror. If nobody looks for a minute, the room shows the way (again every
           45 s until it is found): the candles bow, the mist shimmers on the glass, a far creak. */
        const mist = (() => {
            /* the mirror's surface, drawn on a canvas: dark old glass with a warm candle glow, (for a moment) Clara's face
               in the reflection, and over it the mist: fog with condensation droplets, the number wiped clean out of it
               with glistening edges, and water running down from the strokes. */
            const W = 512,
                H = 1024;
            const c = document.createElement('canvas');
            c.width = W;
            c.height = H;
            const g = c.getContext('2d') as CanvasRenderingContext2D;
            const mc = document.createElement('canvas');
            mc.width = W;
            mc.height = H;
            const mg = mc.getContext('2d') as CanvasRenderingContext2D;
            const tex = new THREE.CanvasTexture(c);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            const face = new Image();
            if (FACE_URL) face.src = FACE_URL as string;
            let seed = 11;
            const rnd = () => {
                seed = (seed * 16807) % 2147483647;
                return seed / 2147483647;
            };
            const drops = Array.from({ length: 320 }, () => ({
                x: rnd() * W,
                y: rnd() * H,
                r: 1.5 + rnd() * rnd() * 7,
            }));
            const DIGIT = String(SOUR);
            const DX = 256,
                DY = 560;
            const drips: [number, number][] = [
                [-60, 0.9],
                [8, 1.3],
                [70, 0.7],
            ];
            const draw = (st: Any) => {
                g.globalCompositeOperation = 'source-over';
                g.globalAlpha = 1;
                const lg = g.createLinearGradient(0, 0, 0, H);
                lg.addColorStop(0, '#2c201c');
                lg.addColorStop(0.45, '#100b0a');
                lg.addColorStop(1, '#1c1412');
                g.fillStyle = lg;
                g.fillRect(0, 0, W, H);
                const cg = g.createRadialGradient(150, 330, 10, 150, 330, 220); /* a candle's warm glow in the glass */
                cg.addColorStop(0, 'rgba(255,190,120,0.22)');
                cg.addColorStop(1, 'rgba(255,190,120,0)');
                g.fillStyle = cg;
                g.fillRect(0, 0, W, H);
                if (st.face > 0.01 && face.complete && face.naturalWidth) {
                    /* her face behind you, in the reflection */
                    const fw = face.naturalWidth,
                        fh = face.naturalHeight;
                    g.globalCompositeOperation = 'screen';
                    g.globalAlpha = st.face * 0.6;
                    g.drawImage(face, fw * 0.3, fh * 0.04, fw * 0.36, fh * 0.32, 70, 140, 372, 500);
                    g.globalCompositeOperation = 'source-over';
                    g.globalAlpha = 1;
                }
                mg.clearRect(0, 0, W, H);
                if (st.fog > 0.01) {
                    mg.globalCompositeOperation = 'source-over';
                    mg.fillStyle = `rgba(206,198,188,${0.86 * st.fog})`;
                    mg.fillRect(0, 0, W, H);
                    for (const d of drops) {
                        /* condensation droplets */
                        mg.fillStyle = `rgba(110,100,92,${0.22 * st.fog})`;
                        mg.beginPath();
                        mg.arc(d.x, d.y + d.r * 0.25, d.r, 0, 7);
                        mg.fill();
                        mg.fillStyle = `rgba(255,255,255,${0.42 * st.fog})`;
                        mg.beginPath();
                        mg.arc(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.45, 0, 7);
                        mg.fill();
                    }
                    if (st.write > 0) {
                        mg.save();
                        mg.beginPath();
                        mg.rect(0, 150, W, 760 * st.write);
                        mg.clip(); /* the finger writes from the top down */
                        mg.font = '700 560px Georgia, "Times New Roman", serif';
                        mg.textAlign = 'center';
                        mg.textBaseline = 'middle';
                        mg.lineJoin = 'round';
                        mg.lineWidth = 44;
                        mg.strokeStyle = `rgba(255,255,255,${0.4 * st.fog})`;
                        mg.strokeText(DIGIT, DX, DY); /* wet, glistening rim */
                        mg.globalCompositeOperation = 'destination-out';
                        mg.lineWidth = 28;
                        mg.strokeStyle = '#000';
                        mg.strokeText(DIGIT, DX, DY);
                        mg.fillText(DIGIT, DX, DY);
                        mg.restore();
                    }
                    if (st.drip > 0) {
                        /* water running down from the strokes */
                        mg.save();
                        mg.globalCompositeOperation = 'destination-out';
                        mg.lineCap = 'round';
                        for (const [ox, sp] of drips) {
                            const y0 = DY + 230,
                                len = 220 * Math.min(1, st.drip * sp);
                            mg.lineWidth = 7;
                            mg.beginPath();
                            mg.moveTo(DX + ox, y0);
                            mg.lineTo(DX + ox + 3, y0 + len);
                            mg.stroke();
                            mg.beginPath();
                            mg.arc(DX + ox + 3, y0 + len, 8, 0, 7);
                            mg.fill();
                        }
                        mg.restore();
                    }
                }
                g.drawImage(mc, 0, 0);
                tex.needsUpdate = true;
            };
            const st = { fog: 0, write: 0, drip: 0, face: 0 };
            draw(st);
            const m = new THREE.Mesh(glass.geometry, new THREE.MeshBasicMaterial({ map: tex }));
            m.position.copy(glass.position);
            m.position.z += 0.004;
            m.scale.copy(glass.scale);
            group.add(m);
            const upd = () => draw(st);
            return {
                mesh: m,
                async write() {
                    gsap.killTweensOf(st);
                    st.write = 0;
                    st.drip = 0;
                    st.face = 0;
                    await gsap.to(st, { fog: 1, duration: 1.1, ease: 'power1.out', onUpdate: upd });
                    await gsap.to(st, { write: 1, duration: 1.8, ease: 'power1.inOut', onUpdate: upd });
                    gsap.to(st, { drip: 1, duration: 2.6, ease: 'power1.in', onUpdate: upd });
                    gsap.timeline({ onUpdate: upd })
                        .to(st, { face: 1, duration: 1.4, ease: 'sine.inOut' })
                        .to(st, { face: 0, duration: 2.0, delay: 1.2, ease: 'sine.inOut' });
                    gsap.to(st, {
                        fog: 0,
                        duration: 3,
                        delay: 10,
                        ease: 'power1.in',
                        onUpdate: upd,
                    }); /* readable for about ten seconds */
                },
                shimmer() {
                    gsap.killTweensOf(st);
                    st.write = 0;
                    st.drip = 0;
                    gsap.timeline({ onUpdate: upd })
                        .to(st, { fog: 0.45, duration: 0.8 })
                        .to(st, { fog: 0, duration: 2.2, delay: 0.6 });
                },
            };
        })();
        let found = false;
        let lookTime = 0;
        let nextNudge = 60;
        const readMirror = async () => {
            if (!found) {
                found = true;
                sound('key', { volume: 0.35 });
            }
            sfx('mirrorBreath', { volume: 0.6 }); /* a breath on the glass, a fingertip */
            stage.focus({ camera: { x: 1.3, y: 1.8, z: -2.7 }, look: { x: 1.45, y: 1.78, z: -3.95 } }, 0.9);
            await mist.write();
            jot({ zh: `镜子上的字：走音的是 ${SOUR}`, en: `the mirror: the sour note is ${SOUR}` });
            sfx('clara_found', { volume: 0.85 }); /* 你找到了。 */
            stage.release(4);
        };
        const clueFrame = (dt: number) => {
            if (found) return;
            lookTime += dt;
            if (lookTime < nextNudge || (document.getElementById('run') as HTMLButtonElement | null)?.disabled) return;
            nextNudge = lookTime + 45;
            flames.bow();
            mist.shimmer();
            sfx('whisper', { volume: 0.4 });
        };
        /* the stand's sheet of music comes out of the bake too bright: tone it down so it does not glare */
        for (const node of ['room_static', 'room_detail'])
            n[node]?.traverse((m: Any) => {
                if (m.isMesh && /^paper/.test(m.material.name)) m.material.color.multiplyScalar(0.45);
            });
        const flames = candles(group, n);
        const clara = passer3d(group, {
            from: [-0.25, 0.05, -2.05],
            to: [-1.9, 0.05, -1.9],
        }); /* now and then she drifts past while she hums */
        const voiceFrame = presence(group, { flames, onHum: clara.onHum });
        let current = TESTS[0] as number[];

        const setBells = (arr: number[]) => {
            current = arr;
            row.set(arr);
            bells.forEach((b, k) => {
                gsap.killTweensOf(b.rotation);
                gsap.killTweensOf(b.position);
                b.position.copy(homeAt(k).p);
                b.rotation.copy(homeAt(k).r);
                b.visible = k < arr.length;
                row.cells[k].holder.position.x = -0.78 + k * 0.26;
                cupsAt(k).forEach((m) => {
                    m.color.set('#ffffff');
                }); /* before the code runs, every bell looks (and sounds) the same: the mirror is the only way to know the sour note */
            });
            tally.show('?');
        };
        /* ringing a real hand bell: lift it by the handle, cock it back, flick it forward from the wrist so the clapper
           (which lags behind) strikes the lip, let it swing back, set it down. The bell turns about the hand, not
           about its base, so its position follows the swing. Same motion as the Blender preview. */
        let tested = false; /* true once the student's code rings them: then the sour ones show */
        const clappers = bells.map((_, k) => n[`bell_${k}_clapper`]);
        const HAND = 0.24;
        const ring = async (k: number, vol = 1) => {
            const b = bells[k];
            if (!b) return;
            const home = homeAt(k).p;
            const st = { lift: 0, ang: 0, ca: 0 };
            const pose = () => {
                b.position.set(
                    home.x,
                    home.y + st.lift + HAND * (1 - Math.cos(st.ang)),
                    home.z - HAND * Math.sin(st.ang),
                );
                b.rotation.x = st.ang;
                if (clappers[k]) clappers[k].rotation.x = st.ca;
            };
            gsap.killTweensOf(st);
            await gsap
                .timeline({ onUpdate: pose })
                .to(st, { lift: 0.16, duration: 0.2, ease: 'power2.out' })
                .to(st, { ang: -0.35, ca: 0.25, duration: 0.1, ease: 'sine.inOut' })
                .to(st, { ang: 0.6, ca: -0.35, duration: 0.12, ease: 'power2.in' })
                .call(() =>
                    handBell(2 + k, { volume: vol, inTune: !tested || current[k] !== SOUR }),
                ) /* the clapper strikes */
                .to(st, { ca: 0.45, duration: 0.04 })
                .to(st, { ang: 0.2, ca: -0.2, duration: 0.1 })
                .to(st, { ang: 0, ca: 0, duration: 0.2, ease: 'sine.out' })
                .to(st, { lift: 0, duration: 0.22, ease: 'power2.inOut' })
                .call(() => sfx('bellSet', { volume: 0.3 * vol })); /* set down on the velvet */
        };

        const r = {
            group,
            fog: new THREE.FogExp2('#0a0605', 0.05),
            camera: { x: 0.2, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(0.0, 1.3, -3.6),
            focus: { camera: { x: 0.3, y: 1.45, z: -1.4 }, look: { x: 0.25, y: 1.05, z: -3.3 } },
            background: '#0a0605',
            envIntensity: 1.6 /* moving parts are not baked: light them so they read */,
            exposure: 1.3 /* Floor 3 is meant to be seen: brighter than the house mood */,
            clara /* QA */,
            frames: [
                exit.frame,
                flames,
                voiceFrame,
                clara.frame,
                clueFrame,
                startle(
                    async () => {
                        /* all the bells ring at once, sour, and nobody is holding them */
                        flames.bow();
                        bells.forEach((b, k) => {
                            if (!b.visible) return;
                            handBell(2 + k, { volume: 0.5, inTune: false });
                            gsap.to(b.rotation, {
                                z: 0.3,
                                duration: 0.1,
                                delay: Math.random() * 0.1,
                                yoyo: true,
                                repeat: 7,
                                ease: 'sine.inOut',
                            });
                        });
                        await wait(1.8);
                        sound('creakFar', { volume: 0.3, rate: 0.6 });
                    },
                    { after: 22 },
                ),
            ],
            pickables: [
                ...bells.map((b, k) => ({ object: b, react: () => ring(k, 0.8) })),
                { object: glass, react: readMirror } /* the clue: Clara's mirror */,
                exit.pickable,
            ],
            clue: {
                read: readMirror,
                nudge: () => {
                    flames.bow();
                    mist.shimmer();
                },
            } /* QA */,
            reset() {
                tested = false;
                setBells(TESTS[0]);
                exit.close();
            },
            show(arr: number[]) {
                setBells(arr);
            },
            async ringAll(arr: number[]) {
                tested = true;
                for (let k = 0; k < arr.length; k++) {
                    row.light(k, true, arr[k] === SOUR ? '#a2261a' : undefined);
                    if (arr[k] === SOUR)
                        cupsAt(k).forEach((m) => {
                            gsap.to(m.color, { r: 0.35, g: 0.29, b: 0.23, duration: 0.4 });
                        }); /* out of tune: it tarnishes as it rings */
                    ring(k, 0.7);
                    await wait(0.22);
                }
            },
            async verdict(value: number) {
                tally.show(value);
                sound('click', { volume: 0.4 });
                await wait(0.5);
            },
            async wrong() {
                sourChord();
                tally.show(tally.group ? '✗' : '', '#a2261a');
                await exit.rattle();
            },
            async reveal() {
                bells.forEach((b, k) => {
                    /* the out-of-tune bells drop away */
                    if (current[k] === SOUR && b.visible)
                        gsap.to(b.rotation, { z: 1.45, duration: 0.6, delay: k * 0.05, ease: 'bounce.out' });
                });
                sound('thud', { volume: 0.3 });
                await wait(0.8);
                const good = bells.map((_, k) => k).filter((k) => current[k] !== SOUR && bells[k].visible);
                for (const k of good) {
                    ring(k);
                    await wait(0.28);
                }
                SONG.slice(0, 7).forEach((v: number, j: number) => {
                    voice(v, { volume: 0.55, delay: 0.3 + j * 0.55, dur: 0.5 });
                }); /* she sings almost the whole song */
                sparks(group, new THREE.Vector3(TX, 1.1, -3.25), {
                    count: 20,
                    color: '#ffd08a',
                    speed: 0.3,
                    size: 0.03,
                    life: 0.9,
                });
                sfx('clara_almost', { volume: 0.9, delay: 3.9 }); /* 快了……只差最后几个音。 */
                await wait(3.8);
                await stage.doorShot({ x: -1.6, z: -4 }, () => exit.open());
            },
        };
        r.reset();
        return r;
    },

    /* what the room did for each row of the check, then the verdict (the engine shows that itself) */
    async play(result: CheckResult, room: BuiltRoom, ctx: PlayContext): Promise<void> {
        const r = room as unknown as Room5;
        r.reset();
        for (const [i, step] of (result.steps as Room5Step[]).entries()) {
            r.show(step.arr);
            await wait(0.4);
            ctx.revealOutput(i);
            await r.ringAll(step.arr);
            await r.verdict(step.value);
            ctx.reveal(i);
            if (!step.good) {
                await r.wrong();
                return;
            }
            await wait(0.3);
        }
        if (result.error !== undefined) return showStopped(result, (arr) => r.show(arr), 0.4);
        winSting();
        await r.reveal();
    },
};

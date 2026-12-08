/* Floor 3 · Room 4 ★★★  The organ: the scene. The rules (what the starter does, what is right) are in room4.logic.ts.
   Scene: blender/rooms3/room4.py */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { organ, sfx, sourChord, voice, winSting } from '../../../levels/floor3/music.js';
import { sound } from '../../../sound.js';
import { smoke, sparks, wait } from '../../../three/kit.js';
import type { Floor3Data } from '../data.ts';
import { posOf } from '../data.ts';
import {
    type Any,
    bakedRoom,
    blackout,
    candles,
    clue,
    numberRow,
    paper,
    passer3d,
    presence,
    roomMaterials,
    showStopped,
    startle,
} from '../scene-kit.ts';
import type { Room4Step } from './room4.logic.ts';

/* where the row of numbers stands on the console, and the distance between two pipes */
const OX = -0.55;
const PITCH = 0.31;

/* what play() asks of the built room */
interface Room4 {
    reset(): void;
    show(arr: number[]): void;
    sound(pos: number, arr: number[]): Promise<void>;
    wrong(): Promise<void>;
    reveal(): Promise<void>;
}

export const room4Scene: RoomScene<Floor3Data> = {
    markers: [],

    build(ctx: SceneContext, d: Floor3Data): BuiltRoom {
        const stage = ctx.stage as Stage;
        const CRACKED = d.room4.cracked;
        const TESTS = d.room4.tests;
        const group = new THREE.Group();
        const baked = bakedRoom('room4', { light: 8.5 });
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes as Record<string, Any>;
        const pipes = Array.from({ length: 7 }, (_, k) => n[`pipe_${k}`]);
        const mats: Any[][] = pipes.map((p: Any) => {
            const m: Any[] = [];
            p.traverse((o: Any) => {
                if (o.isMesh && /brass/i.test(o.material.name)) {
                    o.material = o.material.clone();
                    m.push(o.material);
                }
            });
            return m;
        });
        const matsAt = (k: number) => mats[k] as Any[];
        matsAt(CRACKED).forEach((m) => {
            m.color.set('#4a3c26');
            m.roughness = 0.85;
            m.metalness = 0.5;
            m.envMapIntensity = 0.2;
        }); /* the cracked pipe: dull, tarnished brass */
        const row = numberRow(group, {
            x: OX,
            y: 1.27,
            z: -3.4,
            /* standing on the console, one under each pipe */ cell: 0.16,
            gap: PITCH - 0.16,
            max: 7,
        });
        const flames = candles(group, n);
        /* the clue: a note clipped beside the organ's console */
        const note = clue(group, stage, {
            note: {
                zh: `调音师的字条：pipes[${CRACKED}] 裂了，别用`,
                en: `the tuner's note: pipes[${CRACKED}] is cracked`,
            },
            at: [-1.74, 1.72, -3.36],
            rot: [0, 0.18, 0.06],
            w: 0.22,
            h: 0.28,
            px: 500,
            flames,
            focus: { camera: { x: -1.64, y: 1.72, z: -2.92 }, look: { x: -1.74, y: 1.72, z: -3.36 } },
            draw(g: Any, w: number, h: number) {
                paper(g, w, h, '#ece0c2');
                g.fillStyle = '#2a1b10';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.font = `600 ${w * 0.085}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                g.fillText('调音师：', w / 2, h * 0.11);
                g.font = `italic ${w * 0.055}px Georgia, serif`;
                g.fillText('from the tuner', w / 2, h * 0.17);
                for (let k = 0; k < 7; k++) {
                    /* the row of pipes, the cracked one crossed out in red */
                    const x = w * (0.13 + k * 0.124),
                        ph = h * (0.1 + (k % 3) * 0.04),
                        y0 = h * 0.5;
                    g.strokeStyle = '#2a1b10';
                    g.lineWidth = 3;
                    g.strokeRect(x - w * 0.035, y0 - ph, w * 0.07, ph);
                    g.font = `600 ${w * 0.055}px Georgia, serif`;
                    g.fillText(`[${k}]`, x, y0 + w * 0.065);
                    if (k === CRACKED) {
                        g.strokeStyle = '#a2261a';
                        g.lineWidth = 6;
                        g.beginPath();
                        g.moveTo(x - w * 0.06, y0 - ph - 6);
                        g.lineTo(x + w * 0.06, y0 + 6);
                        g.moveTo(x + w * 0.06, y0 - ph - 6);
                        g.lineTo(x - w * 0.06, y0 + 6);
                        g.stroke();
                    }
                }
                g.fillStyle = '#a2261a';
                g.font = `700 ${w * 0.1}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                g.fillText(`pipes[${CRACKED}] 裂了，别用`, w / 2, h * 0.71);
                g.font = `italic 600 ${w * 0.075}px Georgia, serif`;
                g.fillText(`pipes[${CRACKED}] is cracked`, w / 2, h * 0.8);
                g.fillStyle = '#2a1b10';
                g.font = `italic ${w * 0.045}px Georgia, serif`;
                g.fillText('— 1897', w * 0.75, h * 0.9);
            },
        });
        const clara = passer3d(group, {
            from: [1.45, 0.05, -2.2],
            to: [0.5, 0.05, -2.45],
        }); /* now and then she drifts past while she hums */
        const voiceFrame = presence(group, { flames, onHum: clara.onHum });
        const roomMats = roomMaterials(baked);

        const setPipes = (arr: number[]) => {
            row.set(arr);
            pipes.forEach((p, k) => {
                const on = k < arr.length;
                p.visible = on;
                if (on) gsap.to(p.scale, { y: 0.25 + (arr[k] as number) * 0.11, duration: 0.5, ease: 'power2.out' });
                row.cells[k].holder.position.x = (k - 3) * PITCH;
                matsAt(k).forEach((m) => {
                    m.emissive = new THREE.Color('#ffb85a');
                    m.emissiveIntensity = 0;
                });
            });
        };
        /* how the organ is played: the stop is pulled out, the bellows handle pumps wind while it plays,
           and each pipe speaks when its key on the lower manual goes down */
        const okeys = Array.from({ length: 7 }, (_, k) => n[`okey_${k}`]);
        const stop = n.stop_main;
        const stopHome = stop ? stop.position.z : 0;
        const bellows = n.bellows;
        const wind = { on: false, t: 0, amp: 0 };
        const pump = (dt: number) => {
            wind.amp += ((wind.on ? 1 : 0) - wind.amp) * Math.min(1, dt * 3);
            wind.t += dt;
            if (bellows) bellows.rotation.x = 0.22 * wind.amp * Math.sin(wind.t * 3.2);
        };
        const pullStop = (out: boolean) =>
            stop &&
            gsap.to(stop.position, {
                z: stopHome + (out ? 0.035 : 0),
                duration: 0.25,
                ease: out ? 'back.out(2)' : 'power2.in',
            });
        const keyDown = (k: number, hold: number) => {
            const key = okeys[k];
            if (!key) return;
            gsap.killTweensOf(key.rotation);
            gsap.timeline()
                .to(key.rotation, { x: 0.045, duration: 0.05, ease: 'power2.in' })
                .to(key.rotation, { x: 0.045, duration: hold })
                .to(key.rotation, { x: 0, duration: 0.12, ease: 'power2.out' });
        };
        const sound1 = (k: number, deep: boolean) => {
            if (!wind.on) sfx('bellows', { volume: 0.4 }); /* the pump starts */
            wind.on = true;
            pullStop(true);
            keyDown(k, deep ? 1.4 : 0.35);
            organ(deep ? 1 : 8 - Math.min(7, k), { volume: 0.9, hold: deep ? 1.4 : 0.35 });
        };

        const r = {
            group,
            fog: new THREE.FogExp2('#0a0605', 0.05),
            camera: { x: 0.2, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(-0.3, 1.6, -3.6),
            focus: { camera: { x: -0.55, y: 1.65, z: -1.0 }, look: { x: -0.55, y: 1.6, z: -3.8 } },
            background: '#0a0605',
            envIntensity: 1.6 /* moving parts are not baked: light them so they read */,
            exposure: 1.3 /* Floor 3 is meant to be seen: brighter than the house mood */,
            clara /* QA */,
            clue: { read: note.read } /* QA */,
            frames: [
                exit.frame,
                flames,
                voiceFrame,
                clara.frame,
                pump,
                note.frame,
                startle(
                    async () => {
                        sound('creakFar', { volume: 0.4, rate: 0.5 });
                        const dark = blackout(flames, roomMats, { dark: 2.4 });
                        await wait(0.6);
                        organ(1, { volume: 0.8, hold: 1.4 });
                        organ(2, { volume: 0.6, hold: 1.4 }); /* a groan from the pipes, in the dark */
                        await dark;
                    },
                    { after: 28 },
                ),
            ],
            pickables: [
                ...pipes.map((p, k) => ({
                    object: p,
                    react: async () => {
                        if (k === CRACKED) {
                            keyDown(k, 0.2);
                            sfx('bellows', { volume: 0.3, rate: 1.6 });
                            return;
                        }
                        sound1(k, false);
                        matsAt(k).forEach((m) => {
                            gsap.fromTo(m, { emissiveIntensity: 0.6 }, { emissiveIntensity: 0, duration: 0.8 });
                        });
                    },
                })),
                note.pickable /* the clue: the tuner's note */,
                exit.pickable,
            ],
            reset() {
                pipes.forEach((p) => {
                    gsap.killTweensOf(p.scale);
                });
                wind.on = false;
                pullStop(false);
                setPipes(TESTS[0]);
                exit.close();
            },
            show(arr: number[]) {
                setPipes(arr);
            },
            async sound(pos: number, arr: number[]) {
                if (!(pos >= 0 && pos < arr.length)) {
                    sourChord();
                    await wait(0.5);
                    return;
                }
                row.light(pos, true);
                if (pos === CRACKED) {
                    keyDown(pos, 0.4);
                    sfx('bellows', { volume: 0.5, rate: 1.6 });
                    await wait(0.9);
                    return;
                } /* only a wheeze */
                matsAt(pos).forEach((m) => {
                    gsap.to(m, { emissiveIntensity: 0.9, duration: 0.3 });
                });
                sound1(pos, pos === posOf(arr, CRACKED));
                await wait(0.9);
            },
            async wrong() {
                organ(2, { volume: 0.6, hold: 0.2 });
                organ(3, { volume: 0.5, hold: 0.2 }); /* a sour chord */
                await exit.rattle();
            },
            async reveal() {
                organ(1, { volume: 1, hold: 2.2 });
                voice(1, { volume: 0.7, delay: 0.4, dur: 2 }); /* the deep note and her voice, together for a moment */
                sfx('clara_remember', { volume: 0.9, delay: 2.4 }); /* 这个音……我想起来了。 */
                stage.shake(0.35);
                smoke(group, new THREE.Vector3(OX, 2.6, -3.6), { count: 24, color: '#d8c9a8', size: 0.12, life: 2.2 });
                sparks(group, new THREE.Vector3(OX, 2.2, -3.6), {
                    count: 20,
                    color: '#ffd08a',
                    speed: 0.3,
                    size: 0.03,
                    life: 1,
                });
                await wait(2.6);
                await stage.doorShot({ x: 2.1, z: -4 }, () => exit.open());
            },
        };
        r.reset();
        return r;
    },

    /* what the room did for each row of the check, then the verdict (the engine shows that itself) */
    async play(result: CheckResult, room: BuiltRoom, ctx: PlayContext): Promise<void> {
        const r = room as unknown as Room4;
        r.reset();
        for (const [i, step] of (result.steps as Room4Step[]).entries()) {
            r.show(step.arr);
            await wait(0.7);
            ctx.revealOutput(i);
            await r.sound(step.value, step.arr);
            ctx.reveal(i);
            if (!step.good) {
                await r.wrong();
                return;
            }
            await wait(0.3);
        }
        if (result.error !== undefined) return showStopped(result, (arr) => r.show(arr), 0.7);
        winSting();
        await r.reveal();
    },
};

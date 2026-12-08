/* Floor 3 · Room 3 ★★  The ticket box: the scene. The rules (what the starter does, what is right) are in room3.logic.ts.
   Scene: blender/rooms3/room3.py */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { sfx, sourChord, winSting } from '../../../levels/floor3/music.js';
import { sound } from '../../../sound.js';
import { sparks, wait } from '../../../three/kit.js';
import type { Floor3Data } from '../data.ts';
import {
    type Any,
    bakedRoom,
    candles,
    clue,
    numberRow,
    paper,
    passer3d,
    presence,
    showStopped,
    startle,
} from '../scene-kit.ts';
import type { Room3Step } from './room3.logic.ts';

/* what play() asks of the built room */
interface Room3 {
    reset(): void;
    show(arr: number[]): void;
    count(value: number, arr: number[]): Promise<void>;
    wrong(): Promise<void>;
    reveal(): Promise<void>;
}

export const room3Scene: RoomScene<Floor3Data> = {
    markers: [],

    build(ctx: SceneContext, d: Floor3Data): BuiltRoom {
        const stage = ctx.stage as Stage;
        const STUB = d.room3.stub;
        const TESTS = d.room3.tests;
        const group = new THREE.Group();
        const baked = bakedRoom('room3', { light: 8.5 });
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes as Record<string, Any>;
        const row = numberRow(group, { x: 0.44, y: 1.79, z: -3.935, cell: 0.11, gap: 0.03, max: 7 });
        /* the brass tally counter on the booth (modelled in Blender): three number wheels behind its window roll like an
           odometer (the tens wheel turns over as the ones wheel passes 9) and the crank turns once for every ticket */
        const counter = (() => {
            const c = document.createElement('canvas');
            c.width = 1280;
            c.height = 128;
            const g = c.getContext('2d') as CanvasRenderingContext2D;
            g.fillStyle = '#efe6cf';
            g.fillRect(0, 0, 1280, 128);
            g.fillStyle = '#1b120a';
            g.font = '700 96px Georgia, "Times New Roman", serif';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            for (let digit = 0; digit < 10; digit++) {
                /* the digit sits in its own cell, turned to read on the wheel */
                g.save();
                g.translate(digit * 128 + 64, 64);
                g.rotate(Math.PI / 2);
                g.fillText(String(digit), 0, 6);
                g.restore();
            }
            const tex = new THREE.CanvasTexture(c);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            const mat = new THREE.MeshBasicMaterial({ map: tex });
            const holder = new THREE.Group();
            holder.position.set(-1.0, 1.175, -3.335); /* the wheels' faces just show through the window */
            group.add(holder);
            const wheels = [-1, 0, 1].map((i) => {
                const spin = new THREE.Group();
                spin.position.x = i * 0.068;
                const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.058, 40, 1, false), mat);
                m.rotation.z = Math.PI / 2; /* the wheel's axle runs left to right */
                spin.add(m);
                holder.add(spin);
                return spin;
            });
            const STEP = (Math.PI * 2) / 10;
            const BASE = STEP / 2; /* turns the middle of digit 0's cell to face the window */
            const set = (v: number) => {
                v = Math.max(0, Math.min(999, v));
                const ones = v % 10;
                const tens = Math.floor(v / 10) % 10;
                const hund = Math.floor(v / 100);
                const carry1 = Math.max(0, ones - 9); /* 9 -> 10: the tens wheel turns while the ones wheel does */
                const carry2 = tens === 9 ? carry1 : 0;
                wheels[2].rotation.x = BASE + ones * STEP;
                wheels[1].rotation.x = BASE + (tens + carry1) * STEP;
                wheels[0].rotation.x = BASE + (hund + carry2) * STEP;
                if (n.counter_crank) n.counter_crank.rotation.x = -v * Math.PI * 2;
            };
            return { group: holder, set, mat };
        })();
        const flames = candles(group, n);
        /* the clue: one night's stub fell off the wall and landed on the floor by the sofa (right wall): look right with a drag or the → key */
        const stub = clue(group, stage, {
            note: { zh: `掉下的票根：${STUB} 张`, en: `the fallen stub: ${STUB} tickets` },
            at: [2.12, 0.004, -1.25],
            rot: [-Math.PI / 2, 0, -Math.PI / 2 + 0.22],
            w: 0.24,
            h: 0.12,
            px: 600,
            flames,
            focus: { camera: { x: 1.72, y: 0.62, z: -1.22 }, look: { x: 2.12, y: 0.0, z: -1.25 } },
            draw(g: Any, w: number, h: number) {
                paper(g, w, h, '#e9d6a8');
                g.strokeStyle = 'rgba(90,60,30,0.7)';
                g.setLineDash([6, 6]);
                g.lineWidth = 3;
                g.beginPath();
                g.moveTo(w * 0.27, 0);
                g.lineTo(w * 0.27, h);
                g.stroke();
                g.setLineDash([]); /* the tear line */
                g.fillStyle = '#2a1b10';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.font = `600 ${h * 0.16}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                g.fillText('票根', w * 0.135, h * 0.38);
                g.font = `italic ${h * 0.12}px Georgia, serif`;
                g.fillText('stub', w * 0.135, h * 0.58);
                g.font = `${h * 0.12}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                g.fillText('掉下的一晚 · a lost night', w * 0.63, h * 0.22);
                g.fillStyle = '#a2261a';
                g.font = `700 ${h * 0.42}px Georgia, serif`;
                g.fillText(String(STUB), w * 0.56, h * 0.6);
                g.font = `600 ${h * 0.14}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                g.fillText('张', w * 0.78, h * 0.55);
                g.font = `italic ${h * 0.11}px Georgia, serif`;
                g.fillText('tickets', w * 0.8, h * 0.72);
            },
        });
        const clara = passer3d(group, {
            from: [1.7, 0.05, -2.35],
            to: [0.2, 0.05, -2.6],
        }); /* now and then she drifts past while she hums */
        const voiceFrame = presence(group, { flames, onHum: clara.onHum });
        const shown = { v: 0 };
        let lastCount = 0;
        const showCount = () => {
            counter.set(shown.v);
            const c = Math.round(shown.v);
            if (c !== lastCount) {
                if (c > lastCount) sfx('counterClick', { volume: 0.35, rate: 0.95 + Math.random() * 0.1 });
                lastCount = c;
            }
        };
        let cur = TESTS[0] as number[];

        const r = {
            group,
            fog: new THREE.FogExp2('#0a0605', 0.05),
            camera: { x: 0.2, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(-0.3, 1.4, -3.6),
            focus: {
                camera: { x: -0.3, y: 1.5, z: -1.7 },
                look: { x: -0.3, y: 1.4, z: -3.6 },
            } /* the counter and the ticket stubs together */,
            background: '#0a0605',
            envIntensity: 1.6 /* moving parts are not baked: light them so they read */,
            exposure: 1.3 /* Floor 3 is meant to be seen: brighter than the house mood */,
            clara /* QA */,
            clue: { read: stub.read } /* QA */,
            frames: [
                exit.frame,
                flames,
                voiceFrame,
                clara.frame,
                stub.frame,
                startle(
                    async () => {
                        /* the stubs flip, one by one, and spell 救我 · HELP ME */
                        const help = cur.map((_, k) => (k % 2 ? '我' : '救'));
                        row.set(help);
                        for (let k = 0; k < help.length; k++) {
                            row.light(k, false, true);
                            sound('click', { volume: 0.3, rate: 0.7 });
                            await wait(0.12);
                        }
                        flames.bow();
                        sound('creakFar', { volume: 0.35, rate: 0.7 });
                        await wait(2.6);
                        row.set(cur);
                    },
                    { after: 20 },
                ),
            ],
            pickables: [
                {
                    object: counter.group,
                    react: async () => {
                        sound('click', { volume: 0.4, rate: 1.4 });
                        const v = { x: shown.v };
                        await gsap.to(v, { x: shown.v + 1, duration: 0.3, onUpdate: () => counter.set(v.x) });
                        counter.set(shown.v);
                    },
                },
                stub.pickable /* the clue: the fallen stub */,
                exit.pickable,
            ],
            reset() {
                baked.stop('shutter_open');
                gsap.killTweensOf(shown);
                shown.v = 0;
                showCount();
                row.set(TESTS[0]);
                exit.close();
            },
            show(arr: number[]) {
                cur = arr;
                row.set(arr);
                shown.v = 0;
                showCount();
            },
            async count(value: number, arr: number[]) {
                arr.forEach((_, k) => {
                    gsap.delayedCall(k * 0.12, () => {
                        row.light(k, true);
                        sound('click', { volume: 0.25, rate: 1.2 + k * 0.05 });
                    });
                });
                await gsap.to(shown, { v: value, duration: 0.9, ease: 'power1.inOut', onUpdate: showCount });
                await wait(0.35);
            },
            async wrong() {
                sourChord();
                counter.mat.color.set('#ff7a6a');
                gsap.delayedCall(1.2, () => counter.mat.color.set('#ffffff'));
                await exit.rattle();
            },
            async reveal() {
                sfx('serviceBell', { volume: 0.8 }); /* the box-office bell on the counter */
                sound('latch');
                await baked.play('shutter_open');
                sparks(group, new THREE.Vector3(-1.0, 1.5, -3.5), {
                    count: 20,
                    color: '#ffd08a',
                    speed: 0.35,
                    size: 0.03,
                    life: 0.8,
                });
                sfx('applause', { volume: 0.45 }); /* far away: a moment of applause, then silence */
                sfx('clara_tickets', { volume: 0.9, delay: 2.2 }); /* 那一周，每一晚都坐满了人。 */
                await wait(1.0);
                await stage.doorShot({ x: 1.6, z: -4 }, () => exit.open());
            },
        };
        r.reset();
        return r;
    },

    /* what the room did for each row of the check, then the verdict (the engine shows that itself). The function's text
       appears as it is called (revealOutput), the call line once the counter has stopped (reveal). */
    async play(result: CheckResult, room: BuiltRoom, ctx: PlayContext): Promise<void> {
        const r = room as unknown as Room3;
        r.reset();
        for (const [i, step] of (result.steps as Room3Step[]).entries()) {
            r.show(step.arr);
            await wait(0.35);
            ctx.revealOutput(i);
            await r.count(step.value, step.arr);
            ctx.reveal(i);
            if (!step.good) {
                await r.wrong();
                return;
            }
            await wait(0.3);
        }
        if (result.error !== undefined) return showStopped(result, (arr) => r.show(arr), 0.35);
        winSting();
        await r.reveal();
    },
};

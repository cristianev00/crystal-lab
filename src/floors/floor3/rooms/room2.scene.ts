/* Floor 3 · Room 2 ★★  The music box: the scene. The rules are in room2.logic.ts. Scene: blender/rooms3/room2.py */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { musicBox, phrase, sfx, winSting } from '../../../levels/floor3/music.js';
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
import type { Room2Step } from './room2.logic.ts';

/* what play() asks of the built room */
interface Room2 {
    reset(): void;
    show(arr: number[]): void;
    pluck(v: number, vol?: number): Promise<void>;
    light(k: number): void;
    wrong(): Promise<void>;
    reveal(): Promise<void>;
}

export const room2Scene: RoomScene<Floor3Data> = {
    markers: [],

    build(ctx: SceneContext, d: Floor3Data): BuiltRoom {
        const stage = ctx.stage as Stage;
        const START = d.room2.start;
        const TESTS = d.room2.tests;
        const group = new THREE.Group();
        const baked = bakedRoom('room2', { light: 8.5 });
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes as Record<string, Any>;
        const drum = n.drum;
        const key = n.box_key;
        const wind = n.wind_key;
        const keyHome = key.position.clone();
        const row = numberRow(group, { x: 0.5, y: 1.74, z: -3.925, cell: 0.15, gap: 0.05, max: 6 });
        /* the pin chart's paper sits beside a sconce and comes out of the bake too bright: tone it down so the plates read */
        for (const node of ['room_static', 'room_detail'])
            n[node]?.traverse((m: Any) => {
                if (m.isMesh && /^paper/.test(m.material.name)) m.material.color.multiplyScalar(0.45);
            });
        const flames = candles(group, n);
        /* the clue: a song card hung on the gothic cabinet's door (the cabinet stands against the right wall, facing in) */
        const card = clue(group, stage, {
            note: { zh: `曲谱卡：从 pins[${START}] 开始`, en: `song card: start at pins[${START}]` },
            at: [2.0, 1.22, -1.55],
            rot: [0, -Math.PI / 2, 0.04],
            w: 0.2,
            h: 0.27,
            px: 400,
            flames,
            focus: { camera: { x: 1.58, y: 1.24, z: -1.55 }, look: { x: 2.0, y: 1.22, z: -1.55 } },
            draw(g: Any, w: number, h: number) {
                paper(g, w, h, '#ece0c2');
                g.fillStyle = '#2a1b10';
                g.textAlign = 'center';
                g.font = `600 ${w * 0.085}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                g.fillText('她的曲子', w / 2, h * 0.12);
                g.font = `italic ${w * 0.055}px Georgia, serif`;
                g.fillText('her tune', w / 2, h * 0.17);
                for (let k = 0; k < 6; k++) {
                    /* the row of pins, the starting one ringed in red */
                    const x = w * (0.14 + k * 0.144),
                        y = h * 0.36;
                    g.strokeStyle = '#2a1b10';
                    g.lineWidth = 3;
                    g.beginPath();
                    g.arc(x, y, w * 0.045, 0, 7);
                    g.stroke();
                    g.font = `700 ${w * 0.055}px Georgia, serif`;
                    g.fillText(`[${k}]`, x, y + w * 0.12);
                    if (k === START) {
                        g.strokeStyle = '#a2261a';
                        g.lineWidth = 6;
                        g.beginPath();
                        g.arc(x, y, w * 0.075, 0, 7);
                        g.stroke();
                    }
                }
                g.fillStyle = '#a2261a';
                g.font = `700 ${w * 0.1}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                g.fillText(`从 pins[${START}] 开始`, w / 2, h * 0.64);
                g.font = `italic 600 ${w * 0.075}px Georgia, serif`;
                g.fillText(`start at pins[${START}]`, w / 2, h * 0.73);
                g.fillStyle = '#2a1b10';
                g.font = `italic ${w * 0.045}px Georgia, serif`;
                g.fillText('— C.', w * 0.75, h * 0.88);
            },
        });
        const clara = passer3d(group, {
            from: [1.6, 0.05, -2.6],
            to: [-0.4, 0.05, -2.9],
        }); /* now and then she drifts past while she hums */
        const voiceFrame = presence(group, { flames, onHum: clara.onHum });

        /* a real cylinder box: the cylinder turns slowly and steadily, a pin lifts one steel tooth of the comb and lets
           it go (it snaps back and rings), and the governor fan whirls to keep the tempo even */
        const teeth = Array.from({ length: 8 }, (_, k) => n[`tooth_${k}`]);
        const gov = n.governor;
        const spin: { on: boolean; t?: ReturnType<typeof setTimeout> } = { on: false };
        const motor = (dt: number) => {
            if (!spin.on) return;
            drum.rotation.x -= dt * 0.6;
            if (gov) gov.rotation.y += dt * 45;
        };
        const run = (on: boolean) => {
            clearTimeout(spin.t);
            spin.on = on;
        };
        const pluck = async (v: number, vol = 1) => {
            musicBox(v, { volume: vol });
            const t = teeth[Math.max(0, Math.min(7, v - 1))];
            if (t) {
                gsap.killTweensOf(t.rotation);
                gsap.timeline()
                    .to(t.rotation, { x: -0.12, duration: 0.09, ease: 'power1.in' }) /* the pin lifts the tip */
                    .to(t.rotation, { x: 0.06, duration: 0.03 }) /* it slips off: snap */
                    .to(t.rotation, { x: -0.035, duration: 0.03 })
                    .to(t.rotation, { x: 0.02, duration: 0.03 })
                    .to(t.rotation, { x: 0, duration: 0.12, ease: 'sine.out' }); /* the ring fades */
            }
            spin.on = true; /* it keeps turning through a tune, stops after the last note */
            clearTimeout(spin.t);
            spin.t = setTimeout(() => {
                spin.on = false;
            }, 700);
            await wait(0.42);
        };
        const r = {
            group,
            fog: new THREE.FogExp2('#0a0605', 0.05),
            camera: { x: 0.2, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(0.1, 1.35, -3.6),
            focus: {
                camera: { x: 0.5, y: 1.5, z: -1.55 },
                look: { x: 0.5, y: 1.25, z: -3.5 },
            } /* the music box and the pin chart together */,
            background: '#0a0605',
            envIntensity: 1.6 /* moving parts are not baked: light them so they read */,
            exposure: 1.3 /* Floor 3 is meant to be seen: brighter than the house mood */,
            clara /* QA */,
            clue: { read: card.read } /* QA */,
            frames: [
                exit.frame,
                flames,
                voiceFrame,
                clara.frame,
                motor,
                card.frame,
                startle(
                    async () => {
                        gsap.to(wind.rotation, { x: wind.rotation.x + Math.PI * 3, duration: 1.2, ease: 'power1.in' });
                        sfx('winder', { volume: 0.5, rate: 1.15 });
                        await wait(1.3);
                        const tune = [3, 5, 6, 5, 3, 2, 1, 1];
                        for (const [j, v] of tune.entries()) {
                            await pluck(v, 0.7);
                            await wait(j * 0.09);
                        } /* fast, then slower and slower */
                        sound('clank', { volume: 0.35 }); /* and it stops dead */
                    },
                    { after: 22 },
                ),
            ],
            pickables: [
                {
                    object: wind,
                    react: async () => {
                        sfx('winder', { volume: 0.6 });
                        await gsap.to(wind.rotation, { x: wind.rotation.x + Math.PI, duration: 0.5 });
                        phrase(musicBox, [5, 3, 1], { gap: 0.3, volume: 0.7 });
                    },
                },
                { object: drum, react: () => pluck(1 + Math.floor(Math.random() * 8), 0.7) },
                card.pickable /* the clue: her song card */,
                exit.pickable,
            ],
            reset() {
                baked.stop('lid_open');
                run(false);
                gsap.killTweensOf(key.position);
                key.position.copy(keyHome);
                row.set(TESTS[0]);
                exit.close(); /* (this puts every part back, the lid too) */
                if (n.lid) n.lid.rotation.x = 1.75; /* so open it after: a music box plays with its lid open */
            },
            show(arr: number[]) {
                row.set(arr);
            },
            pluck,
            light(k: number) {
                row.light(k, true);
            },
            async wrong() {
                sound('clank', { volume: 0.4 });
                await gsap.to(drum.rotation, { x: drum.rotation.x + 0.08, duration: 0.06, yoyo: true, repeat: 3 });
                await exit.rattle();
            },
            async reveal() {
                await phrase(musicBox, TESTS[0].slice(START), { gap: 0.34 });
                sfx('clara_box', { volume: 0.9 }); /* 我的音乐盒……还记得这首歌。 */
                run(false);
                sound('latch');
                sfx('lidCreak', { volume: 0.4, rate: 1.2 }); /* a little drawer creaks open: a key rises */
                sound('key');
                await gsap.to(key.position, { y: keyHome.y + 0.16, duration: 0.6, ease: 'power2.out' });
                sparks(group, key.getWorldPosition(new THREE.Vector3()), {
                    count: 20,
                    color: '#ffe08a',
                    speed: 0.35,
                    size: 0.03,
                    life: 0.8,
                });
                await wait(0.8);
                await stage.doorShot({ x: -1.6, z: -4 }, () => exit.open());
            },
        };
        r.reset();
        return r;
    },

    /* what the room did for each row of the check, then the verdict (the engine shows that itself). What the function
       printed and the call line appear together, once the notes have been played (reveal). */
    async play(result: CheckResult, room: BuiltRoom, ctx: PlayContext): Promise<void> {
        const r = room as unknown as Room2;
        r.reset();
        for (const [i, step] of (result.steps as Room2Step[]).entries()) {
            r.show(step.arr);
            await wait(0.35);
            const want = step.arr.slice(step.start);
            for (let k = 0; k < Math.min(step.notes.length, step.arr.length + 2); k++) {
                if (step.notes[k] === want[k]) r.light(step.start + k);
                await r.pluck(step.notes[k] as number);
            }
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

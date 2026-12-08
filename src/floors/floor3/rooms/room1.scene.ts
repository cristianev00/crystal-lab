/* Floor 3 · Room 1 ★  The piano: the scene. The rules (what the starter does, what is right) are in room1.logic.ts.
   Scene: blender/rooms3/room1.py */
import { gsap } from 'gsap';
import * as THREE from 'three';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { piano, sfx, sourChord, voice, winSting } from '../../../levels/floor3/music.js';
import { sound } from '../../../sound.js';
import { sparks, wait } from '../../../three/kit.js';
import type { Floor3Data } from '../data.ts';
import {
    type Any,
    bakedRoom,
    candles,
    clara3d,
    lightbox,
    looseSheet,
    numberRow,
    presence,
    showStopped,
    startle,
} from '../scene-kit.ts';
import type { Room1Step } from './room1.logic.ts';

/* her portrait at full size, for when the painting on the wall is clicked */
const PORTRAIT_URL = Object.values(
    import.meta.glob('../../../models3/clara_portrait_full.jpg', { eager: true, query: '?url', import: 'default' }),
)[0];

/* what play() asks of the built room */
interface Room1 {
    reset(): void;
    show(arr: number[]): void;
    play(value: number, arr: number[]): Promise<void>;
    wrong(): Promise<void>;
    reveal(first: number): Promise<void>;
}

export const room1Scene: RoomScene<Floor3Data> = {
    markers: [],

    build(ctx: SceneContext, d: Floor3Data): BuiltRoom {
        const stage = ctx.stage as Stage;
        const TESTS = d.room1.tests;
        const group = new THREE.Group();
        const baked = bakedRoom('room1', { light: 8.5 });
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes as Record<string, Any>;
        const keys = Array.from({ length: 8 }, (_, k) => n[`key_${k}`]);
        const row = numberRow(group, { x: -0.6, y: 1.11, z: -3.505, cell: 0.1, gap: 0.03, max: 5 });
        const flames = candles(group, n);
        const sheet = looseSheet(group, { x: -0.2, y: 1.425, z: -3.8, rotY: 0.2 });
        /* Clara on the stool, her back to us: when she hums, she plays the same notes and the keys go down */
        /* Clara in 3D, seated at the piano facing it, her fingertips on middle C to C. She breathes and her head sways
           a little over the keys; each note taps the hand that plays it (low notes her left hand, high notes her right) */
        const clara = clara3d(group, {
            model: 'clara_pianist',
            at: [-0.576, -0.135, -2.79],
            rotY: Math.PI,
            height: 1.6,
            neck: 0.82,
            idle: (t: number, b: Any) => {
                if (b.head) b.head.rotation.x = b.head.userData.rest.x + Math.sin(t * 0.9) * 0.05;
                if (b.chest) b.chest.rotation.x = b.chest.userData.rest.x + Math.sin(t * 1.6) * 0.015;
            },
        });
        const voiceFrame = presence(group, {
            flames,
            page: sheet,
            first: 8,
            onHum: async (notes: number[], { start, gap }: { start: number; gap: number }) => {
                await clara.ready;
                if (!clara.ok) return;
                await clara.show(0.9);
                sustain(true);
                notes.forEach((v, j) => {
                    setTimeout(() => press(v - 1, 0.45), (start - 0.9 + j * gap) * 1000 + 900);
                });
                await wait(Math.max(0, start - 0.9) + notes.length * gap + 0.6);
                sustain(false);
                await clara.hide(1.6);
            },
        });

        /* a real key action: the front snaps down about 10 mm (the key pivots on a hidden balance rail 22 cm back),
           stays down while the note sounds, then lifts in about 90 ms and settles against the felt */
        const DIP = 0.045;
        const press = async (k: number, vol = 1, hold = 0.18) => {
            const key = keys[k];
            if (!key) return;
            gsap.killTweensOf(key.rotation);
            piano(k + 1, { volume: vol });
            if (clara.ok && clara.group.visible)
                clara.tap(k < 4 ? 'handR' : 'handL', 0.28); /* her hand presses the key */
            await gsap
                .timeline()
                .to(key.rotation, { x: DIP, duration: 0.04, ease: 'power2.in' })
                .to(key.rotation, { x: DIP, duration: hold })
                .to(key.rotation, { x: -0.004, duration: 0.07, ease: 'power2.out' })
                .to(key.rotation, { x: 0, duration: 0.06, ease: 'sine.inOut' });
        };
        /* the sustain pedal: down while a phrase is played, up after it */
        const pedal = n.pedal_sustain;
        const sustain = (on: boolean) =>
            pedal && gsap.to(pedal.rotation, { x: on ? 0.12 : 0, duration: on ? 0.08 : 0.15, ease: 'power2.out' });

        /* the gilt frame on the back wall (baked into the room): an invisible box over it makes it clickable */
        const portrait = new THREE.Mesh(
            new THREE.BoxGeometry(0.62, 0.52, 0.1),
            new THREE.MeshBasicMaterial({ visible: false }),
        );
        portrait.position.set(-1.75, 1.55, -3.9);
        group.add(portrait);
        let looking = false;
        const showPortrait = async () => {
            if (looking) return;
            looking = true;
            sound('creakFar', { volume: 0.25, rate: 1.1 });
            await stage.focus({ camera: { x: -1.75, y: 1.55, z: -2.6 }, look: { x: -1.75, y: 1.55, z: -3.95 } }, 0.9);
            voice(5, { volume: 0.3, dur: 1.4 }); /* far away, she hums one note */
            await lightbox(PORTRAIT_URL, { zh: '克拉拉 · 钢琴家，也是歌手', en: 'Clara · pianist and singer' });
            stage.release(0.4);
            looking = false;
        };

        const r = {
            group,
            fog: new THREE.FogExp2('#0a0605', 0.05),
            camera: { x: 0.2, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(-0.3, 1.3, -3.6),
            focus: { camera: { x: -0.45, y: 1.3, z: -1.9 }, look: { x: -0.6, y: 1.0, z: -3.5 } },
            background: '#0a0605',
            envIntensity: 1.6 /* moving parts are not baked: light them so they read */,
            exposure: 1.3 /* Floor 3 is meant to be seen: brighter than the house mood */,
            clara /* QA */,
            frames: [
                exit.frame,
                flames,
                voiceFrame,
                clara.frame,
                startle(
                    async () => {
                        /* nobody is at the piano, but three keys go down, slowly */
                        flames.bow();
                        for (const k of [7, 5, 6]) {
                            press(k, 0.55);
                            await wait(0.9);
                        }
                    },
                    { after: 18 },
                ),
            ],
            pickables: [
                /* the keys can be played */
                ...keys.map((key, k) => ({ object: key, react: () => press(k, 0.8) })),
                { object: portrait, react: showPortrait } /* the painting on the back wall: look at her up close */,
                exit.pickable,
            ],
            reset() {
                keys.forEach((key) => {
                    gsap.killTweensOf(key.rotation);
                    key.rotation.x = 0;
                });
                row.set(TESTS[0]);
                exit.close();
            },
            show(arr: number[]) {
                row.set(arr);
            },
            async play(value: number, arr: number[]) {
                const at = arr.indexOf(value);
                if (at >= 0) row.light(at, true);
                if (value >= 1 && value <= 8) await press(value - 1);
                else sourChord();
                await wait(0.55);
            },
            async wrong() {
                sound('clank', { volume: 0.4 });
                keys.forEach((key, k) => {
                    gsap.to(key.rotation, { x: 0.04, duration: 0.05, delay: k * 0.02, yoyo: true, repeat: 1 });
                });
                await exit.rattle();
            },
            async reveal(first: number) {
                await wait(0.3);
                press(first - 1);
                voice(first, { volume: 0.8, delay: 0.5, dur: 1.4 }); /* from nowhere, someone hums the same note */
                sfx('clara_who', { volume: 0.9, delay: 2.0 }); /* 是谁……在弹我的琴？ */
                clara
                    .show(1.2, 0.8)
                    .then(() => wait(1.2))
                    .then(() => clara.hide(1.8)); /* and for a moment she is there at the piano */
                sparks(group, new THREE.Vector3(-0.6, 1.2, -3.4), {
                    count: 18,
                    color: '#ffd08a',
                    speed: 0.35,
                    size: 0.03,
                    life: 0.9,
                });
                await wait(2.2);
                await stage.doorShot({ x: 1.6, z: -4 }, () => exit.open());
            },
        };
        r.reset();
        return r;
    },

    /* what the room did for each row of the check, then the verdict (the engine shows that itself). The function's text
       appears as it is called (revealOutput), the call line once the piano has played (reveal). */
    async play(result: CheckResult, room: BuiltRoom, ctx: PlayContext): Promise<void> {
        const r = room as unknown as Room1;
        r.reset();
        const steps = result.steps as Room1Step[];
        for (const [i, step] of steps.entries()) {
            r.show(step.arr);
            await wait(0.4);
            ctx.revealOutput(i);
            await r.play(step.value, step.arr);
            ctx.reveal(i);
            if (!step.good) {
                await r.wrong();
                return;
            }
            await wait(0.3);
        }
        if (result.error !== undefined) return showStopped(result, (arr) => r.show(arr), 0.4);
        winSting();
        await r.reveal((steps[0] as Room1Step).arr[0] as number);
    },
};

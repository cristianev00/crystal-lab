/* Floor 3 · Room 1 ★  The piano. The first note of her song waits on the music stand.
   Concept: an array's first element is [0]. Scene: blender/rooms3/room1.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { sparks, wait } from '../../three/kit.js';
import { bakedRoom } from './assets.js';
import { candles, lightbox, looseSheet, numberRow, presence } from './hall.js';
import { piano, voice, sfx, winSting, sourChord } from './music.js';
import { sound } from '../../sound.js';
import { startle } from './scare.js';
import { floorSeed, roomData } from './data.js';
import { clara3d } from './ghost.js';

const TESTS = roomData(floorSeed()).room1.tests;
/* her portrait at full size, for when the painting on the wall is clicked */
const PORTRAIT_URL = Object.values(import.meta.glob('../../models3/clara_portrait_full.jpg', { eager: true, query: '?url', import: 'default' }))[0];
const STARTER = `#include <stdio.h>

int first_note(int notes[], int n)
{
    return notes[1];    // TODO
}

int main(void)
{
    int notes[__N__] = {__ARRAY__};
    printf("%d\\n", first_note(notes, __N__));
    return 0;
}
`;
const ANSWER = `#include <stdio.h>

int first_note(int notes[], int n)
{
    return notes[0];
}

int main(void)
{
    int notes[__N__] = {__ARRAY__};
    printf("%d\\n", first_note(notes, __N__));
    return 0;
}
`;
const fill = (t) => t.replace(/__N__/g, TESTS[0].length).replace('__ARRAY__', TESTS[0].join(', '));

export default {
    id: 1,
    stars: 1,
    label: { zh: '第 1 间', en: 'ROOM 1', short: '1' },
    ambience: 'hall',
    zh: {
        title: '钢琴',
        concept: '数组 · 从 0 开始数',
        story: '钟表匠留下的铜钥匙打开了第三层：他妹妹——一位歌唱家——的音乐厅。她被困在一首坏掉的歌里。钢琴的谱架上，放着歌的第一个音。',
        note: 'notes[0] 是第一个，notes[1] 是第二个',
        task: '改 1 个数字：让钢琴弹数组里的第一个音。',
        call: '谱架上的一排音 → notes，有几个 → n',
    },
    en: {
        title: 'The piano',
        concept: 'arrays · counting starts at 0',
        story: 'The clockmaker’s brass key opens floor 3: the music room of his sister, a singer. She is trapped in her broken song. On the piano’s music stand waits its first note.',
        note: 'notes[0] is the first one, notes[1] is the second',
        task: 'Change 1 number so the piano plays the first note in the array.',
        call: 'the row of notes on the stand → notes, how many → n',
    },
    calls: [`first_note({${TESTS[0].join(',')}}, ${TESTS[0].length})`, '…'],
    codeVersion: 2,
    fn: 'first_note',
    get starter() { return fill(STARTER); },
    get answer() { return fill(ANSWER); },
    hints: [
        { zh: '看谱架：每个数下面写着它的下标。第一个数下面写的是几？', en: 'Look at the stand: each number has its index under it. What is written under the first one?' },
        { zh: '第一个是 <code>notes[0]</code>。', en: 'The first one is <code>notes[0]</code>.' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const baked = bakedRoom('room1', { light: 8.5 });
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes;
        const keys = Array.from({ length: 8 }, (_, k) => n[`key_${k}`]);
        const row = numberRow(group, { x: -0.6, y: 1.11, z: -3.505, cell: 0.1, gap: 0.03, max: 5 });
        const flames = candles(group, n);
        const sheet = looseSheet(group, { x: -0.2, y: 1.425, z: -3.8, rotY: 0.2 });
        /* Clara on the stool, her back to us: when she hums, she plays the same notes and the keys go down */
        /* Clara in 3D, seated at the piano facing it, her fingertips on middle C to C. She breathes and her head sways
           a little over the keys; each note taps the hand that plays it (low notes her left hand, high notes her right) */
        const clara = clara3d(group, {
            model: 'clara_pianist', at: [-0.576, -0.135, -2.79], rotY: Math.PI, height: 1.6, neck: 0.82,
            idle: (t, b) => {
                if (b.head) b.head.rotation.x = b.head.userData.rest.x + Math.sin(t * 0.9) * 0.05;
                if (b.chest) b.chest.rotation.x = b.chest.userData.rest.x + Math.sin(t * 1.6) * 0.015;
            },
        });
        const voiceFrame = presence(group, {
            flames,
            page: sheet,
            first: 8,
            onHum: async (notes, { start, gap }) => {
                await clara.ready;
                if (!clara.ok) return;
                await clara.show(0.9);
                sustain(true);
                notes.forEach((v, j) => setTimeout(() => press(v - 1, 0.45), (start - 0.9 + j * gap) * 1000 + 900));
                await wait(Math.max(0, start - 0.9) + notes.length * gap + 0.6);
                sustain(false);
                await clara.hide(1.6);
            },
        });

        /* a real key action: the front snaps down about 10 mm (the key pivots on a hidden balance rail 22 cm back),
           stays down while the note sounds, then lifts in about 90 ms and settles against the felt */
        const DIP = 0.045;
        const press = async (k, vol = 1, hold = 0.18) => {
            const key = keys[k];
            if (!key) return;
            gsap.killTweensOf(key.rotation);
            piano(k + 1, { volume: vol });
            if (clara.ok && clara.group.visible) clara.tap(k < 4 ? 'handR' : 'handL', 0.28);   /* her hand presses the key */
            await gsap.timeline()
                .to(key.rotation, { x: DIP, duration: 0.04, ease: 'power2.in' })
                .to(key.rotation, { x: DIP, duration: hold })
                .to(key.rotation, { x: -0.004, duration: 0.07, ease: 'power2.out' })
                .to(key.rotation, { x: 0, duration: 0.06, ease: 'sine.inOut' });
        };
        /* the sustain pedal: down while a phrase is played, up after it */
        const pedal = n.pedal_sustain;
        const sustain = (on) => pedal && gsap.to(pedal.rotation, { x: on ? 0.12 : 0, duration: on ? 0.08 : 0.15, ease: 'power2.out' });

        /* the gilt frame on the back wall (baked into the room): an invisible box over it makes it clickable */
        const portrait = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.1), new THREE.MeshBasicMaterial({ visible: false }));
        portrait.position.set(-1.75, 1.55, -3.9);
        group.add(portrait);
        let looking = false;
        const showPortrait = async () => {
            if (looking) return;
            looking = true;
            sound('creakFar', { volume: 0.25, rate: 1.1 });
            await stage.focus({ camera: { x: -1.75, y: 1.55, z: -2.6 }, look: { x: -1.75, y: 1.55, z: -3.95 } }, 0.9);
            voice(5, { volume: 0.3, dur: 1.4 });                  /* far away, she hums one note */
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
            envIntensity: 1.6,                              /* moving parts are not baked: light them so they read */
            exposure: 1.3,                                  /* Floor 3 is meant to be seen: brighter than the house mood */
            clara,                                               /* QA */
            frames: [exit.frame, flames, voiceFrame, clara.frame, startle(async () => {      /* nobody is at the piano, but three keys go down, slowly */
                flames.bow();
                for (const k of [7, 5, 6]) { press(k, 0.55); await wait(0.9); }
            }, { after: 18 })],
            pickables: [   /* the keys can be played */
                ...keys.map((key, k) => ({ object: key, react: () => press(k, 0.8) })),
                { object: portrait, react: showPortrait },     /* the painting on the back wall: look at her up close */
                exit.pickable,
            ],
            reset() {
                keys.forEach((key) => { gsap.killTweensOf(key.rotation); key.rotation.x = 0; });
                row.set(TESTS[0]);
                exit.close();
            },
            show(arr) { row.set(arr); },
            async play(value, arr) {
                const at = arr.indexOf(value);
                if (at >= 0) row.light(at, true);
                if (value >= 1 && value <= 8) await press(value - 1);
                else sourChord();
                await wait(0.55);
            },
            async wrong() {
                sound('clank', { volume: 0.4 });
                keys.forEach((key, k) => gsap.to(key.rotation, { x: 0.04, duration: 0.05, delay: k * 0.02, yoyo: true, repeat: 1 }));
                await exit.rattle();
            },
            async reveal(first) {
                await wait(0.3);
                press(first - 1);
                voice(first, { volume: 0.8, delay: 0.5, dur: 1.4 });           /* from nowhere, someone hums the same note */
                sfx('clara_who', { volume: 0.9, delay: 2.0 });                  /* 是谁……在弹我的琴？ */
                clara.show(1.2, 0.8).then(() => wait(1.2)).then(() => clara.hide(1.8));   /* and for a moment she is there at the piano */
                sparks(group, new THREE.Vector3(-0.6, 1.2, -3.4), { count: 18, color: '#ffd08a', speed: 0.35, size: 0.03, life: 0.9 });
                await wait(2.2);
                await stage.doorShot({ x: 1.6, z: -4 }, () => exit.open());
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const arr of TESTS) {
            r.show(arr);
            await wait(0.4);
            const value = api.call('first_note', [arr, arr.length]);
            await r.play(value, arr);
            const good = value === arr[0];
            api.line(`first_note({${arr.join(',')}}, ${arr.length})`, value, good);
            if (!good) {
                await r.wrong();
                if (value === arr[1]) return api.notYet({ zh: `弹的是 notes[1] = ${arr[1]}，那是第二个音。第一个是 notes[0] = ${arr[0]}。`, en: `It played notes[1] = ${arr[1]}, the second note. The first one is notes[0] = ${arr[0]}.` });
                return api.notYet({ zh: `第一个音是 notes[0] = ${arr[0]}，可钢琴弹的是 ${value}。`, en: `The first note is notes[0] = ${arr[0]}, but the piano played ${value}.` });
            }
            await wait(0.3);
        }
        winSting();
        await r.reveal(TESTS[0][0]);
        api.solved({ zh: '一个清亮的音响起来——这是多年来房间里的第一个声音。远处，有人轻轻哼出了同一个音。', en: 'One clear note rings out, the first sound in the room for years. Far away, someone hums the same note.' });
    },
};

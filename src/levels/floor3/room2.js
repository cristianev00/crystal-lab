/* Floor 3 · Room 2 ★★  The music box. Its drum has a row of pins; each pin is one note of the tune. Her tune does
   not start at the first pin: a song card hanging on the gothic cabinet says which pin (2 or 3, different per PC).
   Concept: a loop reads an array from a given index up to n-1. Scene: blender/rooms3/room2.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { sparks, wait } from '../../three/kit.js';
import { bakedRoom } from './assets.js';
import { candles, clue, numberRow, paper, presence } from './hall.js';
import { floorSeed, roomData } from './data.js';
import { musicBox, phrase, sfx, winSting, sourChord } from './music.js';
import { sound } from '../../sound.js';
import { passer3d } from './ghost.js';
import { startle } from './scare.js';

const D = roomData(floorSeed()).room2;
const START = D.start;
const TESTS = D.tests;
const teacher = /teacher/.test(location.hash);
const STARTER = `#include <stdio.h>

void play(int pins[], int n)
{
    int i;
    for (i = 1; i <= n; i++)    // TODO
    {
        printf("%d\\n", pins[i]);
    }
}

int main(void)
{
    int pins[__N__] = {__ARRAY__};
    play(pins, __N__);
    return 0;
}
`;
const ANSWER = `#include <stdio.h>

void play(int pins[], int n)
{
    int i;
    for (i = __START__; i < n; i++)
    {
        printf("%d\\n", pins[i]);
    }
}

int main(void)
{
    int pins[__N__] = {__ARRAY__};
    play(pins, __N__);
    return 0;
}
`;
const fill = (t) => t.replace(/__START__/g, START).replace(/__N__/g, TESTS[0].length).replace('__ARRAY__', TESTS[0].join(', '));
const lines = (t) => String(t).split('\n').map((l) => l.trim()).filter(Boolean);

export default {
    id: 2,
    stars: 2,
    codeVersion: 2,
    label: { zh: '第 2 间', en: 'ROOM 2', short: '2' },
    ambience: 'hall',
    zh: {
        title: '音乐盒',
        concept: '数组 · 用循环读完一整排',
        story: '桌上有一个大音乐盒。滚筒上有一排针，每一根针是曲子的一个音。可她的曲子不是从第一根针开始的。房间里有一张曲谱卡，找找看。',
        get note() { return teacher ? `本机：曲子从 pins[${START}] 开始（老师可见）　·　最后一根是 pins[n-1]` : '曲子从 pins[?] 开始　·　? 写在曲谱卡上（在房间里找）　·　最后一根是 pins[n-1]'; },
        task: '先找到曲谱卡：曲子从哪一根针开始？再改循环：从那根针开始，在 n 之前停下（i < n）。',
        call: '滚筒上的一排针 → pins，有几根 → n',
    },
    en: {
        title: 'The music box',
        concept: 'arrays · a loop reads the whole row',
        story: 'A big music box stands on the table. Its drum has a row of pins; each pin is one note of the tune. But her tune does not start at the first pin. There is a song card somewhere in this room.',
        get note() { return teacher ? `this PC: the tune starts at pins[${START}] (teacher only) · the last pin is pins[n-1]` : 'the tune starts at pins[?] · ? is on the song card (find it in the room) · the last pin is pins[n-1]'; },
        task: 'First find the song card: which pin does the tune start at? Then fix the loop: start at that pin, and stop before n (i < n).',
        call: 'the row of pins → pins, how many → n',
    },
    calls: [`play({${TESTS[0].join(',')}}, ${TESTS[0].length})`, '…'],
    fn: 'play',
    get starter() { return fill(STARTER); },
    get answer() { return fill(ANSWER); },
    hints: [
        { zh: '柜子的门上挂着一张曲谱卡：点它看看，卡上写着曲子从哪根针开始。循环要在 n 之前停下（没有 pins[n]）。', en: 'A song card hangs on the cabinet door: click it, it says which pin the tune starts at. The loop must stop before n (there is no pins[n]).' },
        { zh: '如果卡上写着 pins[2]，就写：<code>for (i = 2; i &lt; n; i++)</code>（用你找到的数）', en: 'If the card says pins[2], write: <code>for (i = 2; i &lt; n; i++)</code> (use the number you found)' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const baked = bakedRoom('room2', { light: 8.5 });
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes;
        const drum = n.drum; const key = n.box_key; const wind = n.wind_key;
        const keyHome = key.position.clone();
        const row = numberRow(group, { x: 0.5, y: 1.74, z: -3.925, cell: 0.15, gap: 0.05, max: 6 });
        /* the pin chart's paper sits beside a sconce and comes out of the bake too bright: tone it down so the plates read */
        for (const node of ['room_static', 'room_detail']) n[node]?.traverse((m) => { if (m.isMesh && /^paper/.test(m.material.name)) m.material.color.multiplyScalar(0.45); });
        const flames = candles(group, n);
        /* the clue: a song card hung on the gothic cabinet's door (the cabinet stands against the right wall, facing in) */
        const card = clue(group, stage, {
            note: { zh: `曲谱卡：从 pins[${START}] 开始`, en: `song card: start at pins[${START}]` },
            at: [2.0, 1.22, -1.55], rot: [0, -Math.PI / 2, 0.04], w: 0.2, h: 0.27, px: 400, flames,
            focus: { camera: { x: 1.58, y: 1.24, z: -1.55 }, look: { x: 2.0, y: 1.22, z: -1.55 } },
            draw(g, w, h) {
                paper(g, w, h, '#ece0c2');
                g.fillStyle = '#2a1b10'; g.textAlign = 'center';
                g.font = `600 ${w * 0.085}px "Kaiti SC", "STKaiti", KaiTi, serif`; g.fillText('她的曲子', w / 2, h * 0.12);
                g.font = `italic ${w * 0.055}px Georgia, serif`; g.fillText('her tune', w / 2, h * 0.17);
                for (let k = 0; k < 6; k++) {                     /* the row of pins, the starting one ringed in red */
                    const x = w * (0.14 + k * 0.144), y = h * 0.36;
                    g.strokeStyle = '#2a1b10'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, w * 0.045, 0, 7); g.stroke();
                    g.font = `700 ${w * 0.055}px Georgia, serif`; g.fillText(`[${k}]`, x, y + w * 0.12);
                    if (k === START) { g.strokeStyle = '#a2261a'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, w * 0.075, 0, 7); g.stroke(); }
                }
                g.fillStyle = '#a2261a';
                g.font = `700 ${w * 0.1}px "Kaiti SC", "STKaiti", KaiTi, serif`; g.fillText(`从 pins[${START}] 开始`, w / 2, h * 0.64);
                g.font = `italic 600 ${w * 0.075}px Georgia, serif`; g.fillText(`start at pins[${START}]`, w / 2, h * 0.73);
                g.fillStyle = '#2a1b10'; g.font = `italic ${w * 0.045}px Georgia, serif`; g.fillText('— C.', w * 0.75, h * 0.88);
            },
        });
        const clara = passer3d(group, { from: [1.6, 0.05, -2.6], to: [-0.4, 0.05, -2.9] });     /* now and then she drifts past while she hums */
        const voiceFrame = presence(group, { flames, onHum: clara.onHum });

        /* a real cylinder box: the cylinder turns slowly and steadily, a pin lifts one steel tooth of the comb and lets
           it go (it snaps back and rings), and the governor fan whirls to keep the tempo even */
        const teeth = Array.from({ length: 8 }, (_, k) => n[`tooth_${k}`]);
        const gov = n.governor;
        const spin = { on: false };
        const motor = (dt) => { if (!spin.on) return; drum.rotation.x -= dt * 0.6; if (gov) gov.rotation.y += dt * 45; };
        const run = (on) => { clearTimeout(spin.t); spin.on = on; };
        const pluck = async (v, vol = 1) => {
            musicBox(v, { volume: vol });
            const t = teeth[Math.max(0, Math.min(7, v - 1))];
            if (t) {
                gsap.killTweensOf(t.rotation);
                gsap.timeline()
                    .to(t.rotation, { x: -0.12, duration: 0.09, ease: 'power1.in' })      /* the pin lifts the tip */
                    .to(t.rotation, { x: 0.06, duration: 0.03 })                          /* it slips off: snap */
                    .to(t.rotation, { x: -0.035, duration: 0.03 })
                    .to(t.rotation, { x: 0.02, duration: 0.03 })
                    .to(t.rotation, { x: 0, duration: 0.12, ease: 'sine.out' });        /* the ring fades */
            }
            spin.on = true;                                     /* it keeps turning through a tune, stops after the last note */
            clearTimeout(spin.t); spin.t = setTimeout(() => { spin.on = false; }, 700);
            await wait(0.42);
        };
        const r = {
            group,
            fog: new THREE.FogExp2('#0a0605', 0.05),
            camera: { x: 0.2, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(0.1, 1.35, -3.6),
            focus: { camera: { x: 0.5, y: 1.5, z: -1.55 }, look: { x: 0.5, y: 1.25, z: -3.5 } },   /* the music box and the pin chart together */
            background: '#0a0605',
            envIntensity: 1.6,                              /* moving parts are not baked: light them so they read */
            exposure: 1.3,                                  /* Floor 3 is meant to be seen: brighter than the house mood */
            clara,                                               /* QA */
            clue: { read: card.read },                          /* QA */
            frames: [exit.frame, flames, voiceFrame, clara.frame, motor, card.frame, startle(async () => {
                gsap.to(wind.rotation, { x: wind.rotation.x + Math.PI * 3, duration: 1.2, ease: 'power1.in' });
                sfx('winder', { volume: 0.5, rate: 1.15 });
                await wait(1.3);
                const tune = [3, 5, 6, 5, 3, 2, 1, 1];
                for (const [j, v] of tune.entries()) { await pluck(v, 0.7); await wait(j * 0.09); }   /* fast, then slower and slower */
                sound('clank', { volume: 0.35 });                                                       /* and it stops dead */
            }, { after: 22 })],
            pickables: [
                { object: wind, react: async () => { sfx('winder', { volume: 0.6 }); await gsap.to(wind.rotation, { x: wind.rotation.x + Math.PI, duration: 0.5 }); phrase(musicBox, [5, 3, 1], { gap: 0.3, volume: 0.7 }); } },
                { object: drum, react: () => pluck(1 + Math.floor(Math.random() * 8), 0.7) },
                card.pickable,                                    /* the clue: her song card */
                exit.pickable,
            ],
            reset() {
                baked.stop('lid_open');
                run(false);
                gsap.killTweensOf(key.position);
                key.position.copy(keyHome);
                row.set(TESTS[0]);
                exit.close();                                                     /* (this puts every part back, the lid too) */
                if (n.lid) n.lid.rotation.x = 1.75;                                /* so open it after: a music box plays with its lid open */
            },
            show(arr) { row.set(arr); },
            pluck,
            light(k) { row.light(k, true); },
            async wrong() {
                sound('clank', { volume: 0.4 });
                await gsap.to(drum.rotation, { x: drum.rotation.x + 0.08, duration: 0.06, yoyo: true, repeat: 3 });
                await exit.rattle();
            },
            async reveal() {
                await phrase(musicBox, TESTS[0].slice(START), { gap: 0.34 });
                sfx('clara_box', { volume: 0.9 });                                /* 我的音乐盒……还记得这首歌。 */
                run(false);
                sound('latch'); sfx('lidCreak', { volume: 0.4, rate: 1.2 });       /* a little drawer creaks open: a key rises */
                sound('key');
                await gsap.to(key.position, { y: keyHome.y + 0.16, duration: 0.6, ease: 'power2.out' });
                sparks(group, key.getWorldPosition(new THREE.Vector3()), { count: 20, color: '#ffe08a', speed: 0.35, size: 0.03, life: 0.8 });
                await wait(0.8);
                await stage.doorShot({ x: -1.6, z: -4 }, () => exit.open());
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const arr of TESTS) {
            r.show(arr);
            await wait(0.35);
            const out = api.capture('play', [arr, arr.length]);
            const got = lines(out).map(Number);
            const want = arr.slice(START);
            for (let k = 0; k < Math.min(got.length, arr.length + 2); k++) {
                if (got[k] === want[k]) r.light(START + k);
                await r.pluck(got[k]);
            }
            api.printed(out);
            const good = got.length === want.length && got.every((v, k) => v === want[k]);
            api.line(`play({${arr.join(',')}}, ${arr.length})`, got.join(' ') || '—', good);
            if (!good) {
                await r.wrong();
                if (got.length && got.length !== want.length && (got[0] === arr[0] || got[0] === arr[1])) return api.notYet({ zh: '曲子开头多了几个音。她的曲子不是从这里开始的：看看柜子上的曲谱卡。', en: 'The tune starts too early. Her tune does not start there: look at the song card on the cabinet.' });
                return api.notYet({ zh: `应该弹 ${want.join(' ')}，可弹的是 ${got.join(' ') || '（什么也没有）'}。`, en: `It should play ${want.join(' ')}, but it played ${got.join(' ') || '(nothing)'}.` });
            }
            await wait(0.3);
        }
        winSting();
        await r.reveal();
        api.solved({ zh: '她的曲子从对的那根针开始，一个音也没多，一个音也没少。一个小抽屉打开了——里面有一把钥匙！', en: 'Her tune starts at the right pin, not one note too many or too few. A little drawer opens: there is a key inside!' });
    },
};

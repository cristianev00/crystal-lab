/* Floor 3 · Room 3 ★★  The ticket box. Ticket stubs from her last week of concerts, one number per night.
   Concept: add up a whole array (a running total). Scene: blender/rooms3/room3.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { sparks, wait } from '../../three/kit.js';
import { bakedRoom } from './assets.js';
import { candles, clue, numberRow, paper, presence } from './hall.js';
import { floorSeed, roomData } from './data.js';
import { sfx, winSting, sourChord } from './music.js';
import { sound } from '../../sound.js';
import { passer3d } from './ghost.js';
import { startle } from './scare.js';

const D = roomData(floorSeed()).room3;
const STUB = D.stub;
const TESTS = D.tests;
const sum = (a) => a.reduce((s, v) => s + v, 0);
const want = (a) => sum(a) + STUB;
const teacher = /teacher/.test(location.hash);
const STARTER = `#include <stdio.h>

int total_tickets(int tickets[], int n)
{
    int i, total = 0;
    for (i = 0; i < n; i++)
    {
        // TODO
    }
    return total;
}

int main(void)
{
    int tickets[__N__] = {__ARRAY__};
    printf("%d\\n", total_tickets(tickets, __N__));
    return 0;
}
`;
const ANSWER = `#include <stdio.h>

int total_tickets(int tickets[], int n)
{
    int i, total = __STUB__;
    for (i = 0; i < n; i++)
    {
        total = total + tickets[i];
    }
    return total;
}

int main(void)
{
    int tickets[__N__] = {__ARRAY__};
    printf("%d\\n", total_tickets(tickets, __N__));
    return 0;
}
`;
const fill = (t) => t.replace(/__STUB__/g, STUB).replace(/__N__/g, TESTS[0].length).replace('__ARRAY__', TESTS[0].join(', '));

export default {
    id: 3,
    stars: 2,
    codeVersion: 2,
    label: { zh: '第 3 间', en: 'ROOM 3', short: '3' },
    ambience: 'hall',
    zh: {
        title: '票房',
        concept: '数组 · 把一整排加起来',
        story: '这是剧院的票房。墙上钉着她最后一周的票根：每一晚卖出了多少张票。可是少了一张：有一张票根掉了，就在这个房间里。',
        get note() { return teacher ? `本机：掉下的票根是 ${STUB} 张（老师可见）　·　每一晚加上 tickets[i]` : 'total 不从 0 开始：从掉下的那张票根开始（在房间里找）　·　每一晚加上 tickets[i]'; },
        task: '先找到掉下的票根，它上面的数不在数组里。让 total 从这个数开始，再写 1 行，把每一晚的票数加进 total。',
        call: '墙上每一晚的票数 → tickets，有几晚 → n',
    },
    en: {
        title: 'The ticket box',
        concept: 'arrays · adding up a whole row',
        story: 'This is the theatre’s box office. Pinned to the wall are the ticket stubs of her last week: how many tickets were sold each night. But one is missing: a stub has fallen, somewhere in this room.',
        get note() { return teacher ? `this PC: the fallen stub is ${STUB} tickets (teacher only) · each night add tickets[i]` : 'total does not start at 0: it starts at the fallen stub (find it in the room) · each night add tickets[i]'; },
        task: 'First find the fallen stub: its number is not in the array. Make total start at that number, then write 1 line that adds each night’s tickets to total.',
        call: 'the tickets of each night on the wall → tickets, how many nights → n',
    },
    calls: [`total_tickets({${TESTS[0].join(',')}}, ${TESTS[0].length})`, '…'],
    fn: 'total_tickets',
    get starter() { return fill(STARTER); },
    get answer() { return fill(ANSWER); },
    hints: [
        { zh: '往右看（拖动画面或按 → 键）：沙发前的地板上有一张票根，点它看看。total 从它的数开始，每一轮再加上 <code>tickets[i]</code>。', en: 'Look right (drag, or press →): a stub lies on the floor by the sofa. Click it. total starts at its number, then each round adds <code>tickets[i]</code>.' },
        { zh: '如果票根上是 9，就写：<code>int i, total = 9;</code> 和 <code>total = total + tickets[i];</code>（用你找到的数）', en: 'If the stub says 9, write: <code>int i, total = 9;</code> and <code>total = total + tickets[i];</code> (use the number you found)' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const baked = bakedRoom('room3', { light: 8.5 });
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes;
        const row = numberRow(group, { x: 0.44, y: 1.79, z: -3.935, cell: 0.11, gap: 0.03, max: 7 });
        /* the brass tally counter on the booth (modelled in Blender): three number wheels behind its window roll like an
           odometer (the tens wheel turns over as the ones wheel passes 9) and the crank turns once for every ticket */
        const counter = (() => {
            const c = document.createElement('canvas'); c.width = 1280; c.height = 128;
            const g = c.getContext('2d');
            g.fillStyle = '#efe6cf'; g.fillRect(0, 0, 1280, 128);
            g.fillStyle = '#1b120a'; g.font = '700 96px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
            for (let d = 0; d < 10; d++) {                      /* digit d sits in cell d, turned to read on the wheel */
                g.save(); g.translate(d * 128 + 64, 64); g.rotate(Math.PI / 2); g.fillText(String(d), 0, 6); g.restore();
            }
            const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
            const mat = new THREE.MeshBasicMaterial({ map: tex });
            const holder = new THREE.Group();
            holder.position.set(-1.0, 1.175, -3.335);           /* the wheels' faces just show through the window */
            group.add(holder);
            const wheels = [-1, 0, 1].map((i) => {
                const spin = new THREE.Group();
                spin.position.x = i * 0.068;
                const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.058, 40, 1, false), mat);
                m.rotation.z = Math.PI / 2;                     /* the wheel's axle runs left to right */
                spin.add(m);
                holder.add(spin);
                return spin;
            });
            const STEP = Math.PI * 2 / 10;
            const BASE = STEP / 2;                               /* turns the middle of digit 0's cell to face the window */
            const set = (v) => {
                v = Math.max(0, Math.min(999, v));
                const ones = v % 10; const tens = Math.floor(v / 10) % 10; const hund = Math.floor(v / 100);
                const carry1 = Math.max(0, ones - 9);              /* 9 -> 10: the tens wheel turns while the ones wheel does */
                const carry2 = (tens === 9) ? carry1 : 0;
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
            at: [2.12, 0.004, -1.25], rot: [-Math.PI / 2, 0, -Math.PI / 2 + 0.22], w: 0.24, h: 0.12, px: 600, flames,
            focus: { camera: { x: 1.72, y: 0.62, z: -1.22 }, look: { x: 2.12, y: 0.0, z: -1.25 } },
            draw(g, w, h) {
                paper(g, w, h, '#e9d6a8');
                g.strokeStyle = 'rgba(90,60,30,0.7)'; g.setLineDash([6, 6]); g.lineWidth = 3;
                g.beginPath(); g.moveTo(w * 0.27, 0); g.lineTo(w * 0.27, h); g.stroke(); g.setLineDash([]);   /* the tear line */
                g.fillStyle = '#2a1b10'; g.textAlign = 'center'; g.textBaseline = 'middle';
                g.font = `600 ${h * 0.16}px "Kaiti SC", "STKaiti", KaiTi, serif`; g.fillText('票根', w * 0.135, h * 0.38);
                g.font = `italic ${h * 0.12}px Georgia, serif`; g.fillText('stub', w * 0.135, h * 0.58);
                g.font = `${h * 0.12}px "Kaiti SC", "STKaiti", KaiTi, serif`; g.fillText('掉下的一晚 · a lost night', w * 0.63, h * 0.22);
                g.fillStyle = '#a2261a'; g.font = `700 ${h * 0.42}px Georgia, serif`; g.fillText(String(STUB), w * 0.56, h * 0.6);
                g.font = `600 ${h * 0.14}px "Kaiti SC", "STKaiti", KaiTi, serif`; g.fillText('张', w * 0.78, h * 0.55);
                g.font = `italic ${h * 0.11}px Georgia, serif`; g.fillText('tickets', w * 0.8, h * 0.72);
            },
        });
        const clara = passer3d(group, { from: [1.7, 0.05, -2.35], to: [0.2, 0.05, -2.6] });     /* now and then she drifts past while she hums */
        const voiceFrame = presence(group, { flames, onHum: clara.onHum });
        const shown = { v: 0 };
        let lastCount = 0;
        const showCount = () => { counter.set(shown.v); const c = Math.round(shown.v); if (c !== lastCount) { if (c > lastCount) sfx('counterClick', { volume: 0.35, rate: 0.95 + Math.random() * 0.1 }); lastCount = c; } };
        let cur = TESTS[0];

        const r = {
            group,
            fog: new THREE.FogExp2('#0a0605', 0.05),
            camera: { x: 0.2, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(-0.3, 1.4, -3.6),
            focus: { camera: { x: -0.3, y: 1.5, z: -1.7 }, look: { x: -0.3, y: 1.4, z: -3.6 } },   /* the counter and the ticket stubs together */
            background: '#0a0605',
            envIntensity: 1.6,                              /* moving parts are not baked: light them so they read */
            exposure: 1.3,                                  /* Floor 3 is meant to be seen: brighter than the house mood */
            clara,                                               /* QA */
            clue: { read: stub.read },                           /* QA */
            frames: [exit.frame, flames, voiceFrame, clara.frame, stub.frame, startle(async () => {     /* the stubs flip, one by one, and spell 救我 · HELP ME */
                const help = cur.map((_, k) => (k % 2 ? '我' : '救'));
                row.set(help);
                for (let k = 0; k < help.length; k++) { row.light(k, false, true); sound('click', { volume: 0.3, rate: 0.7 }); await wait(0.12); }
                flames.bow();
                sound('creakFar', { volume: 0.35, rate: 0.7 });
                await wait(2.6);
                row.set(cur);
            }, { after: 20 })],
            pickables: [
                { object: counter.group, react: async () => { sound('click', { volume: 0.4, rate: 1.4 }); const v = { x: shown.v }; await gsap.to(v, { x: shown.v + 1, duration: 0.3, onUpdate: () => counter.set(v.x) }); counter.set(shown.v); } },
                stub.pickable,                                    /* the clue: the fallen stub */
                exit.pickable,
            ],
            reset() {
                baked.stop('shutter_open');
                gsap.killTweensOf(shown);
                shown.v = 0; showCount();
                row.set(TESTS[0]);
                exit.close();
            },
            show(arr) { cur = arr; row.set(arr); shown.v = 0; showCount(); },
            async count(value, arr) {
                arr.forEach((_, k) => gsap.delayedCall(k * 0.12, () => { row.light(k, true); sound('click', { volume: 0.25, rate: 1.2 + k * 0.05 }); }));
                await gsap.to(shown, { v: value, duration: 0.9, ease: 'power1.inOut', onUpdate: showCount });
                await wait(0.35);
            },
            async wrong() {
                sourChord();
                counter.mat.color.set('#ff7a6a'); gsap.delayedCall(1.2, () => counter.mat.color.set('#ffffff'));
                await exit.rattle();
            },
            async reveal() {
                sfx('serviceBell', { volume: 0.8 });                            /* the box-office bell on the counter */
                sound('latch');
                await baked.play('shutter_open');
                sparks(group, new THREE.Vector3(-1.0, 1.5, -3.5), { count: 20, color: '#ffd08a', speed: 0.35, size: 0.03, life: 0.8 });
                sfx('applause', { volume: 0.45 });                              /* far away: a moment of applause, then silence */
                sfx('clara_tickets', { volume: 0.9, delay: 2.2 });              /* 那一周，每一晚都坐满了人。 */
                await wait(1.0);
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
            await wait(0.35);
            const value = api.call('total_tickets', [arr, arr.length]);
            await r.count(value, arr);
            const good = value === want(arr);
            api.line(`total_tickets({${arr.join(',')}}, ${arr.length})`, value, good);
            if (!good) {
                await r.wrong();
                if (value === 0) return api.notYet({ zh: '总数还是 0：循环里还没有把票数加进 total，也没有算上掉下的票根。', en: 'The total is still 0: the loop adds no tickets, and the fallen stub is missing too.' });
                if (value === sum(arr)) return api.notYet({ zh: `墙上的票都加对了（${value} 张），可是还少了掉下的那张票根。total 应该从它开始。`, en: `The wall tickets add up right (${value}), but the fallen stub is still missing. total should start at it.` });
                if (value === STUB) return api.notYet({ zh: `total 从票根开始了（${STUB}），可循环没有把每一晚的票数加进去。`, en: `total starts at the stub (${STUB}), but the loop adds no nights.` });
                if (value === arr[arr.length - 1] || value === arr[arr.length - 1] + STUB) return api.notYet({ zh: `只剩最后一晚的票：前面的都丢了。要在原来的 total 上再加。`, en: `Only the last night is left: the others were lost. Add on top of total.` });
                return api.notYet({ zh: `一共应该是 票根 + ${arr.join(' + ')}，可算出来是 ${value}。`, en: `It should be the stub + ${arr.join(' + ')}, but the total is ${value}.` });
            }
            await wait(0.3);
        }
        winSting();
        await r.reveal();
        api.solved({ zh: '黄铜计数器停在了正确的数字上，票房的窗口升了起来。很远的地方，响起一阵掌声，然后又安静了。', en: 'The brass counter stops at the right number and the box office window lifts. Far away, a moment of applause, then silence.' });
    },
};

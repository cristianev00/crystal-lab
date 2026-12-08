/* Floor 3 · Room 4 ★★★  The organ. A row of pipes of different heights; the song needs the deepest note.
   Concept: find the biggest value in an array. Scene: blender/rooms3/room4.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { smoke, sparks, wait } from '../../three/kit.js';
import { bakedRoom } from './assets.js';
import { candles, clue, numberRow, paper, presence } from './hall.js';
import { floorSeed, roomData, posOf } from './data.js';
import { organ, voice, sfx, winSting, sourChord } from './music.js';
import { sound } from '../../sound.js';
import { passer3d } from './ghost.js';
import { blackout, roomMaterials, startle } from './scare.js';

const D = roomData(floorSeed()).room4;
const CRACKED = D.cracked;
const TESTS = D.tests;
const teacher = /teacher/.test(location.hash);
const OX = -0.55; const PITCH = 0.31;
const STARTER = `#include <stdio.h>

int tallest_at(int pipes[], int n)
{
    int i, tallest = pipes[0], pos = 0;
    for (i = 1; i < n; i++)
    {
        // TODO
    }
    return pos;
}

int main(void)
{
    int pipes[__N__] = {__ARRAY__};
    printf("%d\\n", tallest_at(pipes, __N__));
    return 0;
}
`;
const ANSWER = `#include <stdio.h>

int tallest_at(int pipes[], int n)
{
    int i, tallest = pipes[0], pos = 0;
    for (i = 1; i < n; i++)
    {
        if (i != __CRACKED__ && pipes[i] > tallest)
        {
            tallest = pipes[i];
            pos = i;
        }
    }
    return pos;
}

int main(void)
{
    int pipes[__N__] = {__ARRAY__};
    printf("%d\\n", tallest_at(pipes, __N__));
    return 0;
}
`;
const fill = (t) => t.replace(/__CRACKED__/g, CRACKED).replace(/__N__/g, TESTS[0].length).replace('__ARRAY__', TESTS[0].join(', '));

export default {
    id: 4,
    stars: 3,
    codeVersion: 2,
    label: { zh: '第 4 间', en: 'ROOM 4', short: '4' },
    ambience: 'hall',
    zh: {
        title: '管风琴',
        concept: '数组 · 找出最大的数和它的位置',
        story: '这是一架大管风琴，一排管子高高低低。歌里需要最低沉的那个音：它来自最高的那根管子。可有一根管子裂了，吹不响。琴上留着一张字条。',
        get note() { return teacher ? `本机：裂开的是 pipes[${CRACKED}]（老师可见）　·　返回位置 pos，不是高度` : '裂开的是 pipes[?]：? 写在字条上（在房间里找）　·　返回位置 pos，不是高度'; },
        task: '先找到字条：哪一根管子裂了？再写一个 if：跳过裂开的那根；遇到更高的，tallest 记住高度，pos 记住位置 i。',
        call: '每根管子的高度 → pipes，有几根 → n',
    },
    en: {
        title: 'The organ',
        concept: 'arrays · the biggest value and where it is',
        story: 'A great organ with a row of pipes, tall and short. The song needs the deepest note: it comes from the tallest pipe. But one pipe is cracked and cannot sound. A note was left on the organ.',
        get note() { return teacher ? `this PC: the cracked pipe is pipes[${CRACKED}] (teacher only) · return the position pos, not the height` : 'the cracked pipe is pipes[?] · ? is on the note (find it in the room) · return the position pos, not the height'; },
        task: 'First find the note: which pipe is cracked? Then write an if: skip the cracked pipe; when one is taller, tallest keeps its height and pos keeps its position i.',
        call: 'the height of each pipe → pipes, how many → n',
    },
    calls: [`tallest_at({${TESTS[0].join(',')}}, ${TESTS[0].length})`, '…'],
    fn: 'tallest_at',
    get starter() { return fill(STARTER); },
    get answer() { return fill(ANSWER); },
    hints: [
        { zh: '管风琴左上方钉着一张字条：点它看看哪根裂了。一根一根地比：不是裂的那根，而且 <code>pipes[i]</code> 比 <code>tallest</code> 高，就记下高度和位置。', en: 'A note is pinned high on the left of the organ: click it to see which pipe is cracked. Compare one by one: if it is not the cracked one and <code>pipes[i]</code> is taller than <code>tallest</code>, keep its height and position.' },
        { zh: '如果字条写着 pipes[1]，就写：<code>if (i != 1 &amp;&amp; pipes[i] &gt; tallest) { tallest = pipes[i]; pos = i; }</code>（用你找到的数）', en: 'If the note says pipes[1], write: <code>if (i != 1 &amp;&amp; pipes[i] &gt; tallest) { tallest = pipes[i]; pos = i; }</code> (use the number you found)' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const baked = bakedRoom('room4', { light: 8.5 });
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes;
        const pipes = Array.from({ length: 7 }, (_, k) => n[`pipe_${k}`]);
        const mats = pipes.map((p) => { const m = []; p.traverse((o) => { if (o.isMesh && /brass/i.test(o.material.name)) { o.material = o.material.clone(); m.push(o.material); } }); return m; });
        mats[CRACKED].forEach((m) => { m.color.set('#4a3c26'); m.roughness = 0.85; m.metalness = 0.5; m.envMapIntensity = 0.2; });   /* the cracked pipe: dull, tarnished brass */
        const row = numberRow(group, { x: OX, y: 1.27, z: -3.4,   /* standing on the console, one under each pipe */ cell: 0.16, gap: PITCH - 0.16, max: 7 });
        const flames = candles(group, n);
        /* the clue: a note clipped beside the organ's console */
        const note = clue(group, stage, {
            note: { zh: `调音师的字条：pipes[${CRACKED}] 裂了，别用`, en: `the tuner's note: pipes[${CRACKED}] is cracked` },
            at: [-1.74, 1.72, -3.36], rot: [0, 0.18, 0.06], w: 0.22, h: 0.28, px: 500, flames,
            focus: { camera: { x: -1.64, y: 1.72, z: -2.92 }, look: { x: -1.74, y: 1.72, z: -3.36 } },
            draw(g, w, h) {
                paper(g, w, h, '#ece0c2');
                g.fillStyle = '#2a1b10'; g.textAlign = 'center'; g.textBaseline = 'middle';
                g.font = `600 ${w * 0.085}px "Kaiti SC", "STKaiti", KaiTi, serif`; g.fillText('调音师：', w / 2, h * 0.11);
                g.font = `italic ${w * 0.055}px Georgia, serif`; g.fillText('from the tuner', w / 2, h * 0.17);
                for (let k = 0; k < 7; k++) {                     /* the row of pipes, the cracked one crossed out in red */
                    const x = w * (0.13 + k * 0.124), ph = h * (0.1 + (k % 3) * 0.04), y0 = h * 0.5;
                    g.strokeStyle = '#2a1b10'; g.lineWidth = 3; g.strokeRect(x - w * 0.035, y0 - ph, w * 0.07, ph);
                    g.font = `600 ${w * 0.055}px Georgia, serif`; g.fillText(`[${k}]`, x, y0 + w * 0.065);
                    if (k === CRACKED) { g.strokeStyle = '#a2261a'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - w * 0.06, y0 - ph - 6); g.lineTo(x + w * 0.06, y0 + 6); g.moveTo(x + w * 0.06, y0 - ph - 6); g.lineTo(x - w * 0.06, y0 + 6); g.stroke(); }
                }
                g.fillStyle = '#a2261a';
                g.font = `700 ${w * 0.1}px "Kaiti SC", "STKaiti", KaiTi, serif`; g.fillText(`pipes[${CRACKED}] 裂了，别用`, w / 2, h * 0.71);
                g.font = `italic 600 ${w * 0.075}px Georgia, serif`; g.fillText(`pipes[${CRACKED}] is cracked`, w / 2, h * 0.8);
                g.fillStyle = '#2a1b10'; g.font = `italic ${w * 0.045}px Georgia, serif`; g.fillText('— 1897', w * 0.75, h * 0.9);
            },
        });
        const clara = passer3d(group, { from: [1.45, 0.05, -2.2], to: [0.5, 0.05, -2.45] });     /* now and then she drifts past while she hums */
        const voiceFrame = presence(group, { flames, onHum: clara.onHum });
        const roomMats = roomMaterials(baked);

        const setPipes = (arr) => {
            row.set(arr);
            pipes.forEach((p, k) => {
                const on = k < arr.length;
                p.visible = on;
                if (on) gsap.to(p.scale, { y: 0.25 + arr[k] * 0.11, duration: 0.5, ease: 'power2.out' });
                row.cells[k].holder.position.x = (k - 3) * PITCH;
                mats[k].forEach((m) => { m.emissive = new THREE.Color('#ffb85a'); m.emissiveIntensity = 0; });
            });
        };
        /* how the organ is played: the stop is pulled out, the bellows handle pumps wind while it plays,
           and each pipe speaks when its key on the lower manual goes down */
        const okeys = Array.from({ length: 7 }, (_, k) => n[`okey_${k}`]);
        const stop = n.stop_main; const stopHome = stop ? stop.position.z : 0;
        const bellows = n.bellows;
        const wind = { on: false, t: 0, amp: 0 };
        const pump = (dt) => {
            wind.amp += ((wind.on ? 1 : 0) - wind.amp) * Math.min(1, dt * 3);
            wind.t += dt;
            if (bellows) bellows.rotation.x = 0.22 * wind.amp * Math.sin(wind.t * 3.2);
        };
        const pullStop = (out) => stop && gsap.to(stop.position, { z: stopHome + (out ? 0.035 : 0), duration: 0.25, ease: out ? 'back.out(2)' : 'power2.in' });
        const keyDown = (k, hold) => {
            const key = okeys[k];
            if (!key) return;
            gsap.killTweensOf(key.rotation);
            gsap.timeline().to(key.rotation, { x: 0.045, duration: 0.05, ease: 'power2.in' }).to(key.rotation, { x: 0.045, duration: hold })
                .to(key.rotation, { x: 0, duration: 0.12, ease: 'power2.out' });
        };
        const sound1 = (k, deep) => {
            if (!wind.on) sfx('bellows', { volume: 0.4 });      /* the pump starts */
            wind.on = true; pullStop(true);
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
            envIntensity: 1.6,                              /* moving parts are not baked: light them so they read */
            exposure: 1.3,                                  /* Floor 3 is meant to be seen: brighter than the house mood */
            clara,                                               /* QA */
            clue: { read: note.read },                           /* QA */
            frames: [exit.frame, flames, voiceFrame, clara.frame, pump, note.frame, startle(async () => {
                sound('creakFar', { volume: 0.4, rate: 0.5 });
                const dark = blackout(flames, roomMats, { dark: 2.4 });
                await wait(0.6);
                organ(1, { volume: 0.8, hold: 1.4 }); organ(2, { volume: 0.6, hold: 1.4 });   /* a groan from the pipes, in the dark */
                await dark;
            }, { after: 28 })],
            pickables: [
                ...pipes.map((p, k) => ({ object: p, react: async () => { if (k === CRACKED) { keyDown(k, 0.2); sfx('bellows', { volume: 0.3, rate: 1.6 }); return; } sound1(k, false); mats[k].forEach((m) => gsap.fromTo(m, { emissiveIntensity: 0.6 }, { emissiveIntensity: 0, duration: 0.8 })); } })),
                note.pickable,                                    /* the clue: the tuner's note */
                exit.pickable,
            ],
            reset() {
                pipes.forEach((p) => gsap.killTweensOf(p.scale));
                wind.on = false; pullStop(false);
                setPipes(TESTS[0]);
                exit.close();
            },
            show(arr) { setPipes(arr); },
            async sound(pos, arr) {
                if (!(pos >= 0 && pos < arr.length)) { sourChord(); await wait(0.5); return; }
                row.light(pos, true);
                if (pos === CRACKED) { keyDown(pos, 0.4); sfx('bellows', { volume: 0.5, rate: 1.6 }); await wait(0.9); return; }   /* only a wheeze */
                mats[pos].forEach((m) => gsap.to(m, { emissiveIntensity: 0.9, duration: 0.3 }));
                sound1(pos, pos === posOf(arr, CRACKED));
                await wait(0.9);
            },
            async wrong() {
                organ(2, { volume: 0.6, hold: 0.2 }); organ(3, { volume: 0.5, hold: 0.2 });   /* a sour chord */
                await exit.rattle();
            },
            async reveal() {
                organ(1, { volume: 1, hold: 2.2 });
                voice(1, { volume: 0.7, delay: 0.4, dur: 2 });          /* the deep note and her voice, together for a moment */
                sfx('clara_remember', { volume: 0.9, delay: 2.4 });                 /* 这个音……我想起来了。 */
                stage.shake(0.35);
                smoke(group, new THREE.Vector3(OX, 2.6, -3.6), { count: 24, color: '#d8c9a8', size: 0.12, life: 2.2 });
                sparks(group, new THREE.Vector3(OX, 2.2, -3.6), { count: 20, color: '#ffd08a', speed: 0.3, size: 0.03, life: 1 });
                await wait(2.6);
                await stage.doorShot({ x: 2.1, z: -4 }, () => exit.open());
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const arr of TESTS) {
            r.show(arr);
            await wait(0.7);
            const value = api.call('tallest_at', [arr, arr.length]);
            await r.sound(value, arr);
            const want = posOf(arr, CRACKED);
            const good = value === want;
            api.line(`tallest_at({${arr.join(',')}}, ${arr.length})`, value, good);
            if (!good) {
                await r.wrong();
                const tall = `最高的好管子是 pipes[${want}] = ${arr[want]}`, tallEn = `the tallest good pipe is pipes[${want}] = ${arr[want]}`;
                if (value === CRACKED) return api.notYet({ zh: `pipes[${CRACKED}] 是裂开的那根，吹不响：要跳过它。${tall}。`, en: `pipes[${CRACKED}] is the cracked one and cannot sound: skip it. ${tallEn[0].toUpperCase() + tallEn.slice(1)}.` });
                if ((value === arr[want] || value === Math.max(...arr)) && value >= arr.length) return api.notYet({ zh: `你返回了高度 ${value}。要返回的是位置 pos（第几根）。`, en: `You returned the height, ${value}. Return the position, pos (which pipe).` });
                if (value === 0) return api.notYet({ zh: `pos 一直是 0，没有换过：遇到更高的，也要写 pos = i。${tall}。`, en: `pos stayed 0 and never changed: when one is taller, also write pos = i. ${tallEn[0].toUpperCase() + tallEn.slice(1)}.` });
                if (value === arr.length - 1) return api.notYet({ zh: `得到的是最后一根：每一根都换上去了。只有更高的才换。`, en: `You got the last pipe: every pipe replaced it. Only a taller one should.` });
                return api.notYet({ zh: `${tall}，可你返回了 ${value}。`, en: `${tallEn[0].toUpperCase() + tallEn.slice(1)}, but you returned ${value}.` });
            }
            await wait(0.3);
        }
        winSting();
        await r.reveal();
        api.solved({ zh: '最高的管子发出一个低沉的音，房间里的灰尘都震了下来。那个声音和她的歌声合在一起，响了一会儿。', en: 'The tallest pipe sounds a deep note that shakes the dust from the room. For a moment, her voice sings with it.' });
    },
};

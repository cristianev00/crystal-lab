/* Floor 2 · Level 3 ★★  The pendulum (file room2: the Blender scene is blender/rooms/room2.py). The tower's great pendulum is held by an iron latch that only opens
   after a countdown. Concept: for, counting down with i--. Scene: blender/rooms/room2.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { smoke, sparks, wait } from '../../three/kit.js';
import { pendant } from '../../three/props.js';
import { bakedRoom, dressLamp } from './assets.js';
import { dread, touchLamp, linesOf, sign, stuckClock, towerLife } from './workshop.js';
import { haunting } from './haunt.js';
import { sound } from '../../sound.js';

const STARTS = [3, 5];

export default {
    id: 3,
    stars: 2,
    label: { zh: '第 3 间', en: 'ROOM 3', short: '3' },
    ambience: 'tower',
    zh: {
        title: '大钟摆',
        concept: 'for · 倒数 i--',
        story: '这是钟楼的心脏：大钟摆。一根铁闩卡住了它。铁闩只听倒数。',
        note: 'countdown(3) → 3 2 1，每行一个',
        task: '改 for 的 3 个部分，让它从 from 倒数到 1。',
        call: '铁闩上的数字 → from',
    },
    en: {
        title: 'The pendulum',
        concept: 'for · counting down with i--',
        story: 'This is the heart of the tower: the great pendulum. An iron latch holds it still. The latch only listens to a countdown.',
        note: 'countdown(3) → 3 2 1, one per line',
        task: 'Change all 3 parts of the for so it counts down from from to 1.',
        call: 'the number on the latch → from',
    },
    calls: ['countdown(3)', 'countdown(5)'],
    fn: 'countdown',
    starter: `#include <stdio.h>

void countdown(int from)
{
    int i;
    for (i = 1; i <= from; i++)    // TODO
    {
        printf("%d\\n", i);
    }
}

int main(void)
{
    countdown(3);
    return 0;
}
`,
    answer: `#include <stdio.h>

void countdown(int from)
{
    int i;
    for (i = from; i >= 1; i--)
    {
        printf("%d\\n", i);
    }
}

int main(void)
{
    countdown(3);
    return 0;
}
`,
    hints: [
        { zh: 'for 的三部分都要改：从哪里开始？什么时候还继续？每轮怎么变？', en: 'All three parts of the for change: where does it start, when does it keep going, how does it change?' },
        { zh: '从 <code>from</code> 开始，只要 <code>i &gt;= 1</code> 就继续，每轮 <code>i--</code>。', en: 'Start at <code>from</code>, keep going while <code>i &gt;= 1</code>, and do <code>i--</code> each round.' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const baked = bakedRoom('room2');
        group.add(baked.root);
        const exit = baked.exit;
        const pend = baked.nodes.pendulum;
        const latch = baked.nodes.latch;
        const life = towerLife(group, {});

        const display = sign(0.42, 0.24, { color: '#9fe0ff', bg: '#06101a' });
        display.group.position.set(1.55, 1.55, -3.3);
        group.add(display.group);
        const wallClock = stuckClock(group, { x: 0.6, y: 2.05, z: -3.165, r: 0.15 });   /* the longcase clock's own dial, stuck at 11:59 */
        /* the glass in the trunk door: you see the pendulum and the weights through it */
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 1.13), new THREE.MeshPhysicalMaterial({ color: '#dfeefa', roughness: 0.05, transparent: true, opacity: 0.12, clearcoat: 1, envMapIntensity: 2, depthWrite: false }));
        pane.position.set(0.6, 1.1, -3.17);
        pane.renderOrder = 6;
        group.add(pane);

        const lamp = pendant({ x: -0.2, y: 3, z: -2.4, cord: 0.5, intensity: 9, color: '#7a4a2a' });
        dressLamp(lamp);
        lamp.set(true, true);
        group.add(lamp.group);
        const scare = dread(group, { lamp, doorX: -1.6 });
        const spirit = haunting(group, {
            baked, wall: { x0: -1.0, x1: 2.0, z: -3.96 }, lamp,
            poltergeist: async () => {                           /* the pendulum stirs by itself, then stops */
                sound('tockReal', { rate: 0.8, volume: 0.5 });
                await gsap.to(pend.rotation, { z: 0.06, duration: 0.7, yoyo: true, repeat: 1, ease: 'sine.inOut' });
                pend.rotation.z = 0;
            },
        });

        /* once released, the pendulum swings for good: tick … tock */
        let swinging = false;
        let lastSide = 0;
        const swingFrame = (dt, t) => {
            if (!swinging) return;
            const a = Math.sin(t * 3.0) * 0.13;           /* a real pendulum swings gently inside its trunk */
            pend.rotation.z = a;
            const side = Math.sign(a);
            if (side !== lastSide && side !== 0) { sound(side > 0 ? 'tickReal' : 'tockReal', { volume: 0.45 }); lastSide = side; }
        };

        const r = {
            group,
            fog: new THREE.FogExp2('#05040a', 0.055),
            camera: { x: -0.3, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(0.2, 1.5, -3.6),
            focus: { camera: { x: 0.8, y: 1.45, z: -0.6 }, look: { x: 0.7, y: 1.4, z: -3.3 } },   /* the whole clock, dial to plinth */
            background: '#05060c',
            frames: [lamp.sway(stage), exit.frame, life, scare, spirit.frame, wallClock.frame, swingFrame],
            pickables: [   /* things you can touch: click them */
                touchLamp(lamp),
                { object: wallClock.group, react: () => wallClock.poke() },
                ...life.pickables,
                exit.pickable,
                { object: pend, react: async () => { if (swinging) return; sound('tockReal', { volume: 0.5 }); await gsap.to(pend.rotation, { z: 0.1, duration: 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' }); pend.rotation.z = 0; } },
            ],
            reset() {
                swinging = false;
                gsap.killTweensOf(pend.rotation);
                exit.close();
                display.show('--');
            },
            async say(n) {
                sound('tickReal', { volume: 0.6 });
                display.show(n);
                await wait(0.45);
            },
            async jam() {
                sound('buzz');
                display.show('ERR', '#ff7a6a');
                sound('clank');
                await gsap.to(latch.rotation, { z: 0.08, duration: 0.06, repeat: 5, yoyo: true });
                latch.rotation.z = 0;
                await gsap.to(pend.rotation, { z: 0.04, duration: 0.08, repeat: 3, yoyo: true });
                pend.rotation.z = 0;
                smoke(group, new THREE.Vector3(0.75, 0.85, -3.15), { count: 8, size: 0.06 });
                await wait(0.3);
            },
            async release() {
                display.show('GO');
                sound('latch');
                sound('chime', { volume: 0.55, delay: 0.5 });       /* the clock strikes: its heart beats again */
                await baked.play('latch_open');
                sparks(group, new THREE.Vector3(0.75, 0.85, -3.15), { count: 16, color: '#ffc46b', speed: 0.4, size: 0.03, life: 0.6 });
                swinging = true;
                await wait(1.6);
            },
            async reveal() {
                await stage.doorShot({ x: -1.6, z: -4 }, () => exit.open());   /* wide shot of the door opening, then zoom through it */
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const from of STARTS) {
            const out = api.capture('countdown', [from]);
            const lines = linesOf(out);
            const want = Array.from({ length: from }, (_, k) => String(from - k));
            for (const n of lines.slice(0, from + 2)) await r.say(n);
            api.printed(lines.length > 10 ? lines.slice(0, 10).join('\n') + '\n…' : out);
            const good = lines.length === want.length && lines.every((l, k) => l === want[k]);
            api.line(`countdown(${from})`, lines.length > 6 ? lines.slice(0, 6).join(' ') + ' …' : lines.join(' ') || '—', good);
            if (!good) {
                await r.jam();
                if (lines.length === 0) return api.notYet({ zh: '什么也没打印，铁闩没听到倒数。', en: 'Nothing was printed, so the latch heard no countdown.' });
                if (lines[0] !== String(from)) return api.notYet({ zh: `倒数要从 ${from} 开始，可第一行是 ${lines[0]}。`, en: `The countdown should start at ${from}, but the first line is ${lines[0]}.` });
                if (lines.length > want.length) return api.notYet({ zh: `数到 1 就要停，可后面还有 ${lines[want.length]}。`, en: `Stop at 1, but there is still ${lines[want.length]} after it.` });
                return api.notYet({ zh: `应该是 ${want.join(' ')}，可打印的是 ${lines.join(' ')}。`, en: `It should be ${want.join(' ')}, but it printed ${lines.join(' ')}.` });
            }
            await wait(0.3);
        }
        api.sound('win');
        await r.release();
        await r.reveal();
        api.solved({ zh: '倒数到 1，铁闩“咔”地松开。钟摆摆起来了：嘀嗒、嘀嗒。钟楼的心脏又跳动了。', en: 'At 1 the latch clicks open. The pendulum swings: tick… tock. The tower’s heart beats again.' });
    },
};

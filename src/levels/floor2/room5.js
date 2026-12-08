/* Floor 2 · Room 5 ★★★  The crank lift. The key to the top room hangs from a hook in the ceiling. The clockmaker's
   scissor lift starts 1 cm high and doubles its height with every turn of the crank: how many turns until it reaches the key?
   Concept: while … until something happens. Scene: blender/rooms/room5.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sparks, wait } from '../../three/kit.js';
import { pendant } from '../../three/props.js';
import { bakedRoom, dressLamp } from './assets.js';
import { dread, touchLamp, sign, stuckClock, towerLife } from './workshop.js';
import { haunting } from './haunt.js';
import { glow } from './light.js';
import { sound } from '../../sound.js';

const HOOKS = [10, 16, 100, 1];
const want = (h) => { let x = 1; let n = 0; while (x < h) { x *= 2; n++; } return n; };
const growth = (n) => Array.from({ length: n + 1 }, (_, k) => 2 ** k).join('→');

const LX = -1.2; const LZ = -3.0;
const ARM = 0.52;                 /* length of one scissor arm (blender/rooms/room5.py) */
const BASE_Y = 0.14;              /* where the first stage starts */
const H_MIN = 0.1; const H_MAX = 2.05;   /* scissor height, folded and fully up (the platform then touches the key) */

export default {
    id: 5,
    stars: 3,
    label: { zh: '第 5 间', en: 'ROOM 5', short: '5' },
    ambience: 'towerWind',
    zh: {
        title: '摇把升降台',
        concept: 'while · 直到……为止',
        story: '通往顶楼的钥匙挂在高高的铁钩上。升降台一开始只有 1 厘米高，每摇一圈，高度变成两倍。',
        note: 'turns(10)：1 → 2 → 4 → 8 → 16，摇了 4 圈',
        task: '循环里是空的。写 2 行：让高度变成两倍，并把圈数 n 加 1。',
        call: '钥匙离地面的高度（厘米） → hook',
    },
    en: {
        title: 'The crank lift',
        concept: 'while · until something happens',
        story: 'The key to the top room hangs from a high hook. The lift starts 1 cm high, and every turn of the crank doubles its height.',
        note: 'turns(10): 1 → 2 → 4 → 8 → 16, that is 4 turns',
        task: 'The loop is empty. Write 2 lines: double the height, and add 1 to the turn count n.',
        call: 'how high the key hangs (cm) → hook',
    },
    calls: ['turns(10)', 'turns(100)', '…'],
    fn: 'turns',
    starter: `#include <stdio.h>

int turns(int hook)
{
    int height = 1;
    int n = 0;
    while (height < hook)
    {
        // TODO
    }
    return n;
}

int main(void)
{
    printf("%d\\n", turns(10));
    return 0;
}
`,
    answer: `#include <stdio.h>

int turns(int hook)
{
    int height = 1;
    int n = 0;
    while (height < hook)
    {
        height = height * 2;
        n++;
    }
    return n;
}

int main(void)
{
    printf("%d\\n", turns(10));
    return 0;
}
`,
    hints: [
        { zh: '每摇一圈要做两件事：高度变成两倍，圈数加 1。如果高度不变，循环会停吗？', en: 'Each turn does two things: the height doubles, and the count goes up by 1. If the height never changes, does the loop ever stop?' },
        { zh: '写：<code>height = height * 2;</code> 和 <code>n++;</code>', en: 'Write: <code>height = height * 2;</code> and <code>n++;</code>' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const baked = bakedRoom('room5');
        group.add(baked.root);
        const exit = baked.exit;
        const life = towerLife(group, {});
        const n = baked.nodes;
        const crank = n.crank;
        const key = n.key;
        const keyHome = key.position.clone();

        /* pose the scissor lift for a height h (metres of scissor): every arm keeps its length, only the angle changes */
        const lift = { h: H_MIN };
        const pose = () => {
            const stageH = lift.h / 4;
            const angle = Math.asin(THREE.MathUtils.clamp(stageH / ARM, 0, 0.99));
            for (let k = 0; k < 4; k++) {
                const y = BASE_Y + stageH * (k + 0.5);
                n[`arm_${k}_a`].position.set(LX, y, LZ); n[`arm_${k}_a`].rotation.set(0, 0, angle);
                n[`arm_${k}_b`].position.set(LX, y, LZ); n[`arm_${k}_b`].rotation.set(0, 0, -angle);
            }
            n.lift_platform.position.set(LX, BASE_Y + lift.h, LZ);
        };
        pose();
        /* the scissor arms in painted green iron with brass bolts, so they read against the dark wall */
        /* each arm (two bars and two bolts) is merged into one mesh: 8 draws instead of 32, which helps weak PCs */
        const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.4 });
        const green = new THREE.Color('#56705f'); const brass = new THREE.Color('#b8893a');
        for (let k = 0; k < 4; k++) for (const side of ['a', 'b']) {
            const node = n[`arm_${k}_${side}`];
            node.updateMatrixWorld(true);
            const inv = node.matrixWorld.clone().invert();
            const parts = [];
            node.traverse((m) => {
                if (!m.isMesh) return;
                let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
                for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
                geo.applyMatrix4(inv.clone().multiply(m.matrixWorld));
                const c = /bolt/.test(m.name) ? brass : green;
                geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
                parts.push(geo);
            });
            for (const ch of [...node.children]) node.remove(ch);
            const arm = new THREE.Mesh(mergeGeometries(parts), paint);
            arm.castShadow = true;
            node.add(arm);
        }
        /* the lift and the key are what the code moves: a warm light falls on them so they stand out from the dark */
        const liftSpot = new THREE.SpotLight('#ffd49a', 20, 5.5, 0.5, 0.7, 1.5);
        liftSpot.position.set(LX + 1.1, 2.95, LZ + 1.9);
        liftSpot.target.position.set(LX, 1.3, LZ);
        group.add(liftSpot, liftSpot.target);
        const keyGlint = glow(0.22, '#ffd98a', 0.55);                  /* the key catches the light: you can find it at once */
        key.add(keyGlint);
        keyGlint.position.set(0, -0.03, 0.03);

        const board = sign(0.5, 0.22, { color: '#bff2b0', bg: '#08140a' });
        board.group.position.set(-2.4, 1.55, -3.94);
        group.add(board.group);
        const goalSign = sign(0.5, 0.18, { color: '#d9d2ff', bg: '#0c0a18' });
        goalSign.group.position.set(-2.4, 1.25, -3.94);
        group.add(goalSign.group);
        const wallClock = stuckClock(group, { x: -2.4, y: 2.2, z: -3.95, r: 0.2 });

        const lamp = pendant({ x: 0.3, y: 3, z: -2.4, cord: 0.5, intensity: 7.5, color: '#7a4a2a' });
        dressLamp(lamp);
        lamp.set(true, true);
        group.add(lamp.group);
        const scare = dread(group, { lamp, doorX: 1.6 });
        const spirit = haunting(group, {
            baked, wall: { x0: -0.6, x1: 1.0, z: -3.96 }, lamp,
            poltergeist: async () => {                           /* beside him the crank turns by itself, and the lift twitches */
                if (lift.h > H_MIN + 0.01) return;
                sound('ratchet', { volume: 0.4, rate: 0.8 });
                await gsap.to(crank.rotation, { z: crank.rotation.z - Math.PI, duration: 0.9, ease: 'sine.inOut' });
                await gsap.to(lift, { h: 0.25, duration: 0.4, onUpdate: pose, yoyo: true, repeat: 1 });
            },
        });

        const r = {
            group,
            fog: new THREE.FogExp2('#05050a', 0.055),
            camera: { x: 0.2, y: 1.6, z: 1.1 },
            look: new THREE.Vector3(-0.7, 1.4, -3.4),
            focus: { camera: { x: -0.3, y: 1.45, z: 0.4 }, look: { x: -1.15, y: 1.45, z: -3.0 } },   /* wide enough for the lift and the key at the top */
            background: '#06070c',
            frames: [lamp.sway(stage), exit.frame, life, scare, spirit.frame, wallClock.frame],
            pickables: [   /* things you can touch: click them */
                touchLamp(lamp),
                { object: wallClock.group, react: () => wallClock.poke() },
                ...life.pickables,
                exit.pickable,
                { object: crank, react: async () => { if (lift.h > H_MIN + 0.01) return; sound('ratchet', { volume: 0.45, rate: 1.1 }); await gsap.to(crank.rotation, { z: crank.rotation.z - Math.PI / 2, duration: 0.4, ease: 'power2.out' }); sound('click', { volume: 0.4 }); } },
            ],
            reset() {
                gsap.killTweensOf(lift);
                lift.h = H_MIN;
                pose();
                key.position.copy(keyHome);
                key.rotation.set(0, 0, 0);
                board.show('1 cm');
                goalSign.show('');
                exit.close();
            },
            fold() { lift.h = H_MIN; pose(); },
            /* turn after turn: the crank spins, the height doubles on the board, the lift climbs */
            async climb(turnsTaken, goal, hookCm) {
                let h = 1;
                board.show(`${h} cm`);
                goalSign.show(`→ ${hookCm} cm`);
                const total = Math.min(turnsTaken, 12);
                for (let k = 1; k <= total; k++) {
                    sound('ratchet', { volume: 0.45, rate: 1.0 + k * 0.03 });
                    sound('chain', { volume: 0.35, rate: 1.05 + k * 0.02 });
                    gsap.to(crank.rotation, { z: crank.rotation.z - Math.PI * 2, duration: 0.35, ease: 'power1.inOut' });
                    h *= 2;
                    board.show(`${h} cm`);
                    const frac = goal === 0 ? 1 : Math.min(1.15, k / goal);
                    await gsap.to(lift, { h: H_MIN + (H_MAX - H_MIN) * Math.min(frac, 1), duration: 0.35, ease: 'power2.out', onUpdate: pose });
                    sound('clank', { volume: 0.25 });
                    await wait(0.12);
                }
            },
            async wrong(short) {
                sound('buzz');
                if (!short) {                                    /* too many turns: it jams against the ceiling */
                    sparks(group, new THREE.Vector3(LX, 2.45, LZ), { count: 16, color: '#ffd08a', speed: 0.5, size: 0.03, life: 0.6 });
                    sound('crack');
                }
                await exit.rattle();
            },
            async reveal() {
                sound('key');
                sparks(group, key.getWorldPosition(new THREE.Vector3()), { count: 20, color: '#ffe08a', speed: 0.4, size: 0.04, life: 0.8 });
                await gsap.to(key.position, { y: BASE_Y + H_MAX + 0.08, duration: 0.25, ease: 'power2.in' });   /* lifted off the hook */
                await gsap.to(lift, { h: H_MIN, duration: 1.4, ease: 'power1.inOut', onUpdate: () => { pose(); key.position.y = BASE_Y + lift.h + 0.08; } });
                await wait(0.3);
                await stage.doorShot({ x: 1.6, z: -4 }, () => exit.open());   /* wide shot of the door opening, then zoom through it */
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const hook of HOOKS) {
            r.fold();
            const value = api.call('turns', [hook]);
            const goal = want(hook);
            await r.climb(Math.max(0, value), goal, hook);
            const good = value === goal;
            api.line(`turns(${hook})`, value, good);
            if (!good) {
                await r.wrong(value < goal);
                if (value === 0) return api.notYet({ zh: `升降台一圈也没摇。${hook} 厘米高的钥匙要摇 ${goal} 圈：${growth(goal)}。`, en: `The crank never turned. A key at ${hook} cm takes ${goal} turns: ${growth(goal)}.` });
                if (value < goal) return api.notYet({ zh: `摇了 ${value} 圈只有 ${2 ** value} 厘米，还够不着 ${hook} 厘米高的钥匙。`, en: `After ${value} turns it is only ${2 ** value} cm, still short of the key at ${hook} cm.` });
                return api.notYet({ zh: `摇了 ${value} 圈，摇过头了：${goal} 圈就已经到 ${2 ** goal} 厘米，撞到了天花板。`, en: `${value} turns is too many: after ${goal} turns it is already ${2 ** goal} cm, and it hits the ceiling.` });
            }
            await wait(0.4);
        }
        api.sound('win');
        await r.reveal();
        api.solved({ zh: '每次都算对了。升降台碰到铁钩，把通往顶楼的钥匙托了下来。', en: 'Every height is right. The lift reaches the hook and lifts down the key to the top room.' });
    },
};

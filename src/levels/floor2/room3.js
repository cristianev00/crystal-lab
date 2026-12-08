/* Floor 2 · Level 4 ★★  The coin jar (file room3: the Blender scene is blender/rooms/room3.py). The clockmaker saved 1 coin on day 1, 2 on day 2 … When the scale shows the
   right total, the box beside it opens: inside is the last gear the clock needs.
   Concept: the running total, total = total + i. Scene: blender/rooms/room3.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { cylinder, sparks, wait } from '../../three/kit.js';
import { M } from '../../three/dressing.js';
import { pendant } from '../../three/props.js';
import { bakedRoom, dressLamp } from './assets.js';
import { dread, touchLamp, sign, stuckClock, towerLife } from './workshop.js';
import { haunting } from './haunt.js';
import { sound } from '../../sound.js';

const DAYS = [4, 7, 10];
const want = (d) => (d * (d + 1)) / 2;
const sumText = (d) => Array.from({ length: d }, (_, k) => k + 1).join('+');

export default {
    id: 4,
    stars: 2,
    label: { zh: '第 4 间', en: 'ROOM 4', short: '4' },
    ambience: 'tower',
    zh: {
        title: '存钱罐',
        concept: 'for · 累加 total = total + i',
        story: '钟表匠每天存硬币：第 1 天 1 枚，第 2 天 2 枚，第 3 天 3 枚……秤上的总数对了，旁边的盒子就会打开。',
        note: 'coins(4) → 1 + 2 + 3 + 4 = 10',
        task: '循环里是空的。写 1 行，把第 i 天的硬币加进 total。',
        call: '日历上的天数 → days',
    },
    en: {
        title: 'The coin jar',
        concept: 'for · running total: total = total + i',
        story: 'Every day the clockmaker saved coins: 1 on day 1, 2 on day 2, 3 on day 3 … When the scale shows the right total, the box beside it opens.',
        note: 'coins(4) → 1 + 2 + 3 + 4 = 10',
        task: 'The loop is empty. Write 1 line that adds day i’s coins to total.',
        call: 'the number of days on the calendar → days',
    },
    calls: ['coins(4)', 'coins(7)', '…'],
    fn: 'coins',
    starter: `#include <stdio.h>

int coins(int days)
{
    int i, total = 0;
    for (i = 1; i <= days; i++)
    {
        // TODO
    }
    return total;
}

int main(void)
{
    printf("%d\\n", coins(4));
    return 0;
}
`,
    answer: `#include <stdio.h>

int coins(int days)
{
    int i, total = 0;
    for (i = 1; i <= days; i++)
    {
        total = total + i;
    }
    return total;
}

int main(void)
{
    printf("%d\\n", coins(4));
    return 0;
}
`,
    hints: [
        { zh: 'total 是罐子里的总数。每一天，都在原来的总数上再加 i。', en: 'total is what is in the jar. Each day, add i on top of what is already there.' },
        { zh: '写：<code>total = total + i;</code>', en: 'Write: <code>total = total + i;</code>' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const baked = bakedRoom('room3');
        group.add(baked.root);
        const exit = baked.exit;
        const prize = baked.nodes.prize_gear;
        const life = towerLife(group, {});

        /* the scale's brass plate and its reading, on the iron base baked into the room */
        const scale = new THREE.Group();
        scale.position.set(-0.3, 1.12, -3.35);          /* on the iron base, on top of the cabinet */
        group.add(scale);
        scale.add(cylinder(0.2, 0.025, M.brass(), 0, 0.0125, 0, 32));
        const reading = sign(0.42, 0.14, { color: '#9cff9c', bg: '#061006', pxW: 256, pxH: 84 });
        reading.group.position.set(0.42, 0.055, 0.17);        /* standing on the cabinet top, beside the jar, so nothing cuts it */
        reading.group.rotation.set(-0.15, -0.25, 0);          /* turned towards your eyes */
        scale.add(reading.group);

        /* the glass jar: wide, very clear glass with bright edges, so every coin inside can be seen */
        const JR = 0.17; const JH = 0.36;
        const jar = new THREE.Group();
        jar.position.set(-0.3, 1.145, -3.35);
        group.add(jar);
        /* a warm spotlight from above makes the jar the star of the room: bright glass edges, coins that shine */
        const jarSpot = new THREE.SpotLight('#ffd49a', 16, 4.5, 0.42, 0.75, 1.6);
        jarSpot.position.set(0.1, 2.95, -2.2);
        jarSpot.target.position.set(-0.2, 1.1, -3.35);
        group.add(jarSpot, jarSpot.target);
        const glassMat = new THREE.MeshPhysicalMaterial({ color: '#eaf4ff', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.1, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide });
        const glass = new THREE.Mesh(new THREE.CylinderGeometry(JR, JR, JH, 48, 1, true), glassMat);
        glass.position.y = JH / 2;
        glass.renderOrder = 6;
        jar.add(glass);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(JR, JR, 0.012, 48), new THREE.MeshPhysicalMaterial({ color: '#dfeaf2', roughness: 0.1, transparent: true, opacity: 0.35 }));
        base.position.y = 0.006;
        jar.add(base);
        for (const y of [JH, 0.012]) {                       /* the glass edges catch the light: that is what makes it read as a jar */
            const ring = new THREE.Mesh(new THREE.TorusGeometry(JR, y === JH ? 0.012 : 0.006, 8, 48), y === JH ? M.steel() : glassMat);
            ring.rotation.x = Math.PI / 2;
            ring.position.y = y;
            jar.add(ring);
        }
        const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.025, JH * 0.8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
        shine.position.set(-JR * 0.62, JH * 0.5, JR * 0.79);
        shine.rotation.y = -0.65;
        jar.add(shine);

        /* every coin is drawn: up to 60, piled in rings, layer by layer */
        const MAX = 60;
        const coinGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.01, 20);
        const gold = new THREE.MeshStandardMaterial({ color: '#f0c050', metalness: 1, roughness: 0.25, envMapIntensity: 1.6, emissive: '#3a2400', emissiveIntensity: 0.4 });
        const pile = new THREE.InstancedMesh(coinGeo, gold, MAX);
        const spots = [];
        const dummy = new THREE.Object3D();
        for (let k = 0; k < MAX; k++) {
            const layer = Math.floor(k / 7);
            const slot = k % 7;
            const a = slot * (Math.PI * 2 / 6) + layer * 0.5;
            const rad = slot === 6 ? 0 : 0.085;
            const p = new THREE.Vector3(Math.cos(a) * rad + Math.sin(k * 7.3) * 0.008, 0.017 + layer * 0.0105 + (slot === 6 ? 0.004 : 0), Math.sin(a) * rad + Math.cos(k * 3.1) * 0.008);
            spots.push({ p, rx: Math.sin(k * 1.7) * 0.18, rz: Math.cos(k * 2.3) * 0.18 });
        }
        const place = (k, y) => {
            const s = spots[k];
            dummy.position.set(s.p.x, y ?? s.p.y, s.p.z);
            dummy.rotation.set(s.rx, k * 0.7, s.rz);
            dummy.updateMatrix();
            pile.setMatrixAt(k, dummy.matrix);
            pile.instanceMatrix.needsUpdate = true;
        };
        spots.forEach((_, k) => place(k));
        pile.count = 0;
        pile.frustumCulled = false;                       /* its bounds were measured while empty: never skip it */
        pile.castShadow = true;
        jar.add(pile);
        const falling = new THREE.Mesh(coinGeo, gold);
        falling.visible = false;
        jar.add(falling);
        const coinLight = new THREE.PointLight('#ffe2a0', 1.2, 1.2, 2);       /* a little light on the jar so the gold reads */
        coinLight.position.set(-0.3, 1.7, -3.0);
        group.add(coinLight);

        const calendar = sign(0.34, 0.34, { color: '#2a1a12', bg: '#efe6cf', pxW: 128, pxH: 128 });
        calendar.group.position.set(-1.65, 1.8, -3.94);
        group.add(calendar.group);
        const wallClock = stuckClock(group, { x: -1.65, y: 2.35, z: -3.95, r: 0.18 });

        const lamp = pendant({ x: -0.3, y: 3, z: -2.7, cord: 0.6, intensity: 10.5, color: '#7a4a2a' });
        dressLamp(lamp);
        lamp.set(true, true);
        group.add(lamp.group);
        const scare = dread(group, { lamp, doorX: 1.5 });
        const spirit = haunting(group, {
            baked, wall: { x0: -1.6, x1: 1.0, z: -3.96 }, lamp,
            poltergeist: async () => {                           /* a coin falls into the jar by itself, and is gone again */
                if (pile.count > 0) return;
                falling.visible = true;
                falling.position.set(spots[6].p.x, 0.6, spots[6].p.z);
                await gsap.to(falling.position, { y: spots[6].p.y, duration: 0.3, ease: 'bounce.out' });
                sound('coinDrop', { volume: 0.55 });
                reading.show('1');
                await wait(0.9);
                falling.visible = false; reading.show('0');
            },
        });

        const r = {
            group,
            fog: new THREE.FogExp2('#05040a', 0.055),
            camera: { x: 0.3, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(-0.1, 1.3, -3.6),
            focus: { camera: { x: -0.12, y: 1.52, z: -2.35 }, look: { x: -0.12, y: 1.2, z: -3.3 } },   /* the jar and its number */   /* close on the jar */
            background: '#07060a',
            frames: [lamp.sway(stage), exit.frame, life, scare, spirit.frame, wallClock.frame],
            pickables: [   /* things you can touch: click them */
                touchLamp(lamp),
                { object: wallClock.group, react: () => wallClock.poke() },
                ...life.pickables,
                exit.pickable,
                { object: jar, react: async () => { sound('coinDrop3', { volume: 0.4, rate: 1.3 }); await gsap.to(jar.rotation, { z: 0.04, duration: 0.06, yoyo: true, repeat: 3 }); jar.rotation.z = 0; } },
            ],
            reset() {
                pile.count = 0;
                falling.visible = false;
                reading.show('0');
                calendar.show('—');
                exit.close();
            },
            empty() { pile.count = 0; reading.show('0'); },
            setDays(d) { calendar.show(String(d)); },
            /* coins fall in one after another and stay: the pile grows, the scale counts up */
            async fill(n) {
                const shown = Math.max(0, Math.min(n, MAX));
                const gap = shown > 30 ? 0.035 : shown > 12 ? 0.06 : 0.11;
                for (let k = 0; k < shown; k++) {
                    const s = spots[k];
                    falling.visible = true;
                    falling.rotation.set(s.rx, k, s.rz);
                    falling.position.set(s.p.x, 0.55, s.p.z);
                    await gsap.to(falling.position, { y: s.p.y, duration: gap * 1.6, ease: 'power2.in' });
                    pile.count = k + 1;
                    falling.visible = false;
                    sound(['coinDrop', 'coinDrop2', 'coinDrop3'][k % 3], { volume: 0.45, rate: 0.95 + (k % 4) * 0.05 });
                    reading.show(String(Math.round((n * (k + 1)) / shown)));
                    if (gap > 0.04) await wait(gap * 0.3);
                }
                reading.show(String(n));
                await wait(0.4);
            },
            async wrong() {
                sound('buzz');
                reading.show('?', '#ff7a6a');
                await wait(0.2);
                await exit.rattle();
            },
            async reveal() {
                await stage.focus({ camera: { x: 0.15, y: 1.6, z: -2.15 }, look: { x: 0.15, y: 1.2, z: -3.35 } }, 0.6);   /* turn to the box */
                sound('key');
                await baked.play('box_open');                        /* the lid lifts and the gear rises */
                sparks(group, prize.getWorldPosition(new THREE.Vector3()), { count: 30, color: '#ffe08a', speed: 0.4, size: 0.04, life: 1 });
                sound('bell', { rate: 1.6, volume: 0.3 });
                await wait(0.6);
                await stage.doorShot({ x: 1.5, z: -4 }, () => exit.open());   /* wide shot of the door opening, then zoom through it */
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const days of DAYS) {
            r.empty();
            r.setDays(days);
            const value = api.call('coins', [days]);
            await r.fill(value);
            const good = value === want(days);
            api.line(`coins(${days})`, value, good);
            if (!good) {
                await r.wrong();
                if (value === 0) return api.notYet({ zh: '罐子是空的：循环里还没有把硬币加进 total。', en: 'The jar is empty: the loop does not add any coins to total yet.' });
                if (value === days) return api.notYet({ zh: `罐子里只有 ${value} 枚：只剩最后一天的硬币，前面的都丢了。`, en: `Only ${value} coins in the jar: just the last day’s coins, the earlier ones are lost.` });
                return api.notYet({ zh: `${days} 天应该是 ${sumText(days)} = ${want(days)} 枚，可秤上是 ${value}。`, en: `${days} days should be ${sumText(days)} = ${want(days)} coins, but the scale shows ${value}.` });
            }
            await wait(0.4);
        }
        api.sound('win');
        await r.reveal();
        api.solved({ zh: '秤上的数对了。盒子打开，里面是钟楼缺的最后一个齿轮！', en: 'The scale shows the right total. The box opens: inside is the tower’s missing gear!' });
    },
};

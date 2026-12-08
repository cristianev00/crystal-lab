/* Floor 2 · Room 1 ★  The bell. It rang and never stopped: the clockmaker's own mistake, a loop with no update.
   Concept: while, the update that ends a loop. Scene: blender/rooms/room1.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { sparks, wait } from '../../three/kit.js';
import { pendant } from '../../three/props.js';
import { bakedRoom, dressLamp } from './assets.js';
import { dread, flipClock, touchLamp, linesOf, sign, stuckClock, towerLife } from './workshop.js';
import { haunting } from './haunt.js';
import { sound } from '../../sound.js';

const HOURS = [3, 5, 1];
const pad = (n) => String(n).padStart(2, '0');

export default {
    id: 1,
    stars: 1,
    label: { zh: '第 1 间', en: 'ROOM 1', short: '1' },
    ambience: 'towerClock',
    zh: {
        title: '钟楼的钟',
        concept: 'while · 更新',
        story: '你来到二楼的钟楼。这里所有的钟都停在 11:59。大钟一直响，停不下来。',
        note: 'chime(3) → 打印 3 行 DONG',
        task: '在循环里补上 1 行，让 i 每一轮加 1。这样钟敲够 times 下就会停。',
        call: '要敲几下 → times',
    },
    en: {
        title: 'The bell',
        concept: 'while · the update',
        story: 'You reach floor 2: the clock tower. Every clock is stuck at 11:59. The big bell keeps ringing and never stops.',
        note: 'chime(3) → prints DONG 3 times',
        task: 'Add 1 line inside the loop so i goes up by 1 each round. Then the bell stops after times rings.',
        call: 'how many rings → times',
    },
    calls: ['chime(3)', 'chime(5)', '…'],
    fn: 'chime',
    starter: `#include <stdio.h>

void chime(int times)
{
    int i = 1;
    while (i <= times)
    {
        printf("DONG\\n");
        // TODO
    }
}

int main(void)
{
    chime(3);
    return 0;
}
`,
    answer: `#include <stdio.h>

void chime(int times)
{
    int i = 1;
    while (i <= times)
    {
        printf("DONG\\n");
        i++;
    }
}

int main(void)
{
    chime(3);
    return 0;
}
`,
    hints: [
        { zh: '先在脑子里跑一遍：i 从 1 开始，每一轮之后 i 变了吗？', en: 'Run it in your head: i starts at 1. Does i ever change?' },
        { zh: '在 printf 下面加一行，让 i 每轮加 1：<code>i++;</code>', en: 'Add a line under printf that adds 1 to i every round: <code>i++;</code>' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const FX = -0.6; const FZ = -2.6;
        const baked = bakedRoom('room1');
        group.add(baked.root);
        const exit = baked.exit;
        const swing = baked.nodes.bell_pivot;
        const bronze = baked.nodes.bell.material;
        const life = towerLife(group, {});

        /* the display beside the door shows which hour is being rung; at rest it is stuck at 11:59 */
        const display = flipClock(0.62, 0.24);
        display.group.position.set(1.2, 2.5, -3.93);
        group.add(display.group);
        const showHour = (h) => display.show(h === null ? '11:59' : `${pad(h)}:00`);
        const counter = sign(0.5, 0.2, { color: '#ffd28a' });
        counter.group.position.set(FX, 2.72, FZ + 0.02);
        group.add(counter.group);
        const wallClock = stuckClock(group, { x: -2.25, y: 2.05, z: -3.95 });

        /* the bell rope: it runs off the rim of the bell wheel down to a red woollen grip (the "sally") and coils on the floor */
        const ropeMat = new THREE.MeshStandardMaterial({ color: '#b89a6a', roughness: 0.95 });
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), ropeMat);
        const sally = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 10), new THREE.MeshStandardMaterial({ color: '#8c1f1a', roughness: 0.9 }));
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 6, 18), ropeMat);
        coil.rotation.x = Math.PI / 2;
        group.add(rope, sally, coil);
        const rim = new THREE.Vector3();
        const foot = new THREE.Vector3(FX + 0.5, 0.02, FZ - 0.24);
        coil.position.copy(foot).add(new THREE.Vector3(0.08, 0, 0.05));
        const up = new THREE.Vector3(0, 1, 0);
        const ropeFrame = () => {
            rim.set(0.5, 0, -0.24);
            swing.localToWorld(rim);
            const d = rim.clone().sub(foot);
            rope.position.copy(foot).addScaledVector(d, 0.5);
            rope.scale.y = d.length();
            rope.quaternion.setFromUnitVectors(up, d.clone().normalize());
            sally.position.copy(foot).addScaledVector(d, 1.25 / d.y);
            sally.quaternion.copy(rope.quaternion);
        };
        /* a warm light from high in front, so the bronze shows its round shape and the frame stands out from the wall */
        const spot = new THREE.SpotLight('#ffc78a', 10, 5, 0.55, 0.7, 1.6);
        spot.position.set(FX + 0.6, 2.95, FZ + 1.6);
        spot.target.position.set(FX, 1.9, FZ);
        group.add(spot, spot.target);

        const lamp = pendant({ x: 0.3, y: 3, z: -1.2, cord: 0.3, intensity: 10.5, color: '#7a4a2a' });   /* high and forward: it never covers the clock above the door */
        dressLamp(lamp, 'lantern');
        lamp.set(true, true);
        group.add(lamp.group);
        const scare = dread(group, { lamp, doorX: 1.2 });
        const spirit = haunting(group, {
            baked, wall: { x0: -0.9, x1: 2.6, z: -3.96 }, lamp,
            poltergeist: async (p) => {                          /* the bell moves on its own */
                sound('towerBell', { rate: 0.85, volume: 0.12 * p });
                await gsap.to(swing.rotation, { z: 0.08, duration: 0.9, yoyo: true, repeat: 3, ease: 'sine.inOut' });
                swing.rotation.z = 0;
            },
        });

        const r = {
            group,
            fog: new THREE.FogExp2('#05040a', 0.055),
            camera: { x: 0.2, y: 1.65, z: 1.0 },
            look: new THREE.Vector3(-0.2, 1.5, -3.6),
            focus: { camera: { x: -0.1, y: 1.85, z: -0.4 }, look: { x: -0.65, y: 2.0, z: -2.6 } },
            background: '#07060a',
            frames: [lamp.sway(stage), exit.frame, life, scare, spirit.frame, wallClock.frame, ropeFrame],
            pickables: [   /* things you can touch: click them */
                touchLamp(lamp),
                { object: wallClock.group, react: () => wallClock.poke() },
                ...life.pickables,
                exit.pickable,
                { object: swing, react: async () => { sound('towerBell', { rate: 1.05, volume: 0.2 }); await gsap.to(swing.rotation, { z: 0.12, duration: 0.3, yoyo: true, repeat: 1, ease: 'sine.inOut' }); swing.rotation.z = 0; } },
            ],
            reset() {
                gsap.killTweensOf(swing.rotation);
                swing.rotation.z = 0;
                counter.show('–');
                showHour(null);
                exit.close();
            },
            setHour(h) { showHour(h); counter.show('0'); },
            async strike(k, last) {
                sound('towerBell', { rate: 0.94 + (last ? 0 : 0.02 * (k % 3)), volume: last ? 0.9 : 0.75 });
                counter.show(String(k));
                stage.shake(last ? 0.45 : 0.3);                      /* the whole tower feels each DONG */
                const side = k % 2 ? 1 : -1;
                await gsap.to(swing.rotation, { z: 0.32 * side, duration: 0.22, ease: 'power2.out' });
                sparks(group, new THREE.Vector3(FX + 0.2 * side, 1.78, FZ), { count: 6, color: '#ffe2a0', speed: 0.3, size: 0.03, life: 0.4 });
                await gsap.to(swing.rotation, { z: 0, duration: 0.3, ease: 'power2.in' });
            },
            async wrong() {
                sound('clank');
                await gsap.to(swing.rotation, { z: 0.06, duration: 0.05, repeat: 5, yoyo: true });
                swing.rotation.z = 0;
                await exit.rattle();
            },
            async reveal() {
                bronze.emissive = new THREE.Color('#ff9a3a');
                gsap.to(bronze, { emissiveIntensity: 0.6, duration: 0.4, yoyo: true, repeat: 1 });
                await wait(0.8);                                     /* silence: the bell has stopped */
                await stage.doorShot({ x: 1.2, z: -4 }, () => exit.open());   /* wide shot of the door opening, then zoom through it */
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const hour of HOURS) {
            const out = api.capture('chime', [hour]);
            const lines = linesOf(out);
            const dongs = lines.filter((l) => l === 'DONG').length;
            const other = lines.find((l) => l !== 'DONG');
            r.setHour(hour);
            const shown = Math.min(dongs, hour + 3);
            for (let k = 1; k <= shown; k++) await r.strike(k, k === shown);
            api.printed(lines.length > 12 ? lines.slice(0, 12).join('\n') + '\n…' : out);
            const good = !other && dongs === hour;
            api.line(`chime(${hour})`, `${dongs} DONG`, good);
            if (!good) {
                await r.wrong();
                if (other) return api.notYet({ zh: `钟只认识 DONG，可它收到了“${other}”。`, en: `The bell only knows DONG, but it got “${other}”.` });
                return api.notYet({ zh: `应该敲 ${hour} 下，可敲了 ${dongs} 下。`, en: `It should ring ${hour} times, but it rang ${dongs}.` });
            }
            await wait(0.5);
        }
        api.sound('win');
        await r.reveal();
        api.solved({ zh: '每次都敲对了。钟终于安静了——好多年来的第一次。门开了。', en: 'Every count is right. The bell is finally quiet, for the first time in years. The door opens.' });
    },
};

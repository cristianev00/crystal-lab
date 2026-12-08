/* Floor 2 · Level 2 ★  The clock face (file room4: the Blender scene is blender/rooms/room4.py). You stand behind the giant glass dial, in the dark. The hour marks are
   little lamps, numbered from 1. Concept: the first and the last round of a loop (off by one).
   Scene: blender/rooms/room4.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { canvasTexture, sparks, wait } from '../../three/kit.js';
import { bakedRoom } from './assets.js';
import { beam, glow } from './light.js';
import { dread, touchLamp, linesOf, sign, towerLife } from './workshop.js';
import { haunting } from './haunt.js';
import { sound } from '../../sound.js';

const COUNTS = [6, 4];
const LAMPS = 12;
const FX = -0.55; const FY = 1.55; const FR = 1.15;   /* the dial: blender/rooms/room4.py */

export default {
    id: 2,
    stars: 1,
    label: { zh: '第 2 间', en: 'ROOM 2', short: '2' },
    ambience: 'towerWind',
    zh: {
        title: '大钟表盘',
        concept: 'for · 第一轮和最后一轮',
        story: '你站在大表盘的背面，一片漆黑。刻度是一圈小灯，编号从 1 开始，没有 0 号灯。',
        note: 'light(4) → 1 2 3 4，每行一个',
        task: '改 2 处：让 i 从 1 开始，并且一直数到 n（包括 n）。',
        call: '要点亮几盏 → n',
    },
    en: {
        title: 'The clock face',
        concept: 'for · the first and the last round',
        story: 'You stand behind the giant clock face, in the dark. The hour marks are little lamps, numbered from 1. There is no lamp 0.',
        note: 'light(4) → 1 2 3 4, one per line',
        task: 'Change 2 things: make i start at 1, and count up to n (including n).',
        call: 'how many lamps to light → n',
    },
    calls: ['light(6)', 'light(4)'],
    fn: 'light',
    starter: `#include <stdio.h>

void light(int n)
{
    int i;
    for (i = 0; i < n; i++)    // TODO
    {
        printf("%d\\n", i);
    }
}

int main(void)
{
    light(6);
    return 0;
}
`,
    answer: `#include <stdio.h>

void light(int n)
{
    int i;
    for (i = 1; i <= n; i++)
    {
        printf("%d\\n", i);
    }
}

int main(void)
{
    light(6);
    return 0;
}
`,
    hints: [
        { zh: '运行一下，看第一行和最后一行。应该是 1 和 n。', en: 'Run it and look at the first and the last line. They should be 1 and n.' },
        { zh: '从 1 开始：<code>i = 1</code>；包括 n：<code>i &lt;= n</code>。', en: 'Start at 1: <code>i = 1</code>; include n: <code>i &lt;= n</code>.' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const baked = bakedRoom('room4', { light: 18 });     /* lit only by the town behind the dial: needs more */
        group.add(baked.root);
        const exit = baked.exit;
        const life = towerLife(group, {});

        /* the glass dial seen from behind: warm frosted opal glass, its painted numerals and minute track
           mirrored, lit through by the moon. When the room is solved it glows gold over the town. */
        baked.nodes.face_glass.visible = false;
        const dial = canvasTexture(1024, 1024, (ctx, w) => {
            const c = w / 2;
            const g = ctx.createRadialGradient(c, c, 40, c, c, c);
            g.addColorStop(0, '#fbf6ea'); g.addColorStop(0.7, '#e9e1cf'); g.addColorStop(1, '#b9b09c');
            ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
            for (let k = 0; k < 2600; k++) {                         /* the frosting: soft mottled spots */
                const x = Math.random() * w; const y = Math.random() * w; const r = 2 + Math.random() * 10;
                ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,250' : '150,140,120'},${0.03 + Math.random() * 0.05})`;
                ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
            }
            ctx.translate(w, 0); ctx.scale(-1, 1);                   /* mirrored: we are behind it */
            ctx.strokeStyle = 'rgba(40,34,28,0.75)';
            ctx.lineWidth = 6;
            for (const rr of [0.97, 0.9]) { ctx.beginPath(); ctx.arc(c, c, c * rr, 0, Math.PI * 2); ctx.stroke(); }
            for (let k = 0; k < 60; k++) {                           /* the minute track */
                const an = (k / 60) * Math.PI * 2; const big = k % 5 === 0;
                ctx.lineWidth = big ? 9 : 4;
                ctx.beginPath();
                ctx.moveTo(c + Math.sin(an) * c * 0.9, c - Math.cos(an) * c * 0.9);
                ctx.lineTo(c + Math.sin(an) * c * (big ? 0.97 : 0.95), c - Math.cos(an) * c * (big ? 0.97 : 0.95));
                ctx.stroke();
            }
            /* no numerals painted on the glass: the numbered lamps are the hour marks (one numbering, no clutter).
               Only the clockmaker's name, engraved in the middle and read backwards from in here. */
            ctx.fillStyle = 'rgba(36,30,24,0.55)';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = '600 44px Georgia, serif';
            ctx.fillText('J. MEYER', c, c + c * 0.3);
            ctx.font = 'italic 30px Georgia, serif';
            ctx.fillText('Tower Clockmaker · 1889', c, c + c * 0.42);
        });
        const MOON = new THREE.Color(0.36, 0.43, 0.62);            /* cool, dim moonlight through the glass */
        const GOLD = new THREE.Color(1.9, 1.45, 0.85);              /* over 1: the bloom makes it glow */
        const glassMat = new THREE.MeshBasicMaterial({ map: dial, color: MOON.clone(), transparent: true, opacity: 0.93, depthWrite: false });
        const glass = new THREE.Mesh(new THREE.CircleGeometry(FR - 0.02, 96), glassMat);
        glass.position.set(FX, FY, -4.025);
        glass.renderOrder = 5;
        group.add(glass);
        /* moonlight through the glass: a cool shaft of light across the dusty room to the floor */
        const shaft = beam([FX, FY + 0.2, -3.98], [FX + 0.9, 0.0, -0.6], { radius: 1.5, top: FR * 0.85, color: '#a8c0ff', opacity: 0.09 });
        group.add(shaft);
        /* the baked room: its light can rise when the face lights up */
        const roomMats = [];
        baked.nodes.room_static.traverse((m) => { if (m.isMesh && m.material.lightMap) roomMats.push(m.material); });
        const roomLight = { v: 0 };
        const setRoomLight = () => roomMats.forEach((m) => { m.lightMapIntensity = 18 + 14 * roomLight.v; });

        /* the twelve hour lamps; numbers painted beside them */
        const lamps = [];
        for (let k = 1; k <= LAMPS; k++) {
            const node = baked.nodes[`hour_lamp_${k}`];
            const mat = new THREE.MeshStandardMaterial({ color: '#2a1e10', emissive: '#ffb860', emissiveIntensity: 0.05, roughness: 0.3 });
            node.traverse((m) => { if (m.isMesh) m.material = mat; });
            node.scale.setScalar(1.5);
            const p = node.getWorldPosition(new THREE.Vector3());
            const halo = glow(0.42, '#ffb860', 0);
            halo.position.copy(p).setZ(p.z + 0.06);
            group.add(halo);
            const plate = sign(0.15, 0.115, { pxW: 128, pxH: 96 });
            plate.group.position.set(FX + (p.x - FX) * 0.78, FY + (p.y - FY) * 0.78, -3.88);
            plate.show(String(k));
            group.add(plate.group);
            lamps.push({ mat, plate, pos: p, on: false, halo });
        }
        const fillL = new THREE.PointLight('#ffb860', 0, 6, 1.6);
        fillL.position.set(-1.2, 1.6, -2.8);
        const fillR = new THREE.PointLight('#ffb860', 0, 6, 1.6);
        fillR.position.set(0.3, 1.6, -2.8);
        group.add(fillL, fillR);
        const nope = sign(0.5, 0.2, { color: '#ff7a6a', bg: '#140808' });
        nope.group.position.set(1.0, 0.6, -3.9);
        nope.group.visible = false;
        group.add(nope.group);

        const scare = dread(group, { doorX: 2.1 });
        const spirit = haunting(group, {
            baked, wall: { x0: 1.0, x1: 2.6, z: -3.96 },
            poltergeist: async () => {                           /* the lamp nearest him lights by itself, then dies */
                const g = baked.nodes.ghost_root.getWorldPosition(new THREE.Vector3());
                const L = lamps.reduce((a, b) => (b.pos.distanceTo(g) < a.pos.distanceTo(g) ? b : a));
                if (L.on) return;
                sound('bulb1', { volume: 0.3, rate: 0.7 });
                await gsap.to(L.mat, { emissiveIntensity: 1.8, duration: 0.5 });
                await gsap.to(L.mat, { emissiveIntensity: 0.05, duration: 1.4, delay: 0.6 });
            },
        });

        const r = {
            group,
            fog: new THREE.FogExp2('#04040a', 0.055),
            camera: { x: 0.2, y: 1.6, z: 1.2 },
            look: new THREE.Vector3(-0.2, 1.55, -3.8),
            focus: { camera: { x: -0.5, y: 1.6, z: -0.4 }, look: { x: -0.55, y: 1.55, z: -3.8 } },
            background: '#040306',
            frames: [exit.frame, life, scare, spirit.frame, (dt, t) => lamps.forEach((L, k) => {
                if (L.on) L.mat.emissiveIntensity = 2.4 + Math.sin(t * 9 + k * 1.7) * 0.25;
            })],
            pickables: [   /* things you can touch: click them */
                ...life.pickables,
                exit.pickable,
                ...lamps.map((L, k) => ({ object: baked.nodes[`hour_lamp_${k + 1}`], react: async () => { if (L.on) return; sound('click', { volume: 0.4 }); await gsap.to(L.mat, { emissiveIntensity: 0.8, duration: 0.12, yoyo: true, repeat: 1 }); } })),
            ],
            reset() {
                lamps.forEach((L, k) => { L.on = false; gsap.killTweensOf(L.mat); gsap.killTweensOf(L.halo.material); L.halo.material.opacity = 0; L.mat.emissiveIntensity = 0.05; L.plate.show(String(k + 1)); });
                gsap.killTweensOf(glassMat.color); glassMat.color.copy(MOON);
                gsap.killTweensOf(shaft.material.uniforms.uOpacity); shaft.material.uniforms.uOpacity.value = 0.09;
                shaft.material.uniforms.uColor.value.set('#a8c0ff');
                gsap.killTweensOf(roomLight); roomLight.v = 0; setRoomLight();
                fillL.intensity = 0; fillR.intensity = 0;
                nope.group.visible = false;
                exit.close();
            },
            async lightNumber(text) {
                const n = Number(text);
                if (Number.isInteger(n) && n >= 1 && n <= LAMPS && String(n) === text) {
                    const L = lamps[n - 1];
                    L.on = true;
                    gsap.to(L.halo.material, { opacity: 0.95, duration: 0.25 });
                    sound('bulb1', { volume: 0.5, rate: 1 + n * 0.04 });
                    sparks(group, L.pos.clone().setZ(L.pos.z + 0.1), { count: 8, color: '#ffd08a', speed: 0.3, size: 0.03, life: 0.6 });
                    const lit = lamps.filter((x) => x.on).length;
                    gsap.to(fillL, { intensity: lit * 0.45, duration: 0.3 });
                    gsap.to(fillR, { intensity: lit * 0.45, duration: 0.3 });
                } else {
                    sound('click');
                    nope.group.visible = true;
                    nope.show(`${text}?`);
                }
                await wait(0.35);
            },
            async wrong(missing) {
                sound('buzz');
                for (const k of missing) lamps[k - 1].plate.show(`${k}`, '#ff7a6a');
                await exit.rattle();
            },
            async reveal() {
                for (const L of lamps) { L.on = true; gsap.to(L.halo.material, { opacity: 0.95, duration: 0.2 }); await wait(0.06); sound('tick', { volume: 0.2, rate: 1.5 }); }
                /* the whole face catches fire with light: gold glass, a warm shaft across the room, the room brightens */
                sound('towerBell', { rate: 0.7, volume: 0.5 });
                stage.shake(0.25);
                gsap.to(glassMat.color, { r: GOLD.r, g: GOLD.g, b: GOLD.b, duration: 1.6, ease: 'power2.inOut' });
                gsap.to(shaft.material.uniforms.uColor.value, { r: 1, g: 0.8, b: 0.5, duration: 1.6 });
                gsap.to(shaft.material.uniforms.uOpacity, { value: 0.2, duration: 1.6, ease: 'power2.inOut' });
                gsap.to(roomLight, { v: 1, duration: 1.8, ease: 'power2.inOut', onUpdate: setRoomLight });
                gsap.to(fillL, { intensity: 5, duration: 0.6 });
                gsap.to(fillR, { intensity: 5, duration: 0.6 });
                await wait(2.2);
                await stage.doorShot({ x: 2.1, z: -4 }, () => exit.open());   /* wide shot of the door opening, then zoom through it */
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const n of COUNTS) {
            r.reset();
            const out = api.capture('light', [n]);
            const lines = linesOf(out);
            for (const l of lines.slice(0, n + 3)) await r.lightNumber(l);
            api.printed(lines.length > 10 ? lines.slice(0, 10).join('\n') + '\n…' : out);
            const want = Array.from({ length: n }, (_, k) => String(k + 1));
            const good = lines.length === n && lines.every((l, k) => l === want[k]);
            api.line(`light(${n})`, lines.length > 8 ? lines.slice(0, 8).join(' ') + ' …' : lines.join(' ') || '—', good);
            if (!good) {
                const missing = want.filter((w) => !lines.includes(w)).map(Number);
                await r.wrong(missing);
                if (lines[0] === '0') return api.notYet({ zh: '没有 0 号灯。编号从 1 开始。', en: 'There is no lamp 0. The numbers start at 1.' });
                if (missing.length) return api.notYet({ zh: `${missing.join('、')} 号灯没亮。`, en: `Lamp ${missing.join(', ')} stayed dark.` });
                if (lines.length > n) return api.notYet({ zh: `只要点亮 ${n} 盏，可打印了 ${lines.length} 个编号。`, en: `Only ${n} lamps should light, but ${lines.length} numbers were printed.` });
                return api.notYet({ zh: `应该是 ${want.join(' ')}，可打印的是 ${lines.join(' ')}。`, en: `It should be ${want.join(' ')}, but it printed ${lines.join(' ')}.` });
            }
            await wait(0.5);
        }
        api.sound('win');
        await r.reveal();
        api.solved({ zh: '每一盏灯都对上了编号。整个表盘亮了起来，照亮了外面的小镇。', en: 'Every lamp matches its number. The whole clock face lights up and shines over the town.' });
    },
};

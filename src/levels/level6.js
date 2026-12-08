/* Level 6 (bonus)  The lift: button number → floor name. Concept: switch, case, default, char. */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { box, canvasTexture, mat, room, screen, sparks, textures, wait, shake, redFlash } from '../three/kit.js';
import { bookcase, ceilingBeams, contactShadow, crates, pipe, plant, rug, sconce, sideTable, wallShelf, wallTrim } from '../three/dressing.js';
import { furniture } from '../three/furniture.js';
import { sound } from '../sound.js';

const TESTS = [0, 1, 2, -1, 5];
const NAME = { 0: 'G', 1: '1', 2: '2', '-1': 'B' };
const expected = (b) => NAME[b] || '?';
const ch = (v) => (v > 31 && v < 127 ? String.fromCharCode(v) : '·');

export default {
    id: 6,
    stars: 2,
    ambience: 'lift',
    bonus: true,
    label: { zh: '附加关', en: 'BONUS', short: '★' },
    zh: {
        title: '电梯',
        concept: 'switch · case · default',
        story: '你逃出了第一层，只剩下一部电梯。它的屏幕坏了，按钮号码和楼层名字对不上。',
        note: '0 → \'G\' · 1 → \'1\' · 2 → \'2\' · -1 → \'B\' · 其他 → \'?\'',
        task: '用 switch 写出 floor_name(button)，返回楼层的名字（一个字符）。',
        call: '按下的按钮号码 → button',
    },
    en: {
        title: 'The lift',
        concept: 'switch · case · default',
        story: 'You are out of floor 1, but there is only a lift. Its display is broken: button numbers do not match floor names.',
        note: '',
        task: 'Use switch to write floor_name(button) so it returns the floor\'s name (one char).',
        call: 'the button pressed → button',
    },
    calls: ['floor_name(0)', 'floor_name(-1)', '…'],
    fn: 'floor_name',
    starter: `#include <stdio.h>

char floor_name(int button)
{
    switch (button) {
    case 0:
        return 'G';
    case 1:
        return '1';
    default:            // TODO
        return '?';
    }
}

int main(void)
{
    printf("%c\\n", floor_name(-1));
    return 0;
}
`,
    answer: `#include <stdio.h>

char floor_name(int button)
{
    switch (button) {
    case 0:
        return 'G';
    case 1:
        return '1';
    case 2:
        return '2';
    case -1:
        return 'B';
    default:
        return '?';
    }
}

int main(void)
{
    printf("%c\\n", floor_name(-1));
    return 0;
}
`,
    hints: [
        { zh: '每个按钮写一个 <code>case</code>，还少 2 和 -1。', en: 'One <code>case</code> per button: 2 and -1 are missing.' },
        { zh: '字符要用单引号：<code>\'B\'</code>。', en: 'A char uses single quotes: <code>\'B\'</code>.' },
    ],

    build(stage) {
        const group = new THREE.Group();
        group.add(room({ w: 6, d: 5, h: 3, wall: textures.plaster('#8d9299'), floor: textures.planks('#4b4f57'), ceiling: '#22252b', doorway: { x: 0, w: 1.4, h: 2.2 } }));
        /* set dressing */
        wallTrim(group, { w: 6, backZ: -4, panel: '#4a4f57', rail: '#2e3238', gap: { x: 0, w: 1.4 } });
        rug(group, { x: 0, z: -3.25, w: 1.7, d: 0.8, base: '#2a2d33', border: '#c9a04a', inner: '#1f2226' });
        plant(group, { x: -2.3, z: -3.4 });
        furniture(group, 'trashcan', { x: -1.35, z: -3.7, scale: 1.1 });
        sideTable(group, { x: 2.3, z: -3.35, vase: '#c9a04a' });
        sconce(group, { x: -1.85, y: 2.0 });
        const extinguisher = new THREE.Group();
        extinguisher.position.set(-1.85, 0, -3.82);
        const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.32, 6, 18), new THREE.MeshPhysicalMaterial({ color: '#c8281e', roughness: 0.3, clearcoat: 0.9 }));
        tank.position.y = 0.3;
        tank.castShadow = true;
        extinguisher.add(tank, box(0.05, 0.06, 0.05, mat('#222'), 0, 0.56, 0, false));
        group.add(extinguisher);
        const hemi = new THREE.HemisphereLight('#eef2ff', '#2a2d33', 1.4);
        group.add(hemi);
        const spot = new THREE.SpotLight('#fff3dc', 3.2, 9, 0.6, 0.6, 1.2);
        spot.position.set(0, 2.95, -1.2);
        spot.target.position.set(0, 1, -3.9);
        spot.castShadow = true;
        group.add(spot, spot.target);

        /* the lift: frame, outside light, two sliding doors */
        const steel = mat('#8f959e', { metalness: 0.8, roughness: 0.42 });
        /* the lift car behind the doors: steel walls, a mirror, a brass rail, a ceiling light */
        const car = new THREE.Group();
        car.position.set(0, 0, -4.02);
        const carWall = mat('#6f767e', { metalness: 0.8, roughness: 0.42 });
        const CW = 1.6, CD = 1.55, CH = 2.5;
        const cb = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), mat('#7a828a', { metalness: 1, roughness: 0.3 }));
        cb.position.set(0, CH / 2, -CD);
        car.add(cb);
        for (const sx of [-1, 1]) {
            const side = new THREE.Mesh(new THREE.PlaneGeometry(CD, CH), carWall);
            side.rotation.y = -sx * Math.PI / 2;
            side.position.set(sx * CW / 2, CH / 2, -CD / 2);
            car.add(side);
        }
        const carFloor = new THREE.Mesh(new THREE.PlaneGeometry(CW, CD), mat('#26282c', { roughness: 0.85 }));
        carFloor.rotation.x = -Math.PI / 2;
        carFloor.position.set(0, 0.003, -CD / 2);
        const carCeil = new THREE.Mesh(new THREE.PlaneGeometry(CW, CD), mat('#1c1e22'));
        carCeil.rotation.x = Math.PI / 2;
        carCeil.position.set(0, CH, -CD / 2);
        const panelLight = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.9), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#f4f8ff', emissiveIntensity: 0 }));
        panelLight.rotation.x = Math.PI / 2;
        panelLight.position.set(0, CH - 0.005, -CD / 2);
        car.add(carFloor, carCeil, panelLight);
        const railMat = mat('#c9a04a', { metalness: 1, roughness: 0.3 });
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, CW - 0.2, 12), railMat);
        rail.rotation.z = Math.PI / 2;
        rail.position.set(0, 0.92, -CD + 0.08);
        car.add(rail);
        const carLight = new THREE.PointLight('#eef4ff', 0, 3, 2);
        carLight.position.set(0, CH - 0.3, -CD / 2);
        car.add(carLight);
        group.add(car);
        /* jambs and lintel in front of the doors: the doors slide behind them into the wall */
        const jambMat = mat('#5d636c', { metalness: 0.6, roughness: 0.4 });
        group.add(box(0.72, 2.45, 0.08, jambMat, -1.06, 1.225, -3.775), box(0.72, 2.45, 0.08, jambMat, 1.06, 1.225, -3.775));
        group.add(box(2.84, 0.16, 0.08, jambMat, 0, 2.33, -3.775));
        /* what is outside the lift: a sunny street, so an open lift reads as open */
        const street = canvasTexture(256, 400, (ctx, w, h) => {
            const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
            sky.addColorStop(0, '#5fa8e8'); sky.addColorStop(1, '#d7ecff');
            ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h * 0.62);
            ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.16, 22, 0, 7); ctx.fill();
            ctx.fillStyle = '#ffffff';
            for (const [cx, cy, r] of [[50, 70, 18], [78, 64, 22], [104, 72, 16]]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); }
            const tones = ['#c9b79c', '#b5a284', '#d8c8aa', '#a8957a'];
            [[0, 150, 60], [58, 120, 50], [106, 170, 70], [174, 135, 82]].forEach(([x, top, bw], i) => {
                ctx.fillStyle = tones[i]; ctx.fillRect(x, top, bw, h * 0.62 - top);
                ctx.fillStyle = 'rgba(60,80,110,0.55)';
                for (let wy = top + 10; wy < h * 0.6 - 10; wy += 18) for (let wx = x + 6; wx < x + bw - 10; wx += 14) ctx.fillRect(wx, wy, 7, 10);
            });
            ctx.fillStyle = '#7d8a6a'; ctx.fillRect(0, h * 0.62, w, h * 0.06);
            ctx.fillStyle = '#9a9a94'; ctx.fillRect(0, h * 0.68, w, h * 0.32);
            ctx.fillStyle = '#cfcfc8';
            for (let y = h * 0.72; y < h; y += 26) ctx.fillRect(0, y, w, 2);
        });
        const outside = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: street, emissiveIntensity: 0 }));
        outside.visible = false;            /* the street is no longer shown: the lift opens onto its car */
        outside.position.set(0, 1.1, -3.9);
        group.add(outside);
        const left = box(0.7, 2.2, 0.06, steel, -0.35, 1.1, -3.86);
        const right = box(0.7, 2.2, 0.06, steel, 0.35, 1.1, -3.86);
        group.add(left, right);
        const seam = box(0.01, 2.2, 0.07, mat('#3a3e45'), 0, 1.1, -3.85, false);
        group.add(seam);
        const light = new THREE.PointLight('#cfeaff', 0, 7, 1.3);
        light.position.set(0, 1.4, -3.2);
        group.add(light);

        /* the floor display above the doors */
        const disp = screen(0.36, 0.22, 90, 56);
        disp.mesh.position.set(0, 2.62, -3.9);
        group.add(box(0.46, 0.3, 0.04, mat('#1a1c22'), 0, 2.62, -3.94, false));
        group.add(disp.mesh);
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 3), new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ffb347', emissiveIntensity: 0 }));
        arrow.position.set(0.32, 2.62, -3.89);
        group.add(arrow);

        /* button panel with the button numbers */
        const panel = new THREE.Group();
        panel.position.set(1.66, 1.3, -3.94);
        group.add(panel);
        panel.add(box(0.26, 0.7, 0.04, mat('#2c3038', { metalness: 0.5, roughness: 0.4 })));
        const buttons = {};
        [2, 1, 0, -1, 5].forEach((b, i) => {
            const face = canvasTexture(64, 64, (ctx) => {
                ctx.fillStyle = '#d9dde3'; ctx.beginPath(); ctx.arc(32, 32, 30, 0, 7); ctx.fill();
                ctx.fillStyle = '#1d2026'; ctx.font = '700 30px "IBM Plex Mono", monospace';
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(b), 32, 34);
            });
            const m = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), new THREE.MeshStandardMaterial({ map: face, emissive: '#ffb347', emissiveIntensity: 0 }));
            m.position.set(0, 0.26 - i * 0.13, 0.025);
            panel.add(m);
            buttons[b] = m;
        });

        const show = (text, tone) => disp.draw((ctx, w, h) => {
            ctx.fillStyle = '#0b0602'; ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = tone === 'red' ? '#ff5a5a' : tone === 'dim' ? '#5a3a14' : '#ffb347';
            ctx.font = '700 44px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(text, w / 2, h / 2 + 2);
        });

        const r = {
            group,
            camera: { x: 0.2, y: 1.6, z: 0.8 },
            look: new THREE.Vector3(0.2, 1.55, -4),
            focus: { camera: { x: 0.6, y: 1.7, z: -1.15 }, look: { x: 0.85, y: 1.82, z: -3.9 } },   /* close-up on the device the code controls */
            background: '#06070a',
            envIntensity: 0.28,
            frames: [],
            reset() {
                show('-', 'dim');
                left.position.x = -0.35;
                right.position.x = 0.35;
                outside.material.emissiveIntensity = 0;
                panelLight.material.emissiveIntensity = 0;
                carLight.intensity = 0;
                seam.visible = true;
                light.intensity = 0;
                Object.values(buttons).forEach((b) => { b.material.emissiveIntensity = 0; });
            },
            async press(button, value, good) {
                const b = buttons[button];
                gsap.fromTo(b.material, { emissiveIntensity: 1.2 }, { emissiveIntensity: 0.15, duration: 0.8 });
                gsap.fromTo(arrow.material, { emissiveIntensity: 2 }, { emissiveIntensity: 0, duration: 0.8 });
                gsap.fromTo(stage.rest, { y: 1.6 }, { y: 1.57, duration: 0.12, repeat: 3, yoyo: true });
                await wait(0.35);
                show(ch(value), good ? 'ok' : 'red');
                if (!good) {
                    /* wrong floor: the doors judder in their tracks, the button sparks, the alarm light pops */
                    sound('spark'); sound('thud', { volume: 0.5 });
                    shake(left, { amp: 0.012, times: 8 });
                    shake(right, { amp: 0.012, times: 8 });
                    sparks(group, new THREE.Vector3(1.66, 1.3, -3.86), { count: 14, color: '#c8742c', speed: 0.8, size: 0.025, gravity: -4, life: 0.6 });
                    redFlash(group, new THREE.Vector3(0, 2.4, -3.2), { intensity: 2 });
                    gsap.fromTo(stage.rest, { y: 1.6 }, { y: 1.55, duration: 0.06, repeat: 5, yoyo: true });
                }
                await wait(0.55);
            },
            async open() {
                show('G', 'ok');
                sound('bell', { rate: 1.4 });   /* ding */
                sound('liftDoor', { delay: 0.5 });
                await wait(0.4);
                sparks(group, new THREE.Vector3(0, 2.62, -3.85), { count: 25, color: '#ffd08a', speed: 0.6, size: 0.04 });
                seam.visible = false;
                gsap.to(panelLight.material, { emissiveIntensity: 1.1, duration: 0.6 });
                gsap.to(carLight, { intensity: 0.9, duration: 0.8 });
                gsap.to(light, { intensity: 2.2, duration: 1.2 });
                gsap.to(left.position, { x: -1.05, duration: 1.4, ease: 'power2.inOut' });
                await gsap.to(right.position, { x: 1.05, duration: 1.4, ease: 'power2.inOut' });
                await stage.push({ x: 0, y: 1.5, z: -2.3 }, 1.6);
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const b of TESTS) {
            const value = api.call('floor_name', [b]);
            const want = expected(b);
            const good = ch(value) === want;
            api.sound(good ? 'key' : 'tick');
            await r.press(b, value, good);
            api.line(`floor_name(${b})`, `'${ch(value)}'`, good, good ? null : { zh: `应该是 '${want}'`, en: `should be '${want}'` });
            if (!good) {
                api.sound('buzz');
                if (want !== '?' && ch(value) === '?') return api.notYet({ zh: `按钮 ${b} 走到了 default。给它加一个 case ${b}:。`, en: `Button ${b} fell into default. Add case ${b}: for it.` });
                return api.notYet({ zh: `floor_name(${b}) 得到 '${ch(value)}'，应该是 '${want}'。`, en: `floor_name(${b}) returned '${ch(value)}'; it should be '${want}'.` });
            }
        }
        api.sound('win');
        await r.open();
        api.solved({ zh: '每个按钮都对了。电梯门开了，坐电梯下到一楼，你完全逃出来了！', en: 'Every button works. The lift doors open: ride it down to the ground floor. You are out!' });
    },
};

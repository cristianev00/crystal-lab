/* Level 1 ★  The study: a keypad door. Concept: return, * before +. */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { box, cylinder, mat, note, pixelText, pixelWidth, room, screen, sparks, textures, wait, canvasTexture, redFlash } from '../three/kit.js';
import { rbox } from '../three/dressing.js';
import { bookcase, ceilingBeams, contactShadow, crates, pipe, plant, rug, sconce, sideTable, wallShelf, wallTrim } from '../three/dressing.js';
import { door, framedPicture, pendant } from '../three/props.js';
import { furniture } from '../three/furniture.js';
import { sound } from '../sound.js';

function wallClock(x, y, scale, face) {
    const g = new THREE.Group();
    g.position.set(x, y, -3.96);
    const rim = cylinder(0.2 * scale, 0.06, mat('#b8893c', { metalness: 0.8, roughness: 0.35 }), 0, 0, 0, 32);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.17 * scale, 32), mat('#cfc6b2', { map: face, roughness: 0.85 }));
    dial.position.z = 0.035;
    g.add(dial);
    const hand = new THREE.Group();
    hand.position.z = 0.045;
    hand.add(box(0.012 * scale, 0.13 * scale, 0.01, mat('#1c1410'), 0, 0.05 * scale, 0, false));
    hand.add(box(0.016 * scale, 0.09 * scale, 0.01, mat('#1c1410'), 0, 0.035 * scale, 0.006, false));
    g.add(hand);
    return { g, hand };
}

export default {
    id: 1,
    stars: 1,
    zh: {
        title: "书房",
        concept: "return · 先乘后加",
        story: "你被锁在书房里，门上有密码锁。",
        note: "密码 = clocks × 2 + 7",
        task: "写出 door_code，返回门的密码。",
        call: "3 个钟 → clocks",
    },
    en: {
        title: "The study",
        concept: "return · * before +",
        story: "You are locked in a study. The door has a keypad.",
        note: "",
        task: "Write door_code so it returns the door code.",
        call: "3 clocks → clocks",
    },
    calls: ["door_code(3)"],
    fn: 'door_code',
    starter: `#include <stdio.h>

int door_code(int clocks)
{
    return clocks + 7;   // TODO
}

int main(void)
{
    printf("%d\\n", door_code(3));
    return 0;
}
`,
    answer: `#include <stdio.h>

int door_code(int clocks)
{
    return clocks * 2 + 7;
}

int main(void)
{
    printf("%d\\n", door_code(3));
    return 0;
}
`,
    hints: [
        { zh: "先算 clocks × 2，再加 7。", en: "clocks × 2 first, then add 7." },
        { zh: "C 里乘号写成 <code>*</code>。", en: "In C, × is written <code>*</code>." },
    ],

    build(stage) {
        const group = new THREE.Group();
        group.add(room({ w: 6, d: 5, h: 3, wall: textures.wallpaper('#24493d', '#1f3f35'), floor: textures.planks('#7a4b2e'), doorway: { x: 0, w: 1.05, h: 2.15 } }));
        /* set dressing */
        wallTrim(group, { w: 6, backZ: -4, panel: '#2a3a30', rail: '#1c2a22', gap: { x: 0, w: 1.05 } });
        ceilingBeams(group, { w: 6, count: 3, color: '#2e2016' });
        rug(group, { x: 0, z: -2.35, w: 2.6, d: 1.7 });
        bookcase(group, { x: 2.15, z: -3.82, w: 1.2, h: 1.1, d: 0.3, shelves: 2, seed: 5 });
        plant(group, { x: 0.55, z: -1.3, scale: 0.55 });
        furniture(group, 'desk', { x: -1.7, z: -3.5, scale: 1.6, wood: '#5a3622', metal: 'brass' });
        furniture(group, 'lampRoundTable', { x: -2.1, y: 0.61, z: -3.65, scale: 1.0, metal: 'brass', shadow: false });
        furniture(group, 'books', { x: -1.45, y: 0.61, z: -3.55, scale: 1.8, rotY: 0.3, shadow: false });
        furniture(group, 'chairCushion', { x: -1.7, z: -2.95, rotY: Math.PI, scale: 1.9, wood: '#5a3622', fabric: '#6b2430' });

        const ambient = new THREE.HemisphereLight('#d6e2ff', '#4a3020', 1.1);
        group.add(ambient);

        /* three clocks on the wall */
        const face = canvasTexture(128, 128, (ctx) => {
            ctx.fillStyle = '#f6efdc'; ctx.fillRect(0, 0, 128, 128);
            ctx.fillStyle = '#2a1d14';
            for (let i = 0; i < 12; i++) {
                const a = i / 12 * Math.PI * 2;
                ctx.fillRect(64 + Math.sin(a) * 52 - 2, 64 - Math.cos(a) * 52 - 2, 4, 4);
            }
        });
        const clocks = [wallClock(-2.25, 2.25, 1, face), wallClock(-1.55, 2.4, 0.8, face), wallClock(-2.0, 1.6, 0.9, face)];
        for (const c of clocks) group.add(c.g);

        /* the painting with the number 7 */
        group.add(framedPicture(0.8, 0.62, (ctx, w, h) => {
            const sky = ctx.createLinearGradient(0, 0, 0, h);
            sky.addColorStop(0, '#f2b880'); sky.addColorStop(1, '#c86b5a');
            ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#3d2b4a'; ctx.fillRect(0, h * 0.72, w, h);
            ctx.fillStyle = '#fff4d8';
            ctx.font = '700 130px Georgia, serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('7', w / 2, h * 0.46);
        }, { x: 1.9, y: 1.75 }));

        /* the door, the keypad and the note */
        const d = door({ x: 0, color: '#6e3b25', next: { wall: textures.wallpaper('#5a2430', '#4c1e28'), floor: textures.planks('#6b4a33'), light: '#ffe2b0', hint: 'gear' } });
        group.add(d.group);
        const paper = note(0.42, 0.3, ['钟 × 2', '+ 7'], { size: 70 });
        d.panel.add(paper);
        paper.position.set(0, 0.42, 0.075);

        const keypad = new THREE.Group();
        keypad.position.set(1.0, 1.3, -3.94);
        keypad.scale.setScalar(1.45);
        keypad.add(rbox(0.34, 0.48, 0.03, 0.02, mat('#c9a04a', { metalness: 1, roughness: 0.35 }), 0, 0, -0.012));
        keypad.add(rbox(0.3, 0.44, 0.05, 0.025, mat('#2b2f3a', { metalness: 0.6, roughness: 0.35 })));
        const disp = screen(0.24, 0.1, 96, 40);
        disp.mesh.position.set(0, 0.13, 0.03);
        keypad.add(disp.mesh);
        const keyMat = mat('#59606f', { metalness: 0.4, roughness: 0.5 });
        const keys = [];
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 3; c++) {
                const k = box(0.06, 0.045, 0.02, keyMat.clone(), -0.075 + c * 0.075, 0.03 - r * 0.06, 0.035, false);
                keys.push(k);
                keypad.add(k);
            }
        }
        const ledMat = new THREE.MeshStandardMaterial({ color: '#220a0a', emissive: '#000000', emissiveIntensity: 2 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), ledMat);
        led.position.set(0.11, 0.19, 0.03);
        keypad.add(led);
        const padLight = new THREE.PointLight('#7dff9a', 0, 1.6, 2);
        padLight.position.set(0, 0.1, 0.3);
        keypad.add(padLight);
        group.add(keypad);

        /* the desk and its lamp: the main light in the room */
        const deskMat = mat('#5a3420', { roughness: 0.55 });
        group.add(box(1.4, 0.06, 0.7, deskMat, -1.9, 0.78, -2.6));
        for (const [dx, dz] of [[-0.62, -0.28], [0.62, -0.28], [-0.62, 0.28], [0.62, 0.28]]) group.add(box(0.06, 0.78, 0.06, deskMat, -1.9 + dx, 0.39, -2.6 + dz));
        group.add(box(0.36, 0.05, 0.26, mat('#e9e1cc'), -2.15, 0.835, -2.55));
        const lamp = pendant({ x: 0.1, y: 3, z: -2.2, cord: 0.55, intensity: 7 });
        group.add(lamp.group);
        lamp.set(true, true);

        const fillLight = new THREE.PointLight('#ffb070', 2.2, 8, 1.4);
        fillLight.position.set(-1.8, 1.4, -2.2);
        group.add(fillLight);

        const showCode = (text, color) => disp.draw((ctx, w, h) => {
            ctx.fillStyle = color === 'red' ? '#2a0608' : '#03140a'; ctx.fillRect(0, 0, w, h);
            const shown = text.slice(-4);
            if (shown) pixelText(ctx, shown, w - 6 - pixelWidth(shown, 5), 8, 5, color === 'red' ? '#ff5a5a' : '#7dff9a');
            else pixelText(ctx, '----', w - 6 - pixelWidth('----', 5), 8, 5, '#1f5a34');
        });

        const frames = [lamp.sway(stage), (dt, t) => clocks.forEach((c, i) => { c.hand.rotation.z = -t * (0.6 + i * 0.25); })];

        const key = new THREE.DirectionalLight('#ffe8c8', 0.9);
        key.position.set(1.5, 2.6, 0.5);
        key.target.position.set(0, 1, -4);
        group.add(key, key.target);

        const r = {
            group,
            camera: { x: 0, y: 1.55, z: 0.7 },
            look: new THREE.Vector3(0, 1.35, -4),
            focus: { camera: { x: 0.75, y: 1.5, z: -2.0 }, look: { x: 0.85, y: 1.4, z: -3.94 } },   /* close-up on the device the code controls */
            background: '#08070d',
            frames,
            value: '',
            reset() {
                gsap.killTweensOf(keypad.position);
                r.value = '';
                showCode('', 'green');
                ledMat.emissive.set('#000000');
                padLight.intensity = 0;
                d.close();
                lamp.set(true, true);
                keypad.position.x = 1.0;
            },
            async press(ch) {
                r.value += ch;
                showCode(r.value, 'green');
                const k = keys[Math.floor(Math.random() * keys.length)];
                k.material.emissive.set('#7dff9a');
                gsap.fromTo(k.material, { emissiveIntensity: 1.2 }, { emissiveIntensity: 0, duration: 0.3 });
                gsap.fromTo(k.position, { z: 0.025 }, { z: 0.035, duration: 0.2 });
                padLight.color.set('#7dff9a');
                gsap.fromTo(padLight, { intensity: 1.4 }, { intensity: 0.4, duration: 0.3 });
                await wait(0.26);
            },
            async wrong() {
                /* wrong code: the keypad sparks and the locked door is pulled against its lock */
                sparks(group, new THREE.Vector3(1.0, 1.5, -3.85), { count: 16, color: '#c8642c', speed: 0.9, size: 0.025, gravity: -4, life: 0.6 });
                redFlash(group, new THREE.Vector3(1.0, 1.35, -3.45), { intensity: 1.5 });
                sound('spark', { volume: 0.7 });
                d.rattle();
                showCode(r.value, 'red');
                ledMat.emissive.set('#ff2a2a');
                padLight.color.set('#ff3b3b');
                gsap.fromTo(padLight, { intensity: 3 }, { intensity: 0.6, duration: 0.18, repeat: 5, yoyo: true });
                gsap.fromTo(keypad.position, { x: 1.0 }, { x: 1.02, duration: 0.05, repeat: 9, yoyo: true, ease: 'none', onComplete: () => { keypad.position.x = 1.0; } });
                for (const v of [0, 1, 0, 1]) { lamp.set(!!v, true); await wait(0.08); }
                lamp.set(true);
                await wait(0.6);
            },
            async open() {
                ledMat.emissive.set('#5dff8f');
                padLight.color.set('#5dff8f');
                gsap.to(padLight, { intensity: 2.2, duration: 0.3 });
                sparks(group, new THREE.Vector3(1.16, 1.58, -3.85), { count: 30, color: '#9dffc4', speed: 0.8, size: 0.05 });
                await wait(0.4);
                await d.open();
                sparks(group, new THREE.Vector3(0, 0.3, -3.7), { count: 50, color: '#ffd9a0', speed: 0.9, size: 0.05, gravity: 0.2, life: 1.6 });
                await stage.push({ x: 0, y: 1.45, z: -1.6 }, 1.5);
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        const code = api.call('door_code', [3]);
        for (const ch of String(code)) { api.sound('key'); await r.press(ch); }
        const other = api.call('door_code', [2]);
        const right = code === 13 && other === 11;
        api.line('door_code(3)', code, right);
        if (right) {
            api.sound('win');
            await r.open();
            return api.solved({ zh: '密码 13，门开了。', en: 'Code 13: the door opens.' });
        }
        api.sound('buzz');
        if (code === 13) api.line('door_code(2)', other, false, { zh: '应该是 11', en: 'should be 11' });
        await r.wrong();
        if (code === 13) {
            return api.notYet({ zh: `换一个只有 2 个钟的房间，就得到 ${other}，不对。钟的个数要用 clocks，不要写死 13。`,
                en: `In a room with 2 clocks you get ${other}. Use clocks instead of a fixed 13.` });
        }
        if (code === (3 + 7) * 2) {
            return api.notYet({ zh: `${code} 是先加后乘算出来的。要先算 clocks × 2，再加 7。`, en: `${code} comes from adding first. Do clocks × 2 first, then add 7.` });
        }
        return api.notYet({ zh: `键盘显示 ${code}，密码不对。再数数墙上的钟。`, en: `The keypad shows ${code}: wrong code. Count the clocks again.` });
    },
};

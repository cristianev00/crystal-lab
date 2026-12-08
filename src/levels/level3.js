/* Level 3 ★★  The dark corridor: an automatic lamp. Concept: if, || (or). */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { box, mat, pixelText, pixelWidth, room, screen, sparks, textures, wait, dust, smoke } from '../three/kit.js';
import { bookcase, ceilingBeams, contactShadow, crates, pipe, plant, rug, sconce, sideTable, wallShelf, wallTrim } from '../three/dressing.js';
import { door, framedPicture, pendant, windowWithSky } from '../three/props.js';
import { furniture } from '../three/furniture.js';
import { sound } from '../sound.js';

const HOURS = [12, 19, 3, 7];
const isNight = (h) => h < 7 || h >= 19;
const pad = (n) => String(n).padStart(2, '0');

export default {
    id: 3,
    stars: 2,
    zh: {
        title: "黑暗的走廊",
        concept: "if · || 或者",
        story: "走廊的灯坏了，早上一片漆黑。",
        note: "天黑：hour < 7 或者 hour >= 19",
        task: "天黑返回 1（开灯），否则返回 0（关灯）。",
        call: "钟上的小时 → hour",
    },
    en: {
        title: "The dark corridor",
        concept: "if · || (or)",
        story: "The corridor lamp is broken: it stays off in the early morning.",
        note: "dark: hour < 7 or hour >= 19",
        task: "Return 1 (lamp on) when it is dark, otherwise 0 (off).",
        call: "the clock's hour → hour",
    },
    calls: ["lights_on(12)", "lights_on(3)", "…"],
    fn: 'lights_on',
    starter: `#include <stdio.h>

int lights_on(int hour)
{
    if (hour >= 19) {   // TODO
        return 1;
    }
    return 0;
}

int main(void)
{
    printf("%d\\n", lights_on(3));
    return 0;
}
`,
    answer: `#include <stdio.h>

int lights_on(int hour)
{
    if (hour < 7 || hour >= 19) {
        return 1;
    }
    return 0;
}

int main(void)
{
    printf("%d\\n", lights_on(3));
    return 0;
}
`,
    hints: [
        { zh: "C 里“或者”写成 <code>||</code>。", en: "In C, “or” is written <code>||</code>." },
        { zh: "两个条件放进同一个 if：<code>if (A || B)</code>。", en: "Put both conditions in one if: <code>if (A || B)</code>." },
    ],

    build(stage) {
        const group = new THREE.Group();
        group.add(room({ w: 5, d: 7, h: 3, wall: textures.wallpaper('#d9c8a3', '#ccb88f'), floor: textures.planks('#7c5236'), doorway: { x: 0, w: 1.05, h: 2.15 } }));
        /* set dressing */
        wallTrim(group, { w: 5, backZ: -6, panel: '#7a5a3a', rail: '#4a3220', gap: { x: 0, w: 1.05 } });
        ceilingBeams(group, { w: 5, fromZ: 0.5, toZ: -5.6, count: 4, color: '#5a3a24' });
        sconce(group, { x: -1.15, y: 1.75, z: -5.96 });
        sconce(group, { x: 1.15, y: 1.75, z: -5.96 });
        sideTable(group, { x: -1.75, z: -5.45, vase: '#2e6b8a' });
        plant(group, { x: 1.85, z: -5.5, scale: 0.85 });
        furniture(group, 'benchCushion', { x: 2.1, z: -4.2, rotY: -Math.PI / 2, scale: 1.9, wood: '#4a2c1c', fabric: '#3a4a2a' });
        const sky = new THREE.HemisphereLight('#dbe8ff', '#4a3222', 0.9);
        group.add(sky);

        /* runner rug */
        const rug = box(1.3, 0.01, 6.4, mat('#8e2f3f', { roughness: 0.95 }), 0, 0.006, -2.6, false);
        group.add(rug);
        group.add(box(1.1, 0.012, 6.2, mat('#a63c4e', { roughness: 0.95 }), 0, 0.008, -2.6, false));

        const win = windowWithSky({ x: -2.47, y: 1.65, z: -3.9, w: 1.3, h: 1.3 });
        win.group.rotation.y = Math.PI / 2;
        group.add(win.group, win.sun, win.sun.target);
        win.sun.position.set(-4, 3, -3.9);
        win.sun.target.position.set(1, 0, -3.5);

        group.add(framedPicture(0.7, 0.5, (ctx, w, h) => {
            ctx.fillStyle = '#9fb7a8'; ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#6f8f6a'; ctx.fillRect(0, h * 0.6, w, h);
            ctx.fillStyle = '#f2e2a0'; ctx.beginPath(); ctx.arc(w * 0.7, h * 0.3, 20, 0, 7); ctx.fill();
        }, { x: 2.47, y: 1.7, z: -4.0 }).rotateY(-Math.PI / 2));

        const exit = door({ x: 0, z: -5.98, color: '#3e5a6e', light: '#bfe6ff', next: { wall: textures.plaster('#a9c2d4'), floor: textures.planks('#6a7580'), light: '#cfeaff', hint: 'frost' } });
        group.add(exit.group);

        const clockDisp = screen(0.6, 0.22, 160, 56);
        clockDisp.mesh.position.set(1.25, 2.3, -5.95);
        group.add(box(0.7, 0.3, 0.05, mat('#1a1824'), 1.25, 2.3, -5.98, false));
        group.add(clockDisp.mesh);

        const lamp = pendant({ x: 0, y: 3, z: -2.8, cord: 0.6, intensity: 10 });
        group.add(lamp.group);
        const motes = dust(group, new THREE.Box3(new THREE.Vector3(-0.8, 0.4, -3.6), new THREE.Vector3(0.8, 2.2, -2)), 70);
        motes.material.opacity = 0;

        /* glowing arrows hidden in the floor */
        const arrowMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#7fe3ff', emissiveIntensity: 0, transparent: true, opacity: 0 });
        const arrowShape = new THREE.Shape();
        arrowShape.moveTo(0, 0.18); arrowShape.lineTo(0.16, 0); arrowShape.lineTo(0.06, 0); arrowShape.lineTo(0.06, -0.14);
        arrowShape.lineTo(-0.06, -0.14); arrowShape.lineTo(-0.06, 0); arrowShape.lineTo(-0.16, 0); arrowShape.lineTo(0, 0.18);
        const arrows = [];
        for (let i = 0; i < 5; i++) {
            const a = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), arrowMat.clone());
            a.rotation.x = -Math.PI / 2;
            a.position.set(0, 0.02, -1.2 - i * 0.95);
            group.add(a);
            arrows.push(a);
        }

        const showClock = (hour) => clockDisp.draw((ctx, w, h) => {
            ctx.fillStyle = '#0b0a10'; ctx.fillRect(0, 0, w, h);
            const t = `${pad(hour)}:00`;
            pixelText(ctx, t, (w - pixelWidth(t, 8)) / 2, 8, 8, '#ff5e5e');
        });

        const r = {
            group,
            camera: { x: 0, y: 1.6, z: 0.6 },
            look: new THREE.Vector3(0, 1.4, -6),
            focus: { camera: { x: 0.8, y: 1.55, z: -0.4 }, look: { x: -0.7, y: 1.95, z: -4.0 } },   /* close-up on the device the code controls */
            background: '#06060a',
            frames: [lamp.sway(stage), (dt, t) => motes.update(dt, t)],
            hour: 12,
            reset() {
                r.hour = 12;
                showClock(12);
                win.setNight(false, 0);
                lamp.set(false, true);
                sky.intensity = 0.9;
                motes.material.opacity = 0;
                arrows.forEach((a) => { a.material.opacity = 0; a.material.emissiveIntensity = 0; });
                exit.close();
            },
            async setHour(hour, on) {
                r.hour = hour;
                showClock(hour);
                const night = isNight(hour);
                win.setNight(night, 0.6);
                const dark = night && !on;
                gsap.to(sky, { intensity: night ? (on ? 0.35 : 0.04) : 0.9, duration: 0.6 });
                if (on && !lamp.on) await lamp.flickerOn(); else lamp.set(on);
                gsap.to(motes.material, { opacity: on ? 0.55 : 0, duration: 0.5 });
                await wait(dark ? 0.9 : 0.6);
            },
            async wasted() {
                /* burning in daylight: the bulb fizzes and throws sparks */
                sound('spark');
                sparks(group, new THREE.Vector3(0, 2.28, -2.8), { count: 22, color: '#fff0b0', speed: 0.9, size: 0.03, gravity: -5, life: 0.6 });
                for (let i = 0; i < 3; i++) { lamp.set(false, true); await wait(0.1); lamp.set(true, true); await wait(0.1); }
                smoke(group, new THREE.Vector3(0, 2.3, -2.8), { count: 10, size: 0.1 });
            },
            async dark() {
                /* night with the lamp off: it tries to come on, dies, and the door will not open in the dark */
                sound('click'); sound('click', { delay: 0.24, rate: 1.1 });   /* the switch clicks, nothing happens */
                for (let i = 0; i < 2; i++) { lamp.set(true, true); await wait(0.06); lamp.set(false, true); await wait(0.18); }
                await exit.rattle();
            },
            async reveal() {
                for (const a of arrows) {
                    gsap.to(a.material, { opacity: 1, emissiveIntensity: 2.2, duration: 0.4 });
                    sparks(group, a.position.clone().setY(0.1), { count: 14, color: '#bff2ff', speed: 0.4, size: 0.04, life: 0.8 });
                    await wait(0.28);
                }
                await exit.open();
                await stage.push({ x: 0, y: 1.45, z: -3.4 }, 1.4);
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const hour of HOURS) {
            const value = api.call('lights_on', [hour]);
            const on = value !== 0;
            const good = on === isNight(hour);
            api.sound(on ? 'key' : 'tick');
            await r.setHour(hour, on);
            api.line(`lights_on(${hour})`, value, good, { zh: on ? '开灯' : '关灯', en: on ? 'on' : 'off' });
            if (!good) {
                api.sound('buzz');
                const hh = pad(hour);
                if (on) {
                    await r.wasted();
                    return api.notYet({ zh: `${hh}:00 是白天，灯却开着。`, en: `${hh}:00 is daytime, but the lamp is on.` });
                }
                await r.dark();
                return api.notYet({ zh: `${hh}:00 天还没亮，走廊一片漆黑。`, en: `${hh}:00: it is still night and the corridor is pitch dark.` });
            }
            await wait(0.2);
        }
        await r.setHour(20, api.call('lights_on', [20]) !== 0);
        api.sound('win');
        await r.reveal();
        api.solved({ zh: '每个时间都对了。灯照出地上的箭头，指向下一扇门。', en: 'Every hour works. The light shows arrows on the floor pointing to the next door.' });
    },
};

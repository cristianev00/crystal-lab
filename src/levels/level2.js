/* Level 2 ★★  The clock room: a grandfather clock. Concept: / and %. */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { box, canvasTexture, cylinder, mat, pixelText, pixelWidth, room, screen, sparks, textures, wait, shake, redFlash } from '../three/kit.js';
import { bookcase, ceilingBeams, contactShadow, crates, pipe, plant, rug, sconce, sideTable, wallShelf, wallTrim } from '../three/dressing.js';
import { furniture } from '../three/furniture.js';
import { sound } from '../sound.js';

const TESTS = [145, 59, 600];
const pad = (n) => String(n).padStart(2, '0');

export default {
    id: 2,
    stars: 2,
    ambience: 'clock',
    zh: {
        title: "钟表室",
        concept: "/ 整除 · % 余数",
        story: "大钟坏了，只会数一共多少分钟。",
        note: "小时 = total ÷ 60（C 用 /）· 分钟 = 余下的部分（C 用 %）",
        task: "把总分钟 total 换成小时和分钟。",
        call: "145 分钟 → total，应该显示 02:25",
    },
    en: {
        title: "The clock room",
        concept: "/ division · % remainder",
        story: "The big clock is broken: it only counts total minutes.",
        note: "hours = total ÷ 60 (C: /) · minutes = what is left over (C: %)",
        task: "Turn the total minutes into hours and minutes.",
        call: "145 minutes → total, should show 02:25",
    },
    calls: ["clock_hours(145)", "clock_minutes(145)"],
    fn: ['clock_hours', 'clock_minutes'],
    starter: `#include <stdio.h>

int clock_hours(int total)
{
    return total / 60;
}

int clock_minutes(int total)
{
    return total - 60;   // TODO
}

int main(void)
{
    printf("%02d:%02d\\n", clock_hours(145), clock_minutes(145));
    return 0;
}
`,
    answer: `#include <stdio.h>

int clock_hours(int total)
{
    return total / 60;
}

int clock_minutes(int total)
{
    return total % 60;
}

int main(void)
{
    printf("%02d:%02d\\n", clock_hours(145), clock_minutes(145));
    return 0;
}
`,
    hints: [
        { zh: "145 / 60 得 2：整数相除会舍掉小数。", en: "145 / 60 is 2: whole-number division drops the fraction." },
        { zh: "145 % 60 得 25：145 去掉 2 个 60，还剩 25。", en: "145 % 60 is 25: take two 60s out of 145 and 25 is left." },
    ],

    build(stage) {
        const group = new THREE.Group();
        group.add(room({ w: 6, d: 5, h: 3, wall: textures.wallpaper('#5a2430', '#4c1e28'), floor: textures.planks('#6b4a33') }));
        /* set dressing */
        wallTrim(group, { w: 6, backZ: -4, panel: '#3a1a20', rail: '#2a1014' });
        ceilingBeams(group, { w: 6, count: 3, color: '#2a1810' });
        rug(group, { x: 0, z: -2.5, w: 2.2, d: 1.4, base: '#2a3a5a', border: '#c9a04a', inner: '#1a2440' });
        wallShelf(group, { x: -1.05, y: 2.42, w: 0.7, items: 'books' });
        sideTable(group, { x: 2.35, z: -3.3, vase: '#2e6b8a' });
        plant(group, { x: -2.4, z: -3.35, scale: 0.9 });
        furniture(group, 'loungeChair', { x: 1.75, z: -3.35, rotY: -0.4, scale: 2.15, wood: '#3a2418', fabric: '#2a3a5a' });
        furniture(group, 'radio', { x: 2.35, y: 0.74, z: -3.35, rotY: -0.3, scale: 1.1, wood: '#5a3622', shadow: false });
        group.add(new THREE.HemisphereLight('#ffe3c8', '#3a2018', 1.5));

        /* the grandfather clock */
        const wood = mat('#4a2a18', { roughness: 0.45 });
        const brass = mat('#d6a64b', { metalness: 0.85, roughness: 0.28 });
        const clock = new THREE.Group();
        clock.position.set(0, 0, -3.65);
        group.add(clock);
        clock.add(box(0.95, 2.75, 0.5, wood, 0, 1.375, 0));
        clock.add(box(1.1, 0.12, 0.6, wood, 0, 2.8, 0));
        clock.add(box(1.05, 0.1, 0.58, wood, 0, 0.05, 0));
        const face = canvasTexture(512, 512, (ctx) => {
            ctx.fillStyle = '#f4ead2'; ctx.beginPath(); ctx.arc(256, 256, 250, 0, 7); ctx.fill();
            ctx.strokeStyle = '#2a1d14'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(256, 256, 236, 0, 7); ctx.stroke();
            ctx.fillStyle = '#2a1d14'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = '600 52px Georgia, serif';
            for (let i = 1; i <= 12; i++) {
                const a = i / 12 * Math.PI * 2;
                ctx.fillText(String(i), 256 + Math.sin(a) * 186, 256 - Math.cos(a) * 186);
            }
            for (let i = 0; i < 60; i++) {
                const a = i / 60 * Math.PI * 2;
                const r1 = i % 5 ? 222 : 212;
                ctx.lineWidth = i % 5 ? 2 : 5;
                ctx.beginPath(); ctx.moveTo(256 + Math.sin(a) * r1, 256 - Math.cos(a) * r1); ctx.lineTo(256 + Math.sin(a) * 232, 256 - Math.cos(a) * 232); ctx.stroke();
            }
        });
        const dial = new THREE.Mesh(new THREE.CircleGeometry(0.38, 48), mat('#d8cfba', { map: face, roughness: 0.85 }));
        dial.position.set(0, 2.2, 0.26);
        clock.add(dial);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.03, 12, 48), brass);
        rim.position.set(0, 2.2, 0.27);
        clock.add(rim);
        const hourHand = new THREE.Group();
        const minuteHand = new THREE.Group();
        hourHand.position.set(0, 2.2, 0.28);
        minuteHand.position.set(0, 2.2, 0.29);
        hourHand.add(box(0.035, 0.2, 0.01, mat('#1c1410'), 0, 0.09, 0, false));
        minuteHand.add(box(0.022, 0.31, 0.01, mat('#1c1410'), 0, 0.14, 0, false));
        clock.add(hourHand, minuteHand);
        const cap = cylinder(0.025, 0.02, brass, 0, 2.2, 0.3);
        cap.rotation.x = Math.PI / 2;
        clock.add(cap);

        /* the pendulum behind glass */
        clock.add(box(0.6, 1.05, 0.02, mat('#1a120c'), 0, 1.25, 0.25, false));
        const pendulum = new THREE.Group();
        pendulum.position.set(0, 1.72, 0.27);
        pendulum.add(box(0.015, 0.75, 0.01, brass, 0, -0.38, 0, false));
        const bob = cylinder(0.09, 0.02, brass, 0, -0.78, 0, 32);
        bob.rotation.x = Math.PI / 2;
        pendulum.add(bob);
        clock.add(pendulum);
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.05), new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2 }));
        glass.position.set(0, 1.25, 0.3);
        clock.add(glass);

        /* the digital reading and the hidden drawer */
        const disp = screen(0.5, 0.15, 160, 48);
        disp.mesh.position.set(0, 2.72, 0.31);
        clock.add(disp.mesh);
        const drawer = box(0.6, 0.18, 0.4, mat('#5b351f', { roughness: 0.5 }), 0, 0.42, 0.06);
        clock.add(drawer);
        const knob = cylinder(0.03, 0.03, brass, 0, 0.42, 0.28);
        knob.rotation.x = Math.PI / 2;
        clock.add(knob);
        /* the prize: a big old brass key that glows and lights itself, so it reads even in the dark room */
        const keyMat = new THREE.MeshStandardMaterial({ color: '#ffd56a', metalness: 0.85, roughness: 0.25, emissive: '#d99a2a', emissiveIntensity: 0 });
        const keyMesh = new THREE.Group();
        keyMesh.position.set(0, 0.55, 0.15);
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 10, 28), keyMat);
        keyMesh.add(bow);
        keyMesh.add(box(0.17, 0.024, 0.016, keyMat, 0.12, 0, 0, false));                 /* shaft */
        keyMesh.add(box(0.022, 0.05, 0.016, keyMat, 0.19, -0.03, 0, false));             /* teeth */
        keyMesh.add(box(0.018, 0.035, 0.016, keyMat, 0.155, -0.022, 0, false));
        keyMesh.children.forEach((m) => { m.position.x -= 0.07; });                        /* spin around its middle */
        const keyGlow = new THREE.PointLight('#ffcf70', 0, 1.6, 2);
        keyMesh.add(keyGlow);
        keyMesh.visible = false;
        keyMesh.scale.setScalar(2.6);
        clock.add(keyMesh);

        /* gears on the wall */
        const gears = [];
        for (const [x, y, r, dir] of [[2.3, 2.1, 0.34, 1], [1.82, 1.66, 0.22, -1.55], [2.45, 1.3, 0.18, -1.9], [-2.3, 1.9, 0.3, 1.1], [-1.9, 1.45, 0.17, -1.9]]) {
            const gear = new THREE.Group();
            gear.position.set(x, y, -3.92);
            const disc = cylinder(r, 0.05, brass, 0, 0, 0, 40);
            disc.rotation.x = Math.PI / 2;
            gear.add(disc);
            const teeth = Math.round(r * 50);
            for (let i = 0; i < teeth; i++) {
                const a = i / teeth * Math.PI * 2;
                const tooth = box(0.05, 0.06, 0.05, brass, Math.cos(a) * (r + 0.02), Math.sin(a) * (r + 0.02), 0, false);
                tooth.rotation.z = a;
                gear.add(tooth);
            }
            gear.add(cylinder(r * 0.25, 0.08, mat('#3b2a18'), 0, 0, 0.02).rotateX(Math.PI / 2));
            gears.push({ gear, dir });
            group.add(gear);
        }

        const spot = new THREE.SpotLight('#ffe2b0', 3.2, 9, 0.6, 0.7, 1.2);
        spot.position.set(0.8, 2.9, -0.6);
        spot.target.position.set(0, 1.4, -3.6);
        spot.castShadow = true;
        group.add(spot, spot.target);
        const warm = new THREE.PointLight('#ff9e5e', 2, 8, 1.4);
        warm.position.set(-2, 2.2, -1.5);
        group.add(warm);
        const signal = new THREE.PointLight('#7dff9a', 0, 2.5, 2);
        signal.position.set(0, 2.7, -3.1);
        group.add(signal);

        const show = (text, color) => disp.draw((ctx, w, h) => {
            ctx.fillStyle = color === 'red' ? '#260608' : '#04140b'; ctx.fillRect(0, 0, w, h);
            pixelText(ctx, text, (w - pixelWidth(text, 7)) / 2, 7, 7, color === 'red' ? '#ff5a5a' : color === 'dim' ? '#1f5a34' : '#7dff9a');
        });

        let gearSpeed = 0.3;
        const r = {
            group,
            camera: { x: 0, y: 1.6, z: 0.8 },
            look: new THREE.Vector3(0, 1.55, -4),
            focus: { camera: { x: 0, y: 2.0, z: -1.25 }, look: { x: 0, y: 2.48, z: -3.65 } },   /* close-up on the device the code controls */
            background: '#07060a',
            frames: [(dt, t) => {
                pendulum.rotation.z = Math.sin(t * 2.6) * 0.18 * (r.pendulumOn ? 1 : 0.15);
                for (const g of gears) g.gear.rotation.z += dt * gearSpeed * g.dir;
            }],
            pendulumOn: true,
            reset() {
                show('--:--', 'dim');
                hourHand.rotation.z = 0;
                minuteHand.rotation.z = 0;
                keyMesh.visible = false;
                gsap.killTweensOf(keyMesh.position);
                keyMesh.position.set(0, 0.55, 0.15);
                keyMesh.rotation.set(0, 0, 0);
                keyMat.emissiveIntensity = 0;
                keyGlow.intensity = 0;
                drawer.position.z = 0.06;
                knob.position.z = 0.28;
                signal.intensity = 0;
                gearSpeed = 0.3;
                r.pendulumOn = true;
            },
            async setTime(h, m) {
                const turns = Math.max(1, Math.floor(Math.abs(h) / 12));
                gsap.to(minuteHand.rotation, { z: -(m / 60) * Math.PI * 2 - turns * Math.PI * 2, duration: 0.7, ease: 'power3.out' });
                await gsap.to(hourHand.rotation, { z: -((h % 12) + m / 60) / 12 * Math.PI * 2, duration: 0.7, ease: 'power3.out' });
                minuteHand.rotation.z %= Math.PI * 2;
            },
            show,
            async wrong() {
                /* the clockwork jams: the case jolts, the hands judder and dust falls from the top */
                sound('thud'); sound('clank', { delay: 0.08, volume: 0.4, rate: 0.7 });
                shake(clock, { amp: 0.012, times: 10 });
                sparks(group, new THREE.Vector3(0, 2.95, -3.4), { count: 30, color: '#8a7a60', speed: 0.3, size: 0.04, gravity: -1.4, life: 1.4, additive: false, opacity: 0.7 });
                redFlash(group, new THREE.Vector3(0, 2.2, -2.9), { intensity: 1.5 });
                signal.color.set('#ff3b3b');
                r.pendulumOn = false;
                gsap.fromTo(signal, { intensity: 3 }, { intensity: 0.4, duration: 0.15, repeat: 5, yoyo: true });
                gsap.to(minuteHand.rotation, { z: '+=0.3', duration: 0.06, repeat: 7, yoyo: true });
                await wait(0.9);
            },
            async open() {
                signal.color.set('#7dff9a');
                gsap.to(signal, { intensity: 2.5, duration: 0.3 });
                gearSpeed = 3;
                sound('bell'); sound('bell', { delay: 0.9, volume: 0.7 });   /* the clock strikes */
                await wait(0.5);
                keyMesh.visible = true;
                gsap.to(knob.position, { z: 0.58, duration: 0.7, ease: 'power2.out' });
                await gsap.to(drawer.position, { z: 0.36, duration: 0.7, ease: 'power2.out' });
                sound('click', { volume: 0.6 });
                gsap.to(keyMat, { emissiveIntensity: 0.65, duration: 0.8 });
                gsap.to(keyGlow, { intensity: 1.3, duration: 0.8 });
                /* the key floats up out of the drawer towards you, turns twice and stops facing you */
                await gsap.to(keyMesh.position, { y: 1.05, z: 0.75, duration: 1.2, ease: 'power2.out' });
                gsap.to(keyMesh.position, { y: 1.1, duration: 1.1, ease: 'sine.inOut', yoyo: true, repeat: -1 });
                gsap.fromTo(keyMesh.rotation, { y: 0 }, { y: Math.PI * 4, duration: 2.0, ease: 'power2.out' });
                sparks(group, new THREE.Vector3(0, 1.05, -2.9), { count: 60, color: '#ffd56a', speed: 0.8, size: 0.045, gravity: 0.1, life: 1.6 });
                gsap.to(stage.look, { y: 0.96, duration: 1.4, ease: 'power2.inOut' });   /* the key sits in the middle of the view */
                await stage.push({ x: 0, y: 1.25, z: -1.3 }, 1.4);
                await wait(0.8);
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const m of TESTS) {
            const h = api.call('clock_hours', [m]);
            const mm = api.call('clock_minutes', [m]);
            const good = h === Math.floor(m / 60) && mm === m % 60;
            api.sound('tick');
            await r.setTime(h, mm);
            r.show(`${pad(h)}:${pad(mm)}`.slice(-5), good ? 'green' : 'red');
            api.line(`total = ${m}`, `${pad(h)}:${pad(mm)}`, good, good ? null : { zh: `应该是 ${pad(Math.floor(m / 60))}:${pad(m % 60)}`, en: `should be ${pad(Math.floor(m / 60))}:${pad(m % 60)}` });
            await wait(0.45);
            if (!good) {
                api.sound('buzz');
                await r.wrong();
                if (h !== Math.floor(m / 60)) {
                    return api.notYet({ zh: `clock_hours(${m}) 得到 ${h}，应该是 ${Math.floor(m / 60)}。一小时 60 分钟。`,
                        en: `clock_hours(${m}) returned ${h}; it should be ${Math.floor(m / 60)}. An hour is 60 minutes.` });
                }
                if (mm === m - 60) {
                    return api.notYet({ zh: `${m} - 60 只减掉了一个小时。用 % 算除以 60 的余数。`,
                        en: `${m} - 60 only takes away one hour. Use % to get the remainder after dividing by 60.` });
                }
                return api.notYet({ zh: `clock_minutes(${m}) 得到 ${mm}，应该是 ${m % 60}。`, en: `clock_minutes(${m}) returned ${mm}; it should be ${m % 60}.` });
            }
        }
        api.sound('win');
        await r.setTime(2, 25);
        r.show('02:25', 'green');
        await r.open();
        api.solved({ zh: '时间全对。钟下面的抽屉弹开，里面有一把金钥匙。', en: 'Every time is right. The drawer under the clock opens: a golden key.' });
    },
};

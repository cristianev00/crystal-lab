/* Level 5 ★★★★  The calendar safe. Concept: % with && and || together (leap years). */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { box, canvasTexture, cylinder, mat, pixelText, pixelWidth, room, screen, sparks, textures, wait, shake } from '../three/kit.js';
import { rbox } from '../three/dressing.js';
import { bookcase, ceilingBeams, contactShadow, crates, pipe, plant, rug, sconce, sideTable, wallShelf, wallTrim } from '../three/dressing.js';
import { furniture } from '../three/furniture.js';
import { sound } from '../sound.js';

const YEARS = [2024, 2023, 1900, 2000];
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export default {
    id: 5,
    stars: 4,
    ambience: 'basement',
    zh: {
        title: "日历保险箱",
        concept: "% · && 并且 · || 或者",
        story: "保险箱只在 2 月 29 日打开。",
        note: "闰年：(4 的倍数 并且 不是 100 的倍数) 或者 400 的倍数",
        task: "闰年返回 1，不是闰年返回 0。",
        call: "年份 → year",
    },
    en: {
        title: "The calendar safe",
        concept: "% · && (and) · || (or)",
        story: "The safe only opens on 29 February.",
        note: "leap year: (multiple of 4 and not of 100) or multiple of 400",
        task: "Return 1 for a leap year, 0 otherwise.",
        call: "the year → year",
    },
    calls: ["is_leap(2024)", "is_leap(1900)", "…"],
    fn: 'is_leap',
    starter: `#include <stdio.h>

int is_leap(int year)
{
    if (year % 4 == 0) {   // TODO
        return 1;
    }
    return 0;
}

int main(void)
{
    printf("%d\\n", is_leap(2024));
    return 0;
}
`,
    answer: `#include <stdio.h>

int is_leap(int year)
{
    if ((year % 4 == 0 && year % 100 != 0) || year % 400 == 0) {
        return 1;
    }
    return 0;
}

int main(void)
{
    printf("%d\\n", is_leap(2024));
    return 0;
}
`,
    hints: [
        { zh: "“是 4 的倍数”写成 <code>year % 4 == 0</code>；“不是”用 <code>!=</code>。", en: "“Multiple of 4” is <code>year % 4 == 0</code>; “not” uses <code>!=</code>." },
        { zh: "“并且”是 <code>&&</code>，“或者”是 <code>||</code>：<code>(A && B) || C</code>。", en: "“And” is <code>&&</code>, “or” is <code>||</code>: <code>(A && B) || C</code>." },
    ],

    build(stage) {
        const group = new THREE.Group();
        group.add(room({ w: 6, d: 5, h: 3, wall: textures.brick('#5b3b52', '#2c2030'), floor: textures.planks('#3d3446'), ceiling: '#1b1620' }));
        /* set dressing */
        crates(group, { x: -2.25, z: -3.35, rotY: 0.25 });
        furniture(group, 'cardboardBoxOpen', { x: -1.4, z: -3.65, rotY: -0.2, scale: 1.8, wood: '#8a6a44' });
        furniture(group, 'cardboardBoxClosed', { x: 1.6, z: -3.7, rotY: 0.35, scale: 1.8, wood: '#8a6a44' });
        wallShelf(group, { x: 2.1, y: 1.85, w: 0.9, items: 'books' });
        ceilingBeams(group, { w: 6, count: 3, color: '#2b2f36' });
        pipe(group, [[-3, 2.72, -3.85], [-1.2, 2.72, -3.85], [1.2, 2.72, -3.85], [3, 2.72, -3.85]], { r: 0.05 });
        contactShadow(group, 0, -3.35, 2.2, 1.7);
        group.add(new THREE.HemisphereLight('#e5d8ff', '#22182a', 0.9));

        /* the safe */
        const steel = mat('#3c4a5a', { metalness: 0.75, roughness: 0.35 });
        const safe = new THREE.Group();
        safe.position.set(0, 0, -3.35);
        group.add(safe);
        /* hollow body: back, sides, top and bottom, so there is a real inside */
        safe.add(rbox(1.5, 1.6, 0.12, 0.05, steel, 0, 0.84, -0.49));
        safe.add(rbox(0.16, 1.6, 1.1, 0.05, steel, -0.67, 0.84, 0), rbox(0.16, 1.6, 1.1, 0.05, steel, 0.67, 0.84, 0));
        safe.add(rbox(1.5, 0.16, 1.1, 0.05, steel, 0, 1.56, 0), rbox(1.5, 0.16, 1.1, 0.05, steel, 0, 0.12, 0));
        const lining = mat('#1d232b', { metalness: 0.5, roughness: 0.6 });
        safe.add(box(1.17, 1.27, 0.01, lining, 0, 0.84, -0.42, false));
        safe.add(box(1.16, 0.03, 0.86, mat('#2b333d', { metalness: 0.7, roughness: 0.4 }), 0, 0.82, 0.05));
        const gold = mat('#e0b24a', { metalness: 1, roughness: 0.25 });
        for (const [gx, gy, gz] of [[-0.26, 0.25, 0.05], [-0.04, 0.25, 0.05], [0.18, 0.25, 0.05], [-0.15, 0.33, 0.05], [0.07, 0.33, 0.05]]) safe.add(rbox(0.2, 0.08, 0.1, 0.015, gold, gx, gy, gz));
        safe.add(rbox(0.42, 0.07, 0.34, 0.03, mat('#7a1a2a', { roughness: 0.9 }), 0, 0.87, 0.08));
        safe.add(rbox(1.6, 0.09, 1.2, 0.03, mat('#2a333e', { metalness: 0.7, roughness: 0.4 }), 0, 1.68, 0));
        const footMat = mat('#1d2228', { metalness: 0.6, roughness: 0.5 });
        for (const [fx, fz] of [[-0.62, -0.42], [0.62, -0.42], [-0.62, 0.42], [0.62, 0.42]]) safe.add(cylinder(0.07, 0.06, footMat, fx, 0.03, fz, 16));
        const chrome = mat('#c9ccd2', { metalness: 0.9, roughness: 0.25 });
        for (const hy of [0.4, 1.25]) {                      /* hinge barrels on the left */
            const barrel = cylinder(0.04, 0.22, chrome, -0.66, hy, 0.6, 16);
            safe.add(barrel);
        }
        const plate = rbox(0.42, 0.07, 0.015, 0.01, mat('#c9a04a', { metalness: 1, roughness: 0.35 }), 0, 0.1, 0.56);
        safe.add(plate);
        const inside = new THREE.PointLight('#ffcf6a', 0, 1.8, 2);      /* a warm lamp inside the safe */
        inside.position.set(0, 1.3, 0.15);
        safe.add(inside);
        const hinge = new THREE.Group();
        hinge.position.set(-0.62, 0, 0.58);
        safe.add(hinge);
        const doorMat = mat('#4c5d70', { metalness: 0.8, roughness: 0.3 });
        hinge.add(rbox(1.25, 1.3, 0.1, 0.04, doorMat, 0.62, 0.84, 0));
        hinge.add(rbox(1.0, 1.05, 0.03, 0.03, mat('#435366', { metalness: 0.8, roughness: 0.35 }), 0.62, 0.84, 0.055));
        {
            const rivets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 6), chrome, 28);
            const m4 = new THREE.Matrix4();
            let k = 0;
            for (let i = 0; i < 7; i++) {
                const t = i / 6;
                for (const [rx, ry] of [[0.07 + t * 1.11, 0.24], [0.07 + t * 1.11, 1.44]]) { m4.makeTranslation(rx, ry, 0.055); rivets.setMatrixAt(k++, m4); }
            }
            for (let i = 1; i < 8; i++) {
                const t = i / 8;
                for (const rx of [0.07, 1.18]) { if (k < 28) { m4.makeTranslation(rx, 0.24 + t * 1.2, 0.055); rivets.setMatrixAt(k++, m4); } }
            }
            rivets.count = k;
            hinge.add(rivets);
        }
        const dial = new THREE.Group();
        dial.position.set(0.62, 0.95, 0.06);
        dial.add(cylinder(0.2, 0.05, mat('#c9ccd2', { metalness: 0.9, roughness: 0.25 }), 0, 0, 0, 48).rotateX(Math.PI / 2));
        for (let i = 0; i < 24; i++) {
            const tick = box(0.01, i % 3 ? 0.025 : 0.045, 0.01, mat('#22262c'), 0, 0.17, 0.03, false);
            const holder = new THREE.Group();
            holder.rotation.z = i / 24 * Math.PI * 2;
            holder.add(tick);
            dial.add(holder);
        }
        hinge.add(dial);
        const handle = new THREE.Group();
        handle.position.set(0.62, 0.48, 0.08);
        handle.add(cylinder(0.05, 0.05, chrome, 0, 0, 0, 20).rotateX(Math.PI / 2));
        for (let i = 0; i < 3; i++) {
            const spoke = new THREE.Group();
            spoke.rotation.z = i * Math.PI / 3;
            spoke.add(cylinder(0.014, 0.34, chrome, 0, 0, 0, 10));
            for (const end of [-0.18, 0.18]) {
                const ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), chrome);
                ball.position.y = end;
                spoke.add(ball);
            }
            handle.add(spoke);
        }
        hinge.add(handle);
        const disp = screen(0.56, 0.13, 170, 40);
        disp.mesh.position.set(0, 1.565, 0.561);          /* in the top band, above the door */
        safe.add(disp.mesh);
        const ledMat = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#000', emissiveIntensity: 2.5 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), ledMat);
        led.position.set(0.42, 1.565, 0.57);
        safe.add(led);

        /* the reward: a glowing crystal shard */
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshStandardMaterial({ color: '#7fe3ff', emissive: '#3ab8ff', emissiveIntensity: 1.6, metalness: 0.2, roughness: 0.1 }));
        crystal.scale.y = 1.5;
        crystal.position.set(0, 0.8, 0.85);
        crystal.visible = false;
        safe.add(crystal);
        const crystalLight = new THREE.PointLight('#6fd0ff', 0, 4, 1.5);
        crystalLight.position.set(0.3, 1.2, 1.3);
        safe.add(crystalLight);

        /* the alarm on top */
        const beacon = new THREE.Group();
        beacon.position.set(0.55, 1.8, 0.2);
        beacon.add(cylinder(0.07, 0.12, new THREE.MeshStandardMaterial({ color: '#661111', emissive: '#ff2020', emissiveIntensity: 0, transparent: true, opacity: 0.9 })));
        const alarm = new THREE.SpotLight('#ff2a2a', 0, 7, 0.5, 0.5, 1.2);
        alarm.position.set(0, 0.05, 0);
        alarm.target.position.set(3, 0.3, 0);
        beacon.add(alarm, alarm.target);
        safe.add(beacon);

        /* the calendar on the wall */
        const cal = new THREE.Group();
        cal.position.set(-1.95, 1.75, -3.95);
        group.add(cal);
        const page = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), mat('#ffffff', { roughness: 0.9 }));
        page.position.z = 0.02;
        cal.add(page);
        const drawPage = (year, day) => {
            page.material.map?.dispose();
            page.material.map = canvasTexture(256, 320, (ctx) => {
                ctx.fillStyle = '#f7f2e6'; ctx.fillRect(0, 0, 256, 320);
                ctx.fillStyle = '#b8323a'; ctx.fillRect(0, 0, 256, 70);
                ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
                ctx.font = '700 34px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.fillText(`${year} · 二月`, 128, 48);
                ctx.fillStyle = '#2b2118'; ctx.font = '700 150px Georgia, serif'; ctx.fillText(String(day), 128, 225);
                ctx.font = '500 26px Georgia, serif'; ctx.fillText('FEBRUARY', 128, 282);
            });
            page.material.needsUpdate = true;
        };
        const flip = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), mat('#efe8d8', { side: THREE.DoubleSide }));
        flip.geometry.translate(0, -0.39, 0);
        flip.position.set(0, 0.39, 0.03);
        flip.visible = false;
        cal.add(flip);

        group.add(box(0.9, 0.05, 0.35, mat('#4a2f22'), 2.1, 1.1, -3.8));
        const candleLight = new THREE.PointLight('#ffb35c', 2.6, 6, 1.5);
        candleLight.position.set(2.1, 1.35, -3.6);
        group.add(candleLight);
        group.add(cylinder(0.04, 0.2, mat('#f3ead2'), 2.0, 1.23, -3.8), cylinder(0.035, 0.14, mat('#f3ead2'), 2.2, 1.2, -3.8));
        const spot = new THREE.SpotLight('#fff0d0', 12, 9, 0.55, 0.6, 1.3);
        spot.position.set(0, 2.95, -1.2);
        spot.target.position.set(0, 0.8, -3.3);
        spot.castShadow = true;
        group.add(spot, spot.target);

        const showYear = (y, color) => disp.draw((ctx, w, h) => {
            ctx.fillStyle = '#05080a'; ctx.fillRect(0, 0, w, h);
            const t = String(y);
            pixelText(ctx, t, (w - pixelWidth(t, 7)) / 2, 3, 7, color === 'red' ? '#ff5a5a' : color === 'dim' ? '#1f5a34' : '#7dff9a');
        });

        const r = {
            group,
            camera: { x: 0, y: 1.55, z: 0.7 },
            look: new THREE.Vector3(0, 1.15, -4),
            focus: { camera: { x: 0, y: 1.3, z: -0.55 }, look: { x: 0, y: 1.05, z: -3.0 } },   /* close-up on the device the code controls */
            background: '#06050a',
            frames: [(dt, t) => {
                beacon.rotation.y += dt * 6 * (alarm.intensity > 0 ? 1 : 0);
                crystal.rotation.y += dt * 1.2;
                crystal.position.y = r.crystalY + Math.sin(t * 2) * 0.04;
                candleLight.intensity = 2.4 + Math.sin(t * 13) * 0.15 + Math.sin(t * 7.3) * 0.12;
            }],
            crystalY: 1.02,
            reset() {
                r.crystalY = 1.02;
                crystal.position.z = 0.08;
                showYear('----', 'dim');
                drawPage(2024, 29);
                ledMat.emissive.set('#000');
                alarm.intensity = 0;
                beacon.children[0].material.emissiveIntensity = 0;
                hinge.rotation.y = 0;
                inside.intensity = 0;
                crystal.visible = false;
                crystalLight.intensity = 0;
                dial.rotation.z = 0;
            },
            async check(year, value, good) {
                showYear(year, good ? 'green' : 'red');
                flip.visible = true;
                flip.rotation.x = 0;
                gsap.to(flip.rotation, { x: -Math.PI * 0.95, duration: 0.45, ease: 'power2.in', onComplete: () => { flip.visible = false; } });
                drawPage(year, value ? 29 : 28);
                await gsap.to(dial.rotation, { z: dial.rotation.z + (value ? 2.4 : -1.6), duration: 0.6, ease: 'power3.out' });
                ledMat.emissive.set(good ? '#5dff8f' : '#ff2a2a');
                await wait(0.45);
                ledMat.emissive.set('#000');
            },
            async wrong() {
                /* the handle is tried, catches on the lock and springs back; the safe jolts */
                sound('clank'); sound('clank', { delay: 0.57, rate: 0.9 });
                const tries = gsap.timeline();
                for (let i = 0; i < 2; i++) {
                    tries.to(handle.rotation, { z: -0.42, duration: 0.22, ease: 'power2.out' })
                        .to(handle.rotation, { z: 0, duration: 0.35, ease: 'elastic.out(1.2, 0.35)' });
                }
                shake(safe, { amp: 0.008, times: 6, step: 0.04 });
                sparks(group, new THREE.Vector3(0.62, 0.5, -2.7), { count: 14, color: '#ffd08a', speed: 0.7, size: 0.03, gravity: -4, life: 0.5 });
                ledMat.emissive.set('#ff2a2a');
                gsap.to(alarm, { intensity: 30, duration: 0.2 });
                gsap.to(beacon.children[0].material, { emissiveIntensity: 3, duration: 0.2 });
                await wait(1.6);
                gsap.to(alarm, { intensity: 0, duration: 0.4 });
                gsap.to(beacon.children[0].material, { emissiveIntensity: 0, duration: 0.4 });
            },
            async open() {
                ledMat.emissive.set('#5dff8f');
                sound('click'); sound('click', { delay: 1.2 }); sound('creak', { delay: 1.75 });
                await gsap.to(dial.rotation, { z: dial.rotation.z + Math.PI * 4, duration: 1.2, ease: 'power2.inOut' });
                await gsap.to(handle.rotation, { z: Math.PI / 2, duration: 0.5, ease: 'back.out(1)' });
                crystal.visible = true;
                gsap.to(r, { crystalY: 1.12, duration: 2.2, ease: 'power2.out', delay: 0.6 });
                gsap.to(crystal.position, { z: 0.8, duration: 2.0, ease: 'power2.inOut', delay: 0.6 });
                gsap.to(inside, { intensity: 2.2, duration: 1 });
                gsap.to(crystalLight, { intensity: 3, duration: 1.2 });
                await gsap.to(hinge.rotation, { y: -1.5, duration: 1.4, ease: 'power3.out' });   /* 86°: clears the safe's side */
                sparks(group, new THREE.Vector3(0, 0.9, -2.9), { count: 80, color: '#9fe8ff', speed: 1.3, size: 0.05, gravity: 0.1, life: 1.8 });
                sparks(group, new THREE.Vector3(0, 0.9, -2.9), { count: 50, color: '#ffe08a', speed: 0.9, size: 0.05, gravity: 0.2, life: 1.8 });
                gsap.to(stage.look, { y: 0.85, duration: 1.6, ease: 'power2.inOut' });
                await stage.push({ x: 0.1, y: 1.35, z: -0.4 }, 1.6);
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const y of YEARS) {
            const value = api.call('is_leap', [y]);
            const good = (value !== 0) === leap(y);
            api.sound(good ? 'key' : 'tick');
            await r.check(y, value !== 0, good);
            api.line(`is_leap(${y})`, value, good, good ? { zh: value ? '闰年' : '平年', en: value ? 'leap' : 'not leap' } : { zh: `应该是 ${leap(y) ? 1 : 0}`, en: `should be ${leap(y) ? 1 : 0}` });
            if (!good) {
                api.sound('buzz');
                await r.wrong();
                if (y % 100 === 0 && y % 400 !== 0) return api.notYet({ zh: `${y} 能被 100 整除，所以不是闰年。警报响了！`, en: `${y} is divisible by 100, so it is not a leap year. The alarm goes off.` });
                if (y % 400 === 0) return api.notYet({ zh: `${y} 能被 400 整除，所以是闰年。`, en: `${y} is divisible by 400, so it is a leap year.` });
                return api.notYet({ zh: `is_leap(${y}) 得到 ${value}，应该是 ${leap(y) ? 1 : 0}。`, en: `is_leap(${y}) returned ${value}; it should be ${leap(y) ? 1 : 0}.` });
            }
        }
        api.sound('win');
        await r.open();
        api.solved({ zh: '年份全对。保险箱开了，里面是一块发光的水晶碎片。你逃出了第一层！', en: 'Every year is right. The safe opens on a glowing crystal shard. You escaped floor 1.' });
    },
};

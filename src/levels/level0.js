/* Level 0 (warm-up)  The intercom: print a word with printf. Concept: a full program, printf. */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { box, cylinder, mat, room, screen, sparks, textures, wait, redFlash, shake, staticNoise, smoke } from '../three/kit.js';
import { rbox } from '../three/dressing.js';
import { bookcase, ceilingBeams, contactShadow, crates, pipe, plant, rug, sconce, sideTable, wallShelf, wallTrim } from '../three/dressing.js';
import { door, pendant } from '../three/props.js';
import { furniture } from '../three/furniture.js';
import { sound } from '../sound.js';

export default {
    id: 0,
    stars: 0,
    label: { zh: '热身', en: 'WARM-UP', short: '0' },
    zh: {
        title: '对讲机',
        concept: '#include · main · printf',
        story: '你在门厅里。墙上有一台对讲机，外面有人在听。',
        note: '要打印的文字：HELP',
        task: '用 printf 打印 HELP，对讲机就会回答你。',
        call: 'printf 打印的文字 → 对讲机',
    },
    en: {
        title: 'The intercom',
        concept: '#include · main · printf',
        story: 'You are in the hall. There is an intercom on the wall, and someone outside is listening.',
        note: 'text to print: HELP',
        task: 'Use printf to print HELP and the intercom will answer.',
        call: 'whatever printf prints → the intercom',
    },
    calls: ['main()'],
    fn: 'main',
    starter: `#include <stdio.h>

int main(void)
{
    printf("hello\\n");   // TODO
    return 0;
}
`,
    answer: `#include <stdio.h>

int main(void)
{
    printf("HELP\\n");
    return 0;
}
`,
    hints: [
        { zh: '只改双引号里面的文字。', en: 'Only change the text inside the double quotes.' },
        { zh: '要大写：<code>HELP</code>，不是 <code>help</code>。', en: 'Capital letters: <code>HELP</code>, not <code>help</code>.' },
    ],

    build(stage) {
        const group = new THREE.Group();
        group.add(room({ w: 6, d: 5, h: 3, wall: textures.wallpaper('#c9b48f', '#bda57d'), floor: textures.planks('#6e4b33'), doorway: { x: -0.4, w: 1.05, h: 2.15 } }));
        /* set dressing */
        wallTrim(group, { w: 6, backZ: -4, panel: '#7a5a3a', rail: '#5a3a24', gap: { x: -0.4, w: 1.05 } });
        ceilingBeams(group, { w: 6, count: 3, color: '#5a3a24' });
        rug(group, { x: -0.4, z: -3.05, w: 1.5, d: 0.9, base: '#2e4a5a', border: '#d9c38a', inner: '#1f3340' });
        plant(group, { x: -2.35, z: -3.5 });
        sideTable(group, { x: 2.15, z: -3.45, vase: '#8a2e3a' });
        sconce(group, { x: -1.35, y: 1.95 });
        sconce(group, { x: 2.0, y: 1.95 });
        furniture(group, 'coatRackStanding', { x: -1.75, z: -3.6, rotY: 0.4, wood: '#4a2c1c', metal: 'brass' });
        group.add(new THREE.HemisphereLight('#fff1dc', '#3a2618', 1.4));
        const lamp = pendant({ x: -0.4, y: 3, z: -2.2, cord: 0.5, intensity: 6, color: '#7a3b2a' });
        lamp.set(true, true);
        group.add(lamp.group);

        const exit = door({ x: -0.4, color: '#5b3a52', light: '#ffe6b0', next: { wall: textures.wallpaper('#24493d', '#1f3f35'), floor: textures.planks('#7a4b2e'), light: '#ffd9a0', hint: 'books' } });
        group.add(exit.group);

        /* the intercom */
        const unit = new THREE.Group();
        unit.position.set(0.95, 1.35, -3.94);
        unit.scale.setScalar(1.5);
        group.add(unit);
        unit.add(rbox(0.42, 0.62, 0.07, 0.03, new THREE.MeshPhysicalMaterial({ color: '#e2ddd2', roughness: 0.35, clearcoat: 0.6 })));
        unit.add(rbox(0.36, 0.19, 0.02, 0.02, mat('#2a2c30', { roughness: 0.5 }), 0, 0.18, 0.033));
        {
            const holes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 10).rotateX(Math.PI / 2), mat('#26282c'), 42);
            const m4 = new THREE.Matrix4();
            let k = 0;
            for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) { m4.makeTranslation(-0.105 + c * 0.035, -0.005 - r * 0.03, 0.036); holes.setMatrixAt(k++, m4); }
            unit.add(holes);
            const brass = mat('#c9a04a', { metalness: 1, roughness: 0.35 });
            for (const [sx, sy] of [[-0.17, 0.27], [0.17, 0.27], [-0.17, -0.27], [0.17, -0.27]]) unit.add(cylinder(0.012, 0.01, brass, sx, sy, 0.036, 10).rotateX(Math.PI / 2));
        }
        const conduit = cylinder(0.018, 0.88, mat('#c8c2b6', { roughness: 0.5 }), 0.95, 0.44, -3.95, 10);
        group.add(conduit);
        const disp = screen(0.32, 0.14, 160, 70);
        disp.mesh.position.set(0, 0.18, 0.046);   /* just in front of the dark glass panel (its face is at 0.043) */
        unit.add(disp.mesh);
        const btn = rbox(0.1, 0.055, 0.03, 0.014, new THREE.MeshPhysicalMaterial({ color: '#b8443a', roughness: 0.3, clearcoat: 1, emissive: '#b8443a', emissiveIntensity: 0.15 }), 0, -0.23, 0.045);
        unit.add(btn);
        const ledMat = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#000', emissiveIntensity: 2.5 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), ledMat);
        led.position.set(0.15, 0.27, 0.04);
        unit.add(led);

        /* sound waves coming out of the speaker */
        const waves = [];
        for (let i = 0; i < 3; i++) {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.008, 8, 40), new THREE.MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0 }));
            ring.position.set(0.95, 1.27, -3.85);
            group.add(ring);
            waves.push(ring);
        }

        const show = (text, color) => disp.draw((ctx, w, h) => {
            ctx.fillStyle = color === 'red' ? '#240608' : '#04120b'; ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = color === 'red' ? '#ff6b6b' : color === 'dim' ? '#2f6b45' : '#7dff9a';
            ctx.font = '700 38px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(text.slice(0, 8), w / 2, h / 2);
        });

        const pulse = async (color, times) => {
            for (let k = 0; k < times; k++) {
                waves.forEach((ring, i) => {
                    ring.material.color.set(color);
                    gsap.fromTo(ring.scale, { x: 1, y: 1 }, { x: 3.2, y: 3.2, duration: 0.9, delay: i * 0.18, ease: 'power2.out' });
                    gsap.fromTo(ring.material, { opacity: 0.8 }, { opacity: 0, duration: 0.9, delay: i * 0.18 });
                });
                await wait(0.5);
            }
        };

        const r = {
            group,
            camera: { x: 0.2, y: 1.55, z: 0.7 },
            look: new THREE.Vector3(0.25, 1.35, -4),
            focus: { camera: { x: 0.7, y: 1.55, z: -1.9 }, look: { x: 0.95, y: 1.5, z: -3.94 } },   /* close-up on the device the code controls */
            background: '#08070d',
            frames: [lamp.sway(stage)],
            reset() {
                show('····', 'dim');
                ledMat.emissive.set('#000');
                exit.close();
            },
            async send(text, good) {
                gsap.fromTo(btn.position, { z: 0.03 }, { z: 0.04, duration: 0.25 });
                show(text || '(空)', good ? 'green' : 'red');
                await pulse(good ? '#8fe3ff' : '#ff8a8a', 1);
                await wait(0.4);
            },
            async wrong() {
                /* the intercom chokes on the wrong text: it crackles, sparks and shows static */
                sound('spark');
                ledMat.emissive.set('#ff2a2a');
                const speaker = new THREE.Vector3(0.95, 1.25, -3.82);
                sparks(group, speaker, { count: 22, color: '#c8742c', speed: 1.0, size: 0.025, gravity: -4, life: 0.6 });
                redFlash(group, speaker.clone().setZ(-3.45), { intensity: 1.2 });
                shake(unit, { amp: 0.012, times: 10 });
                await staticNoise(disp, 7);
                smoke(group, new THREE.Vector3(0.95, 1.32, -3.8));
                show('??', 'red');
                for (let i = 0; i < 3; i++) { ledMat.emissive.set('#000'); await wait(0.1); ledMat.emissive.set('#ff2a2a'); await wait(0.1); }
                await wait(0.3);
            },
            async answer() {
                ledMat.emissive.set('#5dff8f');
                show('收到!', 'green');
                await pulse('#7dff9a', 2);
                sparks(group, new THREE.Vector3(0.95, 1.62, -3.85), { count: 30, color: '#9dffc4', speed: 0.7, size: 0.05 });
                await exit.open();
                await stage.push({ x: -0.4, y: 1.45, z: -1.6 }, 1.4);
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        const printed = api.callMain();
        const text = printed.replace(/\s+$/, '');
        const good = text === 'HELP';
        api.sound(good ? 'key' : 'tick');
        await r.send(text, good);
        api.line('printf', JSON.stringify(printed).slice(1, -1) || '(空)', good);
        if (good) {
            api.sound('win');
            await r.answer();
            return api.solved({ zh: '对讲机回答：“收到！”门开了。', en: 'The intercom answers: "Got it!" The door opens.' });
        }
        api.sound('buzz');
        await r.wrong();
        if (!text) return api.notYet({ zh: '什么也没打印出来。用 printf 打印 HELP。', en: 'Nothing was printed. Use printf to print HELP.' });
        if (text.toUpperCase() === 'HELP') return api.notYet({ zh: `打印的是 ${text}，要全部大写：HELP。`, en: `You printed ${text}. It must be all capitals: HELP.` });
        return api.notYet({ zh: `对讲机听到的是 ${text}，它在等 HELP。`, en: `The intercom heard ${text}. It is waiting for HELP.` });
    },
};

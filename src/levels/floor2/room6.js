/* Floor 2 · Bonus ★★★★  The cuckoo clock, in the top room. The cuckoo is the tower's voice and sings every EVERY minutes.
   EVERY is not in the task: it is written in the clockmaker's notebook on his desk, so students explore the room to find it.
   Each PC gets its own number (3, 4 or 5), so neighbours cannot copy; teacher mode shows it in the task box.
   If nobody opens the notebook for a minute, the ghost appears beside the desk and the notebook glows: he shows the way.
   Count only those minutes and time reaches midnight: the clockmaker's loop is broken and he is free.
   Concept: a loop with an if inside, counting only some rounds. Scene: blender/rooms/room6.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { canvasTexture, sparks, wait } from '../../three/kit.js';
import { pendant } from '../../three/props.js';
import { bakedRoom, dressLamp } from './assets.js';
import { dread, flipClock, touchLamp, sign, stuckClock, towerLife } from './workshop.js';
import { beam, glow } from './light.js';
import { haunting } from './haunt.js';
import { sound } from '../../sound.js';

const MINUTES = [10, 9, 2, 30];
const teacher = /teacher/.test(location.hash);
/* this PC's cuckoo number, kept so it stays the same when the page is opened again */
const EVERY = (() => {
    const key = 'escape2b.cuckooEvery';
    try {
        const v = Number(localStorage.getItem(key));
        if ([3, 4, 5].includes(v)) return v;
        const n = 3 + Math.floor(Math.random() * 3);
        localStorage.setItem(key, String(n));
        return n;
    } catch { return 3 + Math.floor(Math.random() * 3); }
})();
const want = (m) => Math.floor(m / EVERY);
const pad = (n) => String(n).padStart(2, '0');
/* the answer for a cuckoo that sings every 3 minutes; get answer() puts in this PC's number */
const ANSWER = `#include <stdio.h>

int cuckoos(int minutes)
{
    int m, count = 0;
    for (m = 1; m <= minutes; m++)
    {
        if (m % 3 == 0)
        {
            count++;
        }
    }
    return count;
}

int main(void)
{
    printf("%d\\n", cuckoos(10));
    return 0;
}
`;

export default {
    id: 6,
    stars: 4,
    bonus: true,
    label: { zh: '附加关', en: 'BONUS', short: '★' },
    ambience: 'towerBonus',          /* its own music: fuller, for the farewell */
    zh: {
        title: '布谷鸟钟',
        concept: 'for + if · 只数一部分',
        story: '顶楼里，钟表匠的鬼魂守在布谷鸟钟旁边。布谷鸟每隔几分钟叫一次？答案就藏在这个房间里。拖动画面或按方向键，四处看看。',
        get note() { return teacher ? `本机：每 ${EVERY} 分钟叫一次（老师可见）　·　m % ${EVERY} == 0` : 'm % ? == 0　·　? = 布谷鸟每隔几分钟叫一次（在房间里找）'; },
        task: '循环里是空的。写一个 if：只在布谷鸟叫的那几分钟，count 才加 1。先在房间里找到它每隔几分钟叫一次。',
        call: '钟上走过的分钟数 → minutes',
    },
    en: {
        title: 'The cuckoo clock',
        concept: 'for + if · counting only some rounds',
        story: 'In the top room, the clockmaker’s ghost waits by the cuckoo clock. How often does the cuckoo sing? The answer is hidden in this room. Drag the view or use the arrow keys to look around.',
        get note() { return teacher ? `this PC: every ${EVERY} minutes (teacher only) · m % ${EVERY} == 0` : 'm % ? == 0 · ? = how many minutes between songs (find it in the room)'; },
        task: 'The loop is empty. Write an if: add 1 to count only in the minutes when the cuckoo sings. First find in the room how often it sings.',
        call: 'minutes passed on the clock → minutes',
    },
    calls: ['cuckoos(10)', 'cuckoos(2)', '…'],
    fn: 'cuckoos',
    starter: `#include <stdio.h>

int cuckoos(int minutes)
{
    int m, count = 0;
    for (m = 1; m <= minutes; m++)
    {
        // TODO
    }
    return count;
}

int main(void)
{
    printf("%d\\n", cuckoos(10));
    return 0;
}
`,
    get answer() { return ANSWER.replace('m % 3', `m % ${EVERY}`); },
    hints: [
        { zh: '拖动画面或按方向键，看看四周。钟表匠的书桌上有一本打开的笔记本：点它一下。', en: 'Drag the view or use the arrow keys to look around. There is an open notebook on the clockmaker’s desk: click it.' },
        { zh: '如果笔记上写着“每 4 分钟”，就写：<code>if (m % 4 == 0) { count++; }</code>（用你找到的数）', en: 'If the notebook says “every 4 minutes”, write: <code>if (m % 4 == 0) { count++; }</code> (use the number you found)' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const baked = bakedRoom('room6');
        group.add(baked.root);
        const exit = baked.exit;
        const bird = baked.nodes.cuckoo_bird;
        const flap = baked.nodes.cuckoo_door;
        const hand = baked.nodes.cuckoo_hand;
        const birdZ = bird.position.z;
        const leafPend = baked.nodes.cuckoo_pendulum;
        let busyBird = false;
        const life = towerLife(group, {});

        const minuteDisp = flipClock(0.5, 0.2);
        minuteDisp.group.position.set(-0.05, 1.75, -3.93);
        group.add(minuteDisp.group);
        const showTime = (t) => minuteDisp.show(t);
        const tally = sign(0.4, 0.18, { color: '#ffe2a0' });
        tally.group.position.set(-2.05, 1.95, -3.93);          /* beside the big clock */
        group.add(tally.group);
        const halo = glow(1.3, '#ffd890', 0);                 /* the clock's golden glow at midnight */
        halo.position.set(-1.0, 1.9, -3.55);
        halo.visible = false;
        group.add(halo);
        const shaft = beam([-1.0, 1.9, -3.7], [-0.4, 0.0, -0.4], { radius: 1.6, top: 0.5, color: '#ffd28a', opacity: 0 });
        group.add(shaft);
        const roomMats = [];
        baked.nodes.room_static.traverse((m) => { if (m.isMesh && m.material.lightMap) roomMats.push(m.material); });
        const baseLight = roomMats[0]?.lightMapIntensity ?? 6.5;
        const roomLight = { v: 0 };
        const setRoomLight = () => roomMats.forEach((m) => { m.lightMapIntensity = baseLight * (1 + 0.8 * roomLight.v); });
        /* the candle on the clockmaker's desk (blender/props.py desk()): a small flame that flickers */
        const flame = glow(0.16, '#ffb24a', 0.95);
        flame.position.set(1.87, 1.1, -3.77);
        const flameCore = glow(0.05, '#fff2c0', 1);
        flameCore.position.copy(flame.position);
        group.add(flame, flameCore);
        const candleFrame = (dt, t) => {
            const f = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 23 + 1.3) * 0.05;
            flame.scale.setScalar(0.16 * f);
            flameCore.position.y = flame.position.y + Math.sin(t * 9) * 0.004;
        };
        /* the clockmaker's notebook, open on his desk (the book in blender/props.py desk()): his note says how often the
           cuckoo sings. Click it for a close-up. If nobody has opened it after a minute, the ghost appears beside the desk,
           the candle flares and the notebook glows: he shows the way (again every 45 s until it is found). */
        const NOTE = { x: 2.37, y: 0.816, z: -3.63 };
        const pageTex = canvasTexture(1024, 752, (ctx, w, h) => {
            ctx.fillStyle = '#e9dfc4'; ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = 'rgba(120,95,60,0.18)'; ctx.fillRect(w / 2 - 6, 0, 12, h);          /* the fold */
            ctx.strokeStyle = 'rgba(80,90,130,0.25)'; ctx.lineWidth = 2;
            for (let y = 90; y < h - 30; y += 52) { ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(w - 30, y); ctx.stroke(); }
            ctx.fillStyle = '#2a1d12'; ctx.strokeStyle = '#2a1d12';
            /* left page: his sketch of the cuckoo and the clock */
            ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(90, 330); ctx.lineTo(250, 200); ctx.lineTo(410, 330); ctx.stroke();
            ctx.strokeRect(120, 330, 260, 250);
            ctx.beginPath(); ctx.arc(250, 470, 70, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(250, 470); ctx.lineTo(250, 415); ctx.moveTo(250, 470); ctx.lineTo(290, 470); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(250, 275, 34, 24, 0, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.moveTo(282, 270); ctx.lineTo(320, 262); ctx.lineTo(284, 282); ctx.fill();
            ctx.font = '600 44px "Kaiti SC", "STKaiti", "KaiTi", serif'; ctx.textAlign = 'center';
            ctx.fillText('布谷鸟 ♪', 250, 140);
            /* right page: the number */
            ctx.font = '600 52px "Kaiti SC", "STKaiti", "KaiTi", serif';
            ctx.fillText('布谷鸟', 768, 170);
            ctx.fillText('每', 650, 360);
            ctx.font = '700 190px Georgia, serif';
            ctx.fillText(String(EVERY), 768, 400);
            ctx.font = '600 52px "Kaiti SC", "STKaiti", "KaiTi", serif';
            ctx.fillText('分钟', 900, 360);
            ctx.fillText('叫一次', 768, 500);
            ctx.font = 'italic 40px Georgia, serif';
            ctx.fillText(`every ${EVERY} minutes`, 768, 590);
            ctx.font = 'italic 30px Georgia, serif';
            ctx.fillText('— J. M.', 860, 680);
        });
        const notebook = new THREE.Group();
        notebook.position.set(NOTE.x, NOTE.y, NOTE.z);
        notebook.rotation.y = 0.15;
        const page = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.9, emissive: '#ffd08a', emissiveMap: pageTex, emissiveIntensity: 0.12 }));
        page.rotation.x = -Math.PI / 2;
        notebook.add(page);
        const hitArea = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.34), new THREE.MeshBasicMaterial({ visible: false }));   /* easy to click from across the room */
        notebook.add(hitArea);
        group.add(notebook);
        const noteGlow = glow(0.5, '#ffd08a', 0);
        noteGlow.position.set(NOTE.x, NOTE.y + 0.06, NOTE.z);
        group.add(noteGlow);
        let found = false;
        let lookTime = 0;
        let nextNudge = 60;                                   /* seconds before the ghost first shows the way */
        const nudge = async () => {
            sound('creakFar', { volume: 0.3, rate: 0.9 });
            gsap.fromTo(flame.scale, { x: 0.4, y: 0.4 }, { x: 0.16, y: 0.16, duration: 2.5, ease: 'power2.out' });   /* the candle flares */
            gsap.timeline().to(noteGlow.material, { opacity: 0.9, duration: 0.8 }).to(noteGlow.material, { opacity: 0.25, duration: 1.2, repeat: 3, yoyo: true }).to(noteGlow.material, { opacity: 0, duration: 1 });
            gsap.timeline().to(page.material, { emissiveIntensity: 0.6, duration: 0.8 }).to(page.material, { emissiveIntensity: 0.12, duration: 3, delay: 3 });
            await spirit.appear();
        };
        const clueFrame = (dt) => {
            if (found) return;
            lookTime += dt;
            if (lookTime < nextNudge) return;
            nextNudge = lookTime + 45;
            nudge();
        };
        const readNotebook = async () => {
            if (!found) { found = true; sound('key', { volume: 0.4 }); }
            sound('page', { volume: 0.6 });                                               /* the page turns */
            gsap.to(noteGlow.material, { opacity: 0, duration: 0.4 });
            await stage.focus({ camera: { x: 2.3, y: 1.22, z: -3.2 }, look: { x: NOTE.x, y: NOTE.y, z: NOTE.z } }, 0.9);
            stage.release(4.5);
        };

        const bigClock = stuckClock(group, { x: 2.2, y: 2.0, z: -3.95, r: 0.3 });

        const lamp = pendant({ x: 0.2, y: 3, z: -1.6, cord: 0.55, intensity: 9, color: '#7a4a2a' });
        dressLamp(lamp, 'lantern');
        lamp.set(true, true);
        group.add(lamp.group);
        const scare = dread(group, { lamp, doorX: 0.9 });
        const spirit = haunting(group, {
            baked, wall: { x0: -1.6, x1: 0.6, z: -3.96 }, lamp,
            poltergeist: async () => {                           /* the hand runs backwards */
                sound('tockReal', { rate: 0.7, volume: 0.5 });
                await gsap.to(hand.rotation, { z: hand.rotation.z + Math.PI * 2, duration: 1.4, ease: 'power2.inOut' });
            },
        });

        const r = {
            group,
            fog: new THREE.FogExp2('#05040a', 0.055),
            camera: { x: 0.2, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(-0.4, 1.6, -3.7),
            focus: { camera: { x: -0.75, y: 1.55, z: -0.9 }, look: { x: -1.0, y: 1.5, z: -3.8 } },   /* the whole clock, eagle to pinecones */
            background: '#06060a',
            clue: { nudge, read: readNotebook },                 /* QA: lets a test run the ghost's nudge and open the notebook */
            frames: [lamp.sway(stage), exit.frame, life, scare, spirit.frame, bigClock.frame, candleFrame, clueFrame, (dt, t) => { leafPend.rotation.z = Math.sin(t * 2.6) * 0.18; }],
            pickables: [   /* things you can touch: click them */
                touchLamp(lamp),
                { object: bigClock.group, react: () => bigClock.poke() },
                ...life.pickables,
                exit.pickable,
                { object: notebook, react: readNotebook },             /* the clue: how often the cuckoo sings */
                { object: flap, react: async () => { if (busyBird) return; busyBird = true; await r.pop(0, 0); tally.show('–'); showTime('11:59'); busyBird = false; } },
            ],
            reset() {
                halo.visible = false; halo.material.opacity = 0;
                gsap.killTweensOf(shaft.material.uniforms.uOpacity); shaft.material.uniforms.uOpacity.value = 0;
                gsap.killTweensOf(roomLight); roomLight.v = 0; setRoomLight();
                bird.position.z = birdZ;
                flap.rotation.y = 0;
                hand.rotation.z = 0;
                showTime('11:59');
                tally.show('–');
                exit.close();
            },
            start() { tally.show('0'); showTime('00:00'); hand.rotation.z = 0; },
            async pop(k, minute) {
                showTime(`00:${pad(minute)}`);
                tally.show(String(k));
                sound('creak', { volume: 0.4, rate: 1.6 });
                gsap.to(flap.rotation, { y: -1.6, duration: 0.12 });
                await gsap.to(bird.position, { z: birdZ + 0.25, duration: 0.14, ease: 'back.out(3)' });
                sound('cuckoo', { volume: 0.7 });
                gsap.to(bird.rotation, { x: -0.4, duration: 0.12, yoyo: true, repeat: 3, ease: 'sine.inOut' });   /* it nods as it calls: cu-ckoo */
                await wait(0.3);
                await gsap.to(bird.position, { z: birdZ, duration: 0.12 });
                gsap.to(flap.rotation, { y: 0, duration: 0.1 });
                await wait(0.06);
            },
            async spin(minutes) {
                await gsap.to(hand.rotation, { z: -Math.PI * 2 * Math.min(minutes, 60) / 60, duration: 0.4 });
                showTime(`00:${pad(Math.min(minutes, 59))}`);
            },
            async wrong() {
                sound('buzz');
                showTime('11:59');
                await exit.rattle();
            },
            /* the ending: every clock reaches twelve, the bell strikes midnight, and he is free */
            async midnight() {
                showTime('12:00');
                bigClock.toMidnight();
                await gsap.to(hand.rotation, { z: 0, duration: 1.0 });
                /* twelve strokes: each one shakes the tower, the cuckoo calls with it, and a golden glow pulses from the clock */
                halo.visible = true;
                for (let k = 1; k <= 12; k++) {
                    sound('towerBell', { rate: 0.8, volume: 0.6 });
                    stage.shake(k === 12 ? 0.6 : 0.22);
                    gsap.fromTo(halo.material, { opacity: 0.25 + k * 0.05 }, { opacity: 0.12, duration: 0.4 });
                    gsap.fromTo(halo.scale, { x: 1.6 + k * 0.12, y: 1.6 + k * 0.12 }, { x: 1.3, y: 1.3, duration: 0.4 });
                    gsap.to(flap.rotation, { y: -1.6, duration: 0.08 });
                    gsap.to(bird.position, { z: birdZ + 0.25, duration: 0.1, ease: 'back.out(3)' });
                    await wait(0.22);
                    gsap.to(bird.position, { z: birdZ, duration: 0.1 });
                    gsap.to(flap.rotation, { y: 0, duration: 0.08 });
                    await wait(0.2);
                }
                /* the light breaks free: a golden shaft from the clock, the whole room brightens, a flash */
                gsap.to(shaft.material.uniforms.uOpacity, { value: 0.22, duration: 1.2, ease: 'power2.out' });
                gsap.to(roomLight, { v: 1, duration: 2.0, ease: 'power2.inOut', onUpdate: setRoomLight });
                if (stage.renderer) gsap.fromTo(stage.renderer, { toneMappingExposure: 2.2 }, { toneMappingExposure: 0.8, duration: 2.2, ease: 'power2.out' });
                await spirit.free({ x: -0.1, z: -2.3 });
                sparks(group, new THREE.Vector3(-1.0, 2.0, -3.6), { count: 40, color: '#ffe2a0', speed: 0.7, size: 0.045, life: 1.2 });
                await wait(0.6);
                await stage.doorShot({ x: 0.9, z: -4 }, () => exit.open());   /* wide shot of the door opening, then zoom through it */
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const minutes of MINUTES) {
            r.start();
            const value = api.call('cuckoos', [minutes]);
            const shown = Math.max(0, Math.min(value, 12));
            for (let k = 1; k <= shown; k++) await r.pop(k, Math.min(minutes, k * EVERY));
            await r.spin(minutes);
            const goal = want(minutes);
            const good = value === goal;
            api.line(`cuckoos(${minutes})`, value, good);
            if (!good) {
                await r.wrong();
                const times = Array.from({ length: goal }, (_, k) => (k + 1) * EVERY);
                const other = [2, 3, 4, 5, 6].find((j) => j !== EVERY && value === Math.floor(minutes / j) && value !== goal);
                if (other) return api.notYet({ zh: `布谷鸟不是每 ${other} 分钟叫一次。去找钟表匠的笔记本，看看到底是每几分钟。`, en: `The cuckoo does not sing every ${other} minutes. Find the clockmaker’s notebook and check how often it sings.` });
                if (value === 0) return api.notYet({ zh: '布谷鸟一次也没数到：循环里还没有 if 和 count++。', en: 'Not one song was counted: the loop has no if and no count++ yet.' });
                if (value === minutes) {
                    return api.notYet({
                        zh: `每一分钟都数了。${minutes} 分钟里布谷鸟只在${times.length ? `第 ${times.join('、')} 分钟` : '一次也没有'}叫。`,
                        en: `Every minute was counted. In ${minutes} minutes the cuckoo only sings ${times.length ? `at minute ${times.join(', ')}` : 'not at all'}.`,
                    });
                }
                return api.notYet({ zh: `${minutes} 分钟里布谷鸟应该叫 ${goal} 次，可你返回了 ${value}。`, en: `In ${minutes} minutes the cuckoo should sing ${goal} times, but you returned ${value}.` });
            }
            await wait(0.3);
        }
        api.sound('win');
        await r.midnight();
        api.solved({
            zh: '钟声敲响了十二下，11:59 终于过去了。钟表匠停下来，看了看怀表，又看了看你，笑了。他化成光，消失了。一个永远不结束的循环会把人困住——你放他自由了。第二层通关！',
            en: 'The bell strikes twelve. 11:59 is finally over. The clockmaker stops, looks at his pocket watch, then at you, and smiles. He turns into light and is gone. A loop that never ends can trap someone, and you set him free. Floor 2 is done!',
        });
    },
};

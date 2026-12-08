/* Floor 3 · Bonus ★★★★  The stage. Her concert programme lies on the music stand: one number from each room before
   (this PC's own). Copy it into main and sing it backwards, and the roof door opens.
   Concept: a loop that walks an array backwards, from n-1 down to 0. Scene: blender/rooms3/room6.py */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { sparks, wait } from '../../three/kit.js';
import { bakedRoom } from './assets.js';
import { candles, clue, jot, numberRow, paper, plate, presence } from './hall.js';
import { floorSeed, roomData } from './data.js';
import { piano, musicBox, organ, handBell, voice, sfx, winSting, sourChord, SONG } from './music.js';
import { beam, glow } from '../floor2/light.js';
import { sound } from '../../sound.js';
import { blackout, startle } from './scare.js';
import { clara3d } from './ghost.js';

const P = roomData(floorSeed()).room6;
const PROGRAMME = P.programme;                          /* one number from each room: this PC's own */
const TESTS = P.tests;
const teacher = /teacher/.test(location.hash);
const lines = (t) => String(t).split('\n').map((l) => l.trim()).filter(Boolean);
const SX = -0.625; const MZ = -3.1;
/* which rooms this PC has solved (main.js keeps the list): the programme only shows a room's number once it is solved */
const solvedRooms = () => { try { return JSON.parse(localStorage.getItem('escape3.solved')) || []; } catch { return []; } };
/* a number -> a note she can sing (1..8) */
const note = (v) => ((Math.abs(v) - 1) % 8 + 8) % 8 + 1;
const ACTS = [
    { zh: '第一幕 · 钢琴', en: 'I · the piano' },
    { zh: '第二幕 · 音乐盒', en: 'II · the music box' },
    { zh: '第三幕 · 票房', en: 'III · the ticket box' },
    { zh: '第四幕 · 管风琴', en: 'IV · the organ' },
    { zh: '第五幕 · 铃铛', en: 'V · the bells' },
];
/* the lock on her programme: a classic Chinese character riddle (字谜) with an "aha": the obvious reading is wrong and one
   step of thinking finds it. Each PC gets one; the first character in each list is the answer, the other seven are traps
   (夫 for 春雨绵绵, 龙 for 皇帝新装 …). Two hints each, shown on the card after the curtain locks (wrong guesses cost). */
const RIDDLES = [
    /* harder 字谜, still with one clear aha each: the answer is the first character of `chars`, the other seven are traps
       built from the riddle's own parts */
    { chars: '一三人夫日二大天', zh: '春雨绵绵，妻独宿。', en: 'Endless spring rain; the wife sleeps alone.',
        hints: [{ zh: '春雨绵绵：看不见太阳。把“春”里的“日”去掉，剩下什么？', en: 'Endless rain: no sun. Take 日 out of 春: what is left?' }, { zh: '剩下“三人”。妻子独自睡，丈夫不在：再把“夫”拿走。', en: 'That leaves 三 and 人. The wife sleeps alone, her husband is away: take 夫 away too.' }],
        mean: { zh: '她这一生，只为一首歌', en: 'one life, one song' } },
    { chars: '袭龙衣装帝皇新裳', zh: '皇帝新装。', en: 'The emperor’s new clothes.',
        hints: [{ zh: '古时候，皇帝被叫做“真（？）天子”。是哪种动物？', en: 'In old China the emperor was the true ___ son of heaven. Which animal?' }, { zh: '“龙”在上，“衣”在下。', en: '龙 on top, 衣 below.' }],
        mean: { zh: '她的歌声像一阵风，袭过整个音乐厅', en: 'her song sweeps through the whole hall like a gust of wind' } },
    { chars: '秋禾火林炎和种灯', zh: '一边绿，一边红；一边喜风，一边喜雨。', en: 'Green on one side, red on the other; one loves wind, one loves rain.',
        hints: [{ zh: '绿的、喜欢雨的，是田里的什么？红的、喜欢风的呢？', en: 'Green and loves rain: what grows in the fields? Red and loves wind: what is it?' }, { zh: '禾 + 火。', en: '禾 (the crop) + 火 (fire).' }],
        mean: { zh: '她的最后一场音乐会，在一个秋天的晚上', en: 'her last concert was on an autumn evening' } },
    { chars: '秦春秋禾三夫奉泰', zh: '半部春秋。', en: 'Half of “Spring and Autumn”.',
        hints: [{ zh: '别想历史书：取“春”的一半，再取“秋”的一半。', en: 'Not the history book: take half of 春 and half of 秋.' }, { zh: '“春”的上半部，加上“秋”的左边“禾”。', en: 'The top of 春, plus 禾, the left side of 秋.' }],
        mean: { zh: '“秦”和“琴”同音：她的琴，她的歌', en: '秦 sounds like 琴, qín, the instrument: her piano, her song' } },
];
const RIDDLE = RIDDLES[P.riddle];
const TILES = P.order.map((k) => RIDDLE.chars[k]);      /* this PC's order on the backdrop */
const ANSWER_CHAR = RIDDLE.chars[0];
const STARTER = `#include <stdio.h>

void sing(int song[], int n)
{
    int i;
    // TODO
}

int main(void)
{
    int programme[5] = {0, 0, 0, 0, 0};    // TODO: copy her concert programme
    sing(programme, 5);
    return 0;
}
`;
const ANSWER = `#include <stdio.h>

void sing(int song[], int n)
{
    int i;
    for (i = n - 1; i >= 0; i--)
    {
        printf("%d\\n", song[i]);
    }
}

int main(void)
{
    int programme[5] = {__ARRAY__};
    sing(programme, 5);
    return 0;
}
`;

export default {
    id: 6,
    stars: 4,
    bonus: true,
    codeVersion: 2,
    label: { zh: '附加关', en: 'BONUS', short: '★' },
    ambience: 'hall',
    zh: {
        title: '她的音乐会',
        concept: '数组 · 从最后一个往前读',
        story: '舞台上，谱架上放着她最后一场音乐会的节目单。五幕，每一幕一个数：就是你在前面五个房间里得到的数。可节目单上的数被她藏起来了，只留下一个字谜。猜出她的字，节目单就会出现；再倒着唱出来，屋顶的门就会开。',
        get note() { return teacher ? `本机节目单：{${PROGRAMME.join(', ')}}，字谜答案：${ANSWER_CHAR}（老师可见）　·　最后一个是 song[n-1]` : '节目单在谱架上（点它）：先猜字谜　·　最后一个是 song[n-1]，第一个是 song[0]'; },
        task: '先猜出节目单上的字谜，让节目单出现，把五个数抄进 main 里的 programme。再写一个循环，从 song[n-1] 读到 song[0]，每个数打印一行。',
        call: '一排数 → song，有几个 → n',
    },
    en: {
        title: 'Her concert',
        concept: 'arrays · reading from the end',
        story: 'On the stage, the music stand holds the programme of her last concert. Five acts, one number each: the numbers you got in the five rooms before. But she has hidden the numbers and left only a riddle. Guess her character and the programme appears; then sing it backwards and the roof door opens.',
        get note() { return teacher ? `this PC’s programme: {${PROGRAMME.join(', ')}}, riddle answer: ${ANSWER_CHAR} (teacher only) · the last one is song[n-1]` : 'the programme is on the music stand (click it): solve its riddle first · the last one is song[n-1], the first is song[0]'; },
        task: 'First solve the riddle on the programme so its numbers appear, and copy the five numbers into programme in main. Then write a loop that reads from song[n-1] down to song[0], one number per line.',
        call: 'a row of numbers → song, how many → n',
    },
    calls: ['sing({…the programme…}, 5)', 'sing({3,2,1}, 3)', '…'],
    fn: 'sing',
    get starter() { return STARTER; },
    get answer() { return ANSWER.replace('__ARRAY__', PROGRAMME.join(', ')); },
    hints: [
        { zh: '字谜：别急着猜。猜错一次，蜡烛灭一支；连错三次，幕布锁住 15 秒，节目单上会出现提示。然后把节目单上的五个数，按第一幕到第五幕的顺序抄进 <code>programme</code>。倒着读：从 <code>n - 1</code> 开始，每轮 <code>i--</code>，到 0 为止。', en: 'The riddle: don’t rush. Each wrong guess puts out a candle; three wrong and the curtain locks for 15 seconds, and a hint appears on the programme. Then copy the programme’s five numbers into <code>programme</code>, act I to act V. Read backwards: start at <code>n - 1</code>, do <code>i--</code> each round, stop after 0.' },
        { zh: '<code>for (i = n - 1; i &gt;= 0; i--) { printf("%d\\n", song[i]); }</code>', en: '<code>for (i = n - 1; i &gt;= 0; i--) { printf("%d\\n", song[i]); }</code>' },
    ],

    build(stage) {
        const group = new THREE.Group();
        const baked = bakedRoom('room6', { light: 12 })   /* the stage is lit by one soft spot: lift it */;
        group.add(baked.root);
        const exit = baked.exit;
        const n = baked.nodes;
        const row = numberRow(group, { x: SX, y: 2.2, z: -3.5,   /* in front of the backdrop curtains */ cell: 0.16, gap: 0.05, max: 8 });
        const flames = candles(group, n);
        const voiceFrame = presence(group, { flames, first: 4 });
        const clara = clara3d(group, { at: [SX - 0.45, 0.36, MZ - 0.1], height: 1.7 });   /* the 3D Clara, on the stage just left of her music stand */

        /* the programme on the music stand. Its numbers are hidden at first: the card shows her riddle instead. The answer
           is one of eight characters hanging on the backdrop; click the right one and the programme appears (and stays) */
        const done = solvedRooms();
        const RKEY = 'escape3.riddle';
        /* #teacher opens the riddle at once; #teacher&lock keeps it closed (and forgets any earlier solve) so the teacher can try it */
        const preview = teacher && /lock/.test(location.hash);
        const state = { level: 0, lockedUntil: 0, open: !preview && (teacher || (() => { try { return localStorage.getItem(RKEY) === String(P.riddle); } catch { return false; } })()), wrong: 0 };
        const LOCK = 15;                                     /* seconds the curtain stays locked after three wrong guesses */
        const wrap = (g, text, x, y, maxW, lineH, cjk) => {
            const parts = cjk ? [...text] : text.split(' ');
            let line = '';
            for (const p of parts) {
                const next = line + (cjk || !line ? '' : ' ') + p;
                const stick = cjk && /[，。：；、！？”’）]/.test(p);   /* Chinese punctuation never starts a line */
                if (g.measureText(next).width > maxW && line && !stick) {
                    const carry = cjk && /[“‘（]$/.test(line) ? line.slice(-1) : '';   /* nor does an opening quote end one */
                    g.fillText(carry ? line.slice(0, -1) : line, x, y); y += lineH; line = carry + p;
                } else line = next;
            }
            if (line) g.fillText(line, x, y);
            return y + lineH;
        };
        const programme = clue(group, stage, {
            note: () => (state.open ? programmeNote() : null),
            at: [SX, 1.43, MZ + 0.15], rot: [-0.28, 0, 0], w: 0.21, h: 0.29, px: 420, flames, nudgeAfter: 40,
            focus: { camera: { x: SX, y: 1.62, z: MZ + 0.62 }, look: { x: SX, y: 1.43, z: MZ + 0.15 } },
            draw(g, w, h) {
                paper(g, w, h, '#efe2c0');
                g.fillStyle = '#2a1b10'; g.textAlign = 'center'; g.textBaseline = 'middle';
                g.font = `600 ${w * 0.085}px "Kaiti SC", "STKaiti", KaiTi, serif`; g.fillText('音乐会节目单', w / 2, h * 0.09);
                g.font = `italic ${w * 0.055}px Georgia, serif`; g.fillText('Concert programme · Clara', w / 2, h * 0.145);
                g.strokeStyle = 'rgba(90,60,30,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.15, h * 0.18); g.lineTo(w * 0.85, h * 0.18); g.stroke();
                if (!state.open) {                                 /* hidden: her riddle */
                    g.fillStyle = '#a2261a'; g.font = `700 ${w * 0.068}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                    g.fillText('节目单藏起来了。猜我的字：', w / 2, h * 0.25);
                    g.font = `italic ${w * 0.05}px Georgia, serif`; g.fillText('Guess my character:', w / 2, h * 0.3);
                    const parts = RIDDLE.zh.split(RIDDLE.zh.includes('；') ? /(?<=；)/ : /(?<=，)/);   /* a long riddle breaks only at its ； */             /* the riddle: the biggest thing on the card, one phrase per line */
                    const hinted = state.level > 0;                /* with a hint the card gets busy: a smaller riddle, no footer */
                    const size = w * Math.min(0.12, 0.84 / Math.max(...parts.map((p) => p.length))) * (hinted ? 0.72 : 1);
                    g.fillStyle = '#1b120a'; g.font = `700 ${size}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                    let y = h * (hinted ? 0.39 : 0.44);
                    for (const part of parts) y = wrap(g, part, w / 2, y, w * 0.9, size * 1.25, true);
                    g.fillStyle = 'rgba(27,18,10,0.85)'; g.font = `italic 600 ${w * (hinted ? 0.048 : 0.06)}px Georgia, serif`;
                    y = wrap(g, RIDDLE.en, w / 2, y + h * (hinted ? 0.0 : 0.03), w * 0.84, h * (hinted ? 0.048 : 0.06), false);
                    if (state.level > 0) {                         /* a hint after each lock: a step of thinking, never the answer at once */
                        const hint = RIDDLE.hints[state.level - 1];
                        g.strokeStyle = 'rgba(122,59,18,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.2, y + h * 0.005); g.lineTo(w * 0.8, y + h * 0.005); g.stroke();
                        g.fillStyle = '#7a3b12'; g.font = `700 ${w * 0.058}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                        y = wrap(g, `提示：${hint.zh}`, w / 2, y + h * 0.05, w * 0.78, h * 0.058, true);   /* room for punctuation that sticks to a line */
                        g.font = `italic ${w * 0.044}px Georgia, serif`;
                        wrap(g, `Hint: ${hint.en}`, w / 2, y - h * 0.008, w * 0.86, h * 0.043, false);
                        return;
                    }
                    g.fillStyle = '#a2261a'; g.font = `700 ${w * 0.062}px "Kaiti SC", "STKaiti", KaiTi, serif`;
                    g.fillText('点幕布上的那个字', w / 2, h * 0.86);
                    g.font = `italic ${w * 0.05}px Georgia, serif`; g.fillText('click that character on the curtain', w / 2, h * 0.915);
                    return;
                }
                ACTS.forEach((act, k) => {
                    const y = h * (0.26 + k * 0.125);
                    const known = teacher || done.includes(k + 1);
                    g.textAlign = 'left'; g.fillStyle = '#2a1b10';
                    g.font = `600 ${w * 0.058}px "Kaiti SC", "STKaiti", KaiTi, serif`; g.fillText(act.zh, w * 0.1, y);
                    g.font = `italic ${w * 0.042}px Georgia, serif`; g.fillText(act.en, w * 0.1, y + h * 0.045);
                    g.textAlign = 'center'; g.fillStyle = known ? '#a2261a' : 'rgba(42,27,16,0.45)';
                    g.font = `700 ${w * 0.1}px Georgia, serif`; g.fillText(known ? String(PROGRAMME[k]) : '—', w * 0.82, y + h * 0.015);
                });
                g.fillStyle = '#2a1b10'; g.textAlign = 'center';
                g.font = `600 ${w * 0.055}px "Kaiti SC", "STKaiti", KaiTi, serif`; g.fillText('倒着唱 · sing it backwards', w / 2, h * 0.9);
            },
        });

        /* the riddle's eight characters on brass plates, where the number row hangs (the row comes back once it is solved) */
        const tiles = TILES.map((ch, k) => {
            const p = plate(0.17, 0.17, { pxW: 160, pxH: 160, glow: 0.7 });
            p.material.color.set('#000000');                    /* under the stage spot: the face shows only its own picture, so it never washes out */
            p.group.children[0].material = new THREE.MeshStandardMaterial({ color: '#3a2a14', roughness: 0.7, metalness: 0.3 });   /* a dark bronze rim, no glare */
            p.group.position.set(SX + (k - 3.5) * 0.21, 2.2, -3.5);
            p.show(ch);
            group.add(p.group);
            return { ch, p };
        });
        const programmeNote = () => { const v = PROGRAMME.map((x, k) => (teacher || done.includes(k + 1) ? x : '?')).join(', '); return { zh: `节目单：{${v}}`, en: `the programme: {${v}}` }; };
        const showRow = () => row.set(PROGRAMME.map((v, k) => (teacher || done.includes(k + 1) ? v : '?')));   /* a room's number shows once it is solved */
        const setTiles = (on) => tiles.forEach((t) => { gsap.killTweensOf(t.p.group.scale); t.p.group.visible = on; t.p.group.scale.set(1, 1, 1); t.p.light(false); t.p.show(t.ch); });
        const pick = async (t) => {
            if (state.open || !t.p.group.visible) return;
            if (performance.now() < state.lockedUntil) { sound('click', { volume: 0.2, rate: 0.6 }); return; }   /* locked: nothing happens */
            if (t.ch === ANSWER_CHAR) {
                state.open = true;
                try { localStorage.setItem(RKEY, String(P.riddle)); } catch { /* private window */ }
                t.p.light(true); t.p.show(t.ch, true);
                sound('key', { volume: 0.5 }); sfx('whisper', { volume: 0.3, delay: 0.3 });
                tiles.forEach((o) => { if (o !== t) gsap.to(o.p.group.scale, { x: 0, y: 0, duration: 0.5, delay: 0.2 }); });
                await gsap.to(t.p.group.scale, { x: 1.6, y: 1.6, duration: 0.8, ease: 'back.out(2)' });
                await wait(0.8);
                await gsap.to(t.p.group.scale, { x: 0, y: 0, duration: 0.4 });
                setTiles(false); showRow(); jot(programmeNote());
                programme.redraw();                                 /* the programme appears on the card */
                sparks(group, new THREE.Vector3(SX, 1.45, MZ + 0.15), { count: 24, color: '#ffe2a0', speed: 0.3, size: 0.03, life: 1 });
                await programme.read();
                return;
            }
            /* a wrong guess costs: a candle goes out and she whispers 不对. Three wrong and the curtain locks for a while,
               the characters change places, and the card shows a hint (clicking them all is slower than thinking) */
            state.wrong++;
            sourChord();
            flames.snuff();
            sfx('whisper', { volume: 0.35 });
            t.p.show(t.ch, true); gsap.delayedCall(0.8, () => t.p.show(t.ch));
            gsap.fromTo(t.p.group.position, { x: t.p.group.position.x - 0.015 }, { x: t.p.group.position.x, duration: 0.4, ease: 'elastic.out(1, 0.3)' });
            if (state.wrong % 3 !== 0) return;
            state.lockedUntil = performance.now() + LOCK * 1000;
            sound('creakFar', { volume: 0.4, rate: 0.6 });
            tiles.forEach((o) => { o.p.material.emissiveIntensity = 0.15; });          /* locked: the characters go dark */
            await wait(1.0);
            const xs = tiles.map((o) => o.p.group.position.x);                          /* they change places */
            for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; }
            tiles.forEach((o, k) => gsap.to(o.p.group.position, { x: xs[k], duration: 0.8, ease: 'power2.inOut' }));
            state.level = Math.min(RIDDLE.hints.length, state.level + 1);
            programme.redraw();                                                         /* the hint appears on the card */
            programme.read();                                                           /* and the camera shows it */
            await wait(LOCK - 1);
            if (state.open) return;
            tiles.forEach((o) => { o.p.material.emissiveIntensity = 0.7; });
            flames.relight();
            sound('click', { volume: 0.4 });
        };

        /* her: a column of warm light on the stage, which grows as she sings */
        const column = beam([SX, 3.0, MZ], [SX, 0.36, MZ], { radius: 0.55, top: 0.25, color: '#ffd8a0', opacity: 0 });
        const heart = glow(1.1, '#ffd08a', 0);
        heart.position.set(SX, 1.35, MZ);
        group.add(column, heart);
        const light = { v: 0 };
        const setLight = () => { column.material.uniforms.uOpacity.value = 0.3 * light.v; heart.material.opacity = 0.75 * light.v; };
        const roomMats = [];
        for (const node of ['room_static', 'room_detail']) baked.nodes[node]?.traverse((m) => { if (m.isMesh && m.material.lightMap) roomMats.push(m.material); });
        roomMats.forEach((m) => { if (/^paper/.test(m.name)) m.color.multiplyScalar(0.24); });   /* her sheet music: not a lamp */
        const base = roomMats[0]?.lightMapIntensity ?? 6.5;
        const bright = { v: 0 };
        const setBright = () => roomMats.forEach((m) => { m.lightMapIntensity = base * (1 + 0.7 * bright.v); });
        /* pages of music drifting up around her at the end */
        const pages = Array.from({ length: 8 }, (_, k) => {
            const p = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.21), new THREE.MeshStandardMaterial({ color: '#efe4c8', emissive: '#ffd08a', emissiveIntensity: 0.3, transparent: true, opacity: 0, side: THREE.DoubleSide }));
            p.position.set(SX + Math.cos(k) * 0.5, 0.6, MZ + Math.sin(k) * 0.4);
            group.add(p);
            return p;
        });

        /* finale helpers: golden music notes floating up across the stage, and her light drifting to the roof door */
        const noteTex = (() => {
            const c = document.createElement('canvas'); c.width = c.height = 128;
            const g = c.getContext('2d'); g.fillStyle = '#ffe2a0'; g.shadowColor = '#ffb84a'; g.shadowBlur = 18;
            g.font = '96px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♪', 64, 70);
            const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
        })();
        const noteTex2 = (() => {
            const c = document.createElement('canvas'); c.width = c.height = 128;
            const g = c.getContext('2d'); g.fillStyle = '#ffe9c0'; g.shadowColor = '#ffb84a'; g.shadowBlur = 18;
            g.font = '92px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♫', 64, 70);
            const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
        })();
        const finaleParts = [];                              /* the light behind the roof door: removed on reset */
        const floatNotes = (count) => {
            for (let i = 0; i < count; i++) {
                const m = new THREE.SpriteMaterial({ map: i % 2 ? noteTex : noteTex2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
                const sp = new THREE.Sprite(m); const sz = 0.12 + Math.random() * 0.1; sp.scale.set(sz, sz, 1);
                sp.position.set(SX + (Math.random() - 0.5) * 2.6, 0.5 + Math.random() * 0.6, MZ + 0.2 + (Math.random() - 0.5) * 0.9);
                group.add(sp);
                const d = 3.4 + Math.random() * 1.4, delay = i * 0.14;
                gsap.to(sp.position, { y: sp.position.y + 1.6 + Math.random() * 0.6, x: sp.position.x + (Math.random() - 0.5) * 0.5, duration: d, delay, ease: 'sine.out' });
                gsap.timeline({ delay, onComplete: () => { group.remove(sp); m.dispose(); } }).to(m, { opacity: 0.95, duration: 0.6 }).to(m, { opacity: 0, duration: 1.2, delay: d - 1.8 });
            }
        };
        const toTheDoor = (count) => {
            const from = new THREE.Vector3(SX - 0.45, 1.2, MZ - 0.1), door = new THREE.Vector3(2.3, 1.3, -3.85);
            for (let i = 0; i < count; i++) {
                const mote = glow(0.07 + Math.random() * 0.06, i % 3 ? '#ffd08a' : '#fff3d6', 0);
                const start = from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.3) * 1.0, (Math.random() - 0.5) * 0.3));
                mote.position.copy(start); group.add(mote);
                const mid = start.clone().lerp(door, 0.5).add(new THREE.Vector3(0, 0.5 + Math.random() * 0.5, 0.3));
                const o = { t: 0 }, delay = i * 0.05;
                const at = (t) => { const a = start.clone().lerp(mid, t), b = mid.clone().lerp(door, t); mote.position.copy(a.lerp(b, t)); };
                gsap.timeline({ delay, onComplete: () => { group.remove(mote); mote.material.dispose(); } })
                    .to(mote.material, { opacity: 0.9, duration: 0.4 })
                    .to(o, { t: 1, duration: 2.2 + Math.random() * 0.6, ease: 'sine.inOut', onUpdate: () => at(o.t) }, 0)
                    .to(mote.material, { opacity: 0, duration: 0.5 }, '-=0.5');
            }
        };

        const r = {
            group,
            fog: new THREE.FogExp2('#0a0605', 0.045),
            camera: { x: 0.2, y: 1.6, z: 1.0 },
            look: new THREE.Vector3(-0.4, 1.5, -3.6),
            focus: { camera: { x: -0.6, y: 1.75, z: -0.7 }, look: { x: -0.6, y: 1.7, z: -3.8 } },
            background: '#0a0605',
            envIntensity: 1.6,                              /* moving parts are not baked: light them so they read */
            exposure: 1.3,                                  /* Floor 3 is meant to be seen: brighter than the house mood */
            clara,                                               /* QA: lets a test show her */
            clue: { read: programme.read },                      /* QA */
            frames: [exit.frame, flames, voiceFrame, clara.frame, programme.frame, startle(async () => {
                const dark = blackout(flames, roomMats, { dark: 2.6 });
                sfx('whisper', { volume: 0.35, delay: 0.4 });
                PROGRAMME.slice().reverse().forEach((v, j) => voice(note(v), { volume: 0.35, delay: 0.3 + j * 0.28, dur: 0.3 }));   /* in the dark, her song, backwards, fast */
                await dark;
            }, { after: 15 }), (dt, t) => pages.forEach((p, k) => { p.rotation.y = t * 0.6 + k; })],
            pickables: [programme.pickable, ...tiles.map((t) => ({ object: t.p.group, react: () => pick(t) })), exit.pickable],
            riddle: { level: () => state.level, setLevel: (v) => { state.level = v; programme.redraw(); }, locked: () => performance.now() < state.lockedUntil, answer: ANSWER_CHAR, pick: (ch) => pick(tiles.find((t) => t.ch === ch)), open: () => state.open },   /* QA */
            reset() {
                gsap.killTweensOf(light); gsap.killTweensOf(bright);
                finaleParts.splice(0).forEach((o) => { gsap.killTweensOf(o.material); group.remove(o); o.material.dispose(); });
                light.v = 0; setLight(); bright.v = 0; setBright();
                pages.forEach((p) => { gsap.killTweensOf(p.position); gsap.killTweensOf(p.material); p.material.opacity = 0; p.position.y = 0.6; });
                setTiles(!state.open);
                if (state.open) showRow(); else row.set([]);
                exit.close();
            },
            show(arr) { setTiles(false); row.set(arr); light.v = 0; setLight(); },
            async sing(v, k, of) {
                if (k >= 0) row.light(k, true);
                if (Number.isFinite(v)) { voice(note(v), { volume: 0.9, dur: 0.5 }); piano(note(v), { volume: 0.35 }); }
                gsap.to(light, { v: Math.min(1, (k >= 0 ? 0.3 : 0) + 0.7 * (of || 0)), duration: 0.3, onUpdate: setLight });
                await wait(0.5);
            },
            async wrong() {
                gsap.to(light, { v: 0, duration: 0.6, onUpdate: setLight });
                sourChord();
                await exit.rattle();
            },
            async reveal() {
                /* The finale, about 18 s, in four beats. 1: the five acts come back, last to first (the loop the students wrote),
                   each in the instrument of the room it came from. 2: Clara sings her whole song at last, ending included (in
                   room 5 the last notes were missing), and the theatre wakes: candles flare, the hall brightens, music floats up.
                   3: she bows and thanks them. 4: she turns into light that drifts to the roof door, and the door opens. */
                const low = stage.lowQuality;
                setTiles(false); row.set(PROGRAMME); row.dim();                    /* her real programme, not the last test */
                stage.focus({ camera: { x: SX + 0.2, y: 1.72, z: MZ + 2.5 }, look: { x: SX, y: 1.55, z: MZ - 0.3 } }, 1.4);
                await wait(1.2);

                /* 1. the five acts, backwards */
                const PLAY = [
                    (v) => piano(v, { volume: 0.7 }),
                    (v) => musicBox(v, { volume: 0.85 }),
                    () => { sfx('counterClick', { volume: 0.7 }); sfx('applause', { volume: 0.3 }); },
                    (v) => organ(v, { volume: 0.6, hold: 0.5 }),
                    (v) => handBell(v, { volume: 0.75 }),
                ];
                for (let k = PROGRAMME.length - 1; k >= 0; k--) {
                    const v = note(PROGRAMME[k]);
                    row.light(k, true);
                    PLAY[k](v); voice(v, { volume: 0.8, dur: 0.6 });
                    sparks(group, row.worldOf(k), { count: low ? 10 : 26, color: '#ffe2a0', speed: 0.35, size: 0.035, gravity: 0.25, life: 1.3 });
                    flames.bow();
                    const step = (PROGRAMME.length - k) / PROGRAMME.length;
                    gsap.to(light, { v: 0.6 * step, duration: 0.5, onUpdate: setLight });
                    gsap.to(bright, { v: 0.5 * step, duration: 0.5, onUpdate: setBright });
                    await wait(0.85);
                }

                /* 2. her whole song, and the theatre wakes up */
                clara.sing(); clara.show(1.4);
                stage.release(0.3, 2.6);                                           /* pull back: the whole theatre wakes up */
                gsap.to(light, { v: 1, duration: 1.2, onUpdate: setLight });
                gsap.to(bright, { v: 1, duration: 3, onUpdate: setBright });
                flames.relight();
                flames.flames.forEach((f, j) => gsap.timeline({ delay: j * 0.05 }).to(f, { bow: 1.8, duration: 0.5 }).to(f, { bow: 1.25, duration: 2 }));   /* every candle flares */
                floatNotes(low ? 8 : 22);
                await wait(0.6);
                for (let j = 0; j < SONG.length; j++) {
                    const last = j === SONG.length - 1;
                    voice(SONG[j], { volume: 1, dur: last ? 1.6 : 0.7 });
                    piano(SONG[j], { volume: 0.4 });
                    if (last) { organ(1, { volume: 0.45, hold: 1.6 }); musicBox(8, { volume: 0.6 }); handBell(8, { volume: 0.55, delay: 0.1 }); }
                    if (j === 4) row.dim();
                    await wait(last ? 0.4 : 0.6);
                }
                pages.forEach((p, k) => {
                    gsap.to(p.material, { opacity: 0.9, duration: 0.4, delay: k * 0.08 });
                    gsap.to(p.position, { y: 2.6 + (k % 3) * 0.2, duration: 3.2, delay: k * 0.08, ease: 'power1.out' });
                    gsap.to(p.material, { opacity: 0, duration: 0.8, delay: 2.6 + k * 0.08 });
                });
                sparks(group, new THREE.Vector3(SX - 0.45, 1.4, MZ), { count: low ? 25 : 70, color: '#ffe2a0', speed: 0.6, size: 0.04, gravity: 0.4, life: 2.2 });
                stage.shake(0.2);
                await wait(1.4);

                /* 3. she bows and thanks them (close on her) */
                stage.focus({ camera: { x: SX - 0.2, y: 1.62, z: MZ + 1.9 }, look: { x: SX - 0.45, y: 1.45, z: MZ - 0.1 } }, 1.2);
                await wait(1.0);
                await clara.bow();
                sfx('clara_thanks', { volume: 1 });                                /* 谢谢你，把我的歌还给我。 */
                await wait(2.4);

                /* 4. she becomes light, the light drifts to the roof door, and the door opens onto light */
                stage.release(0, 1.4);                                             /* wide again, so the light can be followed */
                await wait(0.6);
                toTheDoor(low ? 14 : 36);
                clara.hide(2.0);
                sfx('sigh', { volume: 0.45, delay: 0.6 });
                gsap.to(light, { v: 0, duration: 2.4, ease: 'power1.in', onUpdate: setLight });
                await wait(3.6);
                /* behind the roof door: warm light instead of the dark corridor */
                const beyond = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: '#fff0d0', transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
                beyond.position.set(2.4, 1.4, -4.7); group.add(beyond); finaleParts.push(beyond);
                const halo = glow(2.6, '#ffe2a8', 0); halo.position.set(2.4, 1.4, -4.6); group.add(halo); finaleParts.push(halo);
                await stage.doorShot({ x: 2.4, z: -4 }, async () => {
                    gsap.to(beyond.material, { opacity: 1, duration: 1.4 });
                    gsap.to(halo.material, { opacity: 0.9, duration: 1.4 });
                    sparks(group, new THREE.Vector3(2.4, 1.4, -4.3), { count: low ? 15 : 40, color: '#fff3d6', speed: 0.4, size: 0.035, gravity: -0.1, life: 2 });
                    await exit.open();
                }, { toLight: true });
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const arr of TESTS) {
            r.show(arr);
            await wait(0.4);
            const out = api.capture('sing', [arr, arr.length]);
            const got = lines(out).map(Number);
            const want = arr.slice().reverse();
            for (let k = 0; k < Math.min(got.length, arr.length + 2); k++) {
                const idx = got[k] === want[k] ? arr.length - 1 - k : -1;
                await r.sing(got[k], idx, (k + 1) / arr.length);
            }
            api.printed(out);
            const good = got.length === want.length && got.every((v, k) => v === want[k]);
            api.line(`sing({${arr.join(',')}}, ${arr.length})`, got.join(' ') || '—', good);
            if (!good) {
                await r.wrong();
                if (!got.length) return api.notYet({ zh: '什么也没唱：还没有循环。从 song[n-1] 开始往前读。', en: 'Nothing was sung: there is no loop yet. Start from song[n-1] and read towards the front.' });
                if (got.length === arr.length && got.every((v, k) => v === arr[k])) return api.notYet({ zh: '这是她写的顺序——是倒着的。要从最后一个 song[n-1] 开始读。', en: 'That is the order she wrote it in: backwards. Start reading from the last one, song[n-1].' });
                return api.notYet({ zh: `应该唱 ${want.join(' ')}，可唱的是 ${got.join(' ')}。`, en: `She should sing ${want.join(' ')}, but it sang ${got.join(' ')}.` });
            }
            await wait(0.4);
        }
        /* her programme: main must hold the five numbers from the programme card, and sing them backwards */
        const want = PROGRAMME.slice().reverse();
        const mine = lines(api.callMain()).map(Number);
        const good = mine.length === want.length && mine.every((v, k) => v === want[k]);
        api.line('main(): programme', mine.join(' ') || '—', good);
        if (!good) {
            r.show(PROGRAMME);
            await r.wrong();
            const asWritten = mine.length === 5 && mine.slice().reverse();
            if (mine.every((v) => v === 0) && !r.riddle.open()) return api.notYet({ zh: 'sing() 没问题了，可 programme 还是 0。节目单上的数还藏着：先猜出谱架上节目单里的字谜，点幕布上的那个字。', en: 'sing() works now, but programme is still all 0. The programme is still hidden: solve the riddle on the card on the music stand, and click that character on the curtain.' });
            if (mine.every((v) => v === 0)) return api.notYet({ zh: 'sing() 没问题了，可 main 里的 programme 还是 0：把节目单上的五个数抄进去（点谱架上的节目单）。', en: 'sing() works now, but programme in main is still all 0: copy the five numbers from the programme card (click it on the music stand).' });
            if (asWritten && asWritten.some((v, k) => v !== PROGRAMME[k])) return api.notYet({ zh: '这不是她的节目单。再看一次谱架上的节目单：从第一幕到第五幕，一个都不能错。还没有数的那一幕，要先去那个房间解开。', en: 'That is not her programme. Read the card on the music stand again, act I to act V, every number exact. An act with no number yet: solve that room first.' });
            return api.notYet({ zh: `main 应该唱 ${want.join(' ')}，可唱的是 ${mine.join(' ') || '（什么也没有）'}。`, en: `main should sing ${want.join(' ')}, but it sang ${mine.join(' ') || '(nothing)'}.` });
        }
        winSting();
        await r.reveal();
        api.solved({
            zh: `歌声又响起来了，整个音乐厅都亮了。她藏起来的字是「${ANSWER_CHAR}」——${RIDDLE.mean.zh}。她向你鞠躬，笑着消失了。五个房间，五个数：一排数字，就能装下一整场音乐会。屋顶的门开了。第三层通关！`,
            en: `The song plays again and the whole music room lights up. The character she hid was ${ANSWER_CHAR}: ${RIDDLE.mean.en}. She bows to you, smiles, and is gone. Five rooms, five numbers: a row of numbers can hold a whole concert. The door to the roof opens. Floor 3 is done!`,
        });
    },
};

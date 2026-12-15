/* act4.js - the classroom, the back row, the offer, midnight; then the table in the snow. */
import * as THREE from 'three';
import * as A from './audio.js';
import { myName, next } from './flow.js';
import { $, ask, card, choose, clara, dad, dark, fade, fake, haunt, K, line, lunge, maid, mix, page, pos, real, S, say, scene, servant, sets, shard, solved, stage, tween, view, wait } from './stage.js';

const IT = '守时人', SEATX = 1.12, F = (n) => `700 ${n}px ui-monospace,Menlo,Consolas,monospace`;
/* it sits at the middle table, in the aisle in front of you; row 7 is the last one */
const sit = (row) => { const s = sets.classroom; K.group.visible = true; K.group.position.set(SEATX, -0.92, s.zi(row)); K.group.rotation.y = Math.atan2(pos.x - SEATX, pos.z - s.zi(row)); S.row = row; };
function roomStage() {
    const s = sets.classroom; stage(s); s.reset(); dark(1); pos.set(0.1, 1.72, 3.55); S.pitch = -0.1; S.maxYaw = 1.2; S.ambient = 0.35; S.tickOn = true; S.tickLow = true; S.tickV = 0.05; A.ambience('amb-cave', 0.18); A.dread(0.15); scene.fog.density = 0.02; s.power(0.35); S.breath = false;
}
const flicker = async (to, n = 3) => { const s = sets.classroom; for (let i = 0; i < n; i++) { s.power(0.05); A.buzz(0.35); await wait(0.05 + Math.random() * 0.06); s.power(0.5); await wait(0.04 + Math.random() * 0.08); } s.power(to); };
export async function classroom() {
    roomStage(); page.action(true, true); const s = sets.classroom; pos.set(0, 1.6, 0.9); S.yaw = Math.PI; S.pitch = 0.1; S.tickOn = false; await fade(0, 2.4); await wait(0.8); await line('', '这里是……你的教室。', 'This is… your classroom.', 3.2); await wait(1); await line('', '故事还没有完。', 'It is not over.', 2.4);
    /* a noise behind you. Nothing. And then the board has one more line */
    A.knock(0, 0.4); await wait(0.5); await tween(1, (k) => { S.yaw = Math.PI * (1 - k); S.pitch = 0.1 - 0.16 * k; }); s.chalk(myName() === '你' ? '你' : `你，${myName()}`); await wait(1.2); s.passer.position.z = 3.2; tween(4.2, (k) => { s.passer.position.z = 3.2 - 12 * k; }).catch(() => {}); await wait(2.6); await tween(0.9, (k) => { S.yaw = Math.PI * k; S.pitch = -0.06 + 0.1 * k; }); A.sample('whisper', { v: 0.6 }); await tween(1.6, (k) => { S.zoom = 1 + 0.7 * k; }); await wait(1.8); S.zoom = 1;
    await flicker(0.35); await fade(1, 0.3); roomStage(); pos.y = 2.2; S.pitch = -0.23; sit(7); S.tickOn = true; await fade(0, 1); await wait(1.2); await line('', '最后一排有人。', 'Somebody is in the last row.', 2.8); return desks();
}
/* five numbers you already have: the results of the five rooms */
const WHAT = [['抽屉里的钥匙是几号？', 'What number was on the key in the drawer?'], ['画里一共有几个人？', 'How many people were in the drawings?'], ['真的菲利克斯吹了几个音？', 'How many notes did the real Felix whistle?'], ['出口是哪个号码？', 'Which number was the way out?'], ['末班车上有几个乘客？', 'How many passengers were on the last train?']];
async function desks() {
    const s = sets.classroom, d = page.data, got = []; S.maxYaw = 0.6; const screen = () => s.screen([{ t: 'key', y: 62, f: F(44), c: '#445' }, { t: [0, 1, 2, 3, 4].map((i) => got[i] ?? '_').join(' '), y: 170, f: F(78) }]); screen(); for (const p of s.pcs) p.tag.visible = !p.on; let miss = 0;
    while (got.length < 5) {
        const i = got.length, want = d.results[i]; ask(`第 ${i + 1} 间：${WHAT[i][0]}${miss > 1 ? `（${want}）` : ''}`, `Room ${i + 1}: ${WHAT[i][1]} Click the computer with that number.`);
        const id = await choose(s.pcs.filter((p) => !p.on).flatMap((p) => [{ id: p, hit: p.hit }, { id: p, hit: p.tag }])); const p = id, yaw = p.yaw, to = Math.atan2(pos.x - p.x, pos.z - p.z); A.scrape(0.5, 0, 0.2); await tween(0.7, (k) => { p.o.rotation.y = mix(yaw, to, k); });
        if (p.v === want) { p.on = true; got.push(d.digits[i]); p.tag.visible = false; p.show(String(d.digits[i])); A.sample('bell-ting', { v: 0.35 }); screen(); miss = 0; await wait(0.4); } else { miss++; p.blank(); S.tickOn = false; A.hush(0.1, 0.02); await wait(0.9); p.off(); A.hush(1); S.tickOn = true; await flicker(0.35, 2); tween(0.5, (k) => { p.o.rotation.y = mix(to, yaw, k); }).catch(() => {}); }
    }
    ask(); for (const p of s.pcs) p.on = false; page.store.set('desks', true); await wait(0.6); await line('', '五个数字。这是它的钥匙。', 'Five digits. This is its key.', 2.8); await line('', '在座位表里找到它。', 'Find it in the list of seats.', 2.4); return next('code6');
}
function wakeAll() { const s = sets.classroom, d = page.data; for (const p of s.pcs) p.tag.visible = false; d.results.forEach((v, i) => { const p = s.pcs.find((q) => q.v === v); p.show(String(d.digits[i])); p.o.rotation.y = Math.atan2(pos.x - p.x, pos.z - p.z); }); s.screen([{ t: 'key', y: 62, f: F(44), c: '#445' }, { t: d.digits.join(' '), y: 170, f: F(82) }]); }
const HINT = [['它在看着你写。', 'It is watching you write.'], ['别抬头。', 'Don’t look up.'], ['它换座位了。', 'It has changed seats.'], [null, 'It knows your name.']];
export async function code6(again = false) {
    if (again || S.set !== sets.classroom) { if (!page.store.get('desks', false) && !page.progress.isSolved(6)) return next('classroom'); roomStage(); sit(7); pos.y = 2.2; S.pitch = -0.23; fade(0, 1); } wakeAll();
    const done = solved(6); haunt.free(); let t = 0, k = 0, row = 7, still = 0, text = page.editor.value, mirror = false; S.maxYaw = 0.9; const y0 = pos.y; tween(1.2, (q) => { pos.y = mix(y0, 1.72, q); S.pitch = mix(-0.23, -0.13, q); sit(row); }).catch(() => {});
    while (!done.ok) {
        await wait(0.1); t += 0.1; if (page.running || page.solvedNow || haunt.on) continue; const now = page.editor.value; still = now === text ? still + 0.1 : 0; text = now;
        /* it comes nearer only when you stop typing */
        if (t > 16 + (7 - row) * 20 && row > 2 && still > 0.8) { row--; await flicker(0.02, 4); await wait(0.5); sit(row); await flicker(0.35, 1); S.tickV = 0.05 + (7 - row) * 0.05; if (k < HINT.length) { const h = HINT[k++]; line('', h[0] ?? `它知道你叫${myName()}。`, h[1], 3).catch(() => {}); } }
        if (t > 46 && still > 1.5 && !mirror) { mirror = true; await haunt.reflect(K.faceImage()); still = 0; }
    }
    page.action(true); await wait(0.7); return next('backRow');
}
export async function play6(result, ctx) {
    const s = sets.classroom, d = page.data; S.tickOn = false; for (let i = 0; i < result.steps.length; i++) { A.tick(0.6, 0, true); ctx.reveal(i); await wait(0.35); }
    if (result.ok) { for (let i = 0; i <= d.seat; i++) { s.screen([{ t: `seats[${i}]`, y: 90, f: F(58), c: '#445' }, { t: String(d.seats[i]), y: 190, f: F(84), c: i === d.seat ? '#b3201c' : '#111' }]); A.tick(0.7, 0, true); await wait(0.32); } await flicker(0.35, 2); tween(2, (k) => { S.zoom = 1 + 0.8 * k; S.yaw = -0.12 * k; }).catch(() => {}); K.want.tilt = 0.6; await wait(1.5); S.zoom = 1; S.yaw = 0; K.want.tilt = 0; } else await wait(0.3); S.tickOn = true;
}
/* ---------------- big scare 3 */
export async function backRow() {
    const s = sets.classroom; if (S.set !== s) { roomStage(); sit(5); dark(0); } wakeAll(); page.action(true, true); S.dy = S.dp = 0; pos.set(0.1, 1.72, 3.55); S.pitch = -0.12; S.maxYaw = 0.5; S.tickOn = false; s.red.color.set('#400'); A.knock(0.6, 0.5); await wait(0.7);
    for (let r = 0; r < 5; r++) { s.power(0, 4 - r); A.knock(0, 0.35); await wait(0.42); } S.ambient = 0.1; S.lanternTo = 0; S.glowTo = 0.7; S.heart = 0.4; await wait(1.4);
    for (const r of [4, 2, 1, 0]) { sit(r); if (r < 2) K.want.tilt = 0.4; for (let i = 0; i < 2; i++) { s.power(0.5); A.buzz(0.5); await wait(0.07); s.power(0); await wait(0.08); } s.power(0.45); await wait(0.5); s.power(0); S.heart = Math.min(0.9, S.heart + 0.12); await wait(0.9); }
    /* the last time, the chair is empty */
    K.group.visible = false; await wait(0.7); s.power(0.5); A.buzz(0.6); await wait(1.6); say('', '椅子是空的。', 'The chair is empty.'); await wait(2); say(); S.heart = 0; A.hush(0.05, 0.1); await tween(1.4, (k) => { S.zoom = 1 + 1.6 * k; S.yaw = 0.3 * k; S.pitch = -0.12 - 0.31 * k; }); const img = K.faceImage(); s.screen(null, { off: true }); A.tick(1, 0, true); await wait(1.2);
    /* your own screen is off now, and it shows what is behind you */
    for (let i = 1; i <= 10; i++) { s.screen(null, { off: true, face: i * 0.075, img }); await wait(0.2); } await wait(0.9); s.power(0); S.zoom = 1; S.pitch = 0; A.riser(0.5, 0.35); await tween(0.5, (k) => { S.yaw = 0.3 + (Math.PI - 0.3) * k; }); await lunge(); await wait(1.6); return offer();
}
/* ---------------- the offer */
async function offer() {
    const s = sets.classroom; for (;;) {
        roomStage(); s.time('23:59'); s.screen([{ t: '23:59', y: 150, f: F(120) }]); s.power(0.12); S.ambient = 0.14; S.glowTo = 1; S.tickV = 0.12; S.maxYaw = 0.7; K.group.visible = true; K.group.position.set(0.62, -0.3, 1.25); K.group.rotation.y = -0.2; Object.assign(K.want, { bend: 0.55, reach: 0.1, tilt: 0.12 }); K.snap(); await fade(0, 1.6); await wait(0.8);
        await line(IT, '你每次都跑到结尾。我一次都没有到过。', 'You always run to the ending. I have never reached one.', 4); await line(IT, '把碎片给我，这一分钟就永远是你的。', 'Give me the shard, and this minute is yours for ever.', 3.8); K.want.reach = 0.8; say(IT, '没有考试。没有明天。', 'No exams. No tomorrow.'); await wait(1.4);
        const id = await choose([{ id: 'give', zh: '给它', en: 'Give it the shard' }, { id: 'no', zh: '不', en: 'No' }]); say(); if (id === 'no') return next('midnight');
        /* for ever */
        S.glowTo = 0; shard.visible = false; await wait(0.6); dark(1); A.hush(0, 0.02); await wait(0.2); K.group.visible = false; s.mates.show(true); /* they are loaded while it is black */ await wait(1.2); s.power(1); S.ambient = 0.5; S.tickOn = false; S.pitch = -0.08; dark(0); A.hush(1); A.dread(0); await wait(2.6); await line('', '大家都在。', 'Everyone is here.', 2.4); await wait(1); await line('', '没有人动。', 'Nobody moves.', 2.6); await tween(3.4, (k) => { S.zoom = 1 + 0.5 * k; S.yaw = -0.1 * k; });
        /* the light goes for a moment, and every one of them is looking at you */
        A.buzz(0.6); for (const v of [0.4, 0.9, 0]) { s.power(v); S.ambient = 0.1 + 0.4 * v; await wait(0.08); } S.ambient = 0; await wait(0.75); s.mates.turn(1); A.tick(1, 0, true); s.power(1); S.ambient = 0.5; A.sting(0.5); await wait(1.5); await tween(3, (k) => { S.zoom = 1.5 + 0.9 * k; S.yaw = -0.1 - 0.12 * k; }); await line('', '永远是 23:59。', 'It is 23:59 for ever.', 2.8); dark(1); s.mates.show(false); shard.visible = true; await wait(0.9);
    }
}
/* ---------------- 00:00 */
export async function midnight() {
    const s = sets.classroom; if (S.set !== s || !K.group.visible) { roomStage(); K.group.visible = true; K.group.position.set(0.62, -0.3, 1.25); K.group.rotation.y = -0.2; dark(0); } page.action(true, true); s.screen([{ t: '23:59', y: 150, f: F(120) }]); S.ambient = 0.2; S.glowTo = 1; Object.assign(K.want, { bend: 0, reach: 0, tilt: 0, spread: 0 }); s.power(0.15);
    await tween(1.4, (k) => { S.yaw = -0.14 * k; S.pitch = -0.1 - 0.3 * k; S.zoom = 1 + 0.45 * k; }); ask('老钟上有一个洞，和碎片一样的形状。点它。', 'The old clock has a hole the shape of your shard. Click the clock.'); await choose([{ id: 'c', hit: s.clockHit, zh: '放进去', en: 'Put it in' }]); ask();
    const p0 = shard.position.clone(); A.riser(1.1, 0.12); await tween(1.1, (k) => { shard.position.lerpVectors(p0, new THREE.Vector3(0.03, -0.02, -0.62), k); shard.scale.setScalar(1 - 0.5 * k); }); shard.visible = false; shard.position.copy(p0); shard.scale.setScalar(1); s.time('00:00'); A.sample('bell-ting', { v: 0.6 }); S.glowTo = 0; S.tickOn = false; await wait(0.9);
    await tween(1.3, (k) => { S.yaw = -0.14 + 0.06 * k; S.pitch = -0.4 + 0.36 * k; S.zoom = 1.45 - 0.45 * k; }); s.project('00:00', '#8a1d16'); s.screen([{ t: '00:00', y: 150, f: F(120), c: '#8a1d16' }]); A.sample('towerBell', { v: 1 }); await wait(2.2); s.screen([{ t: '*p = 0;', y: 100, f: F(64) }, { t: 'p = NULL;', y: 205, f: F(64) }]);
    /* it looks at its own hands */
    K.want.reach = 0.5; K.want.bend = 0.5; A.sample('towerBell', { v: 0.9 }); await wait(2.6); A.sample('towerBell', { v: 0.8 }); K.dust(0); tween(13, (k) => { K.dust(k); s.power(0.15 + 0.35 * k); S.ambient = 0.2 + 0.2 * k; }).catch(() => {}); await wait(2.4); await line(IT, '……原来后面是这样的。', '…So this is what comes after.', 4.4); await wait(1.2); A.song(0.8, 0.45); K.want.reach = 0; K.want.bend = 0; await wait(6.4); K.group.visible = false; K.dust(0); await wait(1.2); $('black').style.background = '#fff4dc'; await fade(1, 2.6); $('black').style.background = '#000'; return next('ending');
}
/* ---------------- home */
export async function ending() {
    const s = sets.feast; stage(s); dark(1); page.action(true, true); S.tickOn = true; S.tickLow = false; S.tickV = 0.05; S.ambient = 0.85; scene.fog.density = 0.022; scene.fog.color.set('#070c14'); scene.background.set('#070c14'); A.ambience('amb-courtyard', 0.3); A.dread(0); for (const l of s.lamps) l.on = 1; S.breath = false; S.maxYaw = 0.5;
    /* the family is made of light. Felix comes home as a living boy, and then he is like them */
    shard.visible = false; for (const [w, deg] of [[servant, 282], [dad, 239], [real, 199], [clara, 121], [maid, 78]]) { const q = s.seat(deg), g = w.group; g.visible = true; g.position.set(s.at.x + q.x, w === real ? 0.12 : 0, s.at.z + q.z); g.rotation.y = Math.atan2(-q.x, -q.z) * 0.75; if (w !== real) w.glow(1); } fake.group.visible = false;
    const m = A.music('music-finale', 0.4), c = document.createElement('div'); c.id = 'credits'; view.append(c); try {
        pos.set(-1.5, 1.95, 3.4); S.yaw = -0.3; S.pitch = -0.16; fade(0, 3.4).catch(() => {}); const move = tween(30, (k) => { pos.set(mix(-1.5, 0.25, k), mix(1.95, 1.62, k), mix(3.4, 2.2, k)); S.yaw = mix(-0.3, 0.07, k); S.pitch = mix(-0.16, -0.14, k); }); await wait(3.6);
        for (const [zh, en] of [['十二点过了。六十年来，第一次。', 'Midnight has passed, for the first time in sixty years.'], ['菲利克斯到家了。', 'Felix is home.'], ['地址会带你去很多地方。最好的那一个，是家。', 'An address can take you to many places. The best one is home.'], ['谢谢你，陪我们走完这一分钟。', 'Thank you for staying with us through this minute.']]) { if (zh.startsWith('菲利克斯')) tween(5.5, (k) => real.ghost(k)).catch(() => {}); await line('', zh, en, 5); await wait(0.9); } await move; await wait(0.4); say('', `这把椅子是你的，${myName() === '你' ? '朋友' : myName()}。`, 'This chair is yours.'); await wait(4.4); say();
        c.innerHTML = '<p><b>最后一分钟</b>The Last Minute</p><p>六层 · 一座房子 · 一个家<br>Six floors, one house, one family</p><p><small>Music: Google Magenta RealTime 2 (CC-BY 4.0)<br>Voices &amp; sounds: ElevenLabs</small></p>'; c.classList.add('on'); await wait(8); await fade(1, 3);
    } finally { m.stop(2); c.remove(); } return next('after');
}
/* ---------------- and one chair */
export async function after() {
    roomStage(); shard.visible = false; const s = sets.classroom; page.action(true, true); page.store.set('finished', true); A.ambience(null); A.hush(0); S.tickOn = false; s.chair.visible = true; s.chair.rotation.y = Math.PI; s.power(0); s.day(true); s.time('08:00'); s.project('08:00', '#8a9294'); s.screen(null, { off: true }); S.ambient = 0.6; scene.fog.density = 0.004; pos.set(0.9, 1.5, 2.4); S.pitch = -0.1; S.yaw = -0.05; for (const p of s.pcs) p.tag.visible = false; S.maxYaw = 0.2;
    await fade(0, 2.6); await wait(2.4); await tween(4, (k) => { S.zoom = 1 + 1.5 * k; S.yaw = -0.05 - 0.04 * k; }); await wait(1.2); A.hush(1); A.scrape(1.8, 0, 0.2); await tween(3.2, (k) => { s.chair.rotation.y = Math.PI * (1 - k); }); await wait(0.9); dark(1); await wait(0.5); A.tick(1, 0); await wait(2.6);
    card(`<h1>通关</h1><p class="en">FLOOR 6 COMPLETE · this time it is true</p><p class="stars">★ ${page.stars} / ${page.allStars}</p><p>回头看看最后一排。<br><span class="en">Now look at the back row.</span></p><div class="row"><button data-room="1">回到房间<span class="en">Back to the rooms</span></button><button data-go="door">再看一次故事<span class="en">See the story again</span></button></div>`);
}

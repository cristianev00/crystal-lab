/* act2.js - the middle of the story: two Felixes, the smile, the swapped doors, and the hunt (corridor, ticket hall, snow). */
import * as THREE from 'three';
import * as A from './audio.js';
import { next } from './flow.js';
import { ask, BOY, cam, caught, choice, choose, dark, fade, faceTo, FAKE, fake, giveLantern, haunt, hear, K, line, lunge, mix, page, pos, REAL, real, S, say, scene, setChoice, sets, soft, solved, speed, stage, tmp, tween, typing, view, wait, written, $ } from './stage.js';

/* ================= part 1: two Felixes */
export async function partOne() {
    stage(sets.shop); dark(1); S.lanternTo = 1; S.ambient = 0.2; fake.group.visible = true; fake.group.position.set(0.95, 0, -1.35); faceTo(fake.group, 0, 0.9); giveLantern(fake); S.glowTo = 0.5; A.dread(0.2);
    real.cool = 0.75; await fade(0, 2); await wait(0.8);
    await line(FAKE, '到了。这里就是最后一扇门。', 'Here we are. This is the last door.', 3);
    await line(FAKE, '最后一口钟就在这扇门后面。你的碎片亮了——它在给我们带路。', 'The last clock is behind this door. Your shard is glowing. It is showing us the way.', 4.4);
    await wait(0.8); for (let i = 0; i < 3; i++) { A.knock(0, 0.5); await wait(0.42); } await wait(0.9);
    /* he is behind the glass */
    real.group.visible = true; real.group.position.set(0, 0, -4.35); real.group.rotation.y = 0; await tween(1.6, (k) => { real.group.position.z = mix(-4.35, -3.5, k); real.dim = k; });
    await line(REAL, '别听他的。', 'Don’t listen to him.', 2.2); await line(REAL, '那不是我。', 'That isn’t me.', 2.4); await wait(0.5);
    await line(FAKE, '……别怕。门后面那个，一路都在学我说话。', '…Don’t be afraid. The one behind the door has been copying me all the way here.', 4);
    await line(REAL, '让我们都吹妈妈的歌。它从来没听过结尾。', 'Make us both whistle Mother’s song. It has never heard the ending.', 4);
    await pickFelix();
}
const hits = () => ({ fake: fake.group, real: sets.shop.hit });
async function whistleOf(id) { const tv = S.tickV; S.tickV = 0.03; await wait(0.4); await wait(A.whistle({ notes: id === 'fake' ? 7 : 8, p: id === 'fake' ? 0.45 : 0, far: id === 'real' })); await wait(id === 'fake' ? 1.6 : 0.6); S.tickV = tv; }
async function pickFelix() {
    const heard = new Set(), h = hits();
    while (heard.size < 2) {
        ask('点他们，听他们吹口哨。数一数有几个音。', 'Click each of them to hear him whistle. Count the notes.');
        const id = await choose([{ id: 'fake', hit: h.fake, zh: heard.has('fake') ? '' : '听身边的', en: 'the one beside you' }, { id: 'real', hit: h.real, zh: heard.has('real') ? '' : '听门后的', en: 'the one behind the door' }]); ask();
        await whistleOf(id); heard.add(id);
    }
    await line(REAL, '你数过了。现在让这台机器也数一遍。', 'You have counted. Now let the machine count too.', 3.2);
    return next('code3');
}
/* he does not want you to finish the code */
const DOUBTS = [['别数了。我就在你身边。', 'Stop counting. I am right beside you.'], ['他在骗你。真的。', 'He is lying to you. Really.'], ['你写得很慢。没关系，我可以等。', 'You type slowly. It’s all right. I can wait.'], ['你确定要运行它吗？', 'Are you sure you want to run it?']];
export async function codeThree(restage = false) {
    if (restage) { shopAgain(); fade(0, 1); }
    const done = solved(3), h = hits(); let t = 0, k = 0; S.maxYaw = 0.9; haunt.free(); H6.pointer = false; let rewritten = false;
    while (!done.ok) {
        /* click one of them to hear the whistle again */
        if (!choice) { setChoice({ run: S.run, options: [{ id: 'fake', hit: h.fake }, { id: 'real', hit: h.real }], left: Infinity, no() {}, ok(id) { whistleOf(id).catch(() => {}); } }); }
        await wait(0.1); t += 0.1; if (page.running || haunt.on || page.solvedNow) continue;
        if (t > 13 && !rewritten && $('sub').innerHTML === '') { rewritten = true; await cheat(); }
        if (H6.want === 'pointer') { H6.want = null; await stealPointer(); }
        if (t > 22 + k * 30 && k < DOUBTS.length && !page.running && !A.whistling()) { line(FAKE, ...DOUBTS[k++], 3.6).catch(() => {}); }
    }
    setChoice(null); page.action(true); await wait(0.7); return next('decide');
}
/* what the Keeper does to the page, once each time you enter the room */
export const H6 = { pointer: false, fight: false, want: null };
/* pressing (or reaching for) RUN with changed code the first time: it has other plans. true = not now */
export function haunted() {
    if (haunt.on || H6.want) return true; if (page.solvedNow || !page.edited || page.running || !page.level || typing() === false) return false;
    if (S.set === sets.shop && !H6.pointer) { H6.pointer = true; H6.want = 'pointer'; return true; }
    if (S.set === sets.lobby && !H6.fight) { H6.fight = true; H6.want = 'fight'; return true; }
    return false;
}
$('run').addEventListener('pointerenter', () => { if (S.set === sets.shop) haunted(); });
/* the false Felix changes his own seven into an eight */
async function cheat() {
    say(); fake.pose.stare = 0.35;
    await haunt.rewrite(/^(\s*int\s+beside\s*=\s*)7/, '8;    /* 我也吹了 8 个音 */', async () => {
        await wait(0.7); await line(FAKE, '你看。我也是 8。', 'You see? I have 8 too.', 2.6); for (let i = 0; i < 3; i++) { A.knock(0, 0.85); S.shake = 0.02; await wait(0.2); } S.shake = 0; say(REAL, '它在改你的代码！别信它！', 'It is changing your code! Don’t trust it!'); await wait(1.3);
    });
    fake.pose.stare = 0; await wait(1.5); say();
}
async function stealPointer() {
    say(); await haunt.pointer(() => { const r = view.getBoundingClientRect(); fake.group.getWorldPosition(tmp); tmp.y += 1.18; tmp.project(cam); return { x: r.left + ((tmp.x + 1) / 2) * r.width, y: r.top + ((1 - tmp.y) / 2) * r.height }; }, async () => {
        S.tickOn = false; A.hush(0.1, 0.05); say(FAKE, '别运行它。', 'Don’t run it.'); await tween(1.4, (k) => { fake.pose.stare = 0.5 * k; fake.smile.value = 0.22 * k; }); await wait(0.9); A.hush(1, 0.2); S.tickOn = true; fake.smile.value = 0; fake.pose.stare = 0; A.knock(0, 0.8);
    }); say(REAL, '快！再按一次！', 'Quick! Press it again!'); await wait(1.8); say();
}
/* it wants to come in, through the keyboard */
async function keyboardFight() {
    const was = S.politely; S.politely = false; say();
    if (await haunt.fight([...'让我进来'], ['它抢走了你的键盘！快按键，什么键都行！', 'It has taken your keyboard! Hit the keys, any keys!'])) {
        A.doorSlam(0.8); S.rattle = 1; S.shake = 0.03; await wait(0.2); S.shake = 0; say(BOY, '你把它推出去了！代码还在。快写！', 'You pushed it out! Your code is safe. Keep going!');
    } else {
        page.action(true, true); dark(1); A.hush(0); await wait(0.9); await lunge(); await wait(0.8); lobbyStage(); S.politely = false; page.action(false, true); A.hush(1); page.editor.focus(); await fade(0, 1.2); say(BOY, '它进来过了……你的代码还在。快写！', 'It was in here… Your code is safe. Keep going!');
    }
    await wait(2.8); say(); S.politely = was; S.knockAt = 6;
}
export async function decide() {
    for (;;) {
        ask('谁是真的菲利克斯？', 'Which one is the real Felix?'); const id = await choose([{ id: 'fake', zh: '身边的菲利克斯', en: 'the one beside you' }, { id: 'real', zh: '门后的菲利克斯', en: 'the one behind the door' }]); ask();
        if (id === 'real') return reveal(); await wrongFelix();
    }
}
const shopAgain = () => { stage(sets.shop); dark(1); S.lanternTo = 1; S.ambient = 0.2; S.glowTo = 0.5; fake.group.visible = real.group.visible = true; fake.group.position.set(0.95, 0, -1.35); faceTo(fake.group, 0, 0.9); giveLantern(fake); real.group.position.set(0, 0, -3.5); real.group.rotation.y = 0; real.cool = 0.75; };
async function wrongFelix() {
    await line(FAKE, '谢谢你相信我。把手给我。', 'Thank you for believing me. Give me your hand.', 3); S.tickV = 0.3; const p0 = fake.group.position.clone(); await tween(1.6, (k) => { fake.group.position.lerpVectors(p0, new THREE.Vector3(0.15, 0, 0.0), k); fake.smile.value = k * 0.9; }); S.lanternTo = 0; await wait(0.5); dark(1); fake.group.visible = false; A.sample('slow', { v: 0.9, dry: true }); await wait(2.5); await caught('他不是菲利克斯。', 'He was not Felix.');
    /* back to the choice */
    shopAgain(); await fade(0, 1);
}
/* the smile */
async function reveal() {
    S.look = true; await wait(0.6); S.tickOn = false; A.hush(0, 0.02); A.dread(0); await wait(2.2);
    /* he has not moved. He is smiling */
    S.maxYaw = 0.35; S.dy = S.dp = 0; await tween(4.2, (k) => { fake.smile.value = k * 0.55; S.zoom = 1 + 1.5 * k; S.yaw = -0.4 * k; S.pitch = -0.17 * k; }); await wait(1.0); say(FAKE, '你数对了。', 'You counted the notes right.'); await wait(2.4); say(); A.sample('giggle', { v: 0.6, p: 0.15, dry: true }); await wait(1.2);
    A.hush(1, 0.4); S.tickOn = true; S.tickLow = true; S.tickP = 0.4; S.tickV = 0.1; S.heart = 0.2; real.group.visible = false; A.dread(0.8);
    const p0 = fake.group.position.clone(), p1 = new THREE.Vector3(0.3, 0, -0.35);
    await tween(4.2, (k) => { S.zoom = 2.5 - 0.9 * k; S.yaw = mix(-0.4, -0.235, k); S.pitch = mix(-0.17, -0.26, k); fake.smile.value = 0.55 + 0.45 * k; fake.pose.stare = k * 0.55; S.tickV = 0.1 + 0.5 * k; S.heart = 0.2 + 0.6 * k; fake.group.position.lerpVectors(p0, p1, k); faceTo(fake.group, 0, 0.9); S.flick = k > 0.45 ? 0.55 + 0.45 * Math.sin(k * 26) : 1; });
    S.lanternTo = 0; S.lantern = 0; sets.shop.lamps[0].on = 0; S.ambient = 0.02; S.tickOn = false; S.heart = 0; A.hush(0, 0.02); S.zoom = 1; S.yaw = -0.18; S.pitch = 0; fake.dim = 0; S.glowTo = 0; S.glow = 0; await wait(1.9);
    /* the shard comes up on its own, and what it lights is growing */
    A.hush(1, 0.2); S.glowTo = 0.75; fake.cool = 0.6; A.dread(1); S.tickOn = true; S.tickLow = true; S.tickV = 0.6; S.tickP = 0;
    A.sample('laugh', { v: 0.95 }); /* cut off when he is gone */
    for (let i = 1; i <= 7; i++) { await wait(0.5); fake.group.scale.set(1 - i * 0.02, 1 + i * 0.125, 1); fake.group.position.z += 0.03; S.pitch = mix(0, 0.2, i / 7); } await wait(0.5);
    fake.group.visible = false; S.glowTo = S.glow = 0; S.tickOn = false; A.hush(0, 0.01); await wait(0.8); A.hush(1); S.pitch = 0;
    A.riser(0.9, 0.3); await wait(0.95); await lunge(); await wait(0.5); A.doorSlam(); await wait(0.4); say(BOY, '进来！快！', 'In here! Quick!'); await wait(1); say(); return next('swap');
}

/* ================= room 4: the swapped doors */
function lobbyStage() {
    const l = sets.lobby, d = page.data; stage(l); dark(1); pos.set(0, 1.6, 0.35); S.ambient = 0.22; S.lanternTo = 0.9; S.maxYaw = 1.1; S.heart = 0; A.dread(0.4); S.tickOn = false; scene.fog.density = 0.045; S.politely = true; S.knockAt = 2.5;
    l.plates[0].draw(d.you); l.plates[1].draw(d.it); for (const p of l.plates) p.o.rotation.x = 0; for (const f of l.feet) f.visible = true;
    real.group.visible = true; real.group.position.set(-2.0, 0, -1.7); faceTo(real.group, 0, 0.35); giveLantern(real);
}
export async function partSwap() {
    const d = page.data; lobbyStage(); await fade(0, 1.2); await line(BOY, '门闩上了。它进不来。', 'The door is bolted. It can’t get in.', 2.8);
    await wait(1.6); await line(BOY, '……等等。它在右边那扇门后面。', '…Wait. It is behind the door on the right.', 3.2);
    await line(BOY, `它的门通向 ${d.it}，是出口。我们的门通向 ${d.you}，是死路。`, `Its door leads to ${d.it}, the way out. Ours leads to ${d.you}, a dead end.`, 4.6); await line(BOY, '把两块铜牌换过来，门也会跟着换。', 'Swap the two plates, and the doors will change too.', 3.6); return next('code4');
}
const POLITE = [['它很有礼貌。它会一直敲。', 'It is very polite. It will keep knocking.'], ['别听。看代码。', 'Don’t listen. Look at the code.'], ['它学会敲我们家的节奏了……', 'It has learned our family’s knock…']];
export async function codeFour(restage = false) {
    if (restage) { lobbyStage(); fade(0, 1); }
    const done = solved(4); haunt.free(); H6.fight = false; H6.want = null; let t = 0, k = 0, text = page.editor.value, still = 0;
    while (!done.ok) {
        await wait(0.1); t += 0.1; if (page.running || page.solvedNow) continue; const now = page.editor.value; still = now === text ? still + 0.1 : 0; text = now;
        /* when you have started and stop to think, when you want to run it, or when you only sit there */
        if (!H6.fight && ((page.edited && t > 8 && still > 1.6) || t > 40)) { H6.fight = true; H6.want = 'fight'; }
        if (H6.want === 'fight') { H6.want = null; await keyboardFight(); still = 0; }
        if (t > 25 + k * 35 && k < POLITE.length && !page.running) line(BOY, ...POLITE[k++], 3.4).catch(() => {});
    }
    /* our door opens on the corridor */
    page.action(true); await wait(0.7); const l = sets.lobby, o = l.doors[0], x0 = pos.x, z0 = pos.z; S.dy = S.dp = 0; A.sample('gate', { v: 0.7, p: -0.4 }); await tween(1.2, (k) => { o.hinge.rotation.y = -o.side * 1.5 * k; });
    S.politely = false; A.doorSlam(0.9); S.shake = 0.03; say(BOY, '它发现了！跑！', 'It has noticed! Run!'); await wait(0.5); S.shake = 0; await tween(1.1, (k) => { pos.x = mix(x0, o.x, k); pos.z = mix(z0, o.z + 0.5, k); S.bob = k * 7; real.group.position.set(mix(-2, o.x, k), 0, mix(-1.7, o.z - 0.2, k)); }); dark(1); await wait(0.6); say(); return next('hall');
}
/* what the room shows when the code runs */
export async function playRoom(id, result, ctx) {
    if (id === 3) {
        for (let i = 0; i < result.steps.length; i++) { A.tick(0.5, i % 2 ? 0 : 0.4, true); ctx.reveal(i); await wait(0.45); }
        if (result.ok) { A.hush(0.2, 0.2); await tween(1.1, (k) => { S.zoom = 1 + 0.9 * k; fake.dim = 1 - 0.75 * k; }); A.whistle({ notes: 8, far: true }); await wait(2.6); A.hush(1, 0.4); tween(0.9, (k) => { S.zoom = 1.9 - 0.9 * k; fake.dim = 0.25 + 0.75 * k; }).catch(() => {}); }
        else { S.tickOn = false; await tween(0.7, (k) => { fake.pose.stare = k * 0.5; S.zoom = 1 + 0.35 * k; }); await wait(0.6); S.tickOn = true; tween(0.8, (k) => { S.zoom = 1.35 - 0.35 * k; fake.pose.stare = 0.5 - 0.5 * k; }).catch(() => {}); }
        return;
    }
    const l = sets.lobby, d = page.data; l.plates[0].draw(d.you); l.plates[1].draw(d.it); const to = result.steps[0]?.plates;
    if (to) { S.politely = false; await wait(0.3); A.sample('gate', { v: 0.25, rate: 1.6 }); const moves = to[0] !== d.you || to[1] !== d.it; if (moves) { let half = false; await tween(0.9, (k) => { if (k > 0.5 && !half) { half = true; l.plates.forEach((p, i) => p.draw(to[i])); } for (const p of l.plates) p.o.rotation.x = (k < 0.5 ? k : k - 1) * Math.PI; }); A.knock(0, 0.35); } else { await tween(0.5, (k) => { for (const p of l.plates) p.o.rotation.z = Math.sin(k * 20) * 0.02 * (1 - k); }); } }
    for (let i = 0; i < result.steps.length; i++) { ctx.reveal(i); await wait(0.35); }
    if (result.ok) { for (const f of l.feet) f.visible = false; await wait(0.6); return; }
    A.knock(0.5, 0.9); S.rattle = 1; await wait(0.22); A.knock(0.5, 0.9); S.rattle = 1; S.politely = true; S.knockAt = 5; await wait(0.5);
}

/* ================= part 2: the corridor */
export async function partTwo() {
    hear.help = false; for (;;) { if (await runHall()) break; hear.help = true; await caught(); } hear.help = false; return next('booth');
}
async function runHall() {
    const h = sets.hall; stage(h); dark(1); pos.set(0, 1.55, 9); S.maxYaw = 2.9; S.ambient = 0.1; S.lanternTo = 1; S.heart = 0.5; A.dread(0.7); S.tickV = 0.1; S.tickLow = true;
    real.group.visible = true; real.group.position.set(0.35, 0, 6.2); real.group.rotation.y = Math.PI; real.eyeOn = false; giveLantern(real, -0.27); K.group.visible = true; K.group.position.set(0, 0, 18); K.group.rotation.y = Math.PI; Object.assign(K.want, { walk: 1, reach: 0.3, spread: 0.4 });
    say(BOY, '跟着我的灯！别回头！', 'Follow my lantern! Don’t look back!'); fade(0, 0.35); let stepAt = 0; const stop = h.end + 5.2;
    const D = 8.6; await tween(D, (k) => { const lin = 1 - Math.acos(1 - 2 * k) / Math.PI; const x = 1 - lin; pos.z = mix(9, stop, x); const d = (9 - stop) * x; S.bob = d * 2.1; if (d - stepAt > 1.5) { stepAt = d; A.step(0.35, stepAt % 3 < 1.5 ? -0.2 : 0.2); } real.group.position.set(0.35 * Math.cos(d * 0.1), 0, pos.z - 2.9); K.group.position.z = pos.z + mix(8.5, 5.2, x); for (const l of h.lamps) if (l.on && l.pos.z > pos.z + 4.2) { l.on = 0; A.pop(0.7); } if (x > 0.25) say(); });
    real.eyeOn = true; real.group.rotation.y = 0; A.hush(1); const bad = Math.random() < 0.5 ? 'L' : 'R'; S.tickP = bad === 'L' ? -0.95 : 0.95; S.tickV = 0.55; S.tickLow = true; S.bad = bad; S.glowTo = 0.1;
    say(BOY, '有一扇门后面是它。听！', 'It is behind one of them. Listen!'); ask('选没有滴答声的那扇门 · ← →', 'Choose the door without the ticking. Click it, or press ← →'); const z = K.group.position.z, end = pos.z + 1.7; S.heart = 0.7; const secs = soft.on ? 20 : 10; const creep = secs ? tween(secs, (k) => { if (choice) K.group.position.z = mix(z, end, k); }).catch(() => {}) : null; void creep;
    const id = await choose([{ id: 'L', hit: h.doors[0].hit, key: 'ArrowLeft' }, { id: 'R', hit: h.doors[1].hit, key: 'ArrowRight' }], secs); ask(); say(); if (id === 'late') { dark(1); return false; }
    S.dy = S.dp = 0; const d = h.doors[id === 'L' ? 0 : 1], x0 = pos.x, z1 = pos.z; A.sample('gate', { v: 0.7 }); real.group.visible = id !== bad; if (id !== bad) S.tickP *= 1;
    await tween(1.3, (k) => { pos.x = mix(x0, d.x, k); pos.z = mix(z1, h.end + (id === bad ? 1.5 : 0.75), k); S.bob = k * 7; d.hinge.rotation.y = d.side * 1.5 * k * -1; real.group.position.set(mix(real.group.position.x, d.x, k), 0, mix(z1 - 2.9, h.end + 0.2, k)); real.group.rotation.y = Math.PI; });
    if (id === bad) { S.tickOn = false; await wait(0.7); return false; } dark(1); A.doorSlam(0.7); await wait(0.6); return true;
}

/* ================= part 3: do not move */
export async function partThree() { hear.help = false; for (;;) { if (await hide()) break; hear.help = true; await caught('它看见你动了。', 'It saw you move.'); } hear.help = false; return next('yard'); }
async function hide() {
    const b = sets.booth; stage(b); dark(1); pos.set(0, 1.32, 0.15); S.maxYaw = 0.5; S.ambient = 0.14; S.tickLow = true; S.tickP = -0.9; S.tickV = 0.1; S.heart = 0.3; A.dread(0.35); scene.fog.density = 0.03;
    await fade(0, 0.9); await line(BOY, '躲在售票窗后面。记住：滴答声一停，就别动。', 'Hide behind the ticket window. Remember: when the ticking stops, don’t move.', 4.2); ask('滴答声停了，鼠标就别动。', 'When the ticking stops, keep the mouse still.');
    K.group.visible = true; K.group.rotation.y = H2; K.want.walk = 1; const walk = (a, c, s, z = -2.7) => tween(s, (k) => { const u = k; K.group.position.set(mix(a, c, u), 0, z); S.tickP = Math.max(-1, Math.min(1, K.group.position.x / 3.5)); S.tickV = 0.12 + 0.5 * (1 - Math.min(1, Math.abs(K.group.position.x) / 5)); });
    b.lamps[0].on = 0.5; await walk(-5.4, -0.15, 5.5); K.want.walk = 0; b.lamps[0].on = 0.12; await wait(0.5); ask(); if (!(await freeze(4.6, true))) return false;
    S.tickOn = true; K.want.walk = 1; K.want.bend = 0; K.want.reach = 0; const y0 = K.group.position.y; K.want.tilt = 0; K.want.spread = 0; K.group.rotation.y = H2; await Promise.all([tween(0.8, (k) => { K.group.position.y = mix(y0, 0, k); }), walk(0, 2.2, 2.6)]);
    /* it was nearly gone */
    S.heart = 0.35; K.want.walk = 0; if (!(await freeze(2.4, false))) return false; S.tickOn = true; K.want.walk = 1; K.group.rotation.y = H2; await walk(2.2, 6.4, 3); K.group.visible = false; S.heart = 0.15; b.lamps[0].on = b.lamps[1].on = 1; S.tickV = 0.04; await line('', '它走了。菲利克斯也不见了。', 'It is gone. So is Felix.', 3); A.sample('giggle', { v: 0.16, rate: 0.94, p: 0.95, dry: true }); await wait(2.2); await fade(1, 0.8); return true;
}
const H2 = Math.PI / 2;
async function freeze(s, near) {
    S.tickOn = false; written('stopped'); A.hush(0.12, 0.05); S.heart = 0.75; const run = S.run; await wait(0.7); S.moved = 0; /* a moment to let go of the mouse */
    if (near) { K.want.bend = 1; K.want.tilt = 0.25; tween(1.3, (k) => { K.group.rotation.y = mix(H2, 0, k); K.group.position.y = -0.62 * k; K.group.position.x = mix(-0.15, 0, k); K.group.position.z = mix(-2.7, -2.66, k); }).catch(() => {}); setTimeout(() => { if (run === S.run) { K.want.reach = 1; K.want.spread = 0.8; A.scrape(1.9); } }, 1500 / speed); } else { K.group.rotation.y = -0.65; A.tick(0.5, 0.6, true); }
    let ok = true; for (let left = s; left > 0 && ok; left -= 0.05) { await wait(0.05); if (S.moved > 45) ok = false; } if (!ok) { K.want.reach = 1; A.riser(0.35, 0.4); await wait(0.4); return false; } A.hush(1, 0.3); return true;
}

/* ================= part 4: the whistle in the snow */
export async function partFour() { for (;;) { if (await snow()) break; await caught('它学会了最后一个音。', 'It has learned the last note.'); } return yardEnd(); }
async function snow() {
    const y = sets.yard; stage(y); dark(1); pos.set(0, 1.55, 1.6); S.maxYaw = 1.2; S.tickOn = false; S.ambient = 0.95; A.dread(0.15); S.heart = 0; scene.fog.density = 0.05; scene.fog.color.set('#070c14'); scene.background.set('#070c14'); for (const l of y.lamps) l.on = 0.85;
    const side = Math.random() < 0.5 ? -1 : 1, bad = side < 0 ? 'L' : 'R'; S.bad = bad; S.glowSide = side; const fd = y.doors[side < 0 ? 0 : 1]; let step = 0; fade(0, 1.4);
    await tween(5, (k) => { const d = 3.4 * k; pos.z = mix(1.6, -1.8, k); S.bob = d * 2; if (d - step > 0.85) { step = d; A.step(0.4, 0, true); } });
    await wait(0.5); await wait(A.whistle({ notes: 8, p: side * 0.75, far: true })); await wait(0.4);
    /* he stands in the open door with his lantern */
    A.sample('gate', { v: 0.35, p: side * 0.8 }); fake.group.visible = true; fake.group.position.set(fd.x, 0, fd.z + 0.12); faceTo(fake.group, pos.x, pos.z); giveLantern(fake); S.lanternTo = 0.8; await tween(1.2, (k) => { fd.hinge.rotation.y = -fd.side * 1.7 * k; });
    await line(BOY, '我在这儿！快过来！', 'I’m over here! Come quickly!', 2.8); ask('走哪扇门？先看看你手里的碎片。 · ← →', 'Which door? Turn towards each one and watch the shard in your hand.'); S.watch = true;
    const id = await choose([{ id: 'L', hit: y.doors[0].hit, key: 'ArrowLeft' }, { id: 'R', hit: y.doors[1].hit, key: 'ArrowRight' }, ...(side < 0 ? [{ id: 'L', hit: fake.group }] : [{ id: 'R', hit: fake.group }])]); S.watch = false; ask();
    const d = y.doors[id === 'L' ? 0 : 1], x0 = pos.x, z0 = pos.z; S.dy = S.dp = 0; step = 0;
    if (id === bad) { S.glowTo = 1; await tween(2.6, (k) => { pos.x = mix(x0, d.x * 0.82, k); pos.z = mix(z0, d.z + 1.75, k); S.bob = k * 9; if (k * 4 - step > 0.9) { step = k * 4; A.step(0.4, 0, true); } fake.smile.value = k; }); S.tickOn = true; S.tickLow = true; S.tickV = 0.5; await wait(1.2); S.tickOn = false; S.lanternTo = 0; fake.group.visible = false; dark(1); A.sample('laugh', { v: 0.8, dry: true }); await wait(2.6); return false; }
    fake.smile.value = 0.8; S.glowTo = 0; await tween(2.2, (k) => { pos.x = mix(x0, d.x, k); pos.z = mix(z0, d.z + 0.6, k); S.bob = k * 10; if (k * 5 - step > 0.9) { step = k * 5; A.step(0.4, 0, true); } d.hinge.rotation.y = -d.side * 1.6 * Math.max(0, k * 2 - 1); }); dark(1); A.doorSlam(1); return true;
}
async function yardEnd() {
    S.heart = 0; S.tickOn = false; A.dread(0); await wait(1.4); for (let i = 0; i < 3; i++) { A.knock(0, 0.75); await wait(0.8); } await wait(0.6); await line(BOY, '……你为什么不跟我走？', '…Why didn’t you come with me?', 3.2); A.sample('slow', { v: 0.5, rate: 0.92, dry: true }); await wait(2.8); return next('platform');
}

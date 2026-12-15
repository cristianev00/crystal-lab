/* act1.js - the beginning: the door in the snow, the visitors' book, a thousand clocks, the drawings. */
import * as THREE from 'three';
import * as A from './audio.js';
import { myName, next } from './flow.js';
import { drawPerson, drawStranger, pencil } from './sketch.js';
import { $, ask, BOY, cam, dark, ease, faceTo, fade, fake, giveLantern, haunt, K, line, mix, page, pos, renderer, S, say, scene, sets, solved, stage, tween, wait } from './stage.js';

const walkSteps = (every, f) => { let at = 0; return (d) => { if (d - at > every) { at = d; f(d); } }; };
/* ---------------- snow, a lane, one lit window */
export async function door() {
    const l = sets.lane; stage(l); dark(1); page.action(true, true); A.ambience('amb-courtyard', 0.5); pos.set(0.2, 1.6, 8.5); S.maxYaw = 0.8; S.ambient = 0.75; S.lanternTo = 1; S.tickOn = false; S.breath = true; scene.fog.density = 0.045; scene.fog.color.set('#070c14'); scene.background.set('#070c14'); A.dread(0.08);
    fake.group.visible = true; fake.group.position.set(-0.3, 0, 5.2); fake.group.rotation.y = Math.PI; fake.eyeOn = false; giveLantern(fake, -0.27);
    fade(0, 3); const step = walkSteps(0.85, () => A.step(0.4, 0, true)), z0 = 8.5; S.pitch = 0.02;
    const walk = tween(13, (k) => { const d = (z0 + 3.4) * k; pos.z = z0 - d; S.bob = d * 2.1; step(d); fake.group.position.set(-0.3 + Math.sin(d * 0.4) * 0.12, 0, pos.z - 3.1); });
    await wait(1.6); await line(BOY, '钟背后的地址，已经磨得看不清了。', 'The address on the back of the clock is worn away.', 3.4); await line(BOY, '不过没关系。我认得路。', 'It doesn’t matter. I know the way.', 3.2); await walk;
    const a = fake.group.position; await tween(1.1, (k) => { fake.group.rotation.y = Math.PI * (1 - k); a.x = mix(-0.3, -0.85, k); }); fake.eyeOn = true; await wait(0.5); await line(BOY, '到了。', 'We’re here.', 1.8); A.sample('gate', { v: 0.35, rate: 0.8 }); await tween(2.2, (k) => { l.door.hinge.rotation.y = -l.door.side * 1.5 * k; }); await wait(0.6); await line(BOY, '你先进。', 'You first.', 2.4);
    const z1 = pos.z; await tween(2.6, (k) => { pos.z = mix(z1, -7.6, k); pos.x = mix(0.2, 0, k); S.bob = k * 8; if (k > 0.75) dark((k - 0.75) * 4); }); A.doorSlam(0.5); A.ambience(null); dark(1); fake.group.visible = false; await wait(0.9);
    ask(); $('card').hidden = false; $('card').className = 'card plain'; $('card').innerHTML = '<h1>最后一分钟</h1><p class="en">THE LAST MINUTE</p>'; A.sample('towerBell', { v: 0.5, rate: 0.75 }); await wait(4.2); $('card').hidden = true; $('card').className = 'card'; return next('book');
}
/* ---------------- the visitors' book */
export async function book() {
    stage(sets.store); dark(0.72); page.action(true, true); pos.set(0, 1.6, 1.4); S.tickV = 0.06; const run = S.run, c = $('card'), esc = (s) => s.replace(/[&<>"]/g, (q) => `&#${q.charCodeAt(0)};`);
    c.className = 'card bookcard'; c.hidden = false; c.innerHTML = `<form class="book" autocomplete="off"><h2>来访登记 <span class="en">Visitors’ book</span></h2><table><tr><td>1903.1.7</td><td>克拉拉 Clara</td></tr><tr><td>1936.12.21</td><td>菲利克斯 Felix</td></tr><tr><td>1936.12.21</td><td class="rub">菲利克斯 Felix</td></tr><tr class="mine"><td></td><td></td></tr></table><label>你的名字 <span class="en">Your name</span><input name="who" maxlength="12" value="${esc(page.store.get('name', ''))}" required></label><label>今天几点敲钟？ <span class="en">When does the bell ring today? (your teacher knows; it can stay empty)</span><input name="bell" type="time" value="${page.store.get('bell', '')}"></label><button>签名 <span class="en">Sign</span></button></form>`;
    const f = c.querySelector('form'); f.addEventListener('keydown', (e) => e.stopPropagation()); setTimeout(() => f.who.focus(), 60);
    await new Promise((ok, no) => { f.onsubmit = (e) => { e.preventDefault(); if (run !== S.run) return no(new Error('stale')); const n = f.who.value.trim(); if (!n) return; page.store.set('name', n); page.store.set('bell', f.bell.value); ok(); }; });
    for (const b of f.querySelectorAll('input,button')) b.disabled = true; f.querySelector('button').style.visibility = 'hidden'; A.sample('brush', { v: 0.5 }); await wait(1.6);
    /* the last name in the book is already yours */
    const row = f.querySelector('.mine'); row.children[0].textContent = '1936.12.21'; row.children[1].textContent = myName(); row.classList.add('on'); A.hush(0.1, 0.1); await wait(2.4); say('', '最后一个名字，早就是你的了。', 'The last name in the book was already yours.'); await wait(3.4); say(); A.hush(1); c.hidden = true; c.className = 'card'; return next('clocks');
}
/* ---------------- room 1 */
function storeStage() {
    const s = sets.store, d = page.data; stage(s); dark(1); pos.set(0, 1.55, 0.95); S.pitch = -0.04; S.ambient = 0.24; S.lanternTo = 0.9; S.maxYaw = 1.4; S.tickV = 0.16; S.breath = true; A.dread(0.15); s.drawer.position.z = -2.4; s.key.visible = false; s.key.position.y = -0.03; s.tag(d.drawer); fake.group.visible = true; fake.group.position.set(1.95, 0, -1.35); faceTo(fake.group, 0, 0.95); giveLantern(fake);
}
export async function clocks() {
    storeStage(); page.action(true, true); S.yaw = 0.9; await fade(0, 2); tween(5, (k) => { S.yaw = 0.9 - 1.4 * k; }).catch(() => {}); await wait(0.6);
    await line(BOY, '舅舅的第一间工坊。一千口钟，都是他做的。', 'My uncle’s first workshop. A thousand clocks. He made them all.', 4); await line(BOY, '全都停在 23:59。可是你听——它们都在走。', 'They all say 23:59. But listen: they are all still ticking.', 4); tween(2, (k) => { S.yaw = -0.5 + 0.5 * k; }).catch(() => {});
    await line(BOY, '钥匙在其中一个抽屉里。每个抽屉都有地址。', 'The key is in one of these drawers. Every drawer has an address.', 3.8); return next('code1');
}
const KIND = [['p 是抽屉的号码。你知道怎么打开它。', 'p is the number on the drawer. You know how to open it.'], ['冷吗？我不冷。', 'Are you cold? I’m not.'], ['不着急。这里的时间不会走。', 'No hurry. Time does not pass in here.']];
export async function code1(again = false) {
    if (again) { storeStage(); fade(0, 1); } const done = solved(1); let t = 0, k = 0;
    while (!done.ok) { await wait(0.1); t += 0.1; if (page.running || page.solvedNow) continue; if (t > 18 + k * 30 && k < KIND.length) line(BOY, ...KIND[k++], 3.6).catch(() => {}); }
    page.action(true); await wait(0.7); return next('stopped');
}
export async function play1(result, ctx) {
    const s = sets.store, d = s.drawer, z = -2.4; tween(0.8, (k) => { S.zoom = 1 + 0.7 * k; S.yaw = -0.05 * k; S.pitch = -0.04 - 0.12 * k; }).catch(() => {}); await wait(0.7);
    for (let i = 0; i < result.steps.length; i++) { ctx.reveal(i); if (!result.ok && !result.steps[i].good) { A.sample('gate', { v: 0.2, rate: 2 }); await tween(0.5, (k) => { d.position.z = z + Math.sin(k * 30) * 0.008 * (1 - k); }); } else { A.tick(0.4, 0, true); await wait(0.3); } }
    if (result.ok) { A.sample('box-open', { v: 0.6 }); s.key.visible = true; await tween(1.2, (k) => { d.position.z = z + 0.3 * k; }); await tween(0.9, (k) => { s.key.position.y = -0.03 + 0.2 * k; s.key.rotation.y = (1 - k) * 4; }); A.sample('bell-ting', { v: 0.3 }); await wait(0.9); }
    tween(0.9, (k) => { S.zoom = 1.7 - 0.7 * k; S.yaw = -0.05 * (1 - k); S.pitch = -0.16 + 0.12 * k; }).catch(() => {}); if (!result.ok) await wait(0.5);
}
export async function stopped() {
    if (S.set !== sets.store) { storeStage(); dark(0); } page.action(true, true); S.politely = false; await line(BOY, '找到了。门在这边，跟我来。', 'You found it. The door is this way. Follow me.', 2.8); await wait(0.5);
    /* he walks; every clock stops; the steps go on */
    const g = fake.group, p0 = g.position.clone(); g.rotation.y = Math.PI * 0.82; for (let i = 0; i < 3; i++) { A.step(0.45, 0.4); await tween(0.5, (k) => { g.position.x = p0.x - 0.12 * (i + k); g.position.z = p0.z + 0.2 * (i + k); }); }
    S.tickOn = false; S.freezePend = true; A.hush(0, 0.01); A.dread(0); await wait(1.8); A.hush(1, 0.02); A.dread(0); faceTo(g, 0, 0.95); for (let i = 0; i < 3; i++) { A.step(0.5 - i * 0.04, -0.8 + i * 0.35); await wait(0.62); } await wait(0.9); await tween(1.4, (k) => { S.yaw = 1.5 * k; }); await wait(0.9); tween(0.9, (k) => { S.yaw = 1.5 - 1.9 * k; }).catch(() => {}); await wait(1.1);
    await line(BOY, '……刚才是我。我一直站在这儿。', '…That was me. I was standing here the whole time.', 3.6); S.tickOn = true; S.freezePend = false; await fade(1, 1); A.sample('gate', { v: 0.4 }); await wait(0.7); return next('drawings');
}
/* ---------------- room 2 */
function galleryStage() {
    const s = sets.gallery, d = page.data; stage(s); dark(1); pos.set(0, 1.62, 1.35); S.ambient = 0.24; S.lanternTo = 0.8; S.maxYaw = 1.2; S.tickV = 0.1; S.breath = true; A.dread(0.25); s.count(d.people - 1); for (const f of s.frames) f.ghost.opacity = 0; fake.group.visible = true; fake.group.position.set(1.75, 0, -1.1); faceTo(fake.group, 0, 1.35); giveLantern(fake); if (!s.drawn) { portrait(false); s.drawn = true; }
}
/* the last drawing is of this room, now: the room is rendered from behind you, then drawn in pencil */
export function portrait(withIt, empty = false) {
    const s = sets.gallery, W = 480, Hh = 270, rt = new THREE.WebGLRenderTarget(W, Hh), c = new THREE.PerspectiveCamera(58, W / Hh, 0.05, 30), px = new Uint8Array(W * Hh * 4), k = K.group.visible, f = fake.group.visible, kp = K.group.position.clone(), kr = K.group.rotation.y, sh = cam.visible, e = renderer.toneMappingExposure;
    c.position.set(-0.75, 1.85, 2.85); c.lookAt(0.25, 1.35, -2.6); fake.group.visible = f && !withIt && !empty; K.group.visible = withIt; if (withIt) { K.group.position.copy(fake.group.position); K.group.rotation.y = -0.5; K.group.scale.setScalar(1.05); } cam.visible = false; renderer.setRenderTarget(rt); renderer.render(scene, c); renderer.readRenderTargetPixels(rt, 0, 0, W, Hh, px); renderer.setRenderTarget(null); cam.visible = sh; renderer.toneMappingExposure = e; K.group.scale.setScalar(1); K.group.visible = k; K.group.position.copy(kp); K.group.rotation.y = kr; fake.group.visible = f; rt.dispose();
    const t = document.createElement('canvas'); t.width = W; t.height = Hh; const g = t.getContext('2d'); pencil(g, W, Hh, px); g.save(); g.translate(150, 98); drawPerson(g, 172, 172); g.restore(); if (withIt) { g.save(); g.translate(300, 4); drawStranger(g, 128, 256); g.restore(); } s.last.draw((q, w, h) => q.drawImage(t, 0, 0, w, h));
}
export async function drawings() {
    galleryStage(); page.action(true, true); await fade(0, 1.6); await wait(0.5); const look = (y, p, z, s = 1.6) => { const a = [S.yaw, S.pitch, S.zoom]; return tween(s, (k) => { S.yaw = mix(a[0], y, k); S.pitch = mix(a[1], p, k); S.zoom = mix(a[2], z, k); }); };
    await look(0.54, 0.12, 2.1, 2); await line(BOY, '钟。你在第一层见过它。', 'The clock. You saw it on the first floor.', 2.8); await look(-0.54, -0.04, 2.1, 2.2); await line(BOY, '每一个你逃出来的房间，都有一张。', 'There is one for every room you escaped from.', 3.2); await look(0, 0, 1); await line(BOY, '每一张里都有你。', 'You are in every one of them.', 2.6); await look(0, -0.24, 1.9, 1.4);
    await line(BOY, `计数器说，画里一共 ${page.data.people - 1} 个人。`, `The counter says there are ${page.data.people - 1} people in the drawings.`, 3.2); await line(BOY, '少算了一个。', 'It missed one.', 2.2); await look(0, 0, 1, 1); return next('code2');
}
const SOFT = [['它算错了。你帮它改一改。', 'It has counted wrong. Help it.'], ['再仔细看看那些画。', 'Look at the drawings more closely.'], ['是谁画的呢？画得真像你。', 'Who drew them? They look just like you.']];
export async function code2(again = false) {
    if (again) { galleryStage(); fade(0, 1); } const done = solved(2); let t = 0, k = 0, seen = false, near = false; const g = fake.group, p0 = new THREE.Vector3(1.75, 0, -1.1);
    while (!done.ok) {
        await wait(0.1); t += 0.1; if (page.running || page.solvedNow) continue;
        /* he leans in, and the shard glows */
        if (t > 11 && !near) { near = true; tween(1.6, (q) => { g.position.set(mix(p0.x, 0.95, q), 0, mix(p0.z, -0.1, q)); S.glowTo = q; faceTo(g, 0, 1.35); }).then(() => wait(5)).then(() => tween(1.8, (q) => { g.position.set(mix(0.95, p0.x, q), 0, mix(-0.1, p0.z, q)); S.glowTo = 1 - q; faceTo(g, 0, 1.35); })).catch(() => {}); }
        if (t > 24 && !seen) { seen = true; haunt.whisper(`/* 我看见你了，${myName()} */`); }
        if (t > 34 + k * 30 && k < SOFT.length) line(BOY, ...SOFT[k++], 3.4).catch(() => {});
    }
    page.action(true); await wait(0.7); return next('figure');
}
export async function play2(result, ctx) {
    const s = sets.gallery, d = page.data, to = result.steps.find((q) => q.count !== undefined)?.count; s.count(d.people - 1); tween(0.7, (k) => { S.zoom = 1 + 0.5 * k; S.pitch = -0.1 * k; }).catch(() => {}); await wait(0.6);
    if (to !== undefined && to !== d.people - 1) { A.knock(0, 0.3); await tween(0.5, (k) => s.count(k < 0.5 ? d.people - 1 : to, k < 0.5 ? k : k - 1)); s.count(to); } else { A.tick(0.5, 0, true); await wait(0.3); }
    for (let i = 0; i < result.steps.length; i++) { ctx.reveal(i); await wait(0.3); }
    if (result.ok) { S.tickOn = false; A.sample('brush', { v: 0.5 }); A.dread(0.8); await tween(3.4, (k) => { S.zoom = 1.5 - 0.5 * k; S.pitch = -0.1 * (1 - k); s.frames.forEach((f, i) => { f.ghost.opacity = Math.max(0, Math.min(0.96, k * 2 - i * 0.12)); }); }); S.tickOn = true; } else { await wait(0.4); tween(0.7, (k) => { S.zoom = 1.5 - 0.5 * k; S.pitch = -0.1 * (1 - k); }).catch(() => {}); }
}
export async function figure() {
    const s = sets.gallery; if (S.set !== s) { galleryStage(); dark(0); } for (const f of s.frames) f.ghost.opacity = 0.96; s.count(page.data.people); page.action(true, true); portrait(false); const look = (y, p, z, t = 1.4) => { const a = [S.yaw, S.pitch, S.zoom]; return tween(t, (k) => { S.yaw = mix(a[0], y, k); S.pitch = mix(a[1], p, k); S.zoom = mix(a[2], z, k); }); };
    await look(0.55, -0.04, 2.5, 1.8); await wait(1.2); await look(-0.55, 0.12, 2.5, 2); await wait(1.2); portrait(true); await look(0, 0, 1.9, 1.8); say('', '最后一张，画的是这个房间。现在。', 'The last drawing is of this room. Now.'); await wait(3.2); say(); S.tickOn = false; A.hush(0.05, 0.1); await tween(2.4, (k) => { S.zoom = 1.9 + 2.1 * k; S.yaw = -0.11 * k; S.pitch = 0.015 * k; }); await wait(1.3);
    /* look at him: only Felix. Look back: the drawing has lost both */
    await look(-0.62, -0.17, 1.5, 0.5); A.hush(1, 0.1); fake.pose.stare = 0.3; await wait(1.4); await line(BOY, '怎么了？', 'What’s the matter?', 2); fake.pose.stare = 0; portrait(false, true); await look(0, 0, 2.2, 0.9); await wait(1.4); say('', '画里只剩下你了。', 'Now there is only you in the drawing.'); await wait(2.6); say(); S.tickOn = true;
    await line(BOY, '走吧。最后一扇门就在前面。', 'Come on. The last door is just ahead.', 2.8); await fade(1, 1); A.sample('gate', { v: 0.4 }); await wait(0.6); return next('two');
}
void ease;

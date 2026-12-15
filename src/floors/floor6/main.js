/* main.js - Floor 6, 最后一分钟 The Last Minute: puts the cast, the places, the page and the story together. */
import * as THREE from 'three';
import * as act1 from './act1.js';
import * as act2 from './act2.js';
import * as act3 from './act3.js';
import * as act4 from './act4.js';
import { loadArt } from './art.js';
import * as A from './audio.js';
import { boy } from './boy.js';
import { father, mother } from './family.js';
import { household } from './figures.js';
import { enter, following, myName, ORDER, PARTS } from './flow.js';
import { createHaunt } from './haunt.js';
import { keeper } from './keeper.js';
import { createPage } from './page.js';
import { classroom } from './classroom.js';
import { feast } from './feast.js';
import { booth, hall, lane, yard } from './hunt.js';
import { platform } from './platform.js';
import { gallery, lobby, shop, store } from './store.js';
import * as stageNow from './stage.js';
import { $, ask, cam, card, cast, castShadows, choice, dark, frame, haunt, K, lampBox, link, loop, lower, page, pick, place, pos, Q, renderer, S, say, scene, setChoice, sets, stage, Stale, typing, wait } from './stage.js';
import { cell, M, materials } from './world.js';

Object.assign(PARTS, { door: act1.door, book: act1.book, clocks: act1.clocks, stopped: act1.stopped, drawings: act1.drawings, figure: act1.figure, two: act2.partOne, decide: act2.decide, swap: act2.partSwap, hall: act2.partTwo, booth: act2.partThree, yard: act2.partFour, platform: act3.platform, rescue: act3.rescue, falseEnd: act3.falseEnd, classroom: act4.classroom, backRow: act4.backRow, midnight: act4.midnight, ending: act4.ending, after: act4.after, code1: act1.code1, code2: act1.code2, code3: act2.codeThree, code4: act2.codeFour, code5: act3.code5, code6: act4.code6 });
const PLAY = { 1: act1.play1, 2: act1.play2, 5: act3.play5, 6: act4.play6 };

/* start a part of the story: everything else stops */
async function go(name) {
    await A.startAudio(); S.run++; setChoice(null); $('pick').replaceChildren(); card(); ask(); say(); S.politely = false; haunt.free(); act2.H6.want = null; page.onFail = null; for (const id of ['won', 'credits', 'ticket', 'murmur', 'mirror']) $(id)?.remove(); K.dust(0);
    const code = name.startsWith('code'); if (!code) page.action(true); enter(name);
    try { await PARTS[name](code); } catch (e) { if (!(e instanceof Stale)) { console.error(e); throw e; } }
}
link({ page: createPage({ play: (id, r, ctx) => (PLAY[id] ? PLAY[id](r, ctx) : act2.playRoom(id, r, ctx)), jump: (id) => { A.quiet(); return go(`code${id}`); }, beforeRun: () => act2.haunted(), mute: (v) => { stageNow.hear.on = v; A.mute(v); }, sound: (name) => { if (name === 'buzz') { A.knock(0, 0.35); A.tick(0.4, 0, true); } } }) });
link({ haunt: createHaunt({ wait, A, editor: page.editor }) });

/* ---------- the softer mode: kept on this PC. Only the title shows it */
const softer = (v) => { stageNow.soft.on = v; A.gentle(v); document.body.classList.toggle('soft', v); page.store.set('soft', v); };

/* ---------- the start screen: the way in, and three choices this PC remembers */
const NOTE = { full: ['会突然出现很响、很吓人的画面', 'Sudden, loud, frightening moments'], soft: ['故事一样，没有突然的惊吓', 'The same story, no sudden shocks'], hear: ['戴上耳机，把灯关掉', 'Put on headphones, turn off the lights'], read: ['重要的声音会写在屏幕上', 'The sounds that matter are written on the screen'] };
const bi = ([zh, en]) => `${zh}<span class="en">${en}</span>`;
const pair = (name, [zh, en], now, options) => `<fieldset><legend>${zh}<span class="en">${en}</span></legend><div class="pair">${options.map(([id, a, b]) => `<label><input type="radio" name="${name}" value="${id}"${id === now ? ' checked' : ''}><span>${a}<span class="en">${b}</span></span></label>`).join('')}</div><p class="about" data-note="${name}" aria-live="polite">${bi(NOTE[now])}</p></fieldset>`;
let rung = false; /* the student has tried the sound */
function title() {
    stageNow.S.run++; A.quiet(); setChoice(null); $('pick').replaceChildren(); ask(); say(); A.hush(0); page.action(true, true); $('skip').hidden = true; const at = page.store.get('part', null), more = ORDER.includes(at) && at !== 'door' && at !== 'after', done = page.store.get('finished', false), words = stageNow.hear.on, v = Math.round(A.level() * 100);
    card(`<h1>最后一分钟</h1><p class="en name">THE LAST MINUTE · FLOOR 6</p>
        <div class="ways">${more ? '<button class="main" data-go="on" data-test="1">继续<span class="en">Continue</span></button>' : ''}<button${more ? '' : ' class="main"'} data-go="door" data-test="1">${more ? '从头开始' : '开始'}<span class="en">${more ? 'From the beginning' : 'Start'}</span></button></div>
        ${pair('scare', ['惊吓', 'Scares'], stageNow.soft.on ? 'soft' : 'full', [['full', '完整', 'Full'], ['soft', '柔和', 'Softer']])}
        ${pair('sound', ['声音', 'Sound'], words ? 'read' : 'hear', [['hear', '用耳朵听', 'Listen'], ['read', '看文字', 'Read']])}
        <fieldset class="vol"${words ? ' disabled' : ''}><legend>音量<span class="en">Volume</span></legend><input type="range" min="10" max="100" step="5" value="${v}" style="--v:${(v - 10) / 0.9}%" aria-label="音量 Volume"><button data-ring="1">响一声钟<span class="en">Ring a bell</span></button></fieldset>
        ${done || page.teacher ? `<div class="jump">${page.rooms.map((l) => `<button data-room="${l.id}">${l.label.zh}</button>`).join('')}</div>` : ''}${page.teacher ? `<div class="jump">${ORDER.filter((n) => !n.startsWith('code')).map((n) => `<button data-go="${n}">${n}</button>`).join('')}</div>` : ''}`);
    $('card').classList.add('start');
}
async function ring() { const run = stageNow.S.run; await A.startAudio(); if (run !== stageNow.S.run || $('card').hidden) return; if (!A.works()) { page.sound(false); title(); $('card').querySelector('[data-note=sound]').innerHTML = bi(['这台电脑没有声音，已经改成看文字', 'This PC has no sound, so the sounds are written instead']); return; } rung = true; A.sample('towerBell', { v: 0.8, dry: true }); }
$('card').addEventListener('input', (e) => { const t = e.target; if (t.type === 'range') { A.volume(t.value / 100); page.store.set('volume', t.value / 100); t.style.setProperty('--v', `${(t.value - 10) / 0.9}%`); } if (t.type !== 'radio') return; if (t.name === 'scare') softer(t.value === 'soft'); if (t.name === 'sound') { page.sound(t.value === 'hear'); $('card').querySelector('.vol').disabled = t.value === 'read'; } $('card').querySelector(`[data-note=${t.name}]`).innerHTML = bi(NOTE[t.value]); });
$('card').addEventListener('change', (e) => { if (e.target.type === 'range') ring(); });
$('card').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ring) return ring(); if (b.dataset.room) return go(`code${b.dataset.room}`); if (b.dataset.quiet) page.sound(false); if (b.dataset.ears) { page.sound(true); rung = true; } if (!b.dataset.go) return; const to = b.dataset.go === 'on' ? page.store.get('part', 'door') : b.dataset.go; b.dataset.test && !stageNow.hear.on && !rung ? ears(to) : go(to); });
/* can this student hear it? Nobody notices a silent PC until a riddle needs ears */
async function ears(to) {
    const run = ++stageNow.S.run; card('<p>…</p>'); await A.startAudio(); if (run !== stageNow.S.run) return; if (!A.works()) { page.sound(false); return go(to); }
    card(`<h1 class="ears">你听到钟声了吗？</h1><p class="en name">Can you hear the bell?</p><div class="ways"><button class="main" data-ears="1" data-go="${to}">听到了<span class="en">Yes</span></button><button data-quiet="1" data-go="${to}">没听到，用文字显示<span class="en">No, show the sounds as words</span></button></div>`); $('card').classList.add('start');
    while (run === stageNow.S.run && $('card').querySelector('.ears')) { A.sample('towerBell', { v: 0.8, dry: true }); await new Promise((ok) => setTimeout(ok, 3000)); }
}
/* behind it, the first time: the lane in the snow, and Felix waiting with his lantern */
function front() {
    stage(sets.lane); K.group.visible = false; pos.set(0.75, 1.5, 7.4); S.yaw = 0.2; S.ambient = 0.75; S.lanternTo = S.lantern = 1; S.tickOn = false; for (const c of [scene.fog.color, scene.background]) c.set('#070c14'); scene.fog.density = 0.045;
    const f = stageNow.fake; f.group.visible = true; f.group.position.set(1.05, 0, 4.5); stageNow.faceTo(f.group, 0.75, 7.4); stageNow.giveLantern(f, -0.27); stageNow.shard.visible = false; dark(0);
}
$('skip').addEventListener('click', () => { const n = following(); if (n) { A.quiet(); go(n); } });
$('menu').addEventListener('click', () => { if (!S.frozen && !page.running && $('card').hidden) title(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !typing() && $('card').hidden && !S.frozen) title(); });

/* ---------- big scare 2: at the time in the visitors' book every PC goes black and one bell rings. Each PC uses its own clock */
async function blackout() {
    if (S.frozen || stageNow.soft.on) return; S.frozen = true; const b = $('blackout'), sleep = (s) => new Promise((ok) => setTimeout(ok, s * 1000)), eat = (e) => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); }, T = ['keydown', 'keypress', 'beforeinput', 'pointerdown', 'mousedown', 'click'];
    for (const t of T) addEventListener(t, eat, { capture: true }); b.classList.remove('face'); b.hidden = false; A.quiet(); A.hush(0, 0.01); b.querySelector('canvas').getContext('2d').drawImage(K.faceImage(), 0, 0, 512, 512);
    try { await sleep(1.3); A.sample('towerBell', { v: 1, dry: true }); await sleep(2.9); b.classList.add('face'); A.sting(0.8); await sleep(0.9); } finally { b.hidden = true; for (const t of T) removeEventListener(t, eat, { capture: true }); S.frozen = false; A.hush(1, 0.3); }
}
let minute = ''; setInterval(() => { const d = new Date(), now = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; if (now === minute) return; const first = minute === ''; minute = now; if (!first && now === page.store.get('bell', '') && ORDER.indexOf(S.part) > 1 && S.part !== 'after' && $('card').hidden) blackout(); }, 200);

/* ---------- start */
$('card').innerHTML = '<p>…</p>'; page.ready();
await loadArt(); materials();
{ const g = new THREE.MeshBasicMaterial({ color: '#ffb05a' }); lampBox.userData.glow = g; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), g), a = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.018, 12), M.iron), b = a.clone(), r = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.005, 6, 18), M.iron); a.position.y = 0.07; b.position.y = -0.07; r.position.y = 0.12; lampBox.add(c, a, b, r); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 5), M.iron); p.position.set(Math.cos(i * 1.571) * 0.066, 0, Math.sin(i * 1.571) * 0.066); lampBox.add(p); } }
const all = { fake: boy(), real: boy(), K: keeper(), glassCell: cell(), clara: mother(), dad: father(), maid: household('paper-maid'), servant: household('paper-servant') };
cam.add(all.glassCell.group); cast(all); for (const f of [all.fake, all.real, all.K]) castShadows(f.group);
place('shop', shop); place('hall', hall); place('lobby', lobby); place('booth', booth); place('yard', () => { const y = yard(), old = y.frame; y.sky = '#6f93c8'; y.frame = (dt) => { old(dt); if (S.watch) S.glowTo = Math.max(0, Math.min(1.2, 0.25 - (S.yaw + S.dy) * S.glowSide * 2.2)); }; return y; });
place('lane', lane); place('store', store); place('gallery', gallery); place('platform', platform); place('classroom', () => classroom(page.data.desks)); place('feast', () => feast(myName));
softer(page.store.get('soft', false)); A.volume(page.store.get('volume', 1)); front(); frame(0.016); title(); requestAnimationFrame(loop);
window.__T = { spoken: A.spoken, S, K, go, pick, pos, frame, Q, lower, blackout, title, get fake() { return all.fake; }, get real() { return all.real; }, get choice() { return choice; }, page, get haunt() { return haunt; }, get frames() { return stageNow.frames; }, get knock() { return stageNow.knocking; }, info: () => renderer.info.render, dark, cam, sets, stage, renderer, THREE };

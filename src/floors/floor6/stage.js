/* stage.js - the machine under Floor 6's story: camera, lights, the story's clock (wait, tween), words, choices, the cast,
   and what happens when you are caught. The places are in world.js and places.js, the story in act1.js ... act4.js. */
import * as THREE from 'three';
import * as A from './audio.js';
import { M } from './world.js';

export const $ = (id) => document.getElementById(id);
export const speed = Number(new URLSearchParams(location.search).get('speed')) || 1;
export const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
export const scene = new THREE.Scene(); scene.background = new THREE.Color('#020203'); scene.fog = new THREE.FogExp2('#020203', 0.065);
export const cam = new THREE.PerspectiveCamera(62, 1, 0.03, 60); scene.add(cam);
/* while the window grows or shrinks only the lens follows; the picture's size is set once, when it has stopped */
export const view = $('view'); let fitT = 0;
const size = () => renderer.setSize(view.clientWidth || 1, view.clientHeight || 1, false);
const fit = () => { cam.aspect = (view.clientWidth || 1) / (view.clientHeight || 1); cam.fov = cam.aspect < 1 ? 78 : 62; cam.updateProjectionMatrix(); clearTimeout(fitT); fitT = setTimeout(size, 90); }; new ResizeObserver(fit).observe(view); fit(); size();

function halo() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.25, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
/* ---------- lights: always the same five, moved about, so nothing recompiles */
export const amb = new THREE.HemisphereLight('#51637a', '#1a120b', 0.16); scene.add(amb);
export const lantern = new THREE.PointLight('#ff9d4a', 0, 11, 1.7); lantern.castShadow = true; lantern.shadow.mapSize.set(512, 512); lantern.shadow.camera.near = 0.12; lantern.shadow.camera.far = 11; lantern.shadow.bias = -0.004; lantern.shadow.normalBias = 0.03; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; const shardL = new THREE.PointLight('#8fc4ff', 0, 5, 1.8), L1 = new THREE.PointLight('#ffb468', 0, 9, 1.6), L2 = L1.clone(); scene.add(lantern, L1, L2); cam.add(shardL); shardL.position.set(0.2, -0.15, -0.4);
/* the shard in your hand */
export const shard = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.05, 5).translate(0, 0.025, 0), new THREE.MeshStandardMaterial({ color: '#6f8fae', emissive: '#69a8ff', emissiveIntensity: 0, flatShading: true, roughness: 0.15, metalness: 0.2 })); { const b = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.03, 5).rotateX(Math.PI).translate(0, -0.015, 0), shard.material); shard.add(b); const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: '#5f9dff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); h.scale.setScalar(0.22); shard.add(h); shard.userData.halo = h; } shard.position.set(0.3, -0.21, -0.5); shard.rotation.z = 0.3; cam.add(shard);
/* your breath in the cold. Felix has none */
const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: '#b9c6d6', transparent: true, opacity: 0, depthWrite: false })); cam.add(puff); let breathT = 0, sighAt = 4;
/* a lantern to carry */
export const lampBox = new THREE.Group();

/* the cast and the places. Places are built when the story first needs them, so the page opens at once */
export let fake, real, K, glassCell, page, haunt, clara, dad, maid, servant; export const others = []; /* Felix's mother and father, the household */
const built = new Map(), makers = {}; export const sets = {};
export const place = (name, make) => { makers[name] = make; Object.defineProperty(sets, name, { enumerable: true, get() { if (!built.has(name)) { const s = make(); s.name = name; built.set(name, s); } return built.get(name); } }); };
export const isBuilt = (name) => built.has(name);
export function cast(c) { ({ fake, real, K, glassCell, clara, dad, maid, servant } = c); others.push(clara, dad, maid, servant); scene.add(fake.group, real.group, K.group, K.debris, ...others.map((o) => o.group)); }
/* open a room's task; .ok turns true when the student has solved it and presses the button */
export const solved = (id) => { const t = { ok: false }; page.open(id, () => { t.ok = true; }); return t; };
export function card(html) { const c = $('card'); c.className = 'card'; c.hidden = !html; c.innerHTML = html || ''; }
export function link(c) { if (c.page) page = c.page; if (c.haunt) haunt = c.haunt; }
export const S = { set: null, yaw: 0, pitch: 0, dy: 0, dp: 0, bob: 0, shake: 0, moved: 0, lantern: 0, lanternTo: 0, glow: 0, glowTo: 0, ambient: 0.16, tickOn: true, tickV: 0.12, tickP: 0, tickLow: false, run: 0, t: 0, look: true, flick: 1, zoom: 1 };
export const pos = new THREE.Vector3(0, 1.6, 0.9);

/* ---------- the clock of the story: waits and tweens stop dead when another part is started */
export class Stale extends Error {}
const jobs = new Set();
export const wait = (s) => { const run = S.run; const p = new Promise((ok, no) => jobs.add({ run, t: s, ok, no, f: null })); p.catch(() => {}); return p; };
export const tween = (s, f) => { const run = S.run; const p = new Promise((ok, no) => jobs.add({ run, t: s, d: s, ok, no, f })); p.catch(() => {}); return p; };
export const ease = (x) => x * x * (3 - 2 * x), mix = (a, b, k) => a + (b - a) * k;

/* ---------- words */
export const say = (who, zh, en) => { const s = who && zh ? A.speak(zh) : 0; $('sub').innerHTML = zh ? `${who ? `<span class="who">${who}</span>` : ''}<b>${zh}</b><i>${en}</i>` : ''; return s; };
export const line = async (who, zh, en, s = 3) => { const voice = say(who, zh, en); await wait(Math.max(s, voice + 0.35)); say(); };
export const ask = (zh, en) => { $('ask').innerHTML = zh ? `${zh}<span class="en">${en}</span>` : ''; };
let black = 1; export const dark = (v) => { if (soft.on && v === 0 && black === 1) return void fade(0, 0.7).catch(() => {}); black = v; $('black').style.opacity = v; }; export const fade = (to, s = 0.8) => { const a = black; return tween(s, (k) => dark(mix(a, to, k))); };
export const FAKE = '菲利克斯 · 身边', REAL = '菲利克斯 · 门后', BOY = '菲利克斯';

/* ---------- sounds in writing, for a PC with no sound (and, in the corridor and the booth, for anyone who lost there once) */
export const hear = { on: false, help: false };
/* the softer mode (the title, main.js): the same story with no shocks. No face at once, no shaking, no flashing: the lamps go up and down slowly */
export const soft = { on: false };
let eased = null; function slowly(set, dt) {
    const all = [...(set?.lamps ?? []), ...(set?.cars ?? [])], snap = eased !== set || black > 0.98, go = (a, b, v) => (snap || a === undefined ? b : a + Math.max(-v * dt, Math.min(v * dt, b - a))); eased = set; const was = all.map((l) => l.on), amb0 = S.ambient;
    for (const l of all) l.on = l.slow = go(l.slow, l.on, 1.3); S.ambient = S.slowAmb = go(S.slowAmb, S.ambient, 0.8); return () => { all.forEach((l, i) => { l.on = was[i]; }); S.ambient = amb0; };
}
const WORDS = { tick: ['嗒', 'tick'], knock: ['咚', 'knock'], slam: ['砰！', 'slam'], scrape: ['嘶——', 'scraping'], towerBell: ['当——', 'bell'], 'horn-far': ['呜——', 'train horn'], giggle: ['嘻嘻……', 'giggling'], laugh: ['哈哈哈哈！', 'laughing'], slow: ['呵……呵……', 'a slow laugh'], stopped: ['〔滴答声停了〕', 'the ticking has stopped'] };
export function written(kind, p = 0, more) {
    if (!hear.on && !(hear.help && (kind === 'tick' || kind === 'stopped'))) return; const box = $('hear'); if (kind === 'whistle') return void notes(box, p, more).catch(() => {}); const w = WORDS[kind]; if (!w) return;
    const e = document.createElement('div'); e.className = kind; e.innerHTML = `${w[0]}<i>${w[1]}</i>`; e.style.left = `${50 + 40 * Math.max(-1, Math.min(1, p))}%`; box.append(e); while (box.children.length > 6) box.firstChild.remove(); setTimeout(() => e.remove(), kind === 'tick' ? 420 : kind === 'stopped' ? 2200 : 1000);
}
/* a whistle: one note at a time, to be counted */
async function notes(box, p, { notes: n, beat }) { const e = document.createElement('div'); e.className = 'notes'; e.style.left = `${50 + 34 * p}%`; e.innerHTML = '<b></b><i>口哨 whistling</i>'; box.append(e); try { for (let i = 0; i < n; i++) { e.firstChild.textContent += '♪'; await wait(beat); } await wait(1.4); } finally { e.remove(); } }
A.onSound(written);

/* ---------- choosing: click a thing in the room, press ← →, or a button */
export let choice = null; export const setChoice = (c) => { choice = c; }; const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
export const choose = (options, seconds = 0) => new Promise((ok, no) => {
    const run = S.run; choice = { run, options, ok, no, left: seconds || Infinity };
    $('pick').replaceChildren(...options.filter((o) => o.zh).map((o) => { const b = document.createElement('button'); b.innerHTML = `${o.zh}<span class="en">${o.en}</span>`; b.onclick = () => pick(o.id); return b; }));
});
export const pick = (id) => { if (!choice) return; const c = choice; choice = null; $('pick').replaceChildren(); c.run === S.run ? c.ok(id) : c.no(new Stale()); };
const under = (e) => { if (!choice) return null; const r = view.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(ptr, cam); let best = null, far = Infinity; for (const o of choice.options) { const h = o.hit && ray.intersectObject(o.hit, true)[0], at = h ? h.distance - (o.hit.isSprite ? 100 : 0) /* a number wins over the box in front of it */ : Infinity; if (at < far) { far = at; best = o.id; } } return best; };
let drag = null;
$('c').addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, far: 0 }; try { $('c').setPointerCapture(e.pointerId); } catch {} if (knocking) knocking(); });
addEventListener('pointermove', (e) => { S.moved += Math.abs(e.movementX) + Math.abs(e.movementY); if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.abs(dx) + Math.abs(dy); S.dy = Math.max(-S.maxYaw, Math.min(S.maxYaw, S.dy + dx * 0.005)); S.dp = Math.max(-0.6, Math.min(0.6, S.dp + dy * 0.004)); } else $('c').style.cursor = under(e) ? 'pointer' : 'grab'; });
addEventListener('pointerup', (e) => { if (drag && drag.far < 8) { const id = under(e); if (id) pick(id); } drag = null; });
export const typing = () => !document.body.classList.contains('action');
addEventListener('keydown', (e) => { if (typing() || !$('card').hidden) return; S.moved += 60; if (choice?.options.some((o) => o.key)) { const o = choice.options.find((q) => q.key === e.key); if (o) return pick(o.id); } if (e.key === 'ArrowLeft') S.dy = Math.min(S.maxYaw, S.dy + 0.25); if (e.key === 'ArrowRight') S.dy = Math.max(-S.maxYaw, S.dy - 0.25); });
S.maxYaw = 1.3; export let knocking = null;

/* ---------- one frame */
export const tmp = new THREE.Vector3(), eye = new THREE.Vector3(); let tickT = 0, tickN = 0, hb = 0; S.heart = 0;
/* a weak PC: fewer pixels first, then no shadows, then fewer pixels again. Never goes back up */
export const Q = { tier: 0, t: 0, n: 0 };
export function lower() { Q.tier++; renderer.setPixelRatio([Math.min(devicePixelRatio || 1, 1.5), 1, 0.8, 0.62][Q.tier]); if (Q.tier === 2) { lantern.castShadow = false; document.body.classList.add('low'); } size(); }
function judge(dt) { if (document.hidden || dt >= 0.05 && Q.n < 3) return; Q.t += dt; Q.n++; if (Q.t < 2.5) return; const fps = Q.n / Q.t; Q.t = Q.n = 0; if (fps < 38 && Q.tier < 3) lower(); }
export function frame(dt) {
    S.t += dt;
    for (const j of [...jobs]) { if (j.run !== S.run) { jobs.delete(j); j.no(new Stale()); continue; } j.t -= dt; if (j.f) j.f(ease(Math.min(1, Math.max(0, 1 - j.t / j.d)))); if (j.t <= 0) { jobs.delete(j); j.ok(); } }
    if (choice && choice.left !== Infinity) { choice.left -= dt; S.left = choice.left; if (choice.left <= 0) pick('late'); }
    /* the clocks tick twice a second; alone, or from one side */
    tickT += dt; if (S.tickOn && tickT > 0.5) { tickT = 0; tickN++; A.tick(S.tickV * (tickN % 2 ? 1 : 0.7), S.tickP, S.tickLow); if (S.tickLow && S.tickV > 0.04) written('tick', S.tickP); }
    if (S.heart > 0) { hb += dt; if (hb > mix(1.15, 0.5, S.heart)) { hb = 0; A.heart(0.25 + 0.5 * S.heart); } }
    const set = S.set, back = soft.on ? slowly(set, dt) : null; if (back) { S.flick = 1; S.shake = 0; } set?.frame?.(dt);
    if (set?.pend && !S.freezePend) set.pend.forEach((p, i) => { p.rotation.x = S.tickOn ? Math.sin(S.t * Math.PI * 2 + (i % 2) * Math.PI) * 0.22 : p.rotation.x * 0.98; });
    /* it knocks, three times, and waits */
    if (set?.feet) { if (S.politely) { S.knockAt -= dt; if (S.knockAt <= 0) { S.knockN = (S.knockN || 0) + 1; A.knock(0.5, 0.42); S.rattle = 0.45; if (S.knockN >= 3) { S.knockN = 0; S.knockAt = 4.5 + Math.random() * 4; } else S.knockAt = 0.5; } } S.rattle = Math.max(0, (S.rattle || 0) - dt * 4); set.doors[1].hinge.rotation.y = Math.sin(S.t * 70) * 0.012 * S.rattle; set.feet.forEach((f, i) => { f.position.x = 0.95 + [-0.13, 0.11][i] + Math.sin(S.t * 0.21) * 0.16; }); }
    if (S.breath) { breathT += dt; sighAt -= dt; if (breathT > 3.6) { breathT = 0; /* every breath is seen, few are heard */ if (sighAt <= 0) { sighAt = 16 + Math.random() * 10; A.breath(0.03); } } const k = breathT / 2.2; puff.material.opacity = k < 1 ? Math.sin(k * Math.PI) * 0.16 : 0; puff.position.set(0.02 + k * 0.05, -0.17 + k * 0.07, -0.55 - k * 0.35); puff.scale.setScalar(0.12 + k * 0.42); } else puff.material.opacity = 0;
    /* the camera */
    const sh = S.shake; cam.position.set(pos.x + (Math.random() - 0.5) * sh, pos.y + Math.abs(Math.sin(S.bob)) * 0.055 + Math.sin(S.t * 1.3) * 0.006 + (Math.random() - 0.5) * sh, pos.z); const fv = (cam.aspect < 1 ? 78 : 62) / S.zoom; if (Math.abs(cam.fov - fv) > 0.01) { cam.fov = fv; cam.updateProjectionMatrix(); } cam.rotation.set(S.pitch + S.dp, S.yaw + S.dy, Math.sin(S.bob) * 0.008, 'YXZ');
    /* the lights */
    S.lantern += (S.lanternTo - S.lantern) * Math.min(1, dt * 6); const fl = 0.9 + 0.1 * Math.sin(S.t * 9) * Math.sin(S.t * 5.3); lantern.intensity = S.lantern * 7 * fl * S.flick; lampBox.visible = S.lantern > 0.02 && !!lampBox.parent; if (lampBox.parent) { lampBox.getWorldPosition(tmp); lantern.position.copy(tmp); lantern.position.z += 0.16; } lampBox.userData.glow?.color.setRGB(1.6 * S.lantern * fl * S.flick, 0.85 * S.lantern * fl * S.flick, 0.35 * S.lantern * S.flick);
    S.glow += (S.glowTo - S.glow) * Math.min(1, dt * 4); const gl = S.glow * (0.8 + 0.2 * Math.sin(S.t * 6)); shardL.intensity = gl * 1.6; shard.material.emissiveIntensity = 0.05 + gl * 1.5; shard.userData.halo.material.opacity = Math.min(1, gl * 0.8); shard.rotation.y = S.t * 0.4;
    const lit = (set?.lamps ?? []).filter((l) => l.on > 0.01).sort((a, b) => a.pos.distanceToSquared(pos) - b.pos.distanceToSquared(pos));
    for (const l of set?.lamps ?? []) { const c = l.red ? [1.1, 0.16, 0.06] : l.cool ? [1, 1.15, 1.05] : [1.5, 0.85, 0.4]; l.m.color.setRGB(c[0] * l.on + 0.02, c[1] * l.on + 0.02, c[2] * l.on + 0.02); }
    [L1, L2].forEach((L, i) => { const l = lit[i]; if (!l) { L.intensity = 0; return; } L.position.copy(l.pos); L.color.set(l.red ? '#ff5a34' : l.cool ? '#cfe6dc' : '#ffab5c'); L.intensity = l.on * l.power; });
    amb.intensity = S.ambient; amb.color.set(set?.sky ?? '#51637a'); M.glass.color.setScalar(Math.min(1, 0.04 + (L1.intensity + lantern.intensity) * 0.3));
    /* the figures */
    cam.getWorldPosition(eye); for (const b of [fake, real]) if (b.group.visible) { let k = 0; b.group.getWorldPosition(tmp); tmp.y += 1; if (S.lantern > 0.01) k += (S.lantern * S.flick) / (0.55 + lantern.position.distanceToSquared(tmp) * 0.5); for (const L of [L1, L2]) k += (L.intensity * 0.09) / (0.3 + L.position.distanceToSquared(tmp) * 0.12); b.light(Math.min(0.85, k) * (b.dim ?? 1), b.cool ?? gl * 0.7 + S.ambient * 0.35); b.frame(dt, b.eyeOn === false ? null : eye); }
    K.frame(dt); for (const o of others) if (o.group.visible) o.frame?.(dt, eye);
    renderer.render(scene, cam); back?.();
}
let last = 0; export let frames = 0; export function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; frames++; if (S.frozen) return; judge(dt); const n = Math.max(1, Math.round(speed)); for (let i = 0; i < n; i++) frame(dt * (speed / n)); }

/* who throws a shadow by the lantern: solid things, not the thousand clocks, not glass, not light */
const shaded = new WeakSet(); function shade(g) { if (shaded.has(g)) return; shaded.add(g); g.traverse((o) => { if (!o.isMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m.isMeshStandardMaterial) { o.receiveShadow = true; if (!o.isInstancedMesh && !o.userData.still && !m.transparent && o.geometry.type !== 'PlaneGeometry') o.castShadow = true; } }); }
export const castShadows = (g) => g.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
/* ---------- stage */
export function stage(set) { if (S.set) scene.remove(S.set.group); S.set = set; shard.visible = true; scene.add(set.group); for (const l of set.lamps) l.on = 1; for (const d of set.doors ?? []) d.hinge.rotation.y = 0; fake.group.visible = real.group.visible = K.group.visible = false; for (const o of others) { o.group.visible = false; o.group.scale.setScalar(1); o.reset?.(); } for (const b of [fake, real]) { b.smile.value = 0; b.pose.stare = 0; b.pose.raise = 0; b.group.scale.set(1, 1, 1); b.dim = 1; b.cool = undefined; b.eyeOn = true; b.ghost(0); } K.hands.forEach((h) => { h.visible = false; }); Object.assign(K.want, { walk: 0, reach: 0, bend: 0, tilt: 0, spread: 0 }); K.snap(); K.group.position.set(0, 0, 0); K.group.rotation.set(0, 0, 0); glassCell.group.visible = false; knocking = null; lampBox.removeFromParent(); ask(); say(); S.dy = S.dp = 0; S.yaw = S.pitch = 0; S.maxYaw = 1.3; S.shake = 0; S.zoom = 1; S.breath = false; S.freezePend = false; S.bob = 0; shard.visible = true; $('black').style.background = '#000'; A.ambience(null); if (Q.tier < 2) for (const b of [set.group]) shade(b); K.grin(false); S.flick = 1; S.heart = 0; S.tickOn = true; S.tickP = 0; S.tickLow = false; S.tickV = 0.12; S.ambient = 0.16; S.glowTo = 0; S.lanternTo = 0; A.hush(1); A.dread(0.2); scene.fog.color.set('#020203'); scene.background.set('#020203'); scene.fog.density = 0.065; pos.set(0, 1.6, 0.9); }
export const giveLantern = (b, x = 0.27) => { b.group.add(lampBox); lampBox.position.set(x, 0.5, 0.12); };
export const faceTo = (g, x, z) => { g.rotation.y = Math.atan2(x - g.position.x, z - g.position.z); };
/* its face, at once, right in front of you. Softer: it is only there, some steps away, and the light goes */
export async function lunge() {
    if (soft.on) { dark(1); const yaw = S.yaw + S.dy; K.group.visible = true; K.group.rotation.set(0, yaw, 0); Object.assign(K.want, { bend: 0.1, reach: 0, spread: 0, tilt: 0.15, walk: 0 }); K.snap(); S.dp = 0; S.pitch = 0; S.zoom = 1; K.group.position.set(pos.x - Math.sin(yaw) * 2.1, pos.y - 2.4, pos.z - Math.cos(yaw) * 2.1); S.ambient = 0.3; S.glowTo = S.glow = 0.8; await fade(0, 1.6); await wait(1); await fade(1, 1.2); A.hush(0, 0.3); return; }
    const yaw = S.yaw + S.dy; K.group.visible = true; K.group.rotation.set(0, yaw, 0); Object.assign(K.want, { bend: 0, reach: 0.9, spread: 1, tilt: 0.35, walk: 0 }); K.snap(); K.grin(true);
    S.dp = 0; S.pitch = 0; S.zoom = 1; const f = (d) => K.group.position.set(pos.x - Math.sin(yaw) * d, pos.y - 2.63, pos.z - Math.cos(yaw) * d); S.ambient = 0.3; S.glowTo = S.glow = 1.4; dark(0); A.sting(1); S.shake = 0.03;
    await tween(0.16, (k) => f(mix(1.5, 0.48, k))); await wait(0.6); S.shake = 0; dark(1); A.hush(0);
}
/* caught: you wake up behind the glass of a clock */
export async function caught(zh = '你被关进了钟里。', en = 'You are inside a clock.') {
    if (soft.on) { A.hush(0, 0.4); await fade(1, 1); } else await lunge();
    await wait(0.9); stage(sets.shop); pos.set(-2.15, 2.25, -1.0); S.yaw = -1.75; S.pitch = -0.32; S.maxYaw = 0.12; glassCell.group.visible = true; glassCell.draw(0); S.lanternTo = 0; K.group.visible = true; K.group.position.set(1.3, 0, 1.1); K.group.rotation.y = -1.9; S.tickV = 0.3; S.tickLow = true; ask(`${zh} 敲玻璃！`, `${en} Click to knock on the glass!`); await fade(0, 0.7);
    let n = 0; const run = S.run; await Promise.race([new Promise((ok) => { knocking = () => { if (run !== S.run) return; n++; A.glass(); S.shake = 0.02; setTimeout(() => { S.shake = 0; }, 120); glassCell.draw(Math.min(3, n)); if (n >= 3) ok(); }; }), wait(9)]);
    knocking = null; ask(); A.sample('gate', { v: 0.5 }); say(REAL.split(' ')[0], '我拉你出来！再试一次。', 'I’ve got you! Try again.'); await fade(1, 1.1); await wait(0.7); say();
}


/* places.js - the places of the full floor: the snowy lane, the room of a thousand clocks, the drawings, the platform with
   the last train, the classroom, and the family's table in the snow. Station and courtyard are Floors 4 and 5's own rooms. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakedRoom } from '../../engine/assets/bakedRoom.ts';
import { drawings, prop } from './art.js';
import { person, stranger } from './sketch.js';
import { box, clocks, dial, door, grime, H, lamp, M, mesh, plane, planks, rnd, shell, tex } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const flat = (color) => new THREE.MeshBasicMaterial({ color });
/* a canvas you can draw on again */
export function board(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return { g, w, h, map, draw(f) { g.setTransform(1, 0, 0, 1, 0, 0); f(g, w, h); map.needsUpdate = true; } }; }
export const CJK = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif', MONO = 'ui-monospace,Menlo,Consolas,monospace';
export const word = (g, s, x, y, font, color, align = 'center') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };

/* a room modelled for an earlier floor. Its baked light is turned down, and our own lamps light it as well */
export function oldRoom(name, level) {
    const r = bakedRoom(name), own = new Map(), lit = [];
    r.group.traverse((o) => { if (!o.isMesh) return; const one = (m) => { if (!m.userData.baked) return m; if (!own.has(m)) { const n = new THREE.MeshStandardMaterial({ map: m.map, color: m.color, lightMap: m.lightMap, lightMapIntensity: m.lightMapIntensity * level, roughness: 0.8, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, side: m.side }); n.userData.base = m.lightMapIntensity; own.set(m, n); lit.push(n); } return own.get(m); }; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); o.receiveShadow = true; });
    return { r, group: r.group, level(k) { for (const m of lit) m.lightMapIntensity = m.userData.base * k; } };
}
export function snowfall(g, n, w, h, d, at = [0, 0, 0]) {
    const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (rnd() - 0.5) * w; p[i * 3 + 1] = rnd() * h; p[i * 3 + 2] = (rnd() - 0.5) * d; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); const dot = tex(32, 32, (q) => { const r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 32, 32); });
    const f = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, color: '#aebccd', size: 0.05, transparent: true, opacity: 0.8, depthWrite: false })); f.position.set(...at); f.frustumCulled = false; g.add(f);
    return (dt) => { for (let i = 0; i < n; i++) { p[i * 3 + 1] -= dt * (0.35 + (i % 7) * 0.06); p[i * 3] += dt * 0.1; if (p[i * 3 + 1] < 0) p[i * 3 + 1] = h; if (p[i * 3] > w / 2) p[i * 3] = -w / 2; } geo.attributes.position.needsUpdate = true; };
}

/* ---------------------------------------------------------------- the lane */
export function lane() {
    const g = new THREE.Group(); plane(30, 40, M.snow, g, [0, 0, -4], [-H, 0, 0]);
    for (const s of [-1, 1]) { const w = plane(22, 3.4, M.brick, g, [s * 2.9, 1.7, 3], [0, -s * H, 0]); w.receiveShadow = true; box(0.5, 0.16, 22, M.iron, s * 3.0, 3.45, 3, g); box(0.56, 0.1, 22, M.snow, s * 3.0, 3.57, 3, g); }
    /* the workshop at the end of it */
    const z = -8; plane(2.5, 4.4, M.brick, g, [-2.05, 2.2, z], [0, 0, 0]); plane(9, 2, M.brick, g, [0, 3.45, z], [0, 0, 0]); plane(2.6, 4.4, M.brick, g, [2.0, 2.2, z], [0, 0, 0]);
    const d = door(g, 0, z + 0.05, { w: 1.1, h: 2.25, side: -1 }); box(8, 0.2, 1.5, M.iron, 0, 4.35, z + 0.5, g); box(8, 0.14, 1.55, M.snow, 0, 4.5, z + 0.5, g);
    const win = tex(256, 256, (q) => { const r = q.createRadialGradient(120, 150, 10, 128, 128, 190); r.addColorStop(0, '#ffcf7d'); r.addColorStop(1, '#8a4413'); q.fillStyle = r; q.fillRect(0, 0, 256, 256); q.fillStyle = '#1a0f07'; for (const x of [0, 80, 168, 246]) q.fillRect(x, 0, 10, 256); for (const y of [0, 80, 168, 246]) q.fillRect(0, y, 256, 10); });
    plane(0.95, 1.1, new THREE.MeshBasicMaterial({ map: win }), g, [1.75, 1.65, z + 0.03], [0, 0, 0]); box(1.15, 0.1, 0.16, M.snow, 1.75, 1.06, z + 0.08, g);
    const sign = board(512, 128); sign.draw((q, w, h) => { q.fillStyle = '#2b1a0e'; q.fillRect(0, 0, w, h); word(q, '修 钟', 256, 50, `600 66px ${CJK}`, '#b48a4a'); word(q, 'CLOCKS REPAIRED', 256, 104, '500 22px Georgia,serif', '#8f6d3c'); }); plane(1.7, 0.42, new THREE.MeshStandardMaterial({ map: sign.map, roughness: 0.7 }), g, [0, 2.78, z + 0.05], [0, 0, 0]);
    clocks(g, [[-1.7, 2.1, z + 0.1, 0, 0.34]]);
    const lamps = [{ pos: V(1.75, 1.7, z + 0.9), on: 1, m: flat('#ffb765'), power: 3.5 }]; const snow = snowfall(g, 700, 9, 5, 18, [0, 0, -1]);
    return { group: g, lamps, doors: [d], door: d, sky: '#6f93c8', frame: snow };
}

/* ---------------------------------------------------------------- room 1: a thousand clocks and the wall of drawers */
export function store() {
    const g = new THREE.Group(), w = 5.6, h = 3.3, z0 = 2.8, z1 = -2.9; shell(g, w, h, z0, z1); plane(w, h, M.wall, g, [0, h / 2, z1], [0, 0, 0]);
    const cols = 9, rows = 6, cw = 0.34, ch = 0.24, x0 = -cols * cw / 2, y0 = 0.28, T = { c: 5, r: 3 };
    const name = (c, r) => `0x${(0x1a00 + (rows - 1 - r) * 0x40 + c * 4).toString(16).toUpperCase()}`;
    const front = (q, x, y, W, Hh, s, hot) => { q.fillStyle = '#4a2d18'; q.fillRect(x, y, W, Hh); for (let i = 0; i < 12; i++) { q.fillStyle = `rgba(0,0,0,${rnd() * 0.25})`; q.fillRect(x, y + rnd() * Hh, W, 1 + rnd() * 3); } q.strokeStyle = '#1a0e06'; q.lineWidth = 7; q.strokeRect(x + 3, y + 3, W - 6, Hh - 6); q.strokeStyle = 'rgba(150,100,55,.35)'; q.lineWidth = 2; q.strokeRect(x + 9, y + 9, W - 18, Hh - 18); q.fillStyle = hot ? '#d8b878' : '#b39a66'; q.fillRect(x + W * 0.2, y + Hh * 0.2, W * 0.6, Hh * 0.32); word(q, s, x + W / 2, y + Hh * 0.37, `700 ${Hh * 0.24}px ${MONO}`, '#1b1207'); q.fillStyle = '#8a6a30'; q.beginPath(); q.arc(x + W / 2, y + Hh * 0.74, Hh * 0.075, 0, 7); q.fill(); };
    const wall = tex(cols * 170, rows * 120, (q) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { if (c === T.c && r === T.r) { q.fillStyle = '#000'; q.fillRect(c * 170, (rows - 1 - r) * 120, 170, 120); } else front(q, c * 170, (rows - 1 - r) * 120, 170, 120, name(c, r)); } });
    box(cols * cw + 0.14, rows * ch + 0.14, 0.5, M.door, 0, y0 + (rows * ch) / 2, z1 + 0.25, g); plane(cols * cw, rows * ch, new THREE.MeshStandardMaterial({ map: wall, roughness: 0.6 }), g, [0, y0 + (rows * ch) / 2, z1 + 0.505], [0, 0, 0]); box(cols * cw + 0.3, 0.06, 0.6, M.door, 0, y0 + rows * ch + 0.1, z1 + 0.28, g);
    /* the one drawer that opens */
    const drawer = new THREE.Group(); drawer.position.set(x0 + (T.c + 0.5) * cw, y0 + (T.r + 0.5) * ch, z1 + 0.5); g.add(drawer); const f = tex(340, 240, (q) => front(q, 0, 0, 340, 240, name(T.c, T.r), true)); mesh(new THREE.PlaneGeometry(cw - 0.01, ch - 0.01), new THREE.MeshStandardMaterial({ map: f, roughness: 0.6 }), 0, 0, 0.012, drawer); for (const s of [-1, 1]) box(0.012, ch * 0.8, 0.34, M.door, s * (cw / 2 - 0.02), -0.01, -0.17, drawer); box(cw - 0.04, 0.012, 0.34, M.door, 0, -ch / 2 + 0.03, -0.17, drawer);
    const key = new THREE.Group(); key.position.set(0, -0.03, -0.12); key.visible = false; drawer.add(key); mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 20), M.brass, 0, 0.07, 0, key); mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.1, 8), M.brass, 0, -0.01, 0, key); box(0.03, 0.01, 0.008, M.brass, 0.016, -0.05, 0, key); box(0.022, 0.01, 0.008, M.brass, 0.013, -0.03, 0, key);
    const tag = board(128, 80), tagM = mesh(new THREE.PlaneGeometry(0.15, 0.094), new THREE.MeshBasicMaterial({ map: tag.map, color: '#d8c9a4' }), 0.11, 0.05, 0.01, key); void tagM;
    const spots = []; const put = (x, z, ry, n) => { for (let i = 0, k = 0; i < 900 && k < n; i++) { const r = 0.06 + rnd() * rnd() * 0.22, u = rnd(), y = 0.35 + rnd() * 2.75, px = ry === 0 ? -2.65 + u * 5.3 : x, pz = ry === 0 ? z : z1 + 0.2 + u * 5.3; if (ry === 0 && Math.abs(px) < 1.8 && y < 2.05 + r) continue; if (spots.every((q) => q[3] !== ry || Math.hypot(q[0] - px, q[1] - y, q[2] - pz) > (q[4] + r) * 1.18)) { spots.push([px, y, pz, ry, r]); k++; } } }; put(-2.77, 0, H, 150); put(2.77, 0, -H, 150); put(0, z1 + 0.03, 0, 70); clocks(g, spots);
    const pend = []; for (const z of [-1.6, -0.5, 0.6]) for (const s of [-1, 1]) { const q = new THREE.Group(); q.position.set(s * 2.55, 1.9, z); g.add(q); mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 6), M.brass, 0, -0.5, 0, q); mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 20).rotateZ(H), M.brass, 0, -1.05, 0, q); pend.push(q); }
    const lamps = [lamp(g, 0, 2.6, -0.9)]; lamps[0].power = 5;
    return { group: g, lamps, pend, drawer, key, tag: (n) => tag.draw((q, W, Hh) => { q.fillStyle = '#cdbb8e'; q.fillRect(0, 0, W, Hh); word(q, String(n), W / 2, Hh / 2 + 2, `700 62px ${MONO}`, '#1b1207'); }) };
}

/* ---------------------------------------------------------------- room 2: the drawings */
export function gallery() {
    const g = new THREE.Group(), w = 6.4, h = 3.4, z1 = -2.6; shell(g, w, h, 3, z1); plane(w, h, M.wall, g, [0, h / 2, z1], [0, 0, 0]); const frames = [];
    const frame = (x, y, W, Hh, map) => { const q = new THREE.Group(); q.position.set(x, y, z1 + 0.04); q.rotation.z = (rnd() - 0.5) * 0.035; g.add(q); box(W + 0.1, Hh + 0.1, 0.04, M.door, 0, 0, 0, q); const paper = mesh(new THREE.PlaneGeometry(W, Hh), new THREE.MeshStandardMaterial({ map, roughness: 1 }), 0, 0, 0.022, q); const ghost = new THREE.MeshStandardMaterial({ map: stranger(), transparent: true, opacity: 0, roughness: 1, depthWrite: false }), fig = mesh(new THREE.PlaneGeometry(Hh * 0.5, Hh), ghost, 0, 0, 0.026, q); const you = mesh(new THREE.PlaneGeometry(Hh * 0.45, Hh * 0.45), new THREE.MeshStandardMaterial({ map: person(), transparent: true, roughness: 1, depthWrite: false }), 0, -Hh * 0.28, 0.03, q); const f = { q, paper, ghost, fig, you, W, Hh }; frames.push(f); return f; };
    /* where you stand in each drawing, and where it stands behind you */
    const AT = [[0.18, -0.12], [-0.05, -0.3], [0.02, -0.3], [0.12, 0.32], [-0.16, 0.12], [0.2, 0.36], [0.12, 0.36]], XY = [[-2.4, 2.55], [-2.4, 1.75], [-2.4, 0.95], [0, 2.72], [2.4, 2.55], [2.4, 1.75], [2.4, 0.95]];
    drawings.forEach((map, i) => { const f = frame(...XY[i], 1.16, 0.65, map); f.you.position.x = AT[i][0] * 1.16; f.fig.position.x = AT[i][1] * 1.16; f.fig.position.y = -0.02; });
    const last = board(960, 540), big = frame(0, 1.62, 1.96, 1.1, last.map); big.fig.visible = big.you.visible = false;
    /* the brass counter */
    const num = board(256, 128); const cnt = new THREE.Group(); cnt.position.set(0, 0.86, z1 + 0.16); g.add(cnt); box(0.62, 0.34, 0.22, M.brass, 0, 0, 0, cnt); mesh(new THREE.PlaneGeometry(0.48, 0.24), new THREE.MeshBasicMaterial({ map: num.map, color: '#d9cfae' }), 0, 0, 0.115, cnt); mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 8), M.brass, 0, -0.5, -0.02, cnt); mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.05, 20), M.brass, 0, -0.84, 0, cnt);
    const lamps = [lamp(g, -1.5, 2.95, -1.2), lamp(g, 1.5, 2.95, -1.2)]; for (const l of lamps) l.power = 4.6;
    return { group: g, lamps, frames, last, count: (n, roll = 0) => num.draw((q, W, Hh) => { q.fillStyle = '#15110a'; q.fillRect(0, 0, W, Hh); [...String(n).padStart(2, '0')].forEach((c, i) => { q.fillStyle = '#efe6cc'; q.fillRect(14 + i * 118, 10, 110, 108); word(q, c, 69 + i * 118, 68 + (i ? roll : 0) * 60, `700 96px ${MONO}`, '#1b1207'); q.fillStyle = 'rgba(0,0,0,.35)'; q.fillRect(14 + i * 118, 63, 110, 2); }) }) };
}

/* ---------------------------------------------------------------- room 5: the platform, its dead end, and the last train */
export function platform() {
    const o = oldRoom('room5', 0.05), g = new THREE.Group(); g.add(o.group); const n = (k) => o.r.node(k);
    const hide = []; o.group.traverse((m) => { const k = m.userData?.name ?? m.name; if (/^(car_|car\b|carriage|train)/.test(k)) hide.push(m); }); for (const m of hide) m.visible = false;
    const X = 4.05, end = -24; /* the track */
    /* the dead end: a brick wall right across */
    const wall = plane(30, 12, new THREE.MeshStandardMaterial({ map: (() => { const t = M.brick.map.clone(); t.repeat.set(9, 5); return t; })(), roughness: 0.95 }), g, [2, 4, end], [0, 0, 0]);
    /* eight carriages, dark; each window is a lamp that can come on, with somebody in it */
    const face = (on) => tex(512, 128, (q) => { q.fillStyle = '#16301f'; q.fillRect(0, 0, 512, 128); grime(q, 512, 128, 14, 0.5); q.fillStyle = '#8d7a3a'; q.fillRect(0, 84, 512, 4); for (let i = 0; i < 6; i++) { const x = 22 + i * 81; q.fillStyle = on ? '#ffd48a' : '#07090a'; q.fillRect(x, 26, 60, 44); if (on) { q.fillStyle = 'rgba(40,18,4,.9)'; const u = x + 18 + ((i * 17) % 22); q.beginPath(); q.arc(u, 47, 8, 0, 7); q.fill(); q.fillRect(u - 11, 55, 22, 15); q.save(); q.translate(u + 9, 57); q.rotate(0.5 + (i % 3) * 0.35); q.fillRect(0, -22, 5, 24); q.restore(); } } });
    const darkM = new THREE.MeshStandardMaterial({ map: face(false), roughness: 0.7 }), litT = face(true), cars = [];
    for (let i = 0; i < 8; i++) { const c = new THREE.Group(); c.position.set(X + 1.35, 1.55, 0.6 - i * 2.95); g.add(c); box(2.5, 2.3, 2.8, M.black, 0, 0, 0, c); const a = plane(2.8, 2.3, darkM, c, [-1.26, 0, 0], [0, -H, 0]); const lm = new THREE.MeshBasicMaterial({ map: litT, transparent: true, opacity: 0 }), b = plane(2.8, 2.3, lm, c, [-1.27, 0, 0], [0, -H, 0]); void a; void b; const t = board(96, 64); t.draw((q, W, Hh) => { q.fillStyle = '#e9e6dc'; q.fillRect(0, 0, W, Hh); word(q, String(i + 1), W / 2, Hh / 2 + 2, `700 50px ${MONO}`, '#1c1c1a'); }); plane(0.42, 0.28, new THREE.MeshBasicMaterial({ map: t.map, color: '#77746c' }), c, [-1.29, -0.62, 0], [0, -H, 0]); cars.push({ group: c, lm, on: 0 }); }
    /* the lamps of the platform go out one by one */
    const lamps = []; for (const z of [0.4, -4, -8.4, -12.8, -17.2, -21.6]) lamps.push({ pos: V(-1.6, 3.1, z), on: 1, cool: true, m: flat('#fff'), power: 9, b: null }); for (const l of lamps) { l.b = box(1.2, 0.05, 0.12, l.m, l.pos.x, 3.5, l.pos.z, g); box(1.3, 0.05, 0.2, M.iron, l.pos.x, 3.56, l.pos.z, g); }
    /* the ticket in Felix's hand */
    const ticket = mesh(new THREE.PlaneGeometry(0.19, 0.12), new THREE.MeshBasicMaterial({ color: '#e8dcb8', side: THREE.DoubleSide })); ticket.name = 'ticket';
    /* the real train, for the end; and the bricks it throws */
    const train = new THREE.Group(); train.visible = false; g.add(train); const tm = prop('train-car'); if (tm) { for (let i = 0; i < 2; i++) { const c = tm.clone(true); c.rotation.y = -H; c.position.set(0, 0, -i * 15.2); train.add(c); } }
    const beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(128, 128, (q) => { const r = q.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,250,232,1)'); r.addColorStop(0.2, 'rgba(255,236,190,.6)'); r.addColorStop(1, 'rgba(255,220,160,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); }), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); beam.scale.setScalar(5); beam.position.set(0, 2.5, 0.4); train.add(beam);
    const N = 260, bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.16, 0.2), new THREE.MeshStandardMaterial({ color: '#7a6a60', roughness: 1 }), N), v = [], dm = new THREE.Object3D(); bricks.visible = false; bricks.frustumCulled = false; g.add(bricks); let flying = 0;
    return {
        group: g, lamps, cars, ticket, train, beam, wall, X, end, level: o.level, node: n, sky: '#51637a',
        light(i, k) { const c = cars[i]; c.on = k; c.lm.opacity = k; },
        burst() { wall.visible = false; bricks.visible = true; flying = 4; v.length = 0; for (let i = 0; i < N; i++) v.push({ p: V(X - 3 + rnd() * 7, rnd() * 4.4, end), s: V((rnd() - 0.6) * 9, 1 + rnd() * 5, 6 + rnd() * 15), r: rnd() * 6 }); },
        reset() { wall.visible = true; bricks.visible = false; train.visible = false; flying = 0; cars.forEach((_, i) => { this.light(i, 0); cars[i].group.visible = true; }); },
        frame(dt) { if (flying <= 0) return; flying -= dt; v.forEach((b, i) => { b.s.y -= 9.8 * dt; b.p.addScaledVector(b.s, dt); if (b.p.y < 0.08) { b.p.y = 0.08; b.s.set(b.s.x * 0.5, 0, b.s.z * 0.5); } else b.r += dt * 7; dm.position.copy(b.p); dm.rotation.set(b.r, b.r * 0.7, 0); dm.updateMatrix(); bricks.setMatrixAt(i, dm.matrix); }); bricks.instanceMatrix.needsUpdate = true; },
    };
}

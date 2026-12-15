/* world.js - the four places of the test, in simple shapes: the workshop, the corridor, the ticket booth, the courtyard. */
import * as THREE from 'three';
let seed = 1936; export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function tex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; }
const grime = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = 10 + rnd() * 70, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,0,${a * rnd()})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } };
const planks = (base) => (g, w, h) => { const n = 8, s = w / n; for (let i = 0; i < n; i++) { g.fillStyle = base; g.fillRect(i * s, 0, s, h); g.fillStyle = `rgba(0,0,0,${rnd() * 0.35})`; g.fillRect(i * s, 0, s, h); for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.22})`; g.fillRect(i * s + rnd() * s, 0, 1 + rnd() * 1.5, h); } g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(i * s, 0, 2, h); } grime(g, w, h, 20, 0.5); };
const bricks = (base, mortar) => (g, w, h) => { g.fillStyle = mortar; g.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) { g.fillStyle = base; const x = c * (w / 8) + (r % 2 ? w / 16 : 0), y = (r * h) / 16; g.fillRect(x + 1.5, y + 1.5, w / 8 - 3, h / 16 - 3); g.fillStyle = `rgba(0,0,0,${rnd() * 0.4})`; g.fillRect(x + 1.5, y + 1.5, w / 8 - 3, h / 16 - 3); } grime(g, w, h, 24, 0.5); };
export const M = {};
export function dial(size = 256, { blank = false, mirror = false } = {}) {
    return tex(size, size, (g) => {
        const s = size / 256; g.scale(s, s); g.translate(128, 128); if (mirror) g.scale(-1, 1);
        g.fillStyle = '#d8cfb6'; g.beginPath(); g.arc(0, 0, 126, 0, 7); g.fill(); if (blank) return;
        g.fillStyle = g.strokeStyle = '#1a140c'; g.font = '600 25px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => g.fillText(n, Math.sin((i * Math.PI) / 6) * 98, -Math.cos((i * Math.PI) / 6) * 98));
        const hand = (a, l, w) => { g.save(); g.rotate(a); g.lineWidth = w; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -l); g.stroke(); g.restore(); };
        hand((-0.5 / 60) * Math.PI * 2, 58, 7); hand((-1 / 60) * Math.PI * 2, 86, 4);
    });
}
export function materials() {
    const std = (map, color = '#fff', rough = 0.9, metal = 0) => new THREE.MeshStandardMaterial({ map, color, roughness: rough, metalness: metal });
    M.wall = std(tex(512, 512, planks('#4b3626'), 2, 1)); M.floor = std(tex(512, 512, planks('#3a2a1d'), 1, 4), '#fff', 0.55); M.ceil = std(tex(512, 512, planks('#2c2119'), 1, 4));
    M.door = std(tex(256, 512, planks('#5a3a22')), '#fff', 0.6); M.brass = std(null, '#a07a3a', 0.35, 0.85); M.iron = std(null, '#2a2826', 0.5, 0.7); M.black = new THREE.MeshBasicMaterial({ color: '#000' });
    M.tile = std(tex(512, 512, (g, w, h) => { g.fillStyle = '#5c6a63'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = y > 4 ? '#3f6a58' : '#b5bcb4'; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); g.fillStyle = `rgba(0,0,0,${rnd() * 0.18})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } grime(g, w, h, 30, 0.5); }, 4, 1), '#fff', 0.4);
    M.brick = std(tex(512, 512, bricks('#6b7076', '#3b3e42'), 3, 2)); M.snow = std(tex(256, 256, (g, w, h) => { g.fillStyle = '#c9d4e2'; g.fillRect(0, 0, w, h); grime(g, w, h, 30, 0.12); }, 4, 4), '#fff', 1);
    M.dial = std(dial(), '#fff', 0.5); M.paper = std(null, '#b8ad92', 0.9);
    M.glass = new THREE.MeshBasicMaterial({ map: tex(256, 256, (g, w, h) => { g.fillStyle = 'rgba(120,125,120,.16)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(200,200,185,${rnd() * 0.13})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 5); } }), transparent: true, depthWrite: false });
}
const mesh = (g, m, x = 0, y = 0, z = 0, parent) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent?.add(o); return o; };
const box = (w, h, d, m, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
const plane = (w, h, m, p, pos, rot) => { const o = mesh(new THREE.PlaneGeometry(w, h), m, ...pos, p); o.rotation.set(...rot); return o; };
const H = Math.PI / 2;
/* a room shell, open side none: w wide, h high, from z0 (near) to z1 (far) */
function shell(p, w, h, z0, z1, m = M, ends = true) { const d = z0 - z1, c = (z0 + z1) / 2; plane(w, d, m.floor, p, [0, 0, c], [-H, 0, 0]); plane(w, d, m.ceil, p, [0, h, c], [H, 0, 0]); plane(d, h, m.wall, p, [-w / 2, h / 2, c], [0, H, 0]); plane(d, h, m.wall, p, [w / 2, h / 2, c], [0, -H, 0]); if (ends) plane(w, h, m.wall, p, [0, h / 2, z0], [0, Math.PI, 0]); }
/* a door that can swing: hinge on its left (side -1) or right (1) edge */
function door(p, x, z, { w = 0.95, h = 2.1, side = -1, plate } = {}) {
    for (const s of [-1, 1]) box(0.1, h + 0.1, 0.16, M.iron, x + s * (w / 2 + 0.05), h / 2 + 0.05, z, p); box(w + 0.2, 0.1, 0.16, M.iron, x, h + 0.05, z, p); plane(w, h, M.black, p, [x, h / 2, z - 0.03], [0, 0, 0]);
    const hinge = new THREE.Group(); hinge.position.set(x + (side * w) / 2, 0, z + 0.03); p.add(hinge); const leaf = box(w, h, 0.06, M.door, (-side * w) / 2, h / 2, 0, hinge); for (const y of [0.45, 1.65]) box(w * 0.94, 0.07, 0.02, M.iron, (-side * w) / 2, y, 0.04, hinge); mesh(new THREE.SphereGeometry(0.035, 12, 8), M.brass, -side * (w - 0.1), 1.02, 0.07, hinge);
    if (plate) { const t = tex(256, 64, (g) => { g.fillStyle = '#8e6d33'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1b1207'; g.font = '700 38px ui-monospace,Menlo,Consolas,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(plate, 128, 34); }); mesh(new THREE.PlaneGeometry(0.34, 0.085), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.4 }), (-side * w) / 2, 1.45, 0.035, hinge); }
    /* clicking near the door is enough */
    const hit = plane(w + 0.7, h + 0.5, new THREE.MeshBasicMaterial({ visible: false }), p, [x, h / 2, z + 0.12], [0, 0, 0]);
    return { hinge, leaf, hit, x, z, side };
}
function clocks(p, spots) {
    const n = spots.length, rim = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.09, 1.12, 0.22, 28).rotateX(H), M.brass, n), face = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 28).translate(0, 0, 0.115), M.dial, n), o = new THREE.Object3D();
    spots.forEach(([x, y, z, ry, s], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, (rnd() - 0.5) * 0.08); o.scale.setScalar(s); o.updateMatrix(); rim.setMatrixAt(i, o.matrix); face.setMatrixAt(i, o.matrix); }); rim.frustumCulled = face.frustumCulled = false; p.add(rim, face);
}
function lamp(p, x, y, z) { const m = new THREE.MeshBasicMaterial({ color: '#ffb765' }); mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 5), M.iron, x, y + 0.28, z, p); const b = mesh(new THREE.SphereGeometry(0.055, 12, 10), m, x, y, z, p); const sh = mesh(new THREE.ConeGeometry(0.2, 0.13, 18, 1, true), M.iron, x, y + 0.1, z, p); sh.material = M.iron; return { pos: new THREE.Vector3(x, y - 0.05, z), on: 1, m, b, power: 5 }; }

export function shop() {
    const g = new THREE.Group(), w = 5, h = 3.1, z0 = 2.6, z1 = -3.2; shell(g, w, h, z0, z1);
    /* the end wall with the locked door; its window looks into the dark store room */
    plane(1.9, h, M.wall, g, [-1.55, h / 2, z1], [0, 0, 0]); plane(1.9, h, M.wall, g, [1.55, h / 2, z1], [0, 0, 0]); plane(1.2, h - 2.15, M.wall, g, [0, 2.15 + (h - 2.15) / 2, z1], [0, 0, 0]);
    const dw = 1.0, y0 = 0.95, y1 = 1.55, ww = 0.62; box(dw, y0, 0.07, M.door, 0, y0 / 2, z1 + 0.02, g); box(dw, 2.1 - y1, 0.07, M.door, 0, y1 + (2.1 - y1) / 2, z1 + 0.02, g); for (const s of [-1, 1]) { box((dw - ww) / 2, y1 - y0, 0.07, M.door, s * (ww / 2 + (dw - ww) / 4), (y0 + y1) / 2, z1 + 0.02, g); box(0.1, 2.15, 0.18, M.iron, s * 0.55, 1.07, z1, g); } box(1.2, 0.08, 0.18, M.iron, 0, 2.13, z1, g); box(0.5, 0.06, 0.06, M.iron, 0.22, 0.8, z1 + 0.09, g);
    const pane = plane(ww, y1 - y0, M.glass, g, [0, (y0 + y1) / 2, z1 + 0.03], [0, 0, 0]);
    const back = new THREE.MeshBasicMaterial({ color: '#0a1016' }); plane(2, 2.6, back, g, [0, 1.3, z1 - 1.5], [0, 0, 0]);
    const s = []; const put = (x, z, ry) => { for (let i = 0; i < 400 && s.length < 400; i++) { const r = 0.07 + rnd() * rnd() * 0.2, u = rnd(), y = 0.75 + rnd() * 2.15; const px = ry === 0 ? -2.3 + u * 4.6 : x, pz = ry === 0 ? z : z1 + 0.3 + u * 5.2; if (ry === 0 && Math.abs(px) < 0.85 && y < 2.45) continue; if (s.every((q) => q[3] !== ry || Math.hypot(q[0] - px, q[1] - y, q[2] - pz) > (q[4] + r) * 1.22)) s.push([px, y, pz, ry, r]); } }; put(-2.47, 0, H); put(2.47, 0, -H); put(0, z1 + 0.03, 0); clocks(g, s);
    box(0.65, 0.8, 2.2, M.door, -2.1, 0.4, -0.7, g); box(0.5, 0.55, 0.5, M.door, 1.9, 0.27, 0.6, g);
    const lamps = [lamp(g, 0, 2.55, -0.6)]; lamps[0].power = 3;
    return { group: g, lamps, pane, back, hit: plane(1, 2.1, new THREE.MeshBasicMaterial({ visible: false }), g, [0, 1.05, z1 + 0.15], [0, 0, 0]) };
}
export function hall() {
    const g = new THREE.Group(), w = 3.2, h = 3, L = 30; shell(g, w, h, 12, -L); plane(w, h, M.wall, g, [0, h / 2, -L], [0, 0, 0]);
    const lamps = []; for (let z = 8; z > -L; z -= 4.6) lamps.push(lamp(g, 0, 2.5, z)); let a = 0x2300;
    for (let z = 6; z > -L + 3; z -= 4.6) for (const s of [-1, 1]) { const q = new THREE.Group(); q.position.set(s * (w / 2 - 0.02), 0, z + s * 0.6); q.rotation.y = -s * H; g.add(q); door(q, 0, 0, { plate: `0x${(a += 4).toString(16).toUpperCase()}` }); }
    const s = []; for (let i = 0; i < 90; i++) { const sd = rnd() < 0.5 ? -1 : 1, r = 0.08 + rnd() * 0.12; s.push([sd * (w / 2 - 0.03), 2.35 + rnd() * 0.45, 8 - rnd() * 37, -sd * H, r]); } clocks(g, s);
    /* pendulums between the doors */
    const pend = []; for (let z = 3.7; z > -L + 4; z -= 4.6) for (const sd of [-1, 1]) { const q = new THREE.Group(); q.position.set(sd * (w / 2 - 0.12), 2.1, z); g.add(q); mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 6), M.brass, 0, -0.55, 0, q); mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20).rotateZ(H), M.brass, 0, -1.15, 0, q); pend.push(q); }
    const doors = [door(g, -0.85, -L + 0.08, { side: -1, plate: '0x2359' }), door(g, 0.85, -L + 0.08, { side: 1, plate: '0x0000' })];
    return { group: g, lamps, doors, pend, end: -L };
}
/* room 4: two doors, a brass plate over each that says where it leads, and somebody's feet behind the right one */
export function lobby() {
    const g = new THREE.Group(), w = 5.2, h = 3.2, z0 = 2.4, z1 = -2.6; shell(g, w, h, z0, z1); plane(w, h, M.wall, g, [0, h / 2, z1], [0, 0, 0]);
    const doors = [door(g, -0.95, z1 + 0.08, { side: -1 }), door(g, 0.95, z1 + 0.08, { side: 1 })];
    const plates = [['你的门', 'YOU'], ['它的门', 'KEEPER']].map(([zh, en], i) => {
        const c = document.createElement('canvas'); c.width = 384; c.height = 192; const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        const o = new THREE.Group(); o.position.set(i ? 0.95 : -0.95, 2.55, z1 + 0.14); g.add(o); box(1.1, 0.56, 0.04, M.iron, 0, 0, -0.03, o); const f = mesh(new THREE.PlaneGeometry(1.04, 0.52), new THREE.MeshBasicMaterial({ map: t, color: '#c9b48a' }), 0, 0, 0, o);
        const draw = (n) => { x.fillStyle = '#8e6d33'; x.fillRect(0, 0, 384, 192); x.strokeStyle = '#4a3714'; x.lineWidth = 8; x.strokeRect(10, 10, 364, 172); x.fillStyle = '#140d04'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 38px "PingFang SC","Microsoft YaHei",sans-serif'; x.fillText(`${zh} ${en}`, 192, 46); x.font = '700 104px ui-monospace,Menlo,Consolas,monospace'; x.fillText(String(n), 192, 124); t.needsUpdate = true; };
        return { o, f, draw };
    });
    /* light under the right door, and two feet in it */
    mesh(new THREE.PlaneGeometry(0.93, 0.045), new THREE.MeshBasicMaterial({ color: '#ffb86a' }), 0.95, 0.024, z1 + 0.16, g); const feet = [-0.13, 0.11].map((x) => box(0.11, 0.05, 0.012, M.black, 0.95 + x, 0.025, z1 + 0.17, g));
    const s = []; for (let i = 0; i < 46; i++) { const sd = rnd() < 0.5 ? -1 : 1, r = 0.08 + rnd() * 0.16; s.push([sd * (w / 2 - 0.03), 0.9 + rnd() * 1.9, z1 + 0.4 + rnd() * 3.6, -sd * H, r]); } clocks(g, s);
    const lamps = [lamp(g, 0, 2.75, -0.9)]; lamps[0].power = 5; return { group: g, lamps, doors, plates, feet };
}
export function booth() {
    const g = new THREE.Group(); const T = { ...M, wall: M.tile, floor: M.tile, ceil: M.ceil };
    /* the hall outside */
    plane(14, 8, M.tile, g, [0, 0, -5], [-H, 0, 0]); plane(14, 3.6, M.tile, g, [0, 1.8, -6], [0, 0, 0]); plane(14, 8, M.ceil, g, [0, 3.6, -5], [H, 0, 0]); for (const s of [-1, 1]) { plane(8, 3.6, T.wall, g, [s * 7, 1.8, -5], [0, -s * H, 0]); box(0.45, 3.6, 0.45, M.tile, s * 3.1, 1.8, -4.4, g); }
    clocks(g, [[0, 2.5, -5.95, 0, 0.42]]); for (const x of [-1.9, 1.9]) { box(1.7, 0.07, 0.42, M.door, x, 0.46, -5.2, g); box(1.7, 0.4, 0.05, M.door, x, 0.8, -5.42, g); for (const q of [-0.7, 0.7]) box(0.06, 0.46, 0.4, M.iron, x + q, 0.23, -5.2, g); }
    /* the booth: the window wall, the grille, the counter */
    const z = -0.95, y0 = 0.98, y1 = 1.72, ww = 1.7; box(6, y0, 0.12, M.door, 0, y0 / 2, z, g); box(6, 2, 0.12, M.door, 0, y1 + 1, z, g); for (const s of [-1, 1]) box(2.3, y1 - y0, 0.12, M.door, s * (ww / 2 + 1.15), (y0 + y1) / 2, z, g); box(2.4, 0.05, 0.5, M.door, 0, y0 - 0.02, z + 0.28, g);
    for (let i = -4; i <= 4; i++) mesh(new THREE.CylinderGeometry(0.009, 0.009, y1 - y0, 8), M.brass, i * 0.19, (y0 + y1) / 2, z + 0.02, g); box(ww, 0.025, 0.03, M.brass, 0, y0 + 0.26, z + 0.02, g); plane(ww, y1 - y0, M.glass, g, [0, (y0 + y1) / 2, z - 0.04], [0, 0, 0]);
    for (const s of [-1, 1]) plane(4, 3, M.wall, g, [s * 1.7, 1.5, 0.6], [0, -s * H, 0]); plane(4, 3, M.wall, g, [0, 1.5, 2], [0, Math.PI, 0]); plane(4, 4, M.floor, g, [0, 0.01, 1], [-H, 0, 0]);
    const lamps = [lamp(g, -2.4, 2.9, -3.4), lamp(g, 2.4, 2.9, -3.4)]; for (const l of lamps) { l.m.color.set('#cfe0d6'); l.cool = true; l.power = 7; }
    return { group: g, lamps };
}
export function yard() {
    const g = new THREE.Group(); plane(16, 16, M.snow, g, [0, 0, -2], [-H, 0, 0]); plane(14, 4.2, M.brick, g, [0, 2.1, -7.5], [0, 0, 0]); for (const s of [-1, 1]) plane(14, 4.2, M.brick, g, [s * 6, 2.1, -1], [0, -s * H, 0]); plane(14, 4.2, M.brick, g, [0, 2.1, 5], [0, Math.PI, 0]);
    box(13, 0.18, 0.9, M.iron, 0, 4.15, -7.2, g); box(13, 0.1, 0.95, M.snow, 0, 4.29, -7.2, g); const doors = [door(g, -2.6, -7.4, { w: 1.25, h: 2.4, side: -1 }), door(g, 2.6, -7.4, { w: 1.25, h: 2.4, side: 1 })];
    const lamps = []; for (const x of [-3.75, -1.45, 1.45, 3.75]) { const m = new THREE.MeshBasicMaterial({ color: '#c23a1c' }); const b = mesh(new THREE.SphereGeometry(0.2, 16, 12), m, x, 2.45, -7.0, g); b.scale.y = 0.85; for (const q of [-1, 1]) mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14), M.iron, x, 2.45 + q * 0.17, -7.0, g); lamps.push({ pos: new THREE.Vector3(x, 2.2, -6.5), on: 1, m, b, power: 1.5, red: true }); }
    const n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (rnd() - 0.5) * 12; p[i * 3 + 1] = rnd() * 5; p[i * 3 + 2] = 4 - rnd() * 11; } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); const dot = tex(32, 32, (q) => { const r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 32, 32); }); const flakes = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, color: '#aebccd', size: 0.05, transparent: true, opacity: 0.75, depthWrite: false })); flakes.frustumCulled = false; g.add(flakes);
    return { group: g, lamps, doors, flakes, frame(dt) { for (let i = 0; i < n; i++) { p[i * 3 + 1] -= dt * (0.35 + (i % 7) * 0.05); p[i * 3] += dt * 0.12; if (p[i * 3 + 1] < 0) p[i * 3 + 1] = 5; if (p[i * 3] > 6) p[i * 3] = -6; } geo.attributes.position.needsUpdate = true; } };
}
/* the glass of the clock you wake up in: the dial seen from behind, so its numbers are mirrored */
export function cell() {
    const g = new THREE.Group(); const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const draw = (cracks) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 1024, 1024); x.translate(512, 512); x.fillStyle = '#0b0805'; x.beginPath(); x.rect(-512, -512, 1024, 1024); x.arc(0, 0, 420, 0, 7, true); x.fill(); x.strokeStyle = '#8a6a30'; x.lineWidth = 20; x.beginPath(); x.arc(0, 0, 424, 0, 7); x.stroke(); x.fillStyle = 'rgba(190,175,140,.10)'; x.beginPath(); x.arc(0, 0, 414, 0, 7); x.fill(); x.save(); x.scale(-1, 1); x.fillStyle = x.strokeStyle = '#050302'; x.font = '600 84px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => x.fillText(n, Math.sin((i * Math.PI) / 6) * 345, -Math.cos((i * Math.PI) / 6) * 345)); for (const [a, l, w] of [[-0.052, 190, 20], [-0.105, 300, 11]]) { x.save(); x.rotate(a); x.fillRect(-w / 2, -l, w, l + 40); x.restore(); } x.restore(); x.strokeStyle = 'rgba(235,240,240,.75)'; let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < cracks * 9; i++) { let a = r() * 6.28, px = 40, py = 60; x.lineWidth = 1 + r() * 3; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6 + cracks * 3; k++) { a += (r() - 0.5) * 0.7; px += Math.cos(a) * 26; py += Math.sin(a) * 26; x.lineTo(px, py); } x.stroke(); } t.needsUpdate = true; };
    const m = mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false }), 0, 0, -0.85, g); m.renderOrder = 60; for (const [w, h, px, py] of [[4, 3, 2.74, 0], [4, 3, -2.74, 0], [2, 2, 0, 1.74], [2, 2, 0, -1.74]]) { const b = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#0b0805', depthTest: false, transparent: true }), px, py, -0.85, g); b.renderOrder = 59; }
    draw(0); return { group: g, draw };
}
export { box, clocks, door, grime, H, lamp, mesh, plane, planks, shell, tex };

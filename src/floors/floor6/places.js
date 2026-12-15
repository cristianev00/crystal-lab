/* places.js - the places of the full floor: the snowy lane, the drawings, the platform with
   the last train, the classroom, and the family's table in the snow. Station and courtyard are Floors 4 and 5's own rooms. */
import * as THREE from 'three';
import { drawings } from './art.js';
import { person, stranger } from './sketch.js';
import { box, clocks, door, H, lamp, M, mesh, plane, rnd, shell, tex } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const flat = (color) => new THREE.MeshBasicMaterial({ color });
/* a canvas you can draw on again */
export function board(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return { g, w, h, map, draw(f) { g.setTransform(1, 0, 0, 1, 0, 0); f(g, w, h); map.needsUpdate = true; } }; }
export const CJK = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif', MONO = 'ui-monospace,Menlo,Consolas,monospace';
export const word = (g, s, x, y, font, color, align = 'center') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };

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

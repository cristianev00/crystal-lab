/* world.js - the small makers the rooms share, a few plain materials, and the glass of the clock you wake up in. */
import * as THREE from 'three';
let seed = 1936; export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function tex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; }
const grime = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = 10 + rnd() * 70, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,0,${a * rnd()})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } };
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
    M.brass = std(null, '#a07a3a', 0.35, 0.85); M.iron = std(null, '#2a2826', 0.5, 0.7); M.black = new THREE.MeshBasicMaterial({ color: '#000' });
    M.dial = std(dial(), '#fff', 0.5); M.paper = std(null, '#b8ad92', 0.9);
    M.glass = new THREE.MeshBasicMaterial({ map: tex(256, 256, (g, w, h) => { g.fillStyle = 'rgba(120,125,120,.16)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(200,200,185,${rnd() * 0.13})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 5); } }), transparent: true, depthWrite: false });
}
const mesh = (g, m, x = 0, y = 0, z = 0, parent) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent?.add(o); return o; };
const H = Math.PI / 2;

/* the glass of the clock you wake up in: the dial seen from behind, so its numbers are mirrored */
export function cell() {
    const g = new THREE.Group(); const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const draw = (cracks) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 1024, 1024); x.translate(512, 512); x.fillStyle = '#0b0805'; x.beginPath(); x.rect(-512, -512, 1024, 1024); x.arc(0, 0, 420, 0, 7, true); x.fill(); x.strokeStyle = '#8a6a30'; x.lineWidth = 20; x.beginPath(); x.arc(0, 0, 424, 0, 7); x.stroke(); x.fillStyle = 'rgba(190,175,140,.10)'; x.beginPath(); x.arc(0, 0, 414, 0, 7); x.fill(); x.save(); x.scale(-1, 1); x.fillStyle = x.strokeStyle = '#050302'; x.font = '600 84px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => x.fillText(n, Math.sin((i * Math.PI) / 6) * 345, -Math.cos((i * Math.PI) / 6) * 345)); for (const [a, l, w] of [[-0.052, 190, 20], [-0.105, 300, 11]]) { x.save(); x.rotate(a); x.fillRect(-w / 2, -l, w, l + 40); x.restore(); } x.restore(); x.strokeStyle = 'rgba(235,240,240,.75)'; let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < cracks * 9; i++) { let a = r() * 6.28, px = 40, py = 60; x.lineWidth = 1 + r() * 3; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6 + cracks * 3; k++) { a += (r() - 0.5) * 0.7; px += Math.cos(a) * 26; py += Math.sin(a) * 26; x.lineTo(px, py); } x.stroke(); } t.needsUpdate = true; };
    const m = mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false }), 0, 0, -0.85, g); m.renderOrder = 60; for (const [w, h, px, py] of [[4, 3, 2.74, 0], [4, 3, -2.74, 0], [2, 2, 0, 1.74], [2, 2, 0, -1.74]]) { const b = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#0b0805', depthTest: false, transparent: true }), px, py, -0.85, g); b.renderOrder = 59; }
    draw(0); return { group: g, draw };
}
/* one soft round speck, for snow and dust: without it a point is a little square */
let speck; export const dot = () => (speck ??= tex(32, 32, (q) => { const r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 32, 32); }));
export { grime, H, mesh, tex };

/* places.js - small makers for the places of the full floor: a canvas you can draw on again, the fonts, and falling snow. */
import * as THREE from 'three';
import { rnd, tex } from './world.js';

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

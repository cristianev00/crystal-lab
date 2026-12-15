/* clock.js - the old clock of the story. The case, the hands and the hole are made in Blender (blender/floor6/clock.py);
   here the dial is painted, the hands turn, the glass mirrors the room, and the shard sits in the hole. */
import * as THREE from 'three';
import { model3d } from './art.js';
import { rnd, tex } from './world.js';

const CY = 0.268, DIAL = 0.066, HOLE_Y = CY - 0.043;

/* fired enamel, a hundred years old: hairline cracks, brown edges, a stain round the hole. The picture is 0.2 m wide */
let painted; const enamel = () => (painted ??= tex(1024, 1024, (q, w) => {
    const bg = q.createRadialGradient(470, 440, 60, 512, 512, 512); bg.addColorStop(0, '#ebe3cb'); bg.addColorStop(0.7, '#e2d7b8'); bg.addColorStop(0.93, '#cbb98f'); bg.addColorStop(1, '#8d7850'); q.fillStyle = bg; q.fillRect(0, 0, w, w); q.translate(512, 512);
    for (let i = 0; i < 70; i++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * 490, s = 8 + rnd() * 60, x = Math.cos(a) * r, y = Math.sin(a) * r, k = q.createRadialGradient(x, y, 0, x, y, s); k.addColorStop(0, `rgba(120,88,44,${rnd() * 0.1})`); k.addColorStop(1, 'rgba(120,88,44,0)'); q.fillStyle = k; q.fillRect(x - s, y - s, s * 2, s * 2); }
    q.fillStyle = q.strokeStyle = '#1b1611'; q.lineWidth = 2; for (const r of [468, 448]) { q.beginPath(); q.arc(0, 0, r, 0, 7); q.stroke(); }
    for (let i = 0; i < 60; i++) { q.save(); q.rotate((i * Math.PI) / 30); q.fillRect(i % 5 ? -1.5 : -5, -468, i % 5 ? 3 : 10, 20); q.restore(); }
    q.font = '600 78px Georgia,"Times New Roman",serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { q.save(); q.translate(Math.sin((i * Math.PI) / 6) * 384, -Math.cos((i * Math.PI) / 6) * 384); q.scale(0.7, 1); q.globalAlpha = 0.9; q.fillText(n, 0, 4); q.restore(); });
    /* cracks run from the hole and from the rim */
    q.lineCap = 'round'; const crack = (x, y, a, n, f) => { for (let i = 0; i < n; i++) { const l = 8 + rnd() * 20, X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; q.strokeStyle = `rgba(62,42,20,${f * (1 - i / n)})`; q.lineWidth = 0.7 + 1.5 * (1 - i / n); q.beginPath(); q.moveTo(x, y); q.lineTo(X, Y); q.stroke(); x = X; y = Y; a += (rnd() - 0.5) * 0.8; if (rnd() < 0.1) crack(x, y, a + (rnd() < 0.5 ? 0.9 : -0.9), n * 0.4, f * 0.7); } };
    for (const [x, y, a, n] of [[52, 220, 0.25, 18], [-50, 222, 2.8, 14], [8, 318, 1.1, 9], [-420, -230, 0.7, 13], [330, -360, 2.2, 10]]) crack(x, y, a, n, 0.55);
    const st = q.createRadialGradient(0, 220, 40, 0, 220, 150); st.addColorStop(0, 'rgba(70,42,16,.45)'); st.addColorStop(0.4, 'rgba(90,60,26,.16)'); st.addColorStop(1, 'rgba(90,60,26,0)'); q.fillStyle = st; q.fillRect(-160, 60, 320, 320);
}));

/* make(material) turns a material of the model into the one the room needs; without it the clock takes the lamps of any scene */
export function oldClock(make = (m) => new THREE.MeshStandardMaterial({ map: m.map, color: m.color, roughness: m.userData.gloss ?? 0.6, metalness: (m.userData.shine ?? 0) * 0.8 }), glassOf) {
    const group = new THREE.Group(), seen = new Map(), model = model3d('clock').clone(true); group.add(model);
    model.traverse((o) => { if (!o.isMesh) return; const old = o.material; if (!seen.has(old)) { const m = make(old); if (old.name.startsWith('ck_dial')) { m.map = enamel(); m.map.flipY = false; m.color.set('#eedcb4'); } seen.set(old, m); } o.material = seen.get(old); o.userData.still = true; });
    const hour = model.getObjectByName('hour'), minute = model.getObjectByName('minute');
    /* a low dome of glass: nothing but what it mirrors */
    const R = 0.36, cap = Math.asin(0.0975 / R), glass = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 10, 0, Math.PI * 2, 0, cap).rotateX(Math.PI / 2), glassOf?.() ?? new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.05 }));
    Object.assign(glass.material, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); glass.position.set(0, CY, DIAL - R * Math.cos(cap) + 0.0015); group.add(glass);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1), new THREE.MeshStandardMaterial({ color: '#3f78b4', emissive: '#1f5fd0', emissiveIntensity: 0.55, flatShading: true, roughness: 0.12, metalness: 0.2 })); gem.scale.set(0.0098, 0.019, 0.006); gem.position.set(0, HOLE_Y, DIAL - 0.0015); gem.rotation.y = 0.35; gem.userData.still = true; group.add(gem);
    const api = { group, gem, set(text) { const [h, m] = text.split(':').map(Number); minute.rotation.z = (-m * Math.PI) / 30; hour.rotation.z = (-(h + m / 60) * Math.PI) / 6; gem.visible = text !== '23:59'; } };
    api.set('23:59'); return api;
}

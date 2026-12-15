/* hunt.js - outside, and where it chases you. All made in Blender (blender/floor6/lane.py, hall.py, booth.py, yard.py).
   The lane in the snow; the corridor with a door for every address (two bays used again and again, the torn way in and the
   two doors at the end; hall.json says where lamps, clocks and addresses go); the window of the ticket booth; the courtyard. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import boothPlaces from './models/booth.json';
import hallPlaces from './models/hall.json';
import lanePlaces from './models/lane.json';
import yardPlaces from './models/yard.json';
import { board, CJK, MONO, snowfall, word } from './places.js';
import { pos, S, soft } from './stage.js';
import { furnish, sag } from './store.js';
import { M, mesh } from './world.js';

const V = (p) => new THREE.Vector3(...p);
export function hall() {
    const END = -30, [first, ...more] = hallPlaces.lamps.map(V), doors = [-1, 1].map((side) => { const hinge = new THREE.Group(), x = side * 0.85; hinge.position.set(x + side * 0.475, 0, END + 0.035); return { hinge, x, z: END + 0.08, side }; });
    const { g, lamps, single, lit, frame } = furnish('hall', hallPlaces.clocks, first, { power: 3, bright: 1.5, more, long: 4.6, dim: 0.42, look: new THREE.Vector3(0, 1.5, -13), goes: (n) => (/door_left/.test(n) ? doors[0].hinge : /door_right/.test(n) ? doors[1].hinge : null), again: (n) => hallPlaces.bays[n.slice(0, 6)] ?? null });
    for (const d of doors) { g.add(d.hinge); d.hit = mesh(new THREE.PlaneGeometry(1.6, 2.6), new THREE.MeshBasicMaterial({ visible: false }), d.x, 1.2, END + 0.2, g); }
    for (const l of lamps) mesh(new THREE.SphereGeometry(0.036, 14, 10), l.m, l.pos.x, l.pos.y + 0.04, l.pos.z, g);
    const pend = hallPlaces.clocks.filter((p) => p[0] === 'regulator').map(([, x, y, z, turn]) => { const q = new THREE.Group(), face = new THREE.Group(); q.position.set(x, y, z); face.rotation.y = turn; q.add(face); single('pendulum', face); g.add(q); return q; });
    /* the addresses: all on one picture, two in a row */
    const names = [...hallPlaces.plates.map((_, i) => `0x${(0x2304 + i * 4).toString(16).toUpperCase()}`), '0x2359', '0x0000'], rows = Math.ceil(names.length / 2), text = board(1024, 128 * rows);
    text.draw((q, w, h) => names.forEach((n, i) => { const x = (i % 2) * 512, y = (i >> 1) * 128, r = q.createLinearGradient(x, y, x + 512, y + 128); for (const [k, c] of [[0, '#8f6f36'], [0.4, '#a88645'], [1, '#6b4d1e']]) r.addColorStop(k, c); q.fillStyle = r; q.fillRect(x, y, 512, 128); for (const [d, c] of [[2, 'rgba(255,228,160,.45)'], [0, '#150d04']]) word(q, n, x + 256 + d, y + 68 + d, `700 84px ${MONO}`, c); }));
    const brass = lit(new THREE.MeshStandardMaterial({ map: text.map, roughness: 0.4, metalness: 0.3 })), plate = (i) => { const p = new THREE.PlaneGeometry(0.352, 0.092), uv = p.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (uv.getX(k) + (i % 2)) / 2, 1 - ((i >> 1) + 1 - uv.getY(k)) / rows); return p; };
    mesh(mergeGeometries(hallPlaces.plates.map(([x, y, z, turn], i) => plate(i).rotateY(turn).translate(x, y, z))), brass, 0, 0, 0, g);
    doors.forEach((d, i) => mesh(plate(names.length - 2 + i), brass, (-d.side * 0.95) / 2, 1.6, 0.0295, d.hinge));
    return { group: g, lamps, doors, pend, end: END, frame() { for (const i of [2, 4, 6]) { const l = lamps[i]; if (!soft.on && l.on > 0.3) l.on = sag(S.t * 2.2, i); } frame(); } };
}

/* behind the glass of the ticket booth: the waiting hall outside, two cool lamps, and the board with the last train */
export function booth() {
    const { g, lamps, lit, frame } = furnish('booth', boothPlaces, V([-2.4, 2.9, -3.4]), { power: 7, bright: 1.3, more: [V([2.4, 2.9, -3.4])], look: V([0, 1.5, -2.6]), tint: '#cfe6dc', near: 0.07 });
    for (const l of lamps) l.cool = true;
    const text = board(992, 640); text.draw((q, w, h) => {
        q.fillStyle = '#0d100f'; q.fillRect(0, 0, w, h); word(q, '末班车', 40, 74, `600 64px ${CJK}`, '#e6e2cf', 'left'); word(q, 'LAST TRAIN', w - 40, 78, `500 34px ${MONO}`, '#9aa39a', 'right'); q.fillStyle = '#5d665f'; q.fillRect(30, 130, w - 60, 3);
        for (let r = 0; r < 4; r++) { const y = 200 + r * 112; ['2', '3', ':', '5', '9'].forEach((c, i) => { if (c !== ':') { q.fillStyle = '#1d2220'; q.fillRect(40 + i * 72, y - 46, 64, 92); } word(q, c, 72 + i * 72, y + 3, `600 70px ${MONO}`, r ? '#6b7169' : '#f0d58a'); q.fillStyle = '#0a0c0b'; q.fillRect(40 + i * 72, y - 1, 64, 2); }); for (let i = 0; i < 9; i++) { q.fillStyle = '#1d2220'; q.fillRect(440 + i * 57, y - 46, 51, 92); q.fillStyle = '#0a0c0b'; q.fillRect(440 + i * 57, y - 1, 51, 2); } }
    }); mesh(new THREE.PlaneGeometry(1.22, 0.78), lit(new THREE.MeshStandardMaterial({ map: text.map, roughness: 0.6 })), 0, 1.42, -5.915, g);
    mesh(new THREE.PlaneGeometry(1.7, 0.74), M.glass, 0, 1.35, -0.99, g);
    return { group: g, lamps, frame };
}

/* the courtyard: four red lanterns, two doors, and snow that never stops */
export function yard() {
    const doors = [-1, 1].map((side) => { const hinge = new THREE.Group(); hinge.position.set(side * (2.6 + 0.625), 0, -7.42); return { hinge, x: side * 2.6, z: -7.4, side }; });
    const { g, lamps, frame } = furnish('yard', yardPlaces, V([-3.75, 2.45, -7]), { power: 1.5, bright: 1.25, more: [-1.45, 1.45, 3.75].map((x) => V([x, 2.45, -7])), look: V([0, 1.6, -2.5]), tint: '#ff3a14', dusty: false, haze: 0.2, goes: (n) => (/door_left/.test(n) ? doors[0].hinge : /door_right/.test(n) ? doors[1].hinge : null) });
    for (const l of lamps) { l.red = true; l.pos.set(l.pos.x, 2.2, -6.5); }
    for (const d of doors) { g.add(d.hinge); d.hit = mesh(new THREE.PlaneGeometry(1.95, 2.9), new THREE.MeshBasicMaterial({ visible: false }), d.x, 1.2, -7.2, g); }
    const snow = snowfall(g, 1400, 12, 6, 11, [0, 0, -1.5]);
    return { group: g, lamps, doors, frame(dt) { frame(dt); snow(dt); } };
}

/* the lane you come from. One window is lit, and while you walk somebody goes by behind it */
export function lane() {
    const hinge = new THREE.Group(); hinge.position.set(-0.55, 0, -7.94); const door = { hinge, x: 0, z: -7.95, side: -1 };
    const { g, lamps, lit, frame } = furnish('lane', lanePlaces, V([1.75, 1.75, -7.1]), { power: 3.5, bright: 1.5, look: V([0, 1.6, -3]), dusty: false, haze: 0.14, goes: (n) => (/door_left/.test(n) ? hinge : null) }); g.add(hinge);
    const room = board(768, 666); room.draw((q, w, h) => {
        const r = q.createRadialGradient(w * 0.55, h * 0.4, 10, w * 0.5, h * 0.5, w * 0.62); r.addColorStop(0, '#ffe2a0'); r.addColorStop(0.35, '#f0a24a'); r.addColorStop(1, '#6b2f0c'); q.fillStyle = r; q.fillRect(0, 0, w, h); q.filter = 'blur(2.5px)'; q.fillStyle = 'rgba(38,17,5,.86)';
        q.fillRect(0, h * 0.8, w, h); q.fillRect(0, h * 0.46, w * 0.24, 9); for (const [x, y, s] of [[0.1, 0.18, 40], [0.22, 0.3, 26], [0.33, 0.14, 30], [0.73, 0.13, 34], [0.86, 0.25, 44], [0.93, 0.5, 24], [0.06, 0.39, 22]]) { q.beginPath(); q.arc(x * w, y * h, s, 0, 7); q.fill(); q.fillRect(x * w - 1.5, 0, 3, y * h); } /* clocks on strings */
        for (const [x, b, t] of [[0.12, 70, 120], [0.3, 46, 78], [0.82, 80, 130], [0.66, 50, 70]]) { q.fillRect(x * w - b / 2, h * 0.8 - t, b, t + 4); q.beginPath(); q.arc(x * w, h * 0.8 - t, b / 2, Math.PI, 0); q.fill(); } q.filter = 'none';
        for (let i = 0; i < 26; i++) { const x = (i * 137) % w, y = h - ((i * 61) % 90), f = q.createRadialGradient(x, y, 0, x, y, 60); f.addColorStop(0, 'rgba(225,235,255,.13)'); f.addColorStop(1, 'rgba(225,235,255,0)'); q.fillStyle = f; q.fillRect(x - 60, y - 60, 120, 120); } /* frost */
    }); mesh(new THREE.PlaneGeometry(1.56, 1.36), new THREE.MeshBasicMaterial({ map: room.map, fog: false }), 1.8, 1.62, -8.2, g);
    const who = board(256, 666); who.draw((q, w, h) => { q.filter = 'blur(5px)'; q.fillStyle = 'rgba(16,7,2,.95)'; q.beginPath(); q.arc(128, 150, 74, 0, 7); q.fill(); q.fillRect(114, 210, 28, 60); q.beginPath(); q.moveTo(120, 240); q.bezierCurveTo(40, 270, 44, 420, 30, h); q.lineTo(226, h); q.bezierCurveTo(212, 420, 216, 270, 136, 240); q.fill(); });
    const shape = mesh(new THREE.PlaneGeometry(0.52, 1.36), new THREE.MeshBasicMaterial({ map: who.map, transparent: true, depthWrite: false, fog: false }), 0, 1.6, -8.12, g);
    const sign = board(1024, 256); sign.draw((q, w, h) => { q.fillStyle = '#23140a'; q.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { q.fillStyle = `rgba(0,0,0,${(i % 7) * 0.03})`; q.fillRect(0, i * 4.3, w, 2); } q.strokeStyle = '#8f6d3c'; q.lineWidth = 5; q.strokeRect(22, 22, w - 44, h - 44); word(q, '修 钟', w / 2, 104, `600 124px ${CJK}`, '#c39a55'); word(q, 'CLOCKS REPAIRED', w / 2, 202, '500 42px Georgia,serif', '#a07c45'); });
    mesh(new THREE.PlaneGeometry(1.76, 0.46), lit(new THREE.MeshStandardMaterial({ map: sign.map, roughness: 0.7 })), 0, 2.78, -7.858, g);
    const snow = snowfall(g, 1100, 8, 6, 18, [0, 0, 0]);
    return { group: g, lamps, doors: [door], door, sky: '#6f93c8', frame(dt) { frame(dt); snow(dt); const k = Math.min(1, Math.max(0, (4.2 - pos.z) / 6.6)); shape.position.x = 0.7 + 2.2 * k; shape.position.y = 1.6 + Math.sin(k * 40) * 0.012; } };
}

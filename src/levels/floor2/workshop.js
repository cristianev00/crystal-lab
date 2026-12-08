/* workshop.js  -  the theme kit for Floor 2, the clockwork tower:
   riveted bronze walls, turning brass gears, copper pipes that puff steam, pressure gauges,
   amber light, and iron doors with a gear wheel that spins as they open.
   Gears turning round and round are the floor's picture of a loop. */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { box, canvasTexture, cylinder, mat, room, screen, smoke } from '../../three/kit.js';
import { ceilingBeams, contactShadow, crates, pipe, M } from '../../three/dressing.js';
import { door } from '../../three/props.js';
import { sound } from '../../sound.js';
import { has, place, towerSurfaces } from './assets.js';

/* ------------------------------------------------------------------ textures */

function grain(ctx, w, h, n, a) {
    for (let i = 0; i < n; i++) {
        ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,220,170' : '0,0,0'},${a * Math.random()})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
}

/* riveted metal plates: the walls of the tower */
export const plates = (base = '#4a3326', seam = '#1c120c') => canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = seam; ctx.fillRect(0, 0, w, h);
    for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
            const x = c * 128 + 3; const y = r * 128 + 3;
            const g = ctx.createLinearGradient(x, y, x + 122, y + 122);
            g.addColorStop(0, base); g.addColorStop(1, '#2e2018');
            ctx.fillStyle = g;
            ctx.globalAlpha = 0.85 + Math.random() * 0.15;
            ctx.fillRect(x, y, 122, 122);
            ctx.globalAlpha = 1;
            ctx.fillStyle = 'rgba(255,200,140,0.10)'; ctx.fillRect(x, y, 122, 3);
            for (const [rx, ry] of [[8, 8], [114, 8], [8, 114], [114, 114], [61, 8], [61, 114]]) {
                ctx.fillStyle = '#c08a4a'; ctx.beginPath(); ctx.arc(x + rx, y + ry, 3.2, 0, 7); ctx.fill();
                ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(x + rx + 1, y + ry + 1, 3, 0, 7); ctx.fill();
                ctx.fillStyle = '#d9a35a'; ctx.beginPath(); ctx.arc(x + rx - 0.6, y + ry - 0.6, 2.2, 0, 7); ctx.fill();
            }
        }
    }
    grain(ctx, w, h, 2200, 0.07);
}, [3, 1.5]);

/* dark oak floor with iron straps */
export const deck = (base = '#3a271b') => canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
        ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.2})`; ctx.fillRect(0, y, w, 64);
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, y, w, 3);
    }
    for (let x = 0; x < w; x += 256) {
        ctx.fillStyle = '#20180f'; ctx.fillRect(x + 120, 0, 14, h);
        for (let y = 16; y < h; y += 64) { ctx.fillStyle = '#a07040'; ctx.beginPath(); ctx.arc(x + 127, y, 2.5, 0, 7); ctx.fill(); }
    }
    grain(ctx, w, h, 2500, 0.06);
}, [3, 3]);

/* ------------------------------------------------------------------ gears */

const gearCache = new Map();
/* A flat brass gear with teeth, a hub hole and spoke windows. */
export function gearGeometry(r, teeth, depth = 0.05) {
    const key = `${r}|${teeth}|${depth}`;
    if (gearCache.has(key)) return gearCache.get(key);
    const shape = new THREE.Shape();
    const inner = r * 0.86;
    for (let k = 0; k < teeth; k++) {
        const a0 = (k / teeth) * Math.PI * 2;
        const a1 = a0 + (Math.PI * 2) / teeth * 0.18;
        const a2 = a0 + (Math.PI * 2) / teeth * 0.32;
        const a3 = a0 + (Math.PI * 2) / teeth * 0.5;
        const p = (rad, a) => [Math.cos(a) * rad, Math.sin(a) * rad];
        if (k === 0) shape.moveTo(...p(inner, a0)); else shape.lineTo(...p(inner, a0));
        shape.lineTo(...p(r, a1)); shape.lineTo(...p(r, a2)); shape.lineTo(...p(inner, a3));
    }
    shape.closePath();
    const hub = new THREE.Path(); hub.absarc(0, 0, r * 0.12, 0, Math.PI * 2, true); shape.holes.push(hub);
    const windows = teeth > 14 ? 6 : 4;
    for (let k = 0; k < windows; k++) {
        const a = (k / windows) * Math.PI * 2;
        const hole = new THREE.Path();
        hole.absarc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.2, 0, Math.PI * 2, true);
        shape.holes.push(hole);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: depth * 0.25, bevelSize: r * 0.015, bevelSegments: 1, curveSegments: 10 });
    geo.translate(0, 0, -depth / 2);
    gearCache.set(key, geo);
    return geo;
}

const brassGear = () => M.brass();
const copper = () => new THREE.MeshStandardMaterial({ color: '#b8683a', metalness: 1, roughness: 0.35, envMapIntensity: 1.1 });

/* A gear on the wall that turns forever. speed in turns per second; negative turns the other way. */
export function wallGear(parent, { x, y, z, r = 0.4, teeth = 16, speed = 0.05, material, phase = 0 }) {
    const g = new THREE.Mesh(gearGeometry(r, teeth), material || brassGear());
    g.position.set(x, y, z);
    g.rotation.z = phase;
    g.castShadow = true;
    parent.add(g);
    parent.add(cylinder(r * 0.11, 0.08, M.darkMetal(), x, y, z + 0.01, 12).rotateX(Math.PI / 2));
    return (dt) => { g.rotation.z += dt * speed * Math.PI * 2; };
}

/* A round pressure gauge whose needle never quite sits still. */
export function gauge(parent, { x, y, z, r = 0.13 }) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.12, 8, 28), M.brass());
    g.add(ring);
    const face = new THREE.Mesh(new THREE.CircleGeometry(r, 28), canvasFace());
    face.position.z = -0.005;
    g.add(face);
    const needle = new THREE.Group();
    needle.position.z = 0.012;
    needle.add(box(0.008, r * 0.8, 0.004, mat('#8a1a1a'), 0, r * 0.38, 0, false));
    g.add(needle);
    const seed = Math.random() * 10;
    const kick = { v: 0 };
    const frame = (dt, t) => { needle.rotation.z = -0.6 + Math.sin(t * 0.7 + seed) * 0.35 + Math.sin(t * 5.3 + seed) * 0.03 - kick.v; };
    frame.group = g;
    frame.poke = async () => {                      /* tapped: the needle jumps into the red, then settles */
        sound('click', { volume: 0.5 });
        await gsap.to(kick, { v: 1.1, duration: 0.15, ease: 'power2.out' });
        await gsap.to(kick, { v: 0, duration: 1.2, ease: 'elastic.out(1, 0.35)' });
    };
    return frame;
}
let faceMat = null;
function canvasFace() {
    if (faceMat) return faceMat;
    const tex = canvasTexture(128, 128, (ctx) => {
        ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.arc(64, 64, 64, 0, 7); ctx.fill();
        ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 3;
        for (let k = 0; k <= 10; k++) {
            const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
            ctx.beginPath(); ctx.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); ctx.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); ctx.stroke();
        }
        ctx.strokeStyle = '#b02a1a'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(64, 64, 51, Math.PI * 0.1, Math.PI * 0.25); ctx.stroke();
    });
    faceMat = mat('#ffffff', { map: tex, roughness: 0.4 });
    return faceMat;
}

/* ------------------------------------------------------------------ the room */

/* The tower room: riveted walls, an iron door in the back wall, iron beams, copper pipes,
   gears and gauges, amber light. gears: [{x, y, r, teeth, speed}] placed on the back wall.
   Returns the exit door; exit.frame turns the gears and lets the pipes breathe steam. */
export function workshop(group, {
    w = 6, d = 5, wall = plates(), floor = deck(), doorX = 0, next,
    gears = [], gauges = [], beams = 3, sky = ['#ffd9a8', '#1a0f08', 1.7], steamAt = null,
} = {}) {
    const back = -d + 1;
    const shell = room({ w, d, h: 3, wall, floor, ceiling: '#17110d', doorway: { x: doorX, w: 1.05, h: 2.15 } });
    towerSurfaces(shell, { w, d });
    group.add(shell);
    ceilingBeams(group, { w, toZ: back + 0.4, count: beams, color: '#241a14' });
    group.add(new THREE.HemisphereLight(sky[0], sky[1], sky[2]));

    /* a copper rail along the back wall at waist height, and a pipe under the ceiling */
    const cu = copper();
    const left = doorX - 0.62; const right = doorX + 0.62;
    if (left > -w / 2) group.add(box(left + w / 2, 0.05, 0.05, cu, (-w / 2 + left) / 2, 0.95, back + 0.04, false));
    if (right < w / 2) group.add(box(w / 2 - right, 0.05, 0.05, cu, (right + w / 2) / 2, 0.95, back + 0.04, false));
    pipe(group, [[-w / 2, 2.78, back + 0.12], [w / 2, 2.78, back + 0.12]], { r: 0.045, material: cu });
    pipe(group, [[w / 2 - 0.12, 2.78, back + 0.12], [w / 2 - 0.12, 0.0, back + 0.12]], { r: 0.04, material: cu });
    for (const px of [-w / 2 + 0.8, w / 2 - 1.2]) group.add(cylinder(0.065, 0.08, M.brass(), px, 2.78, back + 0.12, 12).rotateZ(Math.PI / 2));

    const spinners = gears.map((gr) => wallGear(group, { z: back + 0.05, ...gr }));
    const needles = gauges.map((ga) => gauge(group, { z: back + 0.05, ...ga }));

    /* the iron door: dark plates, rivets, and a ship-style handwheel that turns before it opens */
    const exit = door({ x: doorX, z: back + 0.02, color: '#2a2726', light: '#ffc47a', next: next || { wall: plates('#5a3d2a'), floor: deck(), light: '#ffc47a', hint: 'books' } });
    group.add(exit.group);
    const wheel = new THREE.Group();
    wheel.position.set(0.525, 1.1, 0.08);
    exit.hinge.add(wheel);
    const iron = M.darkMetal();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 10, 32), iron);
    wheel.add(rim);
    for (let k = 0; k < 3; k++) {
        const spoke = box(0.34, 0.022, 0.022, iron, 0, 0, 0, false);
        spoke.rotation.z = (k * Math.PI) / 3;
        wheel.add(spoke);
    }
    wheel.add(cylinder(0.04, 0.05, M.brass(), 0, 0, 0.01, 14).rotateX(Math.PI / 2));
    for (const ry of [0.25, 1.9]) for (const rx of [0.12, 0.93]) {
        const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), iron);
        rivet.position.set(rx, ry, 0.04);
        exit.hinge.add(rivet);
    }
    const open = exit.open.bind(exit);
    exit.open = async (duration) => {
        sound('creak', { rate: 0.8 });
        await gsap.to(wheel.rotation, { z: -Math.PI * 1.5, duration: 0.8, ease: 'power2.inOut' });
        sound('clank');
        await open(duration);
    };
    const close = exit.close.bind(exit);
    exit.close = () => { wheel.rotation.z = 0; close(); };

    /* one pressure gauge, mounted on the riser pipe where a real one would be */
    needles.push(gauge(group, { x: w / 2 - 0.12, y: 1.45, z: back + 0.2, r: 0.1 }));

    /* steam: every few seconds a soft puff from a pipe joint */
    const puffAt = steamAt ? new THREE.Vector3(...steamAt) : new THREE.Vector3(w / 2 - 1.2, 2.72, back + 0.2);
    let nextPuff = 2 + Math.random() * 2;
    exit.frame = (dt, t) => {
        for (const s of spinners) s(dt);
        for (const n of needles) n(dt, t);
        nextPuff -= dt;
        if (nextPuff <= 0) {
            nextPuff = 3.5 + Math.random() * 3;
            smoke(group, puffAt, { count: 6, color: '#cfc6b8', size: 0.09, life: 1.4 });
        }
    };
    return exit;
}

/* A sturdy workbench with an iron top edge, and a few tools. */
export function workbench(group, { x = 0, z = -3.5, w = 1.8, d = 0.7, tools = true } = {}) {
    if (has('WoodenTable_03')) {                     /* the real table, stretched to the bench size; tops out at 0.94 like the stand-in */
        const t = place(group, 'WoodenTable_03', { x, z, fit: [w, 0.94, d] });
        if (tools) place(group, 'bench_vice_01', { x: x + w / 2 - 0.25, y: 0.94, z: z + 0.08, height: 0.16, rotY: -0.3, shadow: false });
        return t;
    }
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(box(w, 0.08, d, M.woodWarm(), 0, 0.9, 0));
    g.add(box(w + 0.02, 0.03, d + 0.02, M.darkMetal(), 0, 0.85, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.07, 0.86, 0.07, M.darkMetal(), sx * (w / 2 - 0.08), 0.43, sz * (d / 2 - 0.08)));
    g.add(box(w - 0.2, 0.04, d - 0.15, M.woodDark(), 0, 0.25, 0));
    if (tools) {
        const small = new THREE.Mesh(gearGeometry(0.08, 10, 0.02), M.brass());
        small.rotation.x = -Math.PI / 2;
        small.position.set(-w / 2 + 0.3, 0.955, 0.05);
        g.add(small);
        g.add(cylinder(0.05, 0.1, copper(), -w / 2 + 0.6, 0.99, -0.12, 14));
        g.add(box(0.26, 0.025, 0.05, M.steel(), w / 2 - 0.35, 0.955, 0.12));
    }
    contactShadow(group, x, z, w + 0.3, d + 0.3);
    group.add(g);
    return g;
}

/* Crates in a corner; the tower has no plants. */
export function corners(group, { w = 6, back = -4, left = false, right = false } = {}) {
    const pile = (side) => {
        const x = side * (w / 2 - 0.55);
        if (!has('wooden_crate_02')) return crates(group, { x: side < 0 ? x : x - 0.05, z: back + 0.6, rotY: -side * 0.2 });
        place(group, 'wooden_crate_02', { x, z: back + 0.45, height: 0.5, rotY: side * 0.25 });
        place(group, 'wooden_crate_02', { x: x + side * 0.05, y: 0.5, z: back + 0.45, height: 0.45, rotY: -side * 0.2, shadow: false });
        place(group, 'wooden_crate_02', { x: x - side * 0.62, z: back + 0.35, height: 0.42, rotY: side * 1.4 });
    };
    if (left) pile(-1);
    if (right) pile(1);
}

/* A glowing display that shows a short word or number in a chunky font. */
export function sign(width, height, { pxW = 256, pxH = 96 } = {}) {
    /* an enamel number plate in a brass frame, as the clockmaker would have had: cream enamel, black serif numbers.
       (The old glowing screens looked like modern electronics.) show(text, tint): a tint paints the number in red ink. */
    const s = screen(width, height, pxW, pxH);
    s.material.emissiveIntensity = 0.5;                       /* lit enamel, not a glowing screen */
    s.material.emissiveMap.magFilter = THREE.LinearFilter;
    const rim = Math.min(0.06, Math.min(width, height) * 0.25);   /* a thin frame on small plates, so the number stays big */
    const frame = box(width + rim, height + rim, 0.04, M.brass(), 0, 0, -0.025, false);
    const group = new THREE.Group();
    group.add(frame, s.mesh);
    s.mesh.position.z = 0.002;
    const show = (text, tint) => s.draw((ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.7);
        g.addColorStop(0, '#efe5cc'); g.addColorStop(1, '#bfae8a');   /* enamel, a little yellowed at the edges */
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const b = Math.max(2, Math.round(h * 0.06));
        ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = Math.max(1.5, h * 0.025);
        ctx.strokeRect(b, b, w - 2 * b, h - 2 * b);              /* the painted border line */
        ctx.fillStyle = tint ? '#a2261a' : '#1b120a';
        const str = String(text);
        const size = Math.min(h * 0.66, (w * 0.86) / Math.max(1, str.length * 0.58));
        ctx.font = `700 ${Math.round(size)}px Georgia, "Times New Roman", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(str, w / 2, h / 2 + size * 0.05);
    });
    show('');
    return { group, show, material: s.material };
}

/* A split-flap clock (black flap cards with cream numbers), the period way to show a time: "11:59".
   show(text) flips to a new time with a click. */
export function flipClock(width, height) {
    const s = screen(width, height, 360, 128);
    s.material.emissiveIntensity = 0.75;
    s.material.emissiveMap.magFilter = THREE.LinearFilter;
    const frame = box(width + 0.07, height + 0.07, 0.05, M.brass(), 0, 0, -0.03, false);
    const group = new THREE.Group();
    group.add(frame, s.mesh);
    s.mesh.position.z = 0.002;
    let last = null;
    const draw = (text) => s.draw((ctx, w, h) => {
        ctx.fillStyle = '#17110b'; ctx.fillRect(0, 0, w, h);
        const chars = String(text).split('');
        const cardW = w / (chars.length - 0.5);
        let x = cardW * 0.1;
        for (const c of chars) {
            if (c === ':') {                                   /* two brass dots */
                ctx.fillStyle = '#c89a4a';
                for (const y of [0.36, 0.64]) { ctx.beginPath(); ctx.arc(x + cardW * 0.2, h * y, h * 0.045, 0, Math.PI * 2); ctx.fill(); }
                x += cardW * 0.4;
                continue;
            }
            const cw = cardW * 0.9;
            const top = ctx.createLinearGradient(0, h * 0.1, 0, h * 0.9);
            top.addColorStop(0, '#3a3129'); top.addColorStop(0.5, '#231d17'); top.addColorStop(1, '#2e261f');
            ctx.fillStyle = top;
            ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, h * 0.1, cw, h * 0.8, h * 0.06); else ctx.rect(x, h * 0.1, cw, h * 0.8); ctx.fill();
            ctx.fillStyle = '#efe2c2';
            ctx.font = `700 ${Math.round(h * 0.6)}px Georgia, "Times New Roman", serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(c, x + cw / 2, h * 0.53);
            ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(x, h * 0.495, cw, h * 0.018);   /* the hinge line of the flap */
            x += cardW;
        }
    });
    const show = (text) => {
        if (text === last) return;
        const first = last === null;
        last = text;
        draw(text);
        if (first) return;
        sound('click', { volume: 0.25, rate: 1.6 });              /* the flaps drop */
        gsap.fromTo(s.mesh.scale, { y: 0.82 }, { y: 1, duration: 0.14, ease: 'power2.out' });
    };
    return { group, show };
}

/* Read printed lines: trims each line and drops empty ones. */
export const linesOf = (text) => String(text).split('\n').map((l) => l.trim()).filter((l) => l !== '');

/* The living details of a tower room without its shell: one gauge on the riser pipe and the steam puffs.
   Used by rooms built in Blender, whose shell is baked. */
export function towerLife(group, { w = 6, back = -4 } = {}) {
    const needle = gauge(group, { x: w / 2 - 0.12, y: 1.45, z: back + 0.2, r: 0.1 });
    const puffAt = new THREE.Vector3(w / 2 - 1.2, 2.72, back + 0.2);
    let nextPuff = 2 + Math.random() * 2;
    const frame = (dt, t) => {
        needle(dt, t);
        nextPuff -= dt;
        if (nextPuff <= 0) {
            nextPuff = 3.5 + Math.random() * 3;
            smoke(group, puffAt, { count: 6, color: '#cfc6b8', size: 0.09, life: 1.4 });
        }
    };
    /* the gauge can be tapped: the needle jumps, and the pipe answers with a hiss of steam */
    frame.pickables = [{ object: needle.group, react: async () => { smoke(group, new THREE.Vector3(w / 2 - 0.12, 1.7, back + 0.25), { count: 10, color: '#d8d0c4', size: 0.08, life: 1.2 }); sound('creakFar', { volume: 0.2, rate: 1.8 }); await needle.poke(); } }];
    return frame;
}

/* A hanging lamp you can touch: it swings and its bulb stutters. */
export function touchLamp(lamp) {
    return {
        object: lamp.group,
        async react() {
            sound('clank', { volume: 0.3, rate: 1.4 });
            [false, true, false, true].forEach((on, k) => gsap.delayedCall(0.05 + k * 0.07, () => lamp.set(on, true)));
            const u = lamp.group.userData;
            await gsap.to(u, { push: 0.25, duration: 0.25, ease: 'power2.out' });
            await gsap.to(u, { push: 0, duration: 1.6, ease: 'elastic.out(1, 0.25)' });
        },
    };
}

/* Dread: the small scares of the tower, kept classroom-friendly (atmosphere only).
   - light shows under the iron door, and now and then a shadow passes behind it with soft footsteps
   - the caged lamp flickers and buzzes once in a while
   - the old tower creaks somewhere far away
   Returns a frame function. */
export function dread(group, { lamp, doorX, back = -4 } = {}) {
    const slitMat = new THREE.MeshBasicMaterial({ color: '#ffc47a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.07), slitMat);
    slit.rotation.x = -Math.PI / 2;
    slit.position.set(doorX, 0.006, back + 0.07);
    group.add(slit);
    const timers = { walk: 6 + Math.random() * 5, flicker: 8 + Math.random() * 6, creak: 4 + Math.random() * 6 };
    return (dt) => {
        timers.walk -= dt; timers.flicker -= dt; timers.creak -= dt;
        if (timers.walk <= 0) {                     /* someone walks past behind the door */
            timers.walk = 16 + Math.random() * 14;
            sound('step1', { volume: 0.12, rate: 0.8 });           /* someone walks past behind the door */
            sound('step3', { volume: 0.1, rate: 0.8, delay: 0.55 });
            gsap.timeline()
                .to(slitMat, { opacity: 0.12, duration: 0.35, ease: 'power1.in' })
                .to(slitMat, { opacity: 0.85, duration: 0.6, delay: 0.4, ease: 'power1.out' });
        }
        if (timers.flicker <= 0 && lamp) {         /* the lamp stutters */
            timers.flicker = 11 + Math.random() * 12;
            sound('bulb2', { volume: 0.25 });
            const steps = [false, true, false, true];
            steps.forEach((on, k) => gsap.delayedCall(k * 0.07, () => lamp.set(on, true)));
        }
        if (timers.creak <= 0) {                   /* the old tower settles */
            timers.creak = 14 + Math.random() * 14;
            sound(Math.random() < 0.5 ? 'squeak' : 'creakFar', { volume: 0.3, rate: 0.85 + Math.random() * 0.2 });
        }
    };
}

/* A wall clock stuck at 11:59, like every clock on this floor. Its minute hand keeps trying to reach twelve
   and snaps back: the clockmaker's loop, made visible. toMidnight() lets it go at the very end. */
export function stuckClock(group, { x, y, z, r = 0.22 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    group.add(g);
    const face = new THREE.Mesh(new THREE.CircleGeometry(r, 40), M.ceramic());
    g.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.08, 8, 40), M.brass());
    g.add(rim);
    for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const tick = box(0.012, r * 0.16, 0.004, M.darkMetal(), Math.sin(a) * r * 0.82, Math.cos(a) * r * 0.82, 0.004, false);
        tick.rotation.z = -a;
        g.add(tick);
    }
    const hand = (len, wide) => {
        const pivot = new THREE.Group();
        pivot.position.z = 0.01 + wide * 0.1;
        pivot.add(box(wide, len, 0.004, M.darkMetal(), 0, len * 0.4, 0, false));
        g.add(pivot);
        return pivot;
    };
    const hour = hand(r * 0.5, 0.022);
    const minute = hand(r * 0.78, 0.014);
    const at1159 = { h: -((11 + 59 / 60) / 12) * Math.PI * 2, m: -(59 / 60) * Math.PI * 2 };
    hour.rotation.z = at1159.h;
    minute.rotation.z = at1159.m;
    let free = false;
    let next = 1.5 + Math.random();
    return {
        group: g,
        /* touched: the minute hand races for twelve … and is pulled back to 11:59 */
        async poke() {
            if (free) return;
            sound('tick', { volume: 0.4, rate: 1.6 });
            await gsap.to(minute.rotation, { z: at1159.m - 0.5, duration: 0.35, ease: 'power2.out' });
            sound('tock', { volume: 0.4, rate: 0.7 });
            await gsap.to(minute.rotation, { z: at1159.m, duration: 0.5, ease: 'back.out(3)' });
        },
        frame(dt) {
            if (free) return;
            next -= dt;
            if (next > 0) return;
            next = 1.8 + Math.random() * 0.6;
            sound('tick', { volume: 0.12, rate: 1.3 });
            gsap.timeline()
                .to(minute.rotation, { z: at1159.m - 0.07, duration: 0.12, ease: 'power2.out' })
                .to(minute.rotation, { z: at1159.m, duration: 0.25, ease: 'back.out(3)' });
        },
        async toMidnight() {
            free = true;
            gsap.killTweensOf(minute.rotation);
            gsap.to(hour.rotation, { z: -Math.PI * 2, duration: 1.2, ease: 'power2.inOut' });
            await gsap.to(minute.rotation, { z: -Math.PI * 2, duration: 1.2, ease: 'power2.inOut' });
        },
    };
}

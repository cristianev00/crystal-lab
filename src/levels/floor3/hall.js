/* hall.js  -  the Floor 3 kit for the game side of the music room:
   - plate(): an enamel number plate (the same look as Floor 2's, written again here so this floor
     does not pull in Floor 2's models)
   - numberRow(): an array shown as a row of plates with its indexes [0] [1] [2] … underneath
   - candles(): a flickering flame on every candle (Blender leaves a wick_N marker on each)
   - presence(): the singer, not seen but heard: now and then a faint voice hums the start of her song,
     a page of sheet music lifts by itself and the candles bow. Each solved room adds a note to the humming. */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { screen } from '../../three/kit.js';
import { glow } from '../floor2/light.js';
import { SONG, voice } from './music.js';
import { sound } from '../../sound.js';

/* an enamel number plate in a thin brass frame; show(text, tint) — a tint paints the number in red ink */
const RIM = new THREE.MeshStandardMaterial({ color: '#6e5326', metalness: 0.6, roughness: 0.55, envMapIntensity: 0.5 });   /* aged brass: no glare under a spotlight */
export function plate(width, height, { pxW = 160, pxH = 120, glow = 0.72 } = {}) {
    const s = screen(width, height, pxW, pxH);
    /* the face shows only its own picture (matte, self-lit): room lights and reflections never wash the ink out,
       and it is equally readable in a dark corner and under the stage spot */
    s.material.emissiveIntensity = glow;
    s.material.roughness = 1; s.material.metalness = 0; s.material.envMapIntensity = 0;
    s.material.emissiveMap.magFilter = THREE.LinearFilter;
    const rim = Math.min(0.05, Math.min(width, height) * 0.22);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(width + rim, height + rim, 0.03), RIM);
    frame.position.z = -0.02;
    const group = new THREE.Group();
    group.add(frame, s.mesh);
    s.mesh.position.z = 0.002;
    let lit = false;
    const show = (text, tint) => s.draw((ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.7);
        g.addColorStop(0, lit ? '#fff4cf' : '#efe5cc'); g.addColorStop(1, lit ? '#e8c77a' : '#bfae8a');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = Math.max(1.5, h * 0.025);
        const b = Math.max(2, Math.round(h * 0.06));
        ctx.strokeRect(b, b, w - 2 * b, h - 2 * b);
        ctx.fillStyle = tint ? '#a2261a' : '#1b120a';
        const str = String(text);
        const size = Math.min(h * 0.66, (w * 0.86) / Math.max(1, str.length * 0.58));
        ctx.font = `700 ${Math.round(size)}px Georgia, "Times New Roman", serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(str, w / 2, h / 2 + size * 0.05);
    });
    let last = ['', null];
    const api = {
        group,
        show(text, tint) { last = [text, tint]; show(text, tint); },
        light(on) { lit = on; s.material.emissiveIntensity = on ? glow * 1.35 : glow; show(...last); },
        material: s.material,
    };
    api.show('');
    return api;
}

/* an array as a row of plates, its indexes underneath: numberRow(group, { x, y, z, cell, gap, max }) */
export function numberRow(group, { x = 0, y = 1.6, z = -3.93, cell = 0.16, gap = 0.04, max = 8, label = 'notes' } = {}) {
    const row = new THREE.Group();
    row.position.set(x, y, z);
    group.add(row);
    const cells = [];
    for (let k = 0; k < max; k++) {
        const p = plate(cell, cell, { pxW: 128, pxH: 128 });
        const idx = plate(cell, cell * 0.5, { pxW: 128, pxH: 64 });     /* the index tag: big enough to read from the room */
        idx.group.position.y = -cell * 0.86;
        const holder = new THREE.Group();
        holder.add(p.group, idx.group);
        row.add(holder);
        cells.push({ p, idx, holder });
    }
    let n = 0;
    let vals = [];
    const api = {
        group: row,
        cells,
        /* show an array: one plate per element, [k] under each */
        set(values) {
            n = values.length;
            vals = values.slice();
            const width = n * cell + (n - 1) * gap;
            cells.forEach((c, k) => {
                c.holder.visible = k < n;
                if (k >= n) return;
                c.holder.position.x = -width / 2 + cell / 2 + k * (cell + gap);
                c.p.light(false);
                c.p.show(values[k]);
                c.idx.show(`[${k}]`);
            });
        },
        light(k, on = true, tint) {
            if (k < 0 || k >= n) return;
            cells[k].p.light(on);
            if (tint !== undefined) cells[k].p.show(vals[k], tint || undefined);
            if (on) gsap.fromTo(cells[k].holder.position, { y: 0.03 }, { y: 0, duration: 0.25, ease: 'back.out(3)' });
        },
        dim() { cells.forEach((c) => c.p.light(false)); },
        worldOf(k) { return cells[k].holder.getWorldPosition(new THREE.Vector3()); },
        label,
    };
    return api;
}

/* a flame on every wick marker; returns a frame function (flicker) and the flame sprites */
export function candles(group, nodes) {
    const flames = [];
    for (const [name, node] of Object.entries(nodes)) {
        if (!/^wick_\d+$/.test(name)) continue;
        const p = node.getWorldPosition(new THREE.Vector3());
        const outer = glow(0.14, '#ffae4a', 0.9);
        const core = glow(0.045, '#fff1c4', 1);
        outer.position.copy(p).add(new THREE.Vector3(0, 0.03, 0));
        core.position.copy(outer.position);
        group.add(outer, core);
        flames.push({ outer, core, seed: Math.random() * 10, base: outer.position.y });
    }
    const frame = (dt, t) => {
        for (const f of flames) {
            const k = 0.85 + Math.sin(t * 11 + f.seed) * 0.08 + Math.sin(t * 23 + f.seed * 2) * 0.05;
            f.outer.scale.setScalar(0.14 * k * (f.bow ?? 1) * (f.lit ?? 1));
            f.core.scale.setScalar(0.045 * (f.lit ?? 1));
            f.core.position.y = f.base + Math.sin(t * 9 + f.seed) * 0.003;
        }
    };
    frame.flames = flames;
    /* all flames bow and recover, as if someone walked past */
    frame.bow = () => flames.forEach((f, k) => gsap.timeline({ delay: k * 0.03 }).to(f, { bow: 0.35, duration: 0.25 }).to(f, { bow: 1, duration: 1.2, ease: 'power2.out' }));
    /* put out one candle (the next one still lit), and light them all again */
    frame.snuff = () => {
        const f = flames.find((q) => (q.lit ?? 1) > 0.5);
        if (f) gsap.to(f, { lit: 0, duration: 0.35, ease: 'power2.in' });
        return !!f;
    };
    frame.relight = () => flames.forEach((f, k) => gsap.to(f, { lit: 1, duration: 0.6, delay: k * 0.08 }));
    return frame;
}

/* how far the song has come back: the number of Floor 3 rooms solved (read from this floor's save slot) */
function solvedCount() {
    try { return JSON.parse(localStorage.getItem('escape3.solved') || '[]').length; } catch { return 0; }
}

/* the singer's presence: every 18–28 s she hums the start of her song (longer with every solved room),
   a sheet of music lifts and settles by itself, and the candles bow. page: a THREE.Object3D to lift (optional). */
export function presence(group, { flames, page = null, first = 6, onHum = null } = {}) {
    let next = first + Math.random() * 3;
    let busy = false;
    const hum = async () => {
        busy = true;
        const k = Math.min(SONG.length, 2 + solvedCount());
        flames?.bow();
        sound('creakFar', { volume: 0.15, rate: 1.3 });
        if (page) {
            gsap.timeline()
                .to(page.rotation, { x: page.rotation.x - 0.5, duration: 0.6, ease: 'power2.out' })
                .to(page.rotation, { x: page.rotation.x, duration: 1.4, ease: 'bounce.out' });
        }
        const notes = SONG.slice(0, k);
        notes.forEach((n, j) => voice(n, { volume: 0.55, delay: 0.5 + j * 0.62, dur: 0.6 }));
        const seen = onHum?.(notes, { start: 0.5, gap: 0.62 });         /* a room can show her while she hums */
        await Promise.all([new Promise((r) => setTimeout(r, (0.5 + k * 0.62 + 1) * 1000)), seen]);
        busy = false;
    };
    const frame = (dt) => {
        if (busy) return;
        next -= dt;
        if (next > 0) return;
        next = 18 + Math.random() * 10;
        hum();
    };
    frame.hum = hum;
    return frame;
}

/* a loose sheet of music lying on something, which the presence can lift */
export function looseSheet(group, { x, y, z, rotY = 0 }) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#e8ddc2'; g.fillRect(0, 0, 128, 160);
    g.strokeStyle = 'rgba(40,30,20,0.6)'; g.lineWidth = 1;
    for (let s = 0; s < 5; s++) for (let l = 0; l < 5; l++) { const yy = 18 + s * 28 + l * 4; g.beginPath(); g.moveTo(8, yy); g.lineTo(120, yy); g.stroke(); }
    g.fillStyle = 'rgba(30,20,12,0.75)';
    for (let k = 0; k < 26; k++) { g.beginPath(); g.ellipse(14 + (k * 37) % 104, 20 + Math.floor(k / 5) * 28 + (k * 7) % 14, 3, 2.2, -0.4, 0, Math.PI * 2); g.fill(); }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    pivot.rotation.y = rotY;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.27), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.z = 0.135;                 /* hinged at its back edge */
    pivot.add(sheet);
    group.add(pivot);
    return pivot;
}

/* a clue the students have to find: a card, a ticket stub or a label drawn on a canvas, small in the room and readable
   up close. Click it: the camera moves in to read it. If nobody finds it for a minute, it glows now and then (and the
   candles bow) to show the way. draw(ctx, w, h) paints it. Returns { group, read(), frame, found() }. */
/* The clue notebook: a found clue is written into the task box (main.js keeps it), so students need not remember it. */
export const jot = (note) => { if (note) window.dispatchEvent(new CustomEvent('clue-found', { detail: note })); };

export function clue(group, stage, { at, rot = [0, 0, 0], w = 0.2, h = 0.14, px = 512, draw, focus, nudgeAfter = 60, flames = null, onRead = null, note = null }) {
    const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
    const g = c.getContext('2d'); draw(g, c.width, c.height);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: '#ffd08a', emissiveMap: tex, emissiveIntensity: 0.18, side: THREE.DoubleSide });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    const holder = new THREE.Group(); holder.position.set(...at); holder.rotation.set(...rot);
    holder.add(card);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(w * 1.8, h * 1.8, 0.12), new THREE.MeshBasicMaterial({ visible: false }));   /* easy to click */
    holder.add(hit);
    group.add(holder);
    const halo = glow(Math.max(w, h) * 2.2, '#ffd08a', 0); halo.position.set(...at); group.add(halo);
    let found = false, t = 0, next = nudgeAfter;
    const nudge = () => {
        flames?.bow?.(); sound('creakFar', { volume: 0.25, rate: 1.2 });
        gsap.timeline().to(halo.material, { opacity: 0.8, duration: 0.6 }).to(halo.material, { opacity: 0.2, duration: 1, repeat: 3, yoyo: true }).to(halo.material, { opacity: 0, duration: 0.8 });
        gsap.timeline().to(mat, { emissiveIntensity: 0.8, duration: 0.6 }).to(mat, { emissiveIntensity: 0.18, duration: 2.5, delay: 2 });
    };
    const api = {
        group: holder,
        found: () => found,
        async read() {
            if (!found) { found = true; sound('key', { volume: 0.35 }); }
            sound('page', { volume: 0.5 });
            gsap.to(halo.material, { opacity: 0, duration: 0.3 });
            onRead?.();
            jot(typeof note === 'function' ? note() : note);
            await stage.focus(focus, 0.9);
            stage.release(4.5);
        },
        frame(dt) {
            if (found) return;
            t += dt;
            if (t < next || document.getElementById('run')?.disabled) return;
            next = t + 45; nudge();
        },
        pickable: null,
        redraw() { draw(g, c.width, c.height); tex.needsUpdate = true; },   /* the clue changed (e.g. a riddle was solved) */
    };
    api.pickable = { object: holder, react: () => api.read() };
    return api;
}

/* paper-card helpers for clue drawings */
export function paper(g, w, h, tint = '#efe4c8') {
    g.fillStyle = tint; g.fillRect(0, 0, w, h);
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(255,250,235,0)'); v.addColorStop(1, 'rgba(120,85,40,0.35)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,60,30,0.6)'; g.lineWidth = Math.max(2, w * 0.008); g.strokeRect(w * 0.04, h * 0.05, w * 0.92, h * 0.9);
}

/* a picture in the room seen up close: the full image over the scene, with a caption (Chinese large, English small).
   Click anywhere (or press Esc) to close it. */
export function lightbox(url, { zh = '', en = '' } = {}) {
    const host = document.getElementById('scene') || document.body;
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.style.cssText = 'position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(6,3,2,0.9);opacity:0;transition:opacity .5s;cursor:pointer';
    const img = new Image();
    img.src = url;
    img.alt = en;
    img.style.cssText = 'max-width:92%;max-height:80%;object-fit:contain;border:6px solid #6b4a1e;outline:2px solid #c9a14a;box-shadow:0 0 60px rgba(255,190,110,0.25)';
    const cap = document.createElement('div');
    cap.style.cssText = 'color:#e9dcc0;text-align:center;font-family:"Kaiti SC","STKaiti",KaiTi,serif;font-size:20px;line-height:1.4';
    cap.innerHTML = `${zh}<br><span style="font-family:Georgia,serif;font-style:italic;font-size:13px;opacity:.75">${en}</span>`;
    box.append(img, cap);
    host.appendChild(box);
    requestAnimationFrame(() => { box.style.opacity = '1'; });
    return new Promise((resolve) => {
        const close = () => {
            box.style.opacity = '0';
            window.removeEventListener('keydown', key);
            setTimeout(() => { box.remove(); resolve(); }, 500);
        };
        const key = (e) => { if (e.key === 'Escape') close(); };
        box.addEventListener('click', close);
        window.addEventListener('keydown', key);
    });
}

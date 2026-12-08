/* dressing.js  -  set dressing shared by the rooms: panelling, trim, shelves, books, rugs, lamps,
   plants, pipes, crates and contact shadows. Repeated small parts are instanced so draw calls stay low
   (threejs-aaa-graphics-builder: world prop kit, shared material roles, cheap contact shadows). */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTexture } from './kit.js';

/* ------------------------------------------------------------------ shared material roles */

const cache = new Map();
function role(name, make) {
    if (!cache.has(name)) cache.set(name, make());
    return cache.get(name);
}
export const M = {
    woodDark: () => role('woodDark', () => new THREE.MeshStandardMaterial({ color: '#4a2c1c', roughness: 0.55, metalness: 0, envMapIntensity: 0.6 })),
    woodWarm: () => role('woodWarm', () => new THREE.MeshStandardMaterial({ color: '#8a5a36', roughness: 0.5, metalness: 0, envMapIntensity: 0.6 })),
    brass: () => role('brass', () => new THREE.MeshStandardMaterial({ color: '#c9a04a', roughness: 0.32, metalness: 1, envMapIntensity: 1.1 })),
    steel: () => role('steel', () => new THREE.MeshStandardMaterial({ color: '#aeb4bd', roughness: 0.38, metalness: 1, envMapIntensity: 1.0 })),
    darkMetal: () => role('darkMetal', () => new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.45, metalness: 0.8, envMapIntensity: 0.9 })),
    ceramic: () => role('ceramic', () => new THREE.MeshPhysicalMaterial({ color: '#efe9dc', roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.1, envMapIntensity: 0.9 })),
    terracotta: () => role('terracotta', () => new THREE.MeshStandardMaterial({ color: '#b5603c', roughness: 0.8, envMapIntensity: 0.5 })),
    leaf: () => role('leaf', () => new THREE.MeshStandardMaterial({ color: '#3f7d3a', roughness: 0.7, side: THREE.DoubleSide, envMapIntensity: 0.5 })),
    paper: () => role('paper', () => new THREE.MeshStandardMaterial({ color: '#efe6cf', roughness: 0.9, envMapIntensity: 0.4 })),
    glass: () => role('glass', () => new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', roughness: 0.08, transparent: true, opacity: 0.35, clearcoat: 1, envMapIntensity: 1.4, depthWrite: false })),
    lampGlow: () => role('lampGlow', () => new THREE.MeshStandardMaterial({ color: '#2a1d0c', emissive: '#ffc977', emissiveIntensity: 2.2, roughness: 0.5 })),
    shadow: () => role('shadow', () => new THREE.MeshBasicMaterial({
        map: canvasTexture(128, 128, (ctx) => {
            const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
            g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
        }),
        transparent: true, depthWrite: false,
    })),
};

export function rbox(w, h, d, radius, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2, h / 2, d / 2)), material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
}

function plain(w, h, d, material, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
}

/* Soft dark blob under an object so it sits on the floor. */
export function contactShadow(parent, x, z, w, d = w) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.shadow());
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.004, z);
    m.renderOrder = 1;
    parent.add(m);
    return m;
}

/* ------------------------------------------------------------------ architecture */

/* Wainscot panels + chair rail on the back wall, and a crown moulding along the ceiling edge. */
export function wallTrim(parent, { w = 6, backZ = -4, h = 3, panel = '#3a2a20', rail = '#2a1c14', wainscot = 0.95, panels = true, gap = null } = {}) {
    const railMat = role(`rail${rail}`, () => new THREE.MeshStandardMaterial({ color: rail, roughness: 0.5, envMapIntensity: 0.6 }));
    const panelMat = role(`panel${panel}`, () => new THREE.MeshStandardMaterial({ color: panel, roughness: 0.6, envMapIntensity: 0.5 }));
    const g = new THREE.Group();
    /* wall segments, split around a doorway (gap = { x, w }) */
    const segments = gap
        ? [[-w / 2, gap.x - gap.w / 2 - 0.08], [gap.x + gap.w / 2 + 0.08, w / 2]].filter(([a, b]) => b - a > 0.05)
        : [[-w / 2, w / 2]];
    const raisedBoxes = [];
    for (const [a, b] of segments) {
        const sw = b - a;
        const cx = (a + b) / 2;
        if (panels) {
            g.add(plain(sw, wainscot, 0.03, panelMat, cx, wainscot / 2, backZ + 0.015));
            const n = Math.max(1, Math.round(sw / 0.75));
            for (let k = 0; k < n; k++) raisedBoxes.push([a + (k + 0.5) * (sw / n), sw / n - 0.12]);
        }
        g.add(plain(sw, 0.05, 0.06, railMat, cx, wainscot, backZ + 0.04));
    }
    if (raisedBoxes.length) {
        const raised = new THREE.InstancedMesh(new THREE.BoxGeometry(1, wainscot - 0.28, 0.02), railMat, raisedBoxes.length);
        const m4 = new THREE.Matrix4();
        raisedBoxes.forEach(([x, bw], k) => {
            m4.compose(new THREE.Vector3(x, wainscot / 2, backZ + 0.04), new THREE.Quaternion(), new THREE.Vector3(bw, 1, 1));
            raised.setMatrixAt(k, m4);
        });
        raised.receiveShadow = true;
        g.add(raised);
    }
    /* crown moulding runs above the doorway, so it stays whole */
    g.add(plain(w, 0.1, 0.08, railMat, 0, h - 0.05, backZ + 0.04));
    g.add(plain(w, 0.04, 0.12, railMat, 0, h - 0.13, backZ + 0.06));
    parent.add(g);
    return g;
}

/* Ceiling beams across the room, giving the ceiling depth. */
export function ceilingBeams(parent, { w = 6, fromZ = 0.5, toZ = -3.6, h = 3, count = 3, color = '#3a271b' } = {}) {
    const beamMat = role(`beam${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.7, envMapIntensity: 0.4 }));
    const geo = new THREE.BoxGeometry(w, 0.16, 0.18);
    const beams = new THREE.InstancedMesh(geo, beamMat, count);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
        m4.makeTranslation(0, h - 0.08, fromZ + (toZ - fromZ) * (i + 0.5) / count);
        beams.setMatrixAt(i, m4);
    }
    parent.add(beams);
    return beams;
}

/* ------------------------------------------------------------------ furniture */

const BOOK_COLORS = ['#7a2e2e', '#2e4a7a', '#2f6b4a', '#8a6a2a', '#5a2e6a', '#a04a2a', '#24566b', '#6b5a3a', '#3a3a3a', '#9a7a4a'];

/* A bookcase: carcass, shelves and many instanced books with colour, height and lean variation. */
export function bookcase(parent, { x = 2.4, z = -3.7, rotY = 0, w = 1.0, h = 2.1, d = 0.34, shelves = 5, seed = 3 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const wood = M.woodDark();
    g.add(plain(0.05, h, d, wood, -w / 2, h / 2, 0), plain(0.05, h, d, wood, w / 2, h / 2, 0));
    g.add(plain(w, 0.05, d, wood, 0, h - 0.025, 0), plain(w, 0.08, d, wood, 0, 0.04, 0));
    g.add(plain(w, h, 0.02, wood, 0, h / 2, -d / 2 + 0.01));
    const gap = (h - 0.12) / shelves;
    for (let s = 1; s < shelves; s++) g.add(plain(w - 0.04, 0.03, d - 0.02, wood, 0, 0.08 + s * gap, 0));

    let r = seed * 9301 + 49297;
    const rand = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    const books = [];
    for (let s = 0; s < shelves; s++) {
        let cx = -w / 2 + 0.05;
        const base = 0.1 + s * gap;
        while (cx < w / 2 - 0.12) {
            if (rand() < 0.08) { cx += 0.12; continue; }                 /* a gap now and then */
            const bw = 0.03 + rand() * 0.035;
            const bh = gap * (0.62 + rand() * 0.3);
            books.push({ x: cx + bw / 2, y: base + bh / 2, w: bw, h: bh, d: d * (0.7 + rand() * 0.2), lean: rand() < 0.07 ? 0.18 : 0, c: BOOK_COLORS[Math.floor(rand() * BOOK_COLORS.length)] });
            cx += bw + 0.004;
        }
    }
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ roughness: 0.75, envMapIntensity: 0.4 }), books.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const color = new THREE.Color();
    books.forEach((b, i) => {
        q.setFromEuler(new THREE.Euler(0, 0, b.lean));
        m4.compose(new THREE.Vector3(b.x, b.y, 0.01), q, new THREE.Vector3(b.w, b.h, b.d));
        mesh.setMatrixAt(i, m4);
        mesh.setColorAt(i, color.set(b.c));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    contactShadow(g, 0, 0.05, w * 1.3, d * 2.2);
    parent.add(g);
    return g;
}

/* A rug with a border pattern drawn on canvas. */
export function rug(parent, { x = 0, z = -2.4, w = 2.6, d = 1.7, base = '#7a2a2a', border = '#d9b46a', inner = '#3a1a1a' } = {}) {
    const tex = canvasTexture(256, Math.round(256 * d / w), (ctx, cw, ch) => {
        ctx.fillStyle = base; ctx.fillRect(0, 0, cw, ch);
        ctx.strokeStyle = border; ctx.lineWidth = 10; ctx.strokeRect(14, 14, cw - 28, ch - 28);
        ctx.lineWidth = 3; ctx.strokeRect(30, 30, cw - 60, ch - 60);
        ctx.fillStyle = inner;
        ctx.beginPath(); ctx.ellipse(cw / 2, ch / 2, cw * 0.22, ch * 0.24, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = border; ctx.lineWidth = 3; ctx.stroke();
        for (let i = 0; i < 1800; i++) {
            ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.07})`;
            ctx.fillRect(Math.random() * cw, Math.random() * ch, 2, 2);
        }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, envMapIntensity: 0.3 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.006, z);
    m.receiveShadow = true;
    parent.add(m);
    return m;
}

/* Wall lamp: brass bracket and a glowing shade (emissive only, no extra light). */
export function sconce(parent, { x = -1.4, y = 1.95, z = -3.96 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(plain(0.1, 0.16, 0.03, M.brass(), 0, 0, 0.015));
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), M.brass());
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, 0, 0.09);
    g.add(arm);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.14, 20, 1, true), M.lampGlow());
    shade.position.set(0, 0.06, 0.17);
    g.add(shade);
    parent.add(g);
    return g;
}

/* Potted plant: lathe pot and instanced leaf cards. */
export function plant(parent, { x = -2.4, z = -3.5, scale = 1 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    const pts = [[0, 0], [0.15, 0], [0.19, 0.05], [0.21, 0.38], [0.24, 0.42], [0.24, 0.45]].map(([a, b]) => new THREE.Vector2(a, b));
    const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), M.terracotta());
    pot.castShadow = true;
    g.add(pot);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.21, 20), new THREE.MeshStandardMaterial({ color: '#2a1d14', roughness: 1 }));
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.42;
    g.add(soil);
    const leafGeo = new THREE.PlaneGeometry(0.16, 0.55);
    leafGeo.translate(0, 0.27, 0);
    const n = 22;
    const leaves = new THREE.InstancedMesh(leafGeo, M.leaf(), n);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 * 2.3;
        const tilt = 0.25 + (i % 5) * 0.12;
        const e = new THREE.Euler(tilt * Math.cos(a), a, tilt * Math.sin(a), 'YXZ');
        m4.compose(new THREE.Vector3(0, 0.42, 0), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, 0.8 + (i % 3) * 0.25, 1));
        leaves.setMatrixAt(i, m4);
    }
    leaves.castShadow = true;
    g.add(leaves);
    contactShadow(g, 0, 0, 0.7);
    parent.add(g);
    return g;
}

/* A wall shelf with jars and a few books. */
export function wallShelf(parent, { x = 1.8, y = 1.25, z = -3.96, w = 0.9, items = 'jars' } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(plain(w, 0.035, 0.22, M.woodWarm(), 0, 0, 0.11));
    for (const sx of [-w / 2 + 0.1, w / 2 - 0.1]) g.add(plain(0.03, 0.12, 0.18, M.darkMetal(), sx, -0.07, 0.09));
    if (items === 'jars') {
        const glass = M.glass();
        const tints = ['#d9a441', '#7fb3c9', '#b5603c', '#8fb36a'];
        [-0.28, -0.08, 0.12, 0.3].forEach((jx, i) => {
            const hgt = 0.12 + (i % 2) * 0.05;
            const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, hgt, 16), glass);
            jar.position.set(jx * (w / 0.9), 0.02 + hgt / 2, 0.11);
            const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, hgt * 0.6, 12),
                role(`fill${tints[i]}`, () => new THREE.MeshStandardMaterial({ color: tints[i], roughness: 0.6 })));
            fill.position.set(jar.position.x, 0.02 + hgt * 0.3, 0.11);
            g.add(fill, jar);
        });
    } else {
        [-0.3, -0.26, -0.22, -0.18].forEach((bx, i) => g.add(plain(0.035, 0.2 - i * 0.015, 0.16, role(`bk${i}`, () => new THREE.MeshStandardMaterial({ color: BOOK_COLORS[i * 2], roughness: 0.75 })), bx, 0.12, 0.1)));
        const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 24), M.brass());
        clock.rotation.x = Math.PI / 2;
        clock.position.set(0.2, 0.09, 0.1);
        g.add(clock);
    }
    parent.add(g);
    return g;
}

/* Pipes running along a wall: tube along a list of points. */
export function pipe(parent, points, { r = 0.04, material } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.02);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, points.length * 10), r, 10, false), material || M.darkMetal());
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    for (const p of points.slice(1, -1)) {                      /* brackets at the joints */
        const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.4, r * 1.4, r * 1.6, 10), M.brass());
        b.position.set(...p);
        parent.add(b);
    }
    return m;
}

/* A stack of wooden crates with plank lines. */
export function crates(parent, { x = -2.3, z = -3.4, rotY = 0.2 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const tex = canvasTexture(128, 128, (ctx) => {
        ctx.fillStyle = '#9a7146'; ctx.fillRect(0, 0, 128, 128);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        for (let y = 0; y < 128; y += 32) ctx.fillRect(0, y, 128, 3);
        ctx.fillStyle = '#6a4a2c'; ctx.fillRect(0, 0, 10, 128); ctx.fillRect(118, 0, 10, 128); ctx.fillRect(0, 0, 128, 10); ctx.fillRect(0, 118, 128, 10);
    });
    const crateMat = role('crate', () => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, envMapIntensity: 0.4 }));
    g.add(rbox(0.6, 0.6, 0.6, 0.02, crateMat, 0, 0.3, 0), rbox(0.5, 0.5, 0.5, 0.02, crateMat, 0.08, 0.85, 0.02));
    g.add(rbox(0.5, 0.5, 0.5, 0.02, crateMat, 0.62, 0.25, 0.1));
    contactShadow(g, 0.25, 0.05, 1.5, 1);
    parent.add(g);
    return g;
}

/* Small side table with a vase. */
export function sideTable(parent, { x = 1.9, z = -3.5, vase = '#2e6b8a' } = {}) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 28), M.woodWarm());
    top.position.y = 0.72;
    top.castShadow = true;
    g.add(top);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.7, 10), M.woodDark());
    leg.position.y = 0.36;
    g.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 20), M.woodDark());
    foot.position.y = 0.015;
    g.add(foot);
    const pts = [[0, 0], [0.07, 0], [0.1, 0.08], [0.08, 0.2], [0.04, 0.27], [0.05, 0.3]].map(([a, b]) => new THREE.Vector2(a, b));
    const v = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), role(`vase${vase}`, () => new THREE.MeshPhysicalMaterial({ color: vase, roughness: 0.2, clearcoat: 1, envMapIntensity: 1 })));
    v.position.y = 0.74;
    v.castShadow = true;
    g.add(v);
    contactShadow(g, 0, 0, 0.9);
    parent.add(g);
    return g;
}

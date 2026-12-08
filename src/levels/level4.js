/* Level 4 ★★★  The frozen door: heater and fan. Concept: if / else if / else, boundaries. */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { box, canvasTexture, cylinder, mat, pixelText, pixelWidth, room, screen, sparks, textures, wait, dust, shake, smoke, redFlash } from '../three/kit.js';
import { bookcase, ceilingBeams, contactShadow, crates, pipe, plant, rug, sconce, sideTable, wallShelf, wallTrim } from '../three/dressing.js';
import { door } from '../three/props.js';
import { sound } from '../sound.js';

const TESTS = [10, 18, 26, 27];

/* Fracture pattern: radial cracks from an impact point, with branches and spider-web rings.
   Every segment carries t = distance from the impact (0..1), so the cracks can grow over time. */
function fracturePattern(w, h, ix, iy) {
    const segs = [];
    const maxD = Math.hypot(w, h) * 0.6;
    const grow = (x, y, ang, steps, len, depth, pts) => {
        for (let s = 0; s < steps; s++) {
            ang += (Math.random() - 0.5) * 0.55;
            const nx = x + Math.cos(ang) * len * (0.7 + Math.random() * 0.6);
            const ny = y + Math.sin(ang) * len * (0.7 + Math.random() * 0.6);
            segs.push({ x0: x, y0: y, x1: nx, y1: ny, t: Math.hypot(nx - ix, ny - iy) / maxD, main: depth === 0 });
            if (pts) pts.push([nx, ny]);
            if (depth < 2 && Math.random() < 0.2) grow(nx, ny, ang + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5), 2 + Math.floor(Math.random() * 4), len * 0.8, depth + 1, null);
            x = nx; y = ny;
            if (x < 0 || x > w || y < 0 || y > h) break;
        }
    };
    const rays = [];
    const n = 9;
    for (let k = 0; k < n; k++) {
        const pts = [[ix, iy]];
        grow(ix, iy, (k / n) * Math.PI * 2 + Math.random() * 0.4, 16, 20, 0, pts);
        rays.push(pts);
    }
    for (const ring of [2, 4, 7]) {           /* web rings join neighbouring rays */
        for (let k = 0; k < n; k++) {
            const a = rays[k][ring];
            const b = rays[(k + 1) % n][ring];
            if (a && b && Math.random() < 0.8) segs.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], t: Math.hypot(a[0] - ix, a[1] - iy) / maxD + 0.08, main: false });
        }
    }
    return segs;
}

/* An irregular chunk of the block. Corners are jittered by a hash of their position,
   so neighbouring chunks share the same broken faces. */
const jitter = (x, y, z, k) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.3) * 43758.5453;
    return (v - Math.floor(v) - 0.5);
};
function chunkGeometry(x0, x1, y0, y1, z0, z1, edge) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const wx = +(p.getX(i) + cx).toFixed(3), wy = +(p.getY(i) + cy).toFixed(3), wz = +(p.getZ(i) + cz).toFixed(3);
        const outer = (a, lo, hi) => Math.abs(a - lo) < 1e-3 || Math.abs(a - hi) < 1e-3;
        const ex = outer(wx, -edge.w / 2, edge.w / 2) ? 0 : 1;      /* keep the block's outside faces flat */
        const ey = outer(wy, 0, edge.h) ? 0 : 1;
        const ez = outer(wz, -edge.d / 2, edge.d / 2) ? 0 : 1;
        p.setXYZ(i, p.getX(i) + ex * jitter(wx, wy, wz, 1) * 0.16, p.getY(i) + ey * jitter(wx, wy, wz, 2) * 0.2, p.getZ(i) + ez * jitter(wx, wy, wz, 3) * 0.1);
    }
    g.computeVertexNormals();
    return { geo: g, center: new THREE.Vector3(cx, cy, cz), size: new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0) };
}
const expected = (t) => (t < 18 ? 1 : t > 26 ? -1 : 0);
const WORD = { 1: { zh: '加热', en: 'heat' }, '-1': { zh: '降温', en: 'cool' }, 0: { zh: '刚好', en: 'off' } };

/* frost and cracks drawn on the ice */
function iceTexture(cracks) {
    return canvasTexture(256, 400, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#e9f8ff'); g.addColorStop(0.5, '#a9dcf5'); g.addColorStop(1, '#d6f1ff');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < 140; i++) {
            const x = Math.random() * w;
            const y = Math.random() * h;
            ctx.lineWidth = Math.random() * 1.6;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 40); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(0, 0, w, 10); ctx.fillRect(0, 0, 10, h); ctx.fillRect(w - 10, 0, 10, h);
        if (cracks) {
            ctx.strokeStyle = 'rgba(20,60,90,0.9)';
            ctx.lineWidth = 3;
            for (let k = 0; k < 7; k++) {
                let x = w / 2;
                let y = h / 2;
                ctx.beginPath(); ctx.moveTo(x, y);
                for (let s = 0; s < 6; s++) { x += (Math.random() - 0.5) * 90; y += (Math.random() - 0.5) * 120; ctx.lineTo(x, y); }
                ctx.stroke();
            }
        }
    });
}

/* frost creeping in from the corners of the view */
function frostOverlay() {
    const c = document.createElement('canvas');
    c.width = 640; c.height = 360;
    const ctx = c.getContext('2d');
    const edge = ctx.createRadialGradient(320, 180, 120, 320, 180, 380);
    edge.addColorStop(0, 'rgba(220,240,255,0)'); edge.addColorStop(1, 'rgba(225,245,255,0.85)');
    ctx.fillStyle = edge; ctx.fillRect(0, 0, 640, 360);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 260; i++) {
        const side = Math.floor(Math.random() * 4);
        let x = side === 0 ? Math.random() * 70 : side === 1 ? 640 - Math.random() * 70 : Math.random() * 640;
        let y = side === 2 ? Math.random() * 50 : side === 3 ? 360 - Math.random() * 50 : Math.random() * 360;
        ctx.lineWidth = Math.random() * 1.4;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let s = 0; s < 3; s++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; ctx.lineTo(x, y); }
        ctx.stroke();
    }
    const div = document.createElement('div');
    div.style.cssText = `position:absolute;inset:0;pointer-events:none;z-index:1;background:url(${c.toDataURL()}) center/100% 100%;opacity:0;`;
    return div;
}

export default {
    id: 4,
    stars: 3,
    ambience: 'wind',
    zh: {
        title: "冰冻的门",
        concept: "if · else if · else",
        story: "门冻在冰里，用暖气把冰化开。",
        note: "temp < 18 → 1 · temp > 26 → -1 · 其他 → 0",
        task: "太冷返回 1，太热返回 -1，其他返回 0。",
        call: "温度 → temp",
    },
    en: {
        title: "The frozen door",
        concept: "if · else if · else",
        story: "The door is frozen in ice. Melt it with the heater.",
        note: "",
        task: "Too cold: return 1. Too hot: return -1. Otherwise: 0.",
        call: "temperature → temp",
    },
    calls: ["heater(10)", "heater(27)", "…"],
    fn: 'heater',
    starter: `#include <stdio.h>

int heater(int temp)
{
    if (temp < 18) {
        return 1;
    }
    return 0;   // TODO
}

int main(void)
{
    printf("%d\\n", heater(30));
    return 0;
}
`,
    answer: `#include <stdio.h>

int heater(int temp)
{
    if (temp < 18) {
        return 1;
    } else if (temp > 26) {
        return -1;
    } else {
        return 0;
    }
}

int main(void)
{
    printf("%d\\n", heater(30));
    return 0;
}
`,
    hints: [
        { zh: "还少“太热”这种情况。加一个 <code>else if (temp &gt; 26)</code>。", en: "The “too hot” case is missing. Add <code>else if (temp &gt; 26)</code>." },
        { zh: "正好 26 度不算太热，要返回 0。", en: "Exactly 26 is not too hot: return 0." },
    ],

    build(stage) {
        const group = new THREE.Group();
        group.add(room({ w: 6, d: 5, h: 3, wall: textures.plaster('#a9c2d4'), floor: textures.planks('#6a7580'), ceiling: '#2b313a', doorway: { x: 0, w: 1.05, h: 2.15 } }));
        /* set dressing: pipes from the heater, icicles, snow drifts */
        pipe(group, [[-2.3, 0.9, -3.86], [-2.3, 2.72, -3.86], [0, 2.72, -3.86], [2.0, 2.72, -3.86], [2.0, 2.3, -3.86]], { r: 0.045 });
        {
            const iceTip = new THREE.MeshPhysicalMaterial({ color: '#d8f3ff', roughness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1, emissive: '#3c8fbf', emissiveIntensity: 0.25 });
            const geo = new THREE.ConeGeometry(0.03, 0.22, 6);
            geo.rotateX(Math.PI);
            const n = 26;
            const tips = new THREE.InstancedMesh(geo, iceTip, n);
            const m4 = new THREE.Matrix4();
            for (let i = 0; i < n; i++) {
                const len = 0.5 + ((i * 37) % 10) / 10;
                m4.compose(new THREE.Vector3(-2.9 + i * 0.23, 2.97 - 0.11 * len, -3.92), new THREE.Quaternion(), new THREE.Vector3(1, len, 1));
                tips.setMatrixAt(i, m4);
            }
            group.add(tips);
            const snow = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.95 });
            for (const [sx, sz, s] of [[-2.7, -3.75, 0.6], [2.7, -3.7, 0.7], [-0.95, -3.85, 0.35], [1.05, -3.8, 0.4]]) {
                const drift = new THREE.Mesh(new THREE.SphereGeometry(s, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), snow);
                drift.scale.set(1, 0.35, 0.6);
                drift.position.set(sx, 0, sz);
                drift.receiveShadow = true;
                group.add(drift);
            }
        }
        const hemi = new THREE.HemisphereLight('#e4f4ff', '#1a222c', 0.75);
        group.add(hemi);
        const coldLight = new THREE.PointLight('#8fd4ff', 3, 9, 1.3);
        coldLight.position.set(0, 2.6, -1.5);
        group.add(coldLight);

        /* the door inside a block of ice, with icicles */
        const exit = door({ x: 0, color: '#4b5c6b', light: '#ffe3a8', next: { wall: textures.brick('#5b3b52', '#2c2030'), floor: textures.planks('#3d3446'), light: '#ffb35c', hint: 'candle' } });
        group.add(exit.group);
        const frost = iceTexture(false);
        const iceMat = new THREE.MeshStandardMaterial({ map: frost, color: '#8fd2f0', transparent: true, opacity: 0.9, roughness: 0.12, metalness: 0.05, emissive: '#1f6f9f', emissiveIntensity: 0.3 });
        const ice = new THREE.Group();
        ice.position.set(0, 0, -3.68);
        const block = box(1.55, 2.55, 0.55, iceMat, 0, 1.275, 0, false);
        ice.add(block);
        /* growing cracks are drawn on this canvas during the melt */
        const crackCanvas = document.createElement('canvas');
        crackCanvas.width = 256; crackCanvas.height = 400;
        const crackTex = new THREE.CanvasTexture(crackCanvas);
        crackTex.colorSpace = THREE.SRGBColorSpace;
        const chunkMat = new THREE.MeshStandardMaterial({ map: frost, color: '#9fd8f2', transparent: true, opacity: 0.9, roughness: 0.06, metalness: 0.05, emissive: '#1f6f9f', emissiveIntensity: 0.3 });
        let chunks = [];
        const clearChunks = () => { for (const c of chunks) { group.remove(c.mesh); c.mesh.geometry.dispose(); } chunks = []; };
        /* tiny rigid-body step: gravity, tumbling, bounce and friction on the floor, walls at the sides and back */
        /* real time with fixed 1/120 s sub-steps, so a slow PC shows the same fall, only with fewer frames */
        let lastStep = 0;
        const stepChunks = () => {
            const now = performance.now() / 1000;
            let left = Math.min(now - (lastStep || now), 0.25);
            lastStep = now;
            if (!chunks.length) return;
            while (left > 1e-4) {
                const h = Math.min(left, 1 / 120);
                left -= h;
                integrate(h);
            }
        };
        const integrate = (dt) => {
            for (const c of chunks) {
                if (c.rest) { c.mesh.position.y = Math.min(c.mesh.position.y, c.r * c.mesh.scale.y); continue; }
                c.v.y -= 9.8 * dt;
                c.mesh.position.addScaledVector(c.v, dt);
                c.mesh.rotation.x += c.w.x * dt; c.mesh.rotation.y += c.w.y * dt; c.mesh.rotation.z += c.w.z * dt;
                const r = c.r * c.mesh.scale.y;
                if (c.mesh.position.y < r) {
                    c.mesh.position.y = r;
                    c.v.y = Math.abs(c.v.y) > 0.6 ? -c.v.y * 0.28 : 0;
                    c.v.x *= 0.62; c.v.z *= 0.62; c.w.multiplyScalar(0.55);
                    if (c.v.y === 0 && c.v.lengthSq() < 0.004) { c.rest = true; }
                }
                if (c.mesh.position.z < -3.93 + c.r) { c.mesh.position.z = -3.93 + c.r; c.v.z = Math.abs(c.v.z) * 0.3; }
                if (Math.abs(c.mesh.position.x) > 2.85 - c.r) { c.mesh.position.x = Math.sign(c.mesh.position.x) * (2.85 - c.r); c.v.x *= -0.3; }
            }
        };
        const icicles = [];
        for (let i = 0; i < 11; i++) {
            const len = 0.18 + Math.random() * 0.3;
            const c = new THREE.Mesh(new THREE.ConeGeometry(0.035 + Math.random() * 0.03, len, 6), iceMat);
            c.rotation.x = Math.PI;
            c.position.set(-0.75 + i * 0.15, 2.55 - len / 2, 0.3);
            ice.add(c);
            icicles.push(c);
        }
        group.add(ice);
        const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: '#7fc8ee', transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.3 }));
        puddle.rotation.x = -Math.PI / 2;
        puddle.position.set(0, 0.012, -3.3);
        puddle.scale.set(0.01, 0.01, 1);
        group.add(puddle);

        /* heater on the left */
        const finMat = new THREE.MeshStandardMaterial({ color: '#d1d5da', metalness: 0.25, roughness: 0.45, emissive: '#ff4a10', emissiveIntensity: 0 });
        const heaterGroup = new THREE.Group();
        heaterGroup.position.set(-2.0, 0, -3.7);
        for (let i = 0; i < 9; i++) heaterGroup.add(box(0.07, 0.62, 0.16, finMat, -0.36 + i * 0.09, 0.55, 0));
        heaterGroup.add(box(0.86, 0.05, 0.18, finMat, 0, 0.88, 0));
        heaterGroup.add(box(0.86, 0.05, 0.18, finMat, 0, 0.22, 0));
        group.add(heaterGroup);
        const heatLight = new THREE.PointLight('#ff7a2e', 0, 4, 1.4);
        heatLight.position.set(-2.0, 0.8, -3.2);
        group.add(heatLight);

        /* fan on the right */
        const fan = new THREE.Group();
        fan.position.set(2.0, 1.85, -3.85);
        fan.add(cylinder(0.42, 0.12, mat('#d9dde2', { metalness: 0.3, roughness: 0.4 }), 0, 0, 0, 40).rotateX(Math.PI / 2));
        const blades = new THREE.Group();
        blades.position.z = 0.08;
        for (let i = 0; i < 4; i++) {
            const holder = new THREE.Group();
            holder.rotation.z = i * Math.PI / 2;
            holder.add(box(0.1, 0.34, 0.015, mat('#5a86a8', { metalness: 0.3, roughness: 0.5 }), 0, 0.18, 0, false));
            blades.add(holder);
        }
        fan.add(blades);
        fan.add(cylinder(0.06, 0.05, mat('#384656'), 0, 0, 0.11).rotateX(Math.PI / 2));
        group.add(fan);
        const coolLight = new THREE.PointLight('#5ec8ff', 0, 4, 1.4);
        coolLight.position.set(2.0, 1.8, -3.2);
        group.add(coolLight);

        /* thermometer */
        const thermo = new THREE.Group();
        thermo.position.set(-1.2, 1.3, -3.95);
        thermo.add(box(0.16, 1.1, 0.03, mat('#f4f1ea'), 0, 0, 0, false));
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), mat('#e2322e', { emissive: '#e2322e', emissiveIntensity: 0.5 }));
        bulb.position.set(0, -0.45, 0.03);
        thermo.add(bulb);
        const liquid = cylinder(0.018, 1, mat('#e2322e', { emissive: '#e2322e', emissiveIntensity: 0.5 }), 0, 0, 0.035);
        liquid.geometry.translate(0, 0.5, 0);
        liquid.position.y = -0.42;
        thermo.add(liquid);
        group.add(thermo);

        /* a big display: temperature and what the program decided */
        const disp = screen(0.92, 0.47, 220, 112);
        disp.mesh.position.set(1.42, 1.08, -3.94);
        group.add(box(1.0, 0.55, 0.04, mat('#1a1c22'), 1.42, 1.08, -3.97, false));
        group.add(disp.mesh);

        const snow = dust(group, new THREE.Box3(new THREE.Vector3(-2.6, 0.2, -3.8), new THREE.Vector3(2.6, 2.8, -0.5)), 160, '#ffffff');
        snow.material.size = 0.035;
        snow.material.opacity = 0.85;
        const overlay = frostOverlay();
        stage.container.appendChild(overlay);
        overlay.style.opacity = '0.7';

        const COLORS = { heat: '#ffb15a', cool: '#7fd6ff', ok: '#7dff9a', bad: '#ff5a5a' };
        const showTemp = (t, label, tone) => disp.draw((ctx, w, h) => {
            ctx.fillStyle = '#05080c'; ctx.fillRect(0, 0, w, h);
            const c = COLORS[tone] || '#9fb3c4';
            const text = String(t);
            pixelText(ctx, text, 16, 12, 8, c);
            const x = 16 + pixelWidth(text, 8) + 6;
            ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + 6, 17, 5, 0, 7); ctx.stroke();
            ctx.fillStyle = c; ctx.font = '700 34px monospace'; ctx.fillText('C', x + 16, 48);
            if (label) {
                ctx.font = '700 40px "PingFang SC","Microsoft YaHei",sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(label, w / 2, 98);
            }
        });

        let fanSpeed = 0;
        let mode = 0;
        const setTemp = (t) => gsap.to(liquid.scale, { y: Math.max(0.05, Math.min(1, (t + 10) / 50)), duration: 0.5, ease: 'power2.out' });
        const fx = gsap.timeline({ repeat: -1 }).call(() => {
            if (mode === 1) sparks(group, new THREE.Vector3(-2 + (Math.random() - 0.5) * 0.7, 0.95, -3.6), { count: 4, color: '#ff9a4a', speed: 0.25, size: 0.06, gravity: 0.9, life: 1.2 });
            if (mode === -1) sparks(group, new THREE.Vector3(2.0, 1.85, -3.6), { count: 5, color: '#bfe9ff', speed: 1.6, size: 0.04, gravity: 0, life: 0.9 });
        }, null, 0).to({}, { duration: 0.12 });

        const r = {
            group,
            camera: { x: 0, y: 1.6, z: 0.7 },
            look: new THREE.Vector3(0, 1.35, -4),
            focus: { camera: { x: 0, y: 1.48, z: -0.15 }, look: { x: 0, y: 1.25, z: -4 } },   /* close-up on the device the code controls */
            background: '#05070a',
            envIntensity: 0.22,
            dust: false,
            frames: [(dt, t) => { blades.rotation.z -= dt * fanSpeed; snow.update(dt, t); stepChunks(); }],
            stop() { fx.kill(); overlay.remove(); },
            reset() {
                showTemp(5, '', 'cool');
                liquid.scale.y = 0.3;
                finMat.emissiveIntensity = 0;
                heatLight.intensity = 0;
                coolLight.intensity = 0;
                fanSpeed = 0;
                mode = 0;
                ice.visible = true;
                ice.scale.set(1, 1, 1);
                ice.position.x = 0;
                block.visible = true;
                clearChunks();
                iceMat.map = frost;
                iceMat.opacity = 0.88;
                iceMat.roughness = 0.12;
                iceMat.needsUpdate = true;
                icicles.forEach((c) => { c.visible = true; });
                puddle.scale.set(0.01, 0.01, 1);
                overlay.style.opacity = '0.7';
                exit.close();
            },
            async apply(t, value, good) {
                mode = value;
                setTemp(t);
                const label = value === 1 ? '加热' : value === -1 ? '降温' : '刚好';
                showTemp(t, label, good ? (value === 1 ? 'heat' : value === -1 ? 'cool' : 'ok') : 'bad');
                gsap.to(finMat, { emissiveIntensity: value === 1 ? 1.6 : 0, duration: 0.4 });
                gsap.to(heatLight, { intensity: value === 1 ? 5 : 0, duration: 0.4 });
                gsap.to(coolLight, { intensity: value === -1 ? 4 : 0, duration: 0.4 });
                gsap.to({ v: fanSpeed }, { v: value === -1 ? 22 : 0, duration: 0.6, onUpdate() { fanSpeed = this.targets()[0].v; } });
                await wait(0.9);
            },
            async wrong() {
                /* the wrong machine reacts: the heater overheats and smokes, the fan rattles, or the ice just creaks */
                sound(mode === 1 ? 'spark' : mode === -1 ? 'clank' : 'crack');
                if (mode === 1) {
                    const at = new THREE.Vector3(-2.0, 0.75, -3.55);
                    sparks(group, at, { count: 20, color: '#c8742c', speed: 0.9, size: 0.028, gravity: -4, life: 0.7 });
                    smoke(group, at.clone().setY(0.95));
                    redFlash(group, at.clone().setZ(-3.1), { intensity: 2 });
                    shake(heaterGroup, { amp: 0.01, times: 8 });
                } else if (mode === -1) {
                    const at = new THREE.Vector3(2.0, 1.85, -3.75);
                    sparks(group, at, { count: 20, color: '#cfe8ff', speed: 1.0, size: 0.03, gravity: -4, life: 0.6 });
                    redFlash(group, at.clone().setZ(-3.2), { intensity: 1.5 });
                    shake(fan, { amp: 0.02, times: 12 });
                } else {
                    shake(ice, { amp: 0.008, times: 8 });
                    sparks(group, new THREE.Vector3(0, 1.4, -3.35), { count: 16, color: '#e8f8ff', speed: 0.4, size: 0.03, gravity: -2, life: 0.8 });
                }
                gsap.fromTo(disp.material, { emissiveIntensity: 2.6 }, { emissiveIntensity: 1.2, duration: 0.15, repeat: 5, yoyo: true });
                await wait(0.9);
                mode = 0;
            },
            async melt() {
                mode = 1;
                setTemp(-5);
                showTemp(-5, '加热', 'heat');
                gsap.to(finMat, { emissiveIntensity: 2, duration: 0.5 });
                gsap.to(heatLight, { intensity: 7, duration: 0.5 });
                await wait(0.8);

                /* 1. the surface warms: it turns glossy and wet, icicles drip and drop, water spreads */
                gsap.to(iceMat, { roughness: 0.02, emissiveIntensity: 0.18, duration: 1.4 });
                for (const c of icicles) {
                    gsap.to(c.position, { y: 0.1, duration: 0.5 + Math.random() * 0.4, ease: 'power2.in', delay: 0.3 + Math.random() * 1.0, onComplete: () => { c.visible = false; } });
                }
                gsap.to(hemi.color, { r: 1, g: 0.86, b: 0.72, duration: 3 });
                gsap.to(coldLight.color, { r: 1, g: 0.8, b: 0.55, duration: 3 });
                gsap.to(snow.material, { opacity: 0, duration: 1.5 });
                gsap.to(overlay, { opacity: 0, duration: 2.5 });
                gsap.to(puddle.scale, { x: 0.55, y: 0.4, duration: 1.6, ease: 'power1.out' });
                for (let i = 0; i < 5; i++) {      /* drops running off the bottom edge */
                    sparks(group, new THREE.Vector3(-0.7 + Math.random() * 1.4, 0.25 + Math.random() * 0.5, -3.38), { count: 4, color: '#bfe8ff', speed: 0.08, size: 0.035, gravity: -5, life: 0.5 });
                    await wait(0.28);
                }

                /* 2. stress: cracks grow out from the middle while the block creaks */
                const W = crackCanvas.width, H = crackCanvas.height;
                const ix = W * 0.5, iy = H * 0.52;
                const segs = fracturePattern(W, H, ix, iy);
                const ctx = crackCanvas.getContext('2d');
                const paint = (k) => {
                    ctx.drawImage(frost.image, 0, 0, W, H);
                    ctx.fillStyle = `rgba(40,95,135,${0.3 * Math.min(1, k * 2)})`;   /* stressed ice looks deeper */
                    ctx.fillRect(0, 0, W, H);
                    const glow = ctx.createRadialGradient(ix, iy, 0, ix, iy, 70 * Math.min(1, k * 3));
                    glow.addColorStop(0, 'rgba(255,255,255,0.75)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
                    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
                    ctx.lineCap = 'round';
                    /* ice cracks show as milky white fracture planes with a sharp core, not dark ink lines */
                    for (const pass of [0, 1, 2]) {
                        const off = pass === 2 ? 2 : 0;   /* dark edge a little below the bright face: a broken step */
                        for (const sg of segs) {
                            if (sg.t > k) continue;
                            ctx.strokeStyle = ['rgba(225,245,255,0.45)', 'rgba(255,255,255,0.95)', 'rgba(12,45,70,0.85)'][pass];
                            ctx.lineWidth = [sg.main ? 11 : 6, sg.main ? 3 : 1.8, sg.main ? 1.3 : 0.8][pass];
                            ctx.beginPath(); ctx.moveTo(sg.x0 + off * 0.5, sg.y0 + off); ctx.lineTo(sg.x1 + off * 0.5, sg.y1 + off); ctx.stroke();
                        }
                    }
                    crackTex.needsUpdate = true;
                };
                paint(0);
                iceMat.map = crackTex;
                iceMat.needsUpdate = true;
                const crack = { k: 0 };
                gsap.to(crack, { k: 1.1, duration: 1.3, ease: 'power2.in', onUpdate: () => paint(crack.k) });
                for (const [d, v] of [[0, 0.5], [0.5, 0.6], [0.85, 0.8], [1.05, 0.9], [1.2, 1]]) sound('crack', { delay: d, volume: v, rate: 0.8 + Math.random() * 0.3 });
                await gsap.fromTo(ice.position, { x: 0 }, { x: 0.012, duration: 0.06, repeat: 19, yoyo: true, ease: 'none' });
                ice.position.x = 0;
                await gsap.fromTo(ice.position, { x: 0 }, { x: 0.03, duration: 0.04, repeat: 5, yoyo: true, ease: 'none' });
                ice.position.x = 0;

                /* 3. it gives way: the block splits into chunks that fall, tumble and bounce */
                block.visible = false;
                sound('shatter'); sound('shatter', { delay: 0.1, rate: 0.75 }); sound('thud', { delay: 0.45, volume: 0.5 });
                const E = { w: 1.55, h: 2.55, d: 0.55 };
                const xs = [-E.w / 2, -0.22, 0.27, E.w / 2];
                const ys = [0, 0.48, 1.0, 1.55, 2.05, E.h];
                const zs = [-E.d / 2, 0.02, E.d / 2];
                for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) for (let c = 0; c < 2; c++) {
                    const { geo, center, size } = chunkGeometry(xs[a], xs[a + 1], ys[b], ys[b + 1], zs[c], zs[c + 1], E);
                    geo.translate(-center.x, -center.y, -center.z);
                    const mesh = new THREE.Mesh(geo, chunkMat);
                    mesh.castShadow = true;
                    mesh.position.set(center.x, center.y, center.z - 3.68);
                    group.add(mesh);
                    const out = new THREE.Vector3(center.x, center.y - 1.3, 0).multiplyScalar(0.9);
                    chunks.push({
                        mesh,
                        r: Math.min(size.x, size.y, size.z) * 0.45,
                        v: new THREE.Vector3(out.x * 0.8 + (Math.random() - 0.5) * 0.6, Math.max(0, out.y) * 0.6 + Math.random() * 0.8, 0.25 + c * 0.35 + Math.random() * 0.6),
                        w: new THREE.Vector3((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 7),
                        rest: false,
                    });
                }
                paint(1.2);
                sparks(group, new THREE.Vector3(0, 1.3, -3.35), { count: 70, color: '#e8f8ff', speed: 2.4, size: 0.045, gravity: -7, life: 1.1 });
                sparks(group, new THREE.Vector3(0, 0.9, -3.3), { count: 14, color: '#9fc8e0', speed: 0.35, size: 0.32, gravity: 0.2, life: 1.8 });
                gsap.to(puddle.scale, { x: 1.2, y: 0.85, duration: 3, ease: 'power2.out' });
                await wait(1.8);

                /* 4. the chunks melt away into the puddle */
                for (const c of chunks) {
                    const d = Math.random() * 0.5;
                    /* only the size shrinks; the physics keeps every chunk resting on the floor while it melts */
                    gsap.to(c.mesh.scale, { x: 0.3, y: 0.12, z: 0.3, duration: 2, delay: d, ease: 'power1.in', onStart: () => { c.rest = false; } });
                }
                gsap.to(chunkMat, { opacity: 0, duration: 1.2, delay: 1.3 });
                await wait(2.6);
                clearChunks();
                chunkMat.opacity = 0.9;
                ice.visible = false;
                mode = 0;
                await exit.open();
                await stage.push({ x: 0, y: 1.45, z: -1.6 }, 1.4);
            },
        };
        r.reset();
        return r;
    },

    async run(api, r) {
        r.reset();
        for (const t of TESTS) {
            const value = api.call('heater', [t]);
            const want = expected(t);
            const good = value === want;
            api.sound(good ? 'key' : 'tick');
            await r.apply(t, value, good);
            api.line(`heater(${t})`, value, good, good ? WORD[value] : { zh: `应该是 ${want}`, en: `should be ${want}` });
            if (!good) {
                api.sound('buzz');
                await r.wrong();
                if (want === -1 && value === 0) return api.notYet({ zh: `${t}°C 太热了，可风扇没转。`, en: `${t}°C is too hot, but the fan stayed off.` });
                if (want === 0) return api.notYet({ zh: `${t}°C 不冷也不热，应该返回 0。`, en: `${t}°C is neither too cold nor too hot: return 0.` });
                return api.notYet({ zh: `heater(${t}) 得到 ${value}，应该是 ${want}。`, en: `heater(${t}) returned ${value}; it should be ${want}.` });
            }
        }
        if (api.call('heater', [-5]) !== 1) return api.notYet({ zh: '冰是 -5°C，heater(-5) 应该返回 1。', en: 'The ice is at -5°C: heater(-5) should return 1.' });
        api.line('heater(-5)', 1, true, WORD[1]);
        api.sound('win');
        await r.melt();
        api.solved({ zh: '温度全对。暖气把冰化开，门开了。', en: 'Every temperature is right. The heater melts the ice and the door opens.' });
    },
};

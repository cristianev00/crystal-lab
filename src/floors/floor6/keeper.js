/* keeper.js - the Keeper (守时人): nearly three metres tall, a coat of clock hands, a blank dial for a face.
   It moves in ticks, not smoothly: its pose only changes a few times a second. */
import * as THREE from 'three';
import { prop } from './art.js';

function dialTexture(grin = false) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(230, 210, 20, 256, 256, 256);
    r.addColorStop(0, '#e9e2cf'); r.addColorStop(0.7, '#cfc5aa'); r.addColorStop(0.93, '#8d8062'); r.addColorStop(1, '#2c2417');
    g.fillStyle = r; g.fillRect(0, 0, 512, 512);
    g.translate(256, 256);
    /* where the numbers were: rubbed out */
    for (let i = 0; i < 60; i++) { g.save(); g.rotate((i * Math.PI) / 30); g.fillStyle = `rgba(50,40,25,${i % 5 ? 0.12 : 0.3})`; g.fillRect(-1.5, -226, 3, i % 5 ? 8 : 20); g.restore(); }
    /* cracks in the enamel */
    g.strokeStyle = 'rgba(40,28,16,.75)';
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9; i++) { let x = 60, y = -90, a = rnd() * 6.28; g.lineWidth = 0.6 + rnd() * 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * 18; y += Math.sin(a) * 18; g.lineTo(x, y); } g.stroke(); }
    if (grin) {
        /* the dark comes in from the edge, and the enamel has split into a smile: the rubbed-out minutes are its teeth */
        const v = g.createRadialGradient(0, 20, 60, 0, 0, 256); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(6,4,2,.93)'); g.fillStyle = v; g.fillRect(-256, -256, 512, 512);
        const up = (x) => 78 - (x * x) / 260, lo = (x) => 78 - (x * x) / 260 + 46 * Math.sqrt(Math.max(0, 1 - (x * x) / 24000));
        g.fillStyle = '#050302'; g.beginPath(); for (let x = -155; x <= 155; x += 5) g.lineTo(x, up(x) - rnd() * 7); for (let x = 155; x >= -155; x -= 5) g.lineTo(x, lo(x) + rnd() * 9); g.fill();
        for (let x = -138; x < 140; x += 9.5) { const a = up(x) + 2, b = lo(x) - 2; if (b - a < 8) continue; const m = (a + b) / 2; g.fillStyle = `rgba(206,192,156,${0.45 + rnd() * 0.4})`; g.fillRect(x, a, 6.5, (m - a) * (0.75 + rnd() * 0.2)); g.fillRect(x + 2, m + 2, 6.5, (b - m) * (0.6 + rnd() * 0.3)); }
        g.lineWidth = 2; g.strokeStyle = 'rgba(20,12,6,.9)'; for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { let x = q * 152, y = up(152), a = (q > 0 ? -0.7 : -2.44) + (rnd() - 0.5) * 1.3; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { a += (rnd() - 0.5) * 0.8; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); } g.stroke(); }
    }
    g.fillStyle = '#17120b'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* one clock hand, pointing down, 1 long */
function handGeo() {
    const s = new THREE.Shape();
    s.moveTo(-0.018, 0); s.lineTo(-0.03, -0.55); s.lineTo(-0.075, -0.68); s.lineTo(0, -1); s.lineTo(0.075, -0.68); s.lineTo(0.03, -0.55); s.lineTo(0.018, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }); g.translate(0, 0, -0.006); return g;
}
/* ---- the body is one generated model standing with its arms out. Here it gets its bones, by measuring: every point belongs to
   the coat, the neck, the head or an arm by where it is. All in metres, as tall as the story needs it (the face at 2.63). */
const SIZE = 2.39, SHOULDER = [0.27, 2.14], WRIST = [0.705, 1.42], LONGER = 0.32, TIPS = [0.468, 0.838, 1.06, 1.257, 1.43], smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const DX = WRIST[0] - SHOULDER[0], DY = SHOULDER[1] - WRIST[1], ARM = Math.hypot(DX, DY), OUT = Math.atan2(DX, DY), UX = DX / ARM, UY = -DY / ARM, REACH = ARM * (1 + LONGER), ELBOW = REACH * 0.5, KNUCKLE = 0.1;
function skeleton(root) {
    const bones = [], bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); bones.push(b); return b; };
    const body = bone(root, 0, 0, 0), skirt = bone(body, 0, 1.72, 0), neck = bone(body, 0, 2.2, 0), head = bone(neck, 0, 0.43, 0), arms = [-1, 1].map((side) => {
        const up = bone(body, side * SHOULDER[0], SHOULDER[1], 0); up.rotation.z = side * OUT; const fore = bone(up, 0, -ELBOW, 0), hand = bone(fore, 0, -(REACH - ELBOW), 0);
        const fingers = TIPS.map((down) => { const a = Math.PI / 2 - down - OUT, f = bone(hand, side * Math.sin(a) * KNUCKLE, -Math.cos(a) * KNUCKLE, 0); f.rotation.z = f.userData.rest = side * a; return f; }); return { up, fore, hand, fingers, side };
    });
    return { bones, body, skirt, neck, head, arms };
}
function bind(mesh, rig) {
    const g = mesh.geometry, p = g.attributes.position, n = p.count, idx = new Uint16Array(n * 4), wei = new Float32Array(n * 4), q = new Float32Array(n * 3), id = (b) => rig.bones.indexOf(b), B = { body: id(rig.body), skirt: id(rig.skirt), neck: id(rig.neck), head: id(rig.head) }; let front = -9, back = 9;
    const A = rig.arms.map((a) => ({ up: id(a.up), fore: id(a.fore), hand: id(a.hand), f: a.fingers.map(id) }));
    for (let i = 0; i < n; i++) {
        let x = p.getX(i) * SIZE, y = p.getY(i) * SIZE; const z = p.getZ(i) * SIZE, s = x < 0 ? 0 : 1, ax = Math.abs(x), w = [];
        const edge = y < 2.015 ? 0.2 + (2.015 - y) * 0.4 : 0.2 + (y - 2.015) * 0.1, soft = y < 2.015 ? 0.025 : 0.07, arm = smooth(edge - soft, edge + soft, ax) * (1 - smooth(2.26, 2.34, y));
        if (arm > 0) {
            const rx = ax - SHOULDER[0], ry = y - SHOULDER[1], t = rx * UX + ry * UY, add = Math.max(0, Math.min(ARM, t)) * LONGER * arm, along = t + add / arm, hx = ax - WRIST[0], hy = WRIST[1] - y, r = Math.hypot(hx, hy), bend = smooth(ELBOW - 0.09, ELBOW + 0.09, along), wrist = smooth(REACH - 0.04, REACH + 0.04, along), fing = smooth(KNUCKLE - 0.025, KNUCKLE + 0.03, r) * wrist;
            x += (s ? 1 : -1) * UX * add; y += UY * add; const ang = Math.atan2(hy, hx); let k = 0; for (let j = 1; j < 5; j++) if (Math.abs(ang - TIPS[j]) < Math.abs(ang - TIPS[k])) k = j;
            const a = A[s]; w.push([a.up, arm * (1 - bend)], [a.fore, arm * bend * (1 - wrist)], [a.hand, arm * wrist * (1 - fing)], [a.f[k], arm * fing]);
        }
        if (arm < 1) { const rest = 1 - arm, h = smooth(2.42, 2.47, y), k = smooth(2.2, 2.32, y), low = 1 - smooth(0.7, 1.72, y); w.push([B.head, rest * h], [B.neck, rest * k * (1 - h)], [B.skirt, rest * (1 - k) * low], [B.body, rest * (1 - k) * (1 - low)]); if (y > 2.5) { front = Math.max(front, z); back = Math.min(back, z); } }
        w.sort((u, v) => v[1] - u[1]); const sum = w.slice(0, 4).reduce((t, u) => t + u[1], 0); for (let j = 0; j < 4; j++) if (w[j]) { idx[i * 4 + j] = w[j][0]; wei[i * 4 + j] = w[j][1] / sum; } q.set([x, y, z], i * 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setIndex(g.index); for (const k of ['normal', 'uv']) geo.setAttribute(k, g.attributes[k]); geo.setAttribute('position', new THREE.BufferAttribute(q, 3)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(wei, 4)); return { geo, front, back };
}
export function keeper() {
    const group = new THREE.Group(), geo = handGeo(), cut = { value: 0 }; let src; prop('keeper').traverse((o) => { if (o.isMesh) src = o; });
    const coat = src.material.clone(); coat.side = THREE.FrontSide; coat.metalness = 0.55; coat.roughness = 0.9; coat.color.set('#b9b2a6');
    /* turning to dust: the feathers go from the feet up */
    coat.onBeforeCompile = (s) => { s.uniforms.uCut = cut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uCut;\nfloat grain(vec3 p) { return fract(sin(dot(floor(p * vec3(190., 55., 190.)), vec3(12.99, 78.23, 37.72))) * 43758.5); }').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uCut > 0. && vRest.y + (grain(vRest) - .5) * .9 < uCut * 3.8 - .5) discard;'); };
    const rig = skeleton(group), { body, skirt, neck, head, arms } = rig, { geo: skin, front, back } = bind(src, rig), mesh = new THREE.SkinnedMesh(skin, coat); mesh.frustumCulled = false; mesh.castShadow = true; group.add(mesh); group.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(rig.bones));
    /* the face is drawn (it can split into a smile); the back of the head is bare metal */
    const face = new THREE.MeshStandardMaterial({ map: dialTexture(), emissiveMap: dialTexture(), emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.35 }), dark = new THREE.MeshStandardMaterial({ color: '#0d0b09', roughness: 0.7, metalness: 0.4 }), plain = face.map, grin = dialTexture(true);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.166, 48), face); dial.position.z = front + 0.003; head.add(dial); const lid = new THREE.Mesh(new THREE.CircleGeometry(0.178, 40), dark); lid.rotation.y = Math.PI; lid.position.z = back - 0.004; head.add(lid); head.scale.setScalar(1.12); const hands = [];
    const NB = 220, debris = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#57503f', metalness: 0.6, roughness: 0.45 }), NB), bits = Array.from({ length: NB }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: Math.random() * 6, on: 0, g: 0, s: 0 })), bo = new THREE.Object3D(), wp = new THREE.Vector3(); debris.visible = false; debris.frustumCulled = false; let dusting = 0, next = 0;
    group.rotation.order = 'YXZ'; /* so it can fall on its back, whichever way it looks */ let pit = 99; /* beyond this x the ground is the track, not the platform */
    /* what the scene asks for */
    const want = { walk: 0, reach: 0, bend: 0, tilt: 0, spread: 0 }, now = { ...want };
    let t = 0, held = -1, phase = 0;
    return {
        group, want, now, face, head, hands, arms,
        debris, faceImage: () => grin.image, hands3d(o) { arms[1].hand.add(o); o.position.set(0, -0.16, 0.05); },
        /* blown apart: its clock hands fly */
        scatter(edge = 99) { pit = edge; group.getWorldPosition(wp); debris.visible = true; bits.forEach((b, i) => { b.on = 5; b.p.set(wp.x + (Math.random() - 0.5) * 0.5, wp.y + 0.3 + (i / NB) * 2.3, wp.z + (Math.random() - 0.5) * 0.4); b.v.set((Math.random() - 0.6) * 8, Math.random() * 5, 3 + Math.random() * 9); b.g = 9.8; b.s = 0.25 + Math.random() * 0.3; }); },
        /* struck: some of its clock hands fly, and it jolts back */
        hit(n = 26, dir = 0) { group.getWorldPosition(wp); debris.visible = true; for (let i = 0; i < n; i++) { const b = bits[(next = (next + 1) % NB)]; b.on = 2.6; b.p.set(wp.x + (Math.random() - 0.5) * 0.5, wp.y + 1 + Math.random() * 1.5, wp.z + 0.15); b.v.set(dir * 2 + (Math.random() - 0.5) * 4, 1 + Math.random() * 3, (Math.random() - 0.5) * 3); b.g = 9.8; b.s = 0.16 + Math.random() * 0.2; } now.tilt = (Math.random() < 0.5 ? -1 : 1) * 0.6; now.bend = -0.35; held = -1; },
        /* k 0..1: it comes apart from the feet up and rises like dust */
        dust(k) { cut.value = k; face.transparent = dark.transparent = k > 0.45; face.opacity = dark.opacity = k > 0.45 ? Math.max(0, 1 - (k - 0.45) * 1.9) : 1; dusting = k > 0 && k < 1 ? k : 0; },
        grin(on) { face.map = face.emissiveMap = on ? grin : plain; face.emissiveIntensity = on ? 0.3 : 0.12; },
        snap() { Object.assign(now, want); held = -1; },
        frame(dt) {
            if (dusting && group.visible) { group.getWorldPosition(wp); debris.visible = true; for (let i = 0; i < 2; i++) { const b = bits[(next = (next + 1) % NB)]; b.on = 4; b.g = -0.5; b.s = 0.1 + Math.random() * 0.14; const a = Math.random() * 6.28, h = 0.3 + dusting * 2.2 * Math.random(); b.p.set(wp.x + Math.sin(a) * 0.25, wp.y + h, wp.z + Math.cos(a) * 0.25); b.v.set((Math.random() - 0.5) * 0.5, 0.2 + Math.random() * 0.4, (Math.random() - 0.5) * 0.5); } }
            if (debris.visible) { let any = false; bits.forEach((b, i) => { if (b.on > 0) { any = true; b.on -= dt; b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); const low = b.p.x > pit ? -1.12 : 0.03; if (b.g > 0 && b.p.y < low) { b.p.y = low; b.v.multiplyScalar(0.4); } else b.r += dt * 6; } bo.position.copy(b.p); bo.rotation.set(b.r, b.r * 1.3, i); bo.scale.setScalar(b.on > 0 ? b.s * Math.min(1, b.on) : 0); bo.updateMatrix(); debris.setMatrixAt(i, bo.matrix); }); debris.instanceMatrix.needsUpdate = true; debris.visible = any; }
            t += dt; phase += dt * now.walk;
            const step = Math.floor(t * 7); /* the ticks */
            if (step === held || !group.visible) return;
            held = step;
            for (const k of Object.keys(want)) now[k] += (want[k] - now[k]) * 0.42;
            const s = Math.sin(phase * 3.1), c = Math.cos(phase * 3.1), j = (Math.random() - 0.5) * 0.03;
            body.rotation.z = s * 0.05 * now.walk; body.position.y = Math.abs(c) * 0.04 * now.walk; body.rotation.x = 0.42 * now.bend + 0.06 * now.walk;
            skirt.rotation.x = -0.3 * now.bend + c * 0.05 * now.walk; skirt.rotation.z = -s * 0.07 * now.walk;
            neck.rotation.x = 0.75 * now.bend; head.rotation.x = -1.0 * now.bend; head.rotation.z = now.tilt + j; head.rotation.y = j;
            for (const a of arms) {
                a.up.rotation.x = -(1.25 - 0.15 * now.bend) * now.reach + a.side * s * 0.3 * now.walk; a.up.rotation.z = a.side * (0.07 + 0.35 * now.spread);
                a.fore.rotation.x = -0.18 - (0.35 + 1.35 * now.bend) * now.reach; a.hand.rotation.x = -0.3 * now.reach * (1 - now.bend);
                a.fingers.forEach((f, i) => { f.rotation.z = f.userData.rest * (0.45 + 0.65 * now.spread) + (Math.random() - 0.5) * 0.05; f.rotation.x = -(0.34 - 0.24 * now.spread) * (i ? 1 : 0.6) + (Math.random() - 0.5) * 0.04; });
            }
        },
    };
}

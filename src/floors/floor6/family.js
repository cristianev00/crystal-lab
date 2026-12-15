/* family.js - Felix's mother and father. Each is one real person, with bones; being a ghost is only light: the same body, see-through
   and glowing. glow(k): how much of the ghost you see. solid(k): 0 a ghost, 1 a living person. */
import * as THREE from 'three';
import { prop } from './art.js';

const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
/* the ghost: lit from inside, brightest where the body turns away from you, thinner towards the feet */
/* to: from the model's own numbers to metres. The clothes and the skin keep their own colours; only
   the edge of the body is warm light. bright: less for pale clothes. deep, rich: more contrast, more colour. face: a painted face */
export function ghostly(map, color, { to = new THREE.Matrix4(), bright = 1, deep = 1, rich = 1, face = '' } = {}) {
    const m = new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, fog: false });
    m.onBeforeCompile = (s) => {
        s.uniforms.toBody = { value: to }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vE; varying vec3 vP; uniform mat4 toBody;').replace('#include <project_vertex>', '#include <project_vertex>\nvE = -mvPosition.xyz; vP = (toBody * vec4(position, 1.)).xyz; { vec3 n = normal;\n#ifdef USE_SKINNING\n n = (bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix * vec4(n, 0.)).xyz;\n#endif\n vN = normalMatrix * n; }');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vE; varying vec3 vP;').replace('#include <opaque_fragment>', `diffuseColor.rgb = pow(diffuseColor.rgb, vec3(${deep.toFixed(2)})); diffuseColor.rgb = max(vec3(0.), mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, ${rich.toFixed(2)}));\n${face}float vH = vP.y; float rim = pow(1. - abs(dot(normalize(vN), normalize(vE))), 2.2);\nfloat pale = dot(diffuseColor.rgb, vec3(.3, .59, .11));\noutgoingLight = diffuseColor.rgb * (.66 + .5 * max(0., dot(normalize(vN), vec3(-.36, .72, .59)))) * mix(1.25, 1.1, smoothstep(.02, .35, pale)) + vec3(1., .74, .42) * rim * .30 * mix(.3, 1., smoothstep(.02, .2, pale)); outgoingLight *= ${bright.toFixed(2)};\ndiffuseColor.a = opacity * (.76 + .24 * rim) * mix(.86, 1., smoothstep(0., .5, vH));\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `ghost${[bright, deep, rich]}${face}`; return m;
}
/* the same light for a figure that is already in the scene: its meshes drawn again, first their depth, then the glow. glow(k) */
export function spirit(group, color, opt = {}) {
    const parts = []; group.updateMatrixWorld(true); group.traverse((o) => { if (o.isMesh) parts.push(o); });
    const back = group.matrixWorld.clone().invert(), depth = new THREE.MeshBasicMaterial({ colorWrite: false }), mats = [], extra = [];
    for (const o of parts) { if (!o.material.colorWrite || !o.material.map) continue; /* Felix's model has a depth mesh of its own */ const m = ghostly(o.material.map, color, { ...opt, to: o.isSkinnedMesh ? new THREE.Matrix4() : back.clone().multiply(o.matrixWorld) }); m.depthFunc = THREE.LessEqualDepth; mats.push(m); for (const [mat, order] of [[depth, 4], [m, 5]]) { const c = o.clone(false); c.material = mat; c.renderOrder = order; c.castShadow = false; c.frustumCulled = false; c.visible = false; o.parent.add(c); extra.push(c); } }
    return { parts, glow(k) { for (const c of extra) c.visible = k > 0.004; for (const m of mats) m.opacity = k * 0.9; } };
}
/* bones by measuring: `where` gives every point its bones and weights */
function rigged(name, height, joints, where) {
    let src; prop(name).traverse((o) => { if (o.isMesh) src = o; }); src.updateWorldMatrix(true, false); const g = src.geometry.clone().applyMatrix4(src.matrixWorld); g.computeBoundingBox(); const k = height / (g.boundingBox.max.y - g.boundingBox.min.y); g.translate(0, -g.boundingBox.min.y, 0).scale(k, k, k);
    const bones = {}, list = [], root = new THREE.Group(); for (const [n, [parent, x, y, z, roll = 0]] of Object.entries(joints)) { const b = new THREE.Bone(); (parent ? bones[parent] : root).add(b); b.userData = { at: new THREE.Vector3(x, y, z), roll }; b.rotation.z = roll; root.updateMatrixWorld(true); b.position.copy((parent ? bones[parent] : root).worldToLocal(new THREE.Vector3(x, y, z))); b.rotation.z = roll - (parent ? turn(bones[parent]) : 0); root.updateMatrixWorld(true); bones[n] = b; list.push(b); }
    const p = g.attributes.position, part = g.attributes.color, n = p.count, idx = new Uint16Array(n * 4), wei = new Float32Array(n * 4), id = Object.fromEntries(Object.keys(bones).map((b, i) => [b, i]));
    for (let i = 0; i < n; i++) { const w = Object.entries(where(p.getX(i), p.getY(i), part ? part.getX(i) : 0, part ? part.getY(i) : 0)).filter((e) => e[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((t, e) => t + e[1], 0); w.forEach(([b, v], j) => { idx[i * 4 + j] = id[b]; wei[i * 4 + j] = v / sum; }); }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wei, 4)); return { g, root, bones, list, map: src.material.map };
}
const turn = (b) => { let t = 0; for (let o = b; o?.isBone; o = o.parent) t += o.rotation.z; return t; };

function person({ name, height, joints, where, color, pose }) {
    const group = new THREE.Group(), r = rigged(name, height, joints, where); group.add(r.root);
    const real = new THREE.MeshStandardMaterial({ map: r.map, roughness: 0.85 }), ghost = ghostly(r.map, color), depth = new THREE.MeshBasicMaterial({ colorWrite: false }), skeleton = new THREE.Skeleton(r.list);
    const layer = (m, order) => { const s = new THREE.SkinnedMesh(r.g, m); s.frustumCulled = false; s.renderOrder = order; r.root.add(s); s.bind(skeleton); return s; };
    /* first only its depth, so you see the person through the light and not the inside of the person */
    const D = layer(depth, 4), G = layer(ghost, 5), R = layer(real, 6); ghost.depthFunc = THREE.LessEqualDepth; R.castShadow = true;
    const rest = Object.fromEntries(Object.entries(r.bones).map(([n, b]) => [n, { z: b.rotation.z, y: b.position.y }])), want = { sing: 0, raise: 0, hug: 0, look: 0 }, now = { ...want }; let shown = 0, alive = 0, t = Math.random() * 9, phase = 0, amp = 0; const last = new THREE.Vector3();
    const show = () => { const g = shown * (1 - alive); D.visible = G.visible = g > 0.004; R.visible = alive > 0.004; real.transparent = alive < 0.999; real.opacity = alive; real.depthWrite = alive > 0.5; R.castShadow = alive > 0.6; }; show();
    return {
        group, bones: r.bones, want, snap() { Object.assign(now, want); },
        glow(k) { shown = k; show(); }, solid(k) { alive = k; show(); },
        reset() { shown = alive = 0; Object.assign(want, { sing: 0, raise: 0, hug: 0, look: 0 }); Object.assign(now, want); amp = 0; show(); },
        frame(dt) {
            t += dt; const d = Math.hypot(group.position.x - last.x, group.position.z - last.z); last.copy(group.position); if (d > 0.0004 && d < 0.6) { phase += (d / 0.66) * Math.PI; amp = Math.min(1, amp + dt * 5); } else amp = Math.max(0, amp - dt * 4);
            for (const k of Object.keys(want)) now[k] += (want[k] - now[k]) * Math.min(1, dt * 4); ghost.opacity = shown * (1 - alive) * (0.86 + 0.1 * Math.sin(t * 2.1)); pose(r.bones, now, { t, s: Math.sin(phase), c: Math.cos(phase), amp }, rest);
        },
    };
}

/* Clara: the mother. She walks, and she sings with her whole body */
const SLIM = 0.85, CS = [0.145, 1.355], CW = [0.334, 0.888], CL = Math.hypot(CW[0] - CS[0], CS[1] - CW[1]), CA = Math.atan2(CW[0] - CS[0], CS[1] - CW[1]), along = (k) => [mix(CS[0], CW[0], k), mix(CS[1], CW[1], k)];
export const mother = () => person({
    name: 'clara-body', height: 1.699, color: '#fff4e6',
    joints: { hips: [null, 0, 0.97, 0], chest: ['hips', 0, 1.08, 0], head: ['chest', 0, 1.446, 0], ...Object.fromEntries([['L', -1], ['R', 1]].flatMap(([n, s]) => [[`arm${n}`, ['chest', s * CS[0], CS[1], 0, s * CA]], [`fore${n}`, [`arm${n}`, s * along(0.52)[0], along(0.52)[1], 0, s * CA]], [`hand${n}`, [`fore${n}`, s * CW[0], CW[1], 0, s * CA]], [`leg${n}`, ['hips', s * 0.075, 0.95, 0]], [`shin${n}`, [`leg${n}`, s * 0.077, 0.45, 0]], [`foot${n}`, [`shin${n}`, s * 0.077, 0.1, 0]]])) },
    /* dress: 1 for the skirt, which hangs from the hips and swings with the legs; hair: 1 for the curls and the band */
    where(x, y, dress, hair) {
        if (hair > 0.5) return { head: 1 }; if (dress > 0.5) { const l = 0.9 * (1 - smooth(0.6, 0.98, y)), q = smooth(-0.1, 0.1, x), k = 0.4 * (1 - smooth(0.38, 0.6, y)); return { hips: 1 - l, legL: l * (1 - q) * (1 - k), legR: l * q * (1 - k), shinL: l * (1 - q) * k, shinR: l * q * k }; }
        const ax = Math.abs(x) / SLIM, n = x < 0 ? 'L' : 'R', edge = y < 1.17 ? mix(0.168, 0.275, (1.17 - y) / 0.29) : 0.16, arm = y > 0.6 ? smooth(edge - (y < 1.17 ? 0.01 : 0.035), edge + (y < 1.17 ? 0.01 : 0.035), ax) * (1 - smooth(1.42, 1.45, y)) : 0, w = {};
        if (arm > 0) { const q = ((ax * SLIM - CS[0]) * (CW[0] - CS[0]) + (CS[1] - y) * (CS[1] - CW[1])) / CL / CL, e = smooth(0.42, 0.62, q), h = smooth(0.93, 1.06, q); w[`arm${n}`] = arm * (1 - e); w[`fore${n}`] = arm * e * (1 - h); w[`hand${n}`] = arm * h; }
        const b = 1 - arm, up = smooth(0.98, 1.16, y), hd = smooth(1.405, 1.485, y), leg = 1 - smooth(0.62, 0.99, y), right = y > 0.5 ? smooth(-0.11, 0.11, x) : x > 0 ? 1 : 0, knee = 1 - smooth(0.38, 0.5, y), ft = 1 - smooth(0.07, 0.13, y);
        w.head = b * hd; w.chest = b * up * (1 - hd); w.hips = b * (1 - up) * (1 - leg); for (const [m, side] of [['L', 1 - right], ['R', right]]) { w[`leg${m}`] = b * leg * side * (1 - knee); w[`shin${m}`] = b * leg * side * knee * (1 - ft); w[`foot${m}`] = b * leg * side * knee * ft; } return w;
    },
    pose(b, k, { t, s, c, amp }, rest) {
        const br = Math.sin(t * 1.5), sway = Math.sin(t * 1.96) * k.sing; b.hips.position.y = rest.hips.y - 0.012 * amp * (1 - Math.abs(c)); b.hips.rotation.set(0, s * 0.06 * amp, sway * 0.03); b.chest.rotation.set(0.012 * br - 0.07 * k.sing + 0.3 * k.hug, -s * 0.08 * amp, sway * 0.03); b.head.rotation.set(-0.22 * k.sing + 0.02 * br + 0.2 * k.hug, k.look, -sway * 0.07);
        for (const [n, q] of [['L', -1], ['R', 1]]) {
            const st = q * s * amp; b[`arm${n}`].rotation.set(-st * 0.3 - (0.75 + 0.1 * Math.sin(t * 1.96 + q)) * k.sing - 1.05 * k.hug, 0, q * mix(0.1, 0.42, k.sing)); b[`fore${n}`].rotation.set(-0.16 - 0.12 * amp - 0.6 * k.sing - 0.5 * k.hug, 0, -q * 0.12 * k.hug); b[`hand${n}`].rotation.set(0.2 * k.sing, q * 0.5 * k.sing, 0);
            b[`leg${n}`].rotation.x = st * 0.36; b[`shin${n}`].rotation.x = Math.max(0, q * c) * 0.62 * amp + 0.03; b[`foot${n}`].rotation.x = -st * 0.2 * (st > 0 ? 0.6 : 1);
        }
    },
});

/* the father: a long gown and a coat, so his walk shows in the cloth, the shoes and the shoulders. The raised fist holds the lantern */
export const FIST = [-0.085, 0.86, 0.27];
export const father = () => person({
    name: 'father', height: 1.76, color: '#fff0de',
    joints: { hips: [null, 0, 1.02, 0], chest: ['hips', 0, 1.1, 0], head: ['chest', 0, 1.49, 0], gown: ['hips', 0, 0.98, 0], footL: ['hips', -0.11, 0.2, 0], footR: ['hips', 0.11, 0.2, 0] },
    where(x, y) { const hd = smooth(1.46, 1.54, y), up = smooth(0.95, 1.2, y), g = 1 - smooth(0.3, 0.98, y), f = 1 - smooth(0.1, 0.14, y); return { head: hd, chest: (1 - hd) * up, hips: (1 - up) * (1 - g), gown: (1 - up) * g * (1 - f), [x < 0 ? 'footL' : 'footR']: f * (1 - up) }; },
    pose(b, k, { t, s, c, amp }, rest) {
        const br = Math.sin(t * 1.3); b.hips.position.y = rest.hips.y - 0.018 * amp * (1 - Math.abs(c)) - 0.1 * k.hug; b.hips.rotation.set(0.03 * amp, s * 0.05 * amp, s * 0.018 * amp); b.chest.rotation.set(0.01 * br + 0.5 * k.hug - 0.06 * k.raise, -s * 0.07 * amp, 0); b.head.rotation.set(0.28 * k.hug + 0.015 * br, k.look, 0); b.gown.rotation.set(s * 0.07 * amp - 0.1 * k.hug, 0, c * 0.02 * amp);
        for (const [n, q] of [['L', -1], ['R', 1]]) { const st = q * s * amp; b[`foot${n}`].position.z = -st * 0.15; b[`foot${n}`].position.y = rest[`foot${n}`].y + Math.max(0, q * c) * 0.05 * amp; b[`foot${n}`].rotation.x = -st * 0.25; }
    },
});

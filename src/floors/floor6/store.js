/* store.js - the rooms full of clocks: room 1 with the wall of drawers, the workshop of room 3, the hall of room 4; and the studio of room 2. The rooms, one of every
   kind of clock and their light are made in Blender (blender/floor6/store.py, shop.py, lobby.py, gallery.py); the game paints the dials, hangs the
   clocks where store.json, shop.json and lobby.json say, swings the pendulums and opens the drawer. */
import * as THREE from 'three';
import { drawings, model3d } from './art.js';
import galleryPlaces from './models/gallery.json';
import lobbyPlaces from './models/lobby.json';
import shopPlaces from './models/shop.json';
import storePlaces from './models/store.json';
import { board, MONO, word } from './places.js';
import { person, stranger } from './sketch.js';
import { renderer, S, soft } from './stage.js';
import { dot, mesh, rnd, tex } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z); /* every place below is the same as in store.py, shop.py and lobby.py */
const MIRROR = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('return PI * envMapColor.rgb * envMapIntensity;', 'return vec3( 0.0 );').replaceAll('envMapColor.rgb * envMapIntensity', 'envMapColor.rgb * mirror');

/* four dials: cream with Roman numbers, white enamel, black, and one of brass. Each is old in its own way */
function dial(kind) {
    const [a, b, ink, numbers, font] = [['#e6dcc0', '#b7a276', '#1a140c', 'R', '600 72px Georgia,"Times New Roman",serif'], ['#f0ece0', '#cfc6ae', '#15130f', 'R', '600 66px Georgia,"Times New Roman",serif'], ['#1b1c20', '#0c0c0e', '#d8b974', 'A', '700 74px Georgia,serif'], ['#c9a55c', '#7d5c26', '#1d1308', 'R', '600 70px Georgia,serif']][kind];
    const t = tex(512, 512, (q, w) => {
        const bg = q.createRadialGradient(235, 220, 30, 256, 256, 256); bg.addColorStop(0, a); bg.addColorStop(0.78, a); bg.addColorStop(1, b); q.fillStyle = bg; q.fillRect(0, 0, w, w); q.translate(256, 256);
        for (let i = 0; i < 36; i++) { const x = (rnd() - 0.5) * 480, y = (rnd() - 0.5) * 480, r = 8 + rnd() * 46, k = q.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(96,66,30,${rnd() * 0.16})`); k.addColorStop(1, 'rgba(96,66,30,0)'); q.fillStyle = k; q.fillRect(x - r, y - r, r * 2, r * 2); }
        q.strokeStyle = q.fillStyle = ink; q.lineWidth = 2; for (const r of [236, 220]) { q.beginPath(); q.arc(0, 0, r, 0, 7); q.stroke(); } for (let i = 0; i < 60; i++) { q.save(); q.rotate((i * Math.PI) / 30); q.fillRect(i % 5 ? -1 : -3.5, -236, i % 5 ? 2 : 7, 16); q.restore(); }
        q.font = font; q.textAlign = 'center'; q.textBaseline = 'middle'; (numbers === 'R' ? ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'] : [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).forEach((n, i) => { q.save(); q.translate(Math.sin((i * Math.PI) / 6) * 180, -Math.cos((i * Math.PI) / 6) * 180); q.scale(numbers === 'R' ? 0.68 : 0.85, 1); q.fillText(String(n), 0, 3); q.restore(); });
        /* the hands have stood here so long that they left a shadow */
        q.save(); q.translate(5, 8); q.filter = 'blur(5px)'; q.strokeStyle = 'rgba(20,12,4,.4)'; q.lineCap = 'round'; for (const [r, l, n] of [[-0.0087, 118, 13], [-0.105, 196, 8]]) { q.lineWidth = n; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.sin(r) * l, -Math.cos(r) * l); q.stroke(); } q.restore();
        if (kind === 1) { q.strokeStyle = 'rgba(70,48,22,.5)'; for (let k = 0; k < 3; k++) { let x = (rnd() - 0.5) * 200, y = (rnd() - 0.5) * 200, d = rnd() * 7; for (let i = 0; i < 16; i++) { const X = x + Math.cos(d) * 12, Y = y + Math.sin(d) * 12; q.lineWidth = 1.3 * (1 - i / 16); q.beginPath(); q.moveTo(x, y); q.lineTo(X, Y); q.stroke(); x = X; y = Y; d += (rnd() - 0.5) * 0.8; } } }
    }); t.flipY = false; t.anisotropy = 8; return t;
}

/* an old lamp: steady for a long time, then the current drops a few times */
export const sag = (t, i) => { const q = (t + i * 5.3) % 11; return q < 9.6 ? 1 : 0.62 + 0.38 * Math.abs(Math.sin(q * 23) * Math.sin(q * 7.1)); };
/* a room as Blender made it, with its clocks, its one lamp, the dust in the light and what brass and glass mirror */
let painted; const isClock = (o) => /^clock_([a-z]+)/.exec(o.name);
/* a long room: every lamp lights only its own stretch (first lamp at z, then every `step` metres), and pieces are used again */
const ZONES = (n, z, step) => `
varying float vZ; uniform float mirror0, levels[${n}]; float level = 1.0, mirror = 0.0;
void zone() { float q = clamp((${z.toFixed(2)} - vZ) / ${step.toFixed(2)}, 0.0, ${(n - 1).toFixed(1)}), k = floor(q + 0.5), d = q - k; int a = int(k), b = clamp(a + (d < 0.0 ? -1 : 1), 0, ${n - 1}); level = mix(levels[a], levels[b], 0.5 * smoothstep(0.36, 0.5, abs(d))); mirror = mirror0 * min(1.0, 0.1 + level); }`;
export function furnish(name, places, LAMP, { power = 5, bright = 1.9, goes = () => null, more = [], long = null, again = () => null, look = V(0, 1.5, 0.2), tint = '#ffab5c', dusty = true, near = 0.35, haze = 0.45, dim = 0.22, shaded = false } = {}) {
    const g = new THREE.Group(), env = { value: 0.8 }, level = { value: 1 }, levels = { value: [LAMP, ...more].map(() => 1) }, mats = new Map(), dials = (painted ??= [0, 1, 2, 3].map(dial)), bulb = new THREE.MeshBasicMaterial({ color: '#ffb765' });
    const shiny = (n, part, hanging) => { n.customProgramCacheKey = () => `store${part}${hanging}${long ? name : ''}`; n.onBeforeCompile = (s) => {
        s.uniforms.mirror = env; s.uniforms.level = level; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float mirror, level;').replace('#include <envmap_physical_pars_fragment>', MIRROR)
            .replace('#include <lights_fragment_maps>', hanging ? 'irradiance = irradiance * 0.6 + vec3( 1.0, 0.74, 0.48 ) * 0.42 * level;\n#include <lights_fragment_maps>' : `reflectedLight.directDiffuse *= ${part.toFixed(2)}; reflectedLight.directSpecular *= ${part.toFixed(2)}; irradiance *= 0.15; vec3 held = irradiance; irradiance = vec3( 0.0 );\n#include <lights_fragment_maps>\nirradiance = held + irradiance * level;`);
        if (long) { s.uniforms.mirror0 = env; s.uniforms.levels = levels; s.fragmentShader = s.fragmentShader.replace('uniform float mirror, level;', ZONES(levels.value.length, LAMP.z, long)).replace('#include <clipping_planes_fragment>', 'zone();\n#include <clipping_planes_fragment>'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vZ;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 zP = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\nzP = instanceMatrix * zP;\n#endif\nvZ = ( modelMatrix * zP ).z;'); } }; return n; };
    const own = (m) => {
        if (mats.has(m)) return mats.get(m); const x = m.userData, d = /^dial_(\d)/.exec(m.name); let n;
        if (/bulb/.test(m.name)) n = bulb; else if (/lantern/.test(m.name)) n = new THREE.MeshBasicMaterial({ color: '#e2381c' }); else if (/glow/.test(m.name)) n = new THREE.MeshBasicMaterial({ color: '#ff9c48' }); else if (/night/.test(m.name)) n = new THREE.MeshBasicMaterial({ color: '#16264a' }); else if (/glass/.test(m.name)) n = shiny(new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.05, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), m.name === 'shop_glass' ? 0.08 : 1, false);
        else if (m.emissiveMap) n = shiny(new THREE.MeshStandardMaterial({ map: m.map, color: m.color, lightMap: m.emissiveMap, lightMapIntensity: (x.lightmap_scale ?? 2) * Math.PI, roughness: Math.max(0.12, x.gloss ?? 0.8), metalness: (x.shine ?? 0) * 0.5 }), near, false);
        else n = shiny(new THREE.MeshStandardMaterial({ map: d ? dials[+d[1]] : m.map, color: d ? '#fff' : m.color, roughness: Math.max(0.14, x.gloss ?? 0.6), metalness: (x.shine ?? 0) * 0.7 }), 1, true);
        n.name = m.name; mats.set(m, n); return n;
    };
    const kinds = {}, pieces = (file, f) => { const root = model3d(file); root.updateMatrixWorld(true); root.traverse((o) => { if (!o.isMesh) return; let top = o; while (top.parent && top.parent !== root) top = top.parent; f(o, top); }); };
    pieces('store', (o, top) => { const k = isClock(top); if (k) (kinds[k[1]] ??= []).push([o.geometry.clone().applyMatrix4(o.matrixWorld), own(o.material)]); });
    pieces(name, (o, top) => { if (isClock(top)) return; const at = again(top.name); if (at) { const q = new THREE.InstancedMesh(o.geometry, own(o.material), at.length); at.forEach((z, i) => q.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 0, z).multiply(o.matrixWorld))); q.frustumCulled = false; g.add(q); return; } const n = new THREE.Mesh(o.geometry, own(o.material)); n.matrixAutoUpdate = false; n.matrix.copy(o.matrixWorld); n.userData.still = true; (goes(top.name) ?? g).add(n); });
    /* a clock far from a lamp, or above its shade, is in the dark */
    const o = new THREE.Object3D(), grey = new THREE.Color(), shadeOf = (p) => { let d = 99, up = 0; for (const q of [LAMP, ...more]) { const e = p.distanceTo(q); if (e < d) { d = e; up = (p.y - q.y) / e; } } return grey.setScalar(Math.max(0.1, Math.min(1, 1.5 / (0.6 + dim * d * d)) * (shaded ? 1 - 0.75 * Math.min(1, Math.max(0, (up + 0.35) / 0.4)) : 1))); };
    for (const [kind, parts] of Object.entries(kinds)) { const mine = places.filter((p) => p[0] === kind); if (!mine.length) continue; for (const [geo, m] of parts) { const many = new THREE.InstancedMesh(geo, m, mine.length); mine.forEach(([, x, y, z, turn, size, tilt], i) => { o.position.set(x, y, z); o.rotation.set(0, turn, tilt, 'YXZ'); o.scale.setScalar(size); o.updateMatrix(); many.setMatrixAt(i, o.matrix); many.setColorAt(i, shadeOf(o.position)); }); many.frustumCulled = false; g.add(many); } }
    const single = (kind, p) => { for (const [geo, m] of kinds[kind] ?? []) mesh(geo, m, 0, 0, 0, p).userData.still = true; };
    /* dust in the lamp's light */
    const N = long ? 420 : 120, deep = long ? long * more.length : 0, at = new Float32Array(N * 3), seed = Array.from({ length: N }, () => ({ a: rnd() * 7, r: Math.sqrt(rnd()) * 1.4, y: rnd() * 2.2, o: rnd() * 7, z: -rnd() * deep })), mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(at, 3)); const dust = new THREE.Points(mg, new THREE.PointsMaterial({ map: dot(), color: tint, size: 0.016, transparent: true, opacity: 0.5, depthWrite: false })); dust.frustumCulled = false; if (dusty) g.add(dust);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(128, 128, (q) => { const r = q.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(0.2, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); }), color: tint, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.copy(LAMP); halo.scale.setScalar(0.9); g.add(halo); const halos = [halo]; for (const at of more) { const h = new THREE.Sprite(long ? halo.material.clone() : halo.material); h.position.copy(at); h.scale.setScalar(0.9); halos.push(h); g.add(h); }

    const lamps = [LAMP, ...more].map((p) => ({ pos: V(p.x, p.y - 0.05, p.z), on: 1, m: long ? bulb.clone() : bulb, power })), lit = (m) => { const n = shiny(m, 1, true); mats.set(n, n); return n; }; let shine = null;
    const photo = () => { const sc = new THREE.Scene(), up = g.parent, c = bulb.color.clone(); bulb.color.setRGB(14, 8, 4); level.value = 1; levels.value.fill(1); dust.visible = halo.visible = false; const l = new THREE.PointLight(tint, power, 9, 1.6); l.position.copy(lamps[0].pos); if (long) l.position.z = look.z - 1; sc.add(g, l); const p = new THREE.PMREMGenerator(renderer); shine = p.fromScene(sc, 0, 0.05, 20, { size: 256, position: look }).texture; p.dispose(); bulb.color.copy(c); dust.visible = halo.visible = true; up ? up.add(g) : g.removeFromParent(); for (const m of mats.values()) if (m.isMeshStandardMaterial) m.envMap = shine; };
    return { g, lamps, single, lit, frame() { if (!shine) photo(); const on = lamps[0].on; level.value = on * bright + S.ambient * 0.08; env.value = long ? 0.8 : 0.1 + on * 0.75; lamps.forEach((l, i) => { levels.value[i] = l.on * bright + S.ambient * 0.08; halos[i].material.opacity = haze * (long ? l.on : on); }); dust.material.opacity = 0.5 * (long ? 0.6 : on); seed.forEach((p, i) => { const a = p.a + S.t * 0.03; at[i * 3] = LAMP.x + Math.cos(a) * p.r; at[i * 3 + 1] = 0.3 + ((p.y + S.t * 0.012) % 2.2); at[i * 3 + 2] = LAMP.z + p.z + Math.sin(a) * p.r + Math.sin(S.t * 0.2 + p.o) * 0.1; }); mg.attributes.position.needsUpdate = true; } };
}

/* ---------------------------------------------------------------- room 1 */
export function store() {
    const drawer = new THREE.Group(); drawer.position.set(0.34, 1.12, -2.4); const { g, lamps, single, frame } = furnish('store', storePlaces, V(0, 2.6, -0.9), { goes: (n) => (/drawer_open/.test(n) ? drawer : null) }); g.add(drawer);
    /* pendulums: the story turns them about x, so each has a second group that faces its wall's way */
    const pend = storePlaces.filter((p) => p[0] === 'regulator').map(([, x, y, z, turn]) => { const q = new THREE.Group(), face = new THREE.Group(); q.position.set(x, y, z); face.rotation.y = turn; q.add(face); single('pendulum', face); g.add(q); return q; });
    /* the key, with its number */
    const key = new THREE.Group(); key.position.set(0, -0.03, -0.12); key.visible = false; drawer.add(key); single('key', key); const tag = board(128, 80); mesh(new THREE.PlaneGeometry(0.15, 0.094), new THREE.MeshBasicMaterial({ map: tag.map, color: '#d8c9a4' }), 0.11, 0.05, 0.01, key);
    return { group: g, lamps, pend, drawer, key, frame, tag: (n) => tag.draw((q, W, Hh) => { q.fillStyle = '#cdbb8e'; q.fillRect(0, 0, W, Hh); word(q, String(n), W / 2, Hh / 2 + 2, `700 62px ${MONO}`, '#1b1207'); }) };
}

/* ---------------------------------------------------------------- room 3: the workshop, the locked door and who is behind it */
export function shop() {
    const { g, lamps, frame } = furnish('shop', shopPlaces, V(0, 2.55, -0.6), { power: 3, bright: 1.9, shaded: true });
    const hit = mesh(new THREE.PlaneGeometry(1, 2.1), new THREE.MeshBasicMaterial({ visible: false }), 0, 1.05, -3.05, g);
    return { group: g, lamps, hit, frame() { const l = lamps[0]; if (!soft.on && l.on > 0.3) l.on = sag(S.t, 0); frame(); } };
}

/* ---------------------------------------------------------------- room 4: two doors, two brass plates that change places, and two feet */
export function lobby() {
    const Z = -2.6, X = [-0.95, 0.95], doors = X.map((x, i) => { const hinge = new THREE.Group(), side = i ? 1 : -1; hinge.position.set(x + side * 0.475, 0, Z + 0.11); return { hinge, x, z: Z + 0.08, side }; });
    const { g, lamps, frame } = furnish('lobby', lobbyPlaces, V(0, 2.55, -0.9), { power: 3, bright: 1.3, goes: (n) => (/door_left/.test(n) ? doors[0].hinge : /door_right/.test(n) ? doors[1].hinge : null) }); for (const d of doors) g.add(d.hinge);
    /* the plates: cast brass with a raised edge, the words cut into it and filled with black */
    const cast = new THREE.MeshStandardMaterial({ color: '#6b4c1e', roughness: 0.35, metalness: 0.6 }), plates = [['你的门', 'YOU'], ['它的门', 'KEEPER']].map(([zh, en], i) => {
        const b = board(768, 384), o = new THREE.Group(), face = new THREE.MeshBasicMaterial({ map: b.map, color: '#c9b48a' }); o.position.set(X[i], 2.55, Z + 0.14); g.add(o); mesh(new THREE.BoxGeometry(1.1, 0.56, 0.035), cast, 0, 0, -0.02, o); mesh(new THREE.PlaneGeometry(1.06, 0.53), face, 0, 0, 0, o);
        const draw = (n) => b.draw((q, W, Hh) => {
            const r = q.createLinearGradient(0, 0, W, Hh); for (const [k, c] of [[0, '#8a6a33'], [0.35, '#a98746'], [0.6, '#836127'], [1, '#6a4c1d']]) r.addColorStop(k, c); q.fillStyle = r; q.fillRect(0, 0, W, Hh);
            for (let k = 0; k < 260; k++) { const y = (k * 97) % Hh, x = (k * 211) % W; q.fillStyle = k % 2 ? 'rgba(255,226,160,.05)' : 'rgba(30,18,4,.07)'; q.fillRect(x, y, 60 + ((k * 37) % 190), 1.5); }
            const e = q.createRadialGradient(W / 2, Hh / 2, Hh * 0.4, W / 2, Hh / 2, W * 0.58); e.addColorStop(0, 'rgba(24,14,2,0)'); e.addColorStop(1, 'rgba(24,14,2,.6)'); q.fillStyle = e; q.fillRect(0, 0, W, Hh);
            q.lineWidth = 8; q.strokeStyle = 'rgba(30,18,4,.75)'; q.strokeRect(22, 22, W - 44, Hh - 44); q.lineWidth = 3; q.strokeStyle = 'rgba(255,224,150,.4)'; q.strokeRect(28, 28, W - 56, Hh - 56);
            for (const x of [48, W - 48]) for (const y of [48, Hh - 48]) { q.fillStyle = '#3c290d'; q.beginPath(); q.arc(x, y, 11, 0, 7); q.fill(); q.fillStyle = 'rgba(255,224,150,.45)'; q.beginPath(); q.arc(x - 3, y - 3, 5, 0, 7); q.fill(); }
            for (const [dx, dy, c] of [[2.5, 3, 'rgba(255,228,160,.5)'], [0, 0, '#140d04']]) { word(q, `${zh} ${en}`, W / 2 + dx, 94 + dy, '600 76px "PingFang SC","Microsoft YaHei",sans-serif', c); word(q, String(n), W / 2 + dx, 246 + dy, `700 206px ${MONO}`, c); }
        });
        return { o, draw };
    });
    /* light under the Keeper's door, and somebody standing in it */
    const glow = new THREE.MeshBasicMaterial({ color: '#ffb86a' }), black = new THREE.MeshBasicMaterial({ color: '#050302' }); mesh(new THREE.PlaneGeometry(0.93, 0.03), glow, 0.95, 0.016, Z + 0.142, g); const feet = [-0.13, 0.11].map((x) => mesh(new THREE.BoxGeometry(0.11, 0.04, 0.008), black, 0.95 + x, 0.02, Z + 0.148, g));
    return { group: g, lamps, doors, plates, feet, frame };
}

/* ---------------------------------------------------------------- room 2: the studio of whoever drew you. The frames are Blender's, the sheets are the game's */
export function gallery() {
    const { g, lamps, lit, frame: tick } = furnish('gallery', galleryPlaces.clocks, V(-1.5, 2.8, -1.2), { power: 3, bright: 1.35, more: [V(1.5, 2.8, -1.2)] }), frames = [], last = board(960, 540);
    /* where you stand in each drawing, and where it stands behind you */
    const AT = [[0.18, -0.12], [-0.05, -0.3], [0.02, -0.3], [0.12, 0.32], [-0.16, 0.12], [0.2, 0.36], [0.12, 0.36]], sheet = (o) => lit(new THREE.MeshStandardMaterial({ roughness: 1, ...o })), over = { transparent: true, depthWrite: false };
    galleryPlaces.frames.forEach(([x, y, W, Hh, tilt], i) => {
        const q = new THREE.Group(), at = AT[i]; q.position.set(x, y, -2.584); q.rotation.z = tilt; g.add(q); mesh(new THREE.PlaneGeometry(W, Hh), sheet({ map: at ? drawings[i] : last.map }), 0, 0, 0, q); if (!at) return;
        const ghost = sheet({ map: stranger(), opacity: 0, ...over }); mesh(new THREE.PlaneGeometry(Hh * 0.5, Hh), ghost, at[1] * W, -0.02, 0.004, q); mesh(new THREE.PlaneGeometry(Hh * 0.45, Hh * 0.45), sheet({ map: person(), ...over }), at[0] * W, -Hh * 0.28, 0.008, q); frames.push({ ghost });
    });
    /* the two numbers of the brass counter */
    const num = board(256, 128); mesh(new THREE.PlaneGeometry(0.48, 0.24), new THREE.MeshBasicMaterial({ map: num.map, color: '#d9cfae' }), 0, 0.86, -2.336, g);
    return { group: g, lamps, frames, last, frame: tick, count: (n, roll = 0) => num.draw((q, W, Hh) => { q.fillStyle = '#15110a'; q.fillRect(0, 0, W, Hh); [...String(n).padStart(2, '0')].forEach((c, i) => { q.fillStyle = '#efe6cc'; q.fillRect(14 + i * 118, 10, 110, 108); word(q, c, 69 + i * 118, 68 + (i ? roll : 0) * 60, `700 96px ${MONO}`, '#1b1207'); q.fillStyle = 'rgba(0,0,0,.35)'; q.fillRect(14 + i * 118, 63, 110, 2); }); }) };
}

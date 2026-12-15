/* feast.js - home: the family's table in the snow, 00:01. The court, the table, the food and their light are made in Blender
   (blender/floor6/feast.py). The game adds what moves: snow, steam, flames, the glow of the lanterns and your name. */
import * as THREE from 'three';
import { model3d } from './art.js';
import { oldClock } from './clock.js';
import { board, CJK, snowfall, word } from './places.js';
import { Q, renderer, S } from './stage.js';
import { mesh, rnd, tex } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), AT = V(0, 0, -1.2), TOP = 0.805;
const SEATS = [0, 78, 121, 161, 199, 239, 282], STAND = 1.98, MINE = 1.78; /* the same numbers as in feast.py */

/* baked light, a little of the moving lamps, and the court itself mirrored in lacquer, china and brass. Snow glitters */
const env = { value: 0.9 }, NO_SKY = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('return PI * envMapColor.rgb * envMapIntensity;', 'return vec3( 0.0 );').replaceAll('envMapColor.rgb * envMapIntensity', 'envMapColor.rgb * mirror');
const GLINT = `
    { vec3 cell = floor( vRoom * 190.0 ); float h = fract( sin( dot( cell, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ), d = length( vViewPosition );
      float turn = dot( normalize( vViewPosition ), vec3( fract( h * 57.0 ), fract( h * 113.0 ), fract( h * 211.0 ) ) - 0.5 ) * 60.0 + h * 90.0;
      outgoingLight += step( 0.985, h ) * pow( max( 0.0, sin( turn ) ), 14.0 ) * outgoingLight * 5.0 * smoothstep( 7.0, 1.5, d ); }`;
function lit(m, near = 0.22) {
    const x = m.userData, n = new THREE.MeshStandardMaterial({ name: m.name, map: m.map, color: m.color, lightMap: m.emissiveMap, roughness: Math.max(0.08, x.gloss ?? 0.85), metalness: x.shine ?? 0, side: m.side, alphaTest: m.alphaTest });
    n.userData.base = (x.lightmap_scale ?? 1) * Math.PI; n.lightMapIntensity = n.userData.base; const snow = /^snow/.test(m.name);
    n.customProgramCacheKey = () => (snow ? 'feast-snow' : 'feast');
    n.onBeforeCompile = (s) => {
        s.uniforms.mirror = env;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace('#include <project_vertex>', '#include <project_vertex>\nvRoom = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom; uniform float mirror;').replace('#include <envmap_physical_pars_fragment>', NO_SKY)
            .replace('#include <lights_fragment_maps>', `reflectedLight.directDiffuse *= ${near.toFixed(2)}; reflectedLight.directSpecular *= 0.0; irradiance *= 0.1;\n#include <lights_fragment_maps>`);
        if (snow) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${GLINT}\n#include <opaque_fragment>`);
    };
    return n;
}

export function feast(names) {
    const g = new THREE.Group(), T = new THREE.Group(); T.position.copy(AT); g.add(T);
    const root = model3d('feast'), mats = new Map(), glows = [], flames = [], embers = [];
    const own = (m) => { if (!mats.has(m)) { const x = m.userData; let n; if (m.emissiveMap && x.lightmap) n = lit(m); else { n = new THREE.MeshBasicMaterial({ map: m.map, side: m.side, fog: m.name !== 'sky' }); n.color.copy(x.emissive ? m.emissive : m.color).multiplyScalar(x.emissive ? (m.emissiveIntensity ?? 1) : (x.light ?? 1)); if (/silk/.test(m.name)) n.color.multiplyScalar(1.12); if (/ember/.test(m.name)) n.color.setRGB(0.95, 0.13, 0.015); } n.name = m.name; n.userData.full = n.color.clone(); mats.set(m, n); } return mats.get(m); };
    root.updateMatrixWorld(true);
    root.traverse((o) => { if (!o.isMesh) return; const n = new THREE.Mesh(o.geometry, own(o.material)); n.matrixAutoUpdate = false; n.matrix.copy(o.matrixWorld); n.matrixWorld.copy(o.matrixWorld); n.userData.still = true; g.add(n);
        if (/silk|flame|ember/.test(o.material.name)) { const c = new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0)), kind = o.material.name; if (kind.includes('ember')) embers.push(n); else { glows.push({ c, flame: kind === 'flame', big: /feast_lantern[01]/.test(`${o.name}${o.parent?.name}`) }); if (kind === 'flame') flames.push({ n, c, m: o.matrixWorld.clone() }); } } });
    const baked = [...mats.values()].filter((m) => m.lightMap);

    /* round every light the air is full of snow dust */
    const halo = tex(128, 128, (q) => { const r = q.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(0.18, 'rgba(255,255,255,.3)'); r.addColorStop(0.5, 'rgba(255,255,255,.07)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); });
    const air = (color, opacity) => new THREE.SpriteMaterial({ map: halo, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), airL = air('#ff8a3c', 0.34), airF = air('#ffb35c', 0.6);
    for (const { c, flame } of glows) { const s = new THREE.Sprite(flame ? airF : airL); s.position.copy(c); s.scale.setScalar(flame ? 0.34 : 1.5); g.add(s); }
    if (embers.length) { const s = new THREE.Sprite(air('#ff5a1e', 0.4)); for (const e of embers) s.position.add(new THREE.Box3().setFromObject(e).getCenter(V(0, 0, 0))); s.position.divideScalar(embers.length); s.scale.setScalar(1.1); g.add(s); }

    /* the places of the people: they stand behind their chairs. The old clock has a place of its own on the table */
    const spots = SEATS.map((d) => { const a = (d / 180) * Math.PI; return { deg: d, a, x: Math.sin(a) * STAND, z: Math.cos(a) * STAND }; }), mine = spots[0], at = (deg) => spots.find((q) => q.deg === deg);
    const old = oldClock(); old.set('00:00'); { const a = (161 / 180) * Math.PI; old.group.position.set(Math.sin(a) * 0.95, TOP, Math.cos(a) * 0.95); old.group.rotation.y = -0.1; T.add(old.group); }
    /* the empty chair has your name */
    const plate = board(512, 160); plate.draw((q, w, h) => { const b = q.createLinearGradient(0, 0, w, h); b.addColorStop(0, '#9c7434'); b.addColorStop(0.45, '#d8ac5c'); b.addColorStop(1, '#8d6628'); q.fillStyle = b; q.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { q.fillStyle = `rgba(${rnd() < 0.5 ? '255,235,190' : '60,38,10'},${rnd() * 0.1})`; q.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 90, 1); } q.strokeStyle = '#5a3f14'; q.lineWidth = 6; q.strokeRect(12, 12, w - 24, h - 24); const f = `600 ${names().length > 6 ? 58 : 84}px ${CJK}`; word(q, names(), w / 2 + 2, h / 2 + 6, f, 'rgba(255,230,170,.5)'); word(q, names(), w / 2, h / 2 + 4, f, '#1c1206'); });
    mesh(new THREE.PlaneGeometry(0.392, 0.118), new THREE.MeshStandardMaterial({ map: plate.map, roughness: 0.4, metalness: 0.25, emissive: '#fff', emissiveMap: plate.map, emissiveIntensity: 0.42 }), 0, 0.88, MINE + 0.2662, T).userData.still = true;

    /* steam from the dumplings and the soup; small lights that rise from the family */
    const puff = tex(64, 64, (q) => { const r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,240,220,.5)'); r.addColorStop(1, 'rgba(255,240,220,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); });
    const steam = Array.from({ length: 16 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0, rotation: rnd() * 6 })), a = 0.5 + ((i % 4) * Math.PI * 2) / 3; s.userData = { o: i / 16 + rnd() * 0.04, x: i % 4 === 3 ? 0 : Math.sin(a) * 0.53, z: i % 4 === 3 ? 0 : Math.cos(a) * 0.53 }; T.add(s); return s; });
    const N = 90, mp = new Float32Array(N * 3), seed = Array.from({ length: N }, (_, i) => { const q = spots[[1, 2, 4, 5, 6][i % 5]], r = 0.12 + rnd() * 0.32, a = rnd() * 7; return { x: q.x + Math.sin(a) * r, z: q.z + Math.cos(a) * r, o: rnd(), v: 0.05 + rnd() * 0.07 }; }), mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    const motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: halo, color: '#ffc987', size: 0.05, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); motes.frustumCulled = false; T.add(motes);

    const snow = [snowfall(g, 900, 14, 6, 14, [0, 0, -2]), snowfall(g, 160, 3.4, 3, 3, [0, 0, 1.6])];
    const lamps = [-1, 1].map((x) => ({ pos: V(AT.x + x, 2.35, AT.z + 0.1), on: 1, m: new THREE.MeshBasicMaterial(), power: 7 }));
    /* the picture for the mirror, once, from over the table */
    let seen = null; const photo = () => { const sc = new THREE.Scene(), up = g.parent, hid = [T, ...snow.map((s) => s.points).filter(Boolean)]; for (const o of hid) o.visible = false; sc.add(g); const p = new THREE.PMREMGenerator(renderer); seen = p.fromScene(sc, 0, 0.05, 60, { size: 256, position: V(0, 1.25, -1.2) }).texture; p.dispose(); up ? up.add(g) : g.removeFromParent(); for (const o of hid) o.visible = true; for (const m of baked) m.envMap = seen; old.group.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material.envMap = seen; o.material.envMapIntensity = 0.7; } }); };
    let t = 0;
    return {
        group: g, lamps, at: AT, spots, mine, seat: at, sky: '#6f93c8',
        frame(dt) {
            if (!seen) photo(); t += dt; for (const f of snow) f(dt);
            const breath = 1 + 0.025 * Math.sin(t * 2.3) + 0.02 * Math.sin(t * 5.9); airL.opacity = 0.34 * breath; airF.opacity = 0.55 + 0.1 * Math.sin(t * 11) * Math.sin(t * 7.3);
            flames.forEach((f, i) => { const k = 1 + 0.07 * Math.sin(t * 9 + i * 2) + 0.05 * Math.sin(t * 17 + i); f.n.matrix.copy(f.m); const e = f.n.matrix.elements; e[4] *= k; e[5] *= k; e[6] *= k; f.n.matrixWorldNeedsUpdate = true; });
            embers.forEach((e) => { e.material.color.copy(e.material.userData.full).multiplyScalar(0.8 + 0.2 * Math.sin(t * 1.7)); });
            for (const s of steam) { const k = (t * 0.17 + s.userData.o) % 1; s.position.set(s.userData.x + Math.sin(k * 5 + s.userData.o * 20) * 0.04 * (1 + k), 0.88 + k * 0.75, s.userData.z + 0.05 * k); s.scale.setScalar(0.14 + k * 0.5); s.material.opacity = Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.17; }
            motes.visible = Q.tier < 2; seed.forEach((q, i) => { const k = (t * q.v + q.o) % 1; mp[i * 3] = q.x + Math.sin(t * 0.5 + i) * 0.05; mp[i * 3 + 1] = 0.2 + k * 2.1; mp[i * 3 + 2] = q.z + Math.cos(t * 0.4 + i) * 0.05; }); mg.attributes.position.needsUpdate = true; motes.material.opacity = 0.55 + 0.2 * Math.sin(S.t);
        },
    };
}

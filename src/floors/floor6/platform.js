/* platform.js - room 5 and the rescue: the dead end of the platform, eight dark carriages, and the last train.
   Everything solid, and the light of every lamp by itself, is made in Blender (blender/floor6/station.py, trains.py). The
   game adds the lamps up again, each as strong as the story wants it, and moves what moves: people, steam, bricks, the train. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glow, model3d, strength } from './art.js';
import { clean, pool, reflect, reflM, smudge } from './classroom.js';
import { Q, renderer, S } from './stage.js';
import { H, mesh, rnd, tex } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), flat = (color) => new THREE.MeshBasicMaterial({ color });
const END = -24, LIGHTS = ['l0', 'l1', 'l2', 'l3', 'l4', 'l5', 'warm', 'night', 'last', 'cars0', 'cars1', 'cars2'], GROUPS = [[0, 1], [2, 3, 4], [5, 6, 7]]; /* as in station.py */
const COOL = [0.82, 0.97, 0.91], WARM = [1, 0.64, 0.34], NIGHT = [0.4, 0.56, 1], FIRST = -0.7, PITCH = 3, SIDE = 5.45, HEAD = V(3.75, 2.44, 10.2), FAR = -37.5;

/* ---------- four grey pictures in one texture: 12 lamps are 3 textures, and the card reads them in one go */
function pack(tag) {
    const px = Q.tier >= 2 ? 1024 : 2048, sc = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), old = renderer.getRenderTarget(), out = [];
    const m = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, c: { value: null }, d: { value: null } }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: 'varying vec2 at; uniform sampler2D a, b, c, d; void main() { gl_FragColor = vec4( texture2D( a, at ).g, texture2D( b, at ).g, texture2D( c, at ).g, texture2D( d, at ).g ); }', depthTest: false, blending: THREE.NoBlending });
    sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
    for (let i = 0; i < 3; i++) { const rt = new THREE.WebGLRenderTarget(px, px, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }); 'abcd'.split('').forEach((k, j) => { m.uniforms[k].value = glow.get(`${tag}-${LIGHTS[i * 4 + j]}`); }); renderer.setRenderTarget(rt); renderer.render(sc, eye); rt.texture.channel = 1; out.push({ value: rt.texture }); }
    renderer.setRenderTarget(old); for (const l of LIGHTS) glow.get(`${tag}-${l}`)?.dispose(); m.dispose(); return out;
}

const env = { value: 0 }, near = { value: 0.2 }, head = { value: new THREE.Vector4(0, 0, 0, 0) }, wet = { value: null };
const NO_SKY = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('return PI * envMapColor.rgb * envMapIntensity;', 'return vec3( 0.0 );').replaceAll('envMapColor.rgb * envMapIntensity', 'envMapColor.rgb * mirror');
const VARY = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace('#include <project_vertex>', '#include <project_vertex>\nvRoom = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;'); };
/* the engine's lamp shines along the platform: a cone, no shadows */
const BEAM = `if ( head.w > 0.0 ) { vec3 d = vRoom - head.xyz; float r = length( d ); d /= r; irradiance += vec3( 1.0, 0.9, 0.68 ) * head.w * ( smoothstep( 0.72, 0.995, d.z ) * 2.2 + 0.1 ) * max( 0.0, dot( inverseTransformDirection( normal, viewMatrix ), - d ) + 0.12 ) * 90.0 / ( 6.0 + r * r ); }`;
/* where water stands it is a mirror; where feet have been, a dull one */
const FLOOR = `
    if ( clean > 0.5 ) { vec4 q = reflM * vec4( vRoom, 1.0 ); vec2 at = q.xy / q.w + ( rub - 0.5 ) * vec2( 0.008, 0.024 ) * ( 1.0 - water * 0.8 ); float lod = mix( 2.2 + rub * 2.2, 0.2, water ), w = 0.0016 * exp2( lod ); vec3 c = textureLod( pool, at, lod ).rgb * 2.0;
        for ( int i = 0; i < 6; i ++ ) { float a = float( i ) * 1.047; c += textureLod( pool, at + vec2( cos( a ), sin( a ) * 2.2 ) * w, lod ).rgb; } radiance = c / 8.0 * mix( 0.75, 2.1, water ); }`;

/* one brick with chipped corners and old mortar still on it */
let clayT; const clay = () => (clayT ??= tex(256, 256, (q, w) => {
    q.fillStyle = '#9a7462'; q.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { const v = rnd(); q.fillStyle = v < 0.45 ? `rgba(40,24,18,${rnd() * 0.45})` : v < 0.8 ? `rgba(205,160,135,${rnd() * 0.3})` : `rgba(20,16,14,${rnd() * 0.6})`; const r = 0.5 + rnd() * rnd() * 5; q.beginPath(); q.ellipse(rnd() * w, rnd() * w, r * 1.6, r, rnd() * 3, 0, 7); q.fill(); }
    for (let i = 0; i < 60; i++) { const e = i % 4, t = rnd() * w, d = rnd() * rnd() * 34, r = 5 + rnd() * 16; q.fillStyle = `rgba(176,170,156,${0.25 + rnd() * 0.5})`; q.beginPath(); q.ellipse(e < 2 ? t : e === 2 ? d : w - d, e < 2 ? (e ? d : w - d) : t, r, r * 0.6, rnd() * 3, 0, 7); q.fill(); }
}));
function broken() {
    const b = new THREE.BoxGeometry(0.36, 0.12, 0.2, 7, 3, 4), p = b.attributes.position, moved = new Map(), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.toArray().map((n) => n.toFixed(3)).join(); if (!moved.has(k)) { const edge = +(Math.abs(v.x) > 0.179) + +(Math.abs(v.y) > 0.059) + +(Math.abs(v.z) > 0.099), far = v.x > 0.12 && v.z > 0.04 ? 0.7 : 1; moved.set(k, v.clone().multiplyScalar(edge > 2 ? 0.86 : edge > 1 ? 0.94 + rnd() * 0.04 : 1).multiplyScalar(far).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.009))); } p.setXYZ(i, ...moved.get(k).toArray()); }
    b.computeVertexNormals(); return b;
}

export function platform() {
    const g = new THREE.Group(), root = model3d('station'), W = { value: LIGHTS.map(() => new THREE.Vector3()) }, maps = { a: pack('a'), b: pack('b') }, scales = { a: LIGHTS.map((l) => strength[`a-${l}`]), b: LIGHTS.map((l) => strength[`b-${l}`]) };
    wet.value = glow.get('wet'); const mats = new Map(), base = (m) => ({ name: m.name, map: m.map, color: m.color, roughness: Math.max(0.1, m.userData.gloss ?? 0.8), metalness: (m.userData.shine ?? 0) * 0.5, side: m.side });

    /* the station: twelve lights added up */
    const stone = (m, k) => {
        const n = new THREE.MeshStandardMaterial({ ...base(m), lightMap: m.emissiveMap, lightMapIntensity: 0 }), floor = m.name === 'st_floor'; n.customProgramCacheKey = () => (floor ? 'station-floor' : 'station');
        n.onBeforeCompile = (s) => {
            Object.assign(s.uniforms, { mirror: env, near, head, W, La: maps[k][0], Lb: maps[k][1], Lc: maps[k][2], strong: { value: scales[k] }, smudge: smudge() }); if (floor) Object.assign(s.uniforms, { pool: { value: pool.texture }, reflM, clean, wet }); VARY(s);
            s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRoom; uniform float mirror, near, strong[ 12 ]; uniform vec3 W[ 12 ]; uniform vec4 head; uniform sampler2D La, Lb, Lc, smudge;${floor ? ' uniform sampler2D pool, wet; uniform mat4 reflM; uniform float clean;' : ''}`).replace('#include <envmap_physical_pars_fragment>', NO_SKY)
                .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nfloat rub = texture2D( smudge, vRoom.xz * 0.37 + vRoom.y * 0.3 ).r; roughnessFactor = clamp( roughnessFactor * ( 0.5 + rub ), 0.07, 1.0 );${floor ? ' float water = smoothstep( 0.35, 0.75, texture2D( wet, vec2( ( vRoom.x + 3.5 ) / 5.5, ( 2.0 - vRoom.z ) / 26.0 ) ).r ); roughnessFactor = mix( roughnessFactor, 0.07, water ); diffuseColor.rgb *= 1.0 - water * 0.45;' : ''}`)
                .replace('#include <lights_fragment_maps>', `reflectedLight.directDiffuse *= near; reflectedLight.directSpecular *= near; irradiance *= 0.12;
#include <lights_fragment_maps>
                { vec4 a = texture2D( La, vLightMapUv ), b = texture2D( Lb, vLightMapUv ), c = texture2D( Lc, vLightMapUv ); a *= a; b *= b; c *= c; vec3 sum = vec3( 0.0 );
                for ( int i = 0; i < 4; i ++ ) sum += W[ i ] * ( a[ i ] * strong[ i ] ) + W[ i + 4 ] * ( b[ i ] * strong[ i + 4 ] ) + W[ i + 8 ] * ( c[ i ] * strong[ i + 8 ] );
                irradiance += sum * PI; ${BEAM} }${floor ? FLOOR : ''}`);
        };
        return n;
    };
    /* the trains: their own light is baked in; what the station's lamps give them comes and goes */
    const glowing = { value: new Float32Array(8) }, trainK = { value: 0 }, INSIDE = /panel|cream|seat|wood_in|curtain|leather|cloth/;
    const coach = (m, kind) => {
        const n = new THREE.MeshStandardMaterial({ ...base(m), lightMap: m.emissiveMap }), dark = kind === 'in', warm = !dark && INSIDE.test(m.name); n.lightMapIntensity = (m.userData.lightmap_scale ?? 2) * Math.PI; n.customProgramCacheKey = () => `coach-${dark ? 'in' : warm ? 'warm' : 'out'}`;
        n.onBeforeCompile = (s) => {
            Object.assign(s.uniforms, { mirror: env, near, glowing, trainK }); VARY(s); if (dark) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float car; varying float vCar;').replace('#include <project_vertex>', '#include <project_vertex>\nvCar = car;');
            const k = dark ? 'glowing[ int( vCar + 0.5 ) ]' : warm ? '1.8' : 'trainK';
            s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRoom; uniform float mirror, near, trainK, glowing[ 8 ];${dark ? ' varying float vCar;' : ''}`).replace('#include <envmap_physical_pars_fragment>', NO_SKY)
                .replace('#include <lights_fragment_maps>', `reflectedLight.directDiffuse *= near; reflectedLight.directSpecular *= near; irradiance *= 0.1;\nvec3 held = irradiance; irradiance = vec3( 0.0 );\n#include <lights_fragment_maps>\nirradiance = held + irradiance * ( ${k} );${dark ? ' radiance *= 0.0;' : ''}`);
        };
        return n;
    };

    const lamps = Array.from({ length: 6 }, (_, k) => ({ pos: V(0.6, 3.05, 0.4 - 4.4 * k), on: 1, cool: true, m: flat('#fff'), power: 8 })), bulbs = flat('#fff'), wired = flat('#fff');
    const train = new THREE.Group(); train.visible = false; g.add(train); const inside = new Map(); let wall = null, floorMesh = null; root.updateMatrixWorld(true);
    const own = (m, kind) => { const key = `${kind}${m.uuid}`; if (!mats.has(key)) { const t = /^tube_(\d)/.exec(m.name); mats.set(key, t ? lamps[+t[1]].m : /headlight/.test(m.name) ? flat(new THREE.Color(5, 4.4, 3.2)) : /globe/.test(m.name) ? flat(new THREE.Color(2.4, 1.6, 0.8)) : /bulb/.test(m.name) ? bulbs : m.name === 'wired_glass_lit' ? ((wired.map = m.map), wired) : !m.emissiveMap ? flat(m.emissive.getHex() ? m.emissive.clone() : m.color.clone()) : kind === 'in' || kind === 'last' ? coach(m, kind) : stone(m, kind)); } return mats.get(key); };
    root.traverse((o) => {
        if (!o.isMesh) return; let top = o; while (top.parent && top.parent !== root) top = top.parent; const name = `${top.name} ${o.name}`, kind = /\bin_(\d)/.exec(name);
        if (kind) { const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); geo.setAttribute('car', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(+kind[1]), 1)); const m = own(o.material, 'in'); inside.set(m, [...(inside.get(m) ?? []), geo]); return; }
        const moves = /last_train|head_/.test(name), n = new THREE.Mesh(o.geometry, own(o.material, moves ? 'last' : /st_b/.test(name) ? 'b' : 'a')); n.matrixAutoUpdate = false; n.matrix.copy(o.matrixWorld); n.userData.still = true; (moves ? train : g).add(n); if (/wall_goes/.test(name)) wall = n; if (o.material.name === 'st_floor') { floorMesh = n; n.onBeforeRender = () => reflect(n); }
    });
    for (const [m, list] of inside) { const n = new THREE.Mesh(mergeGeometries(list), m); n.userData.still = true; g.add(n); }

    /* ---- somebody at every window of the small train: only a shape, that waves when the light comes on */
    const ARM = 0.27, folk = [], body = [], dm = new THREE.Object3D(), shadow = new THREE.MeshBasicMaterial({ color: '#0c0603' });
    for (let i = 0; i < 8; i++) for (const d of [-0.88, 0, 0.88]) { if (rnd() < 0.15) continue; folk.push({ i, x: SIDE + 0.42 + rnd() * 0.12, y: 1.2 + rnd() * 0.1, z: FIRST - i * PITCH + d + (rnd() - 0.5) * 0.14, s: rnd() < 0.3 ? 0.78 : 0.95 + rnd() * 0.1, o: rnd() * 6, side: rnd() < 0.5 ? -1 : 1 }); }
    body.push(new THREE.LatheGeometry([[0.2, -0.5], [0.205, -0.1], [0.2, 0.06], [0.15, 0.14], [0.06, 0.18], [0.05, 0.24]].map(([x, y]) => new THREE.Vector2(x, y)), 16).scale(0.62, 1, 1), new THREE.SphereGeometry(0.1, 16, 12).scale(0.95, 1.18, 0.9).translate(0, 0.34, 0)); const bust = new THREE.InstancedMesh(mergeGeometries(body.map((q) => q.toNonIndexed())), shadow, folk.length), arms = new THREE.InstancedMesh(mergeGeometries([new THREE.CapsuleGeometry(0.034, ARM, 4, 8).translate(0, ARM / 2, 0).toNonIndexed(), new THREE.SphereGeometry(0.046, 8, 6).scale(0.6, 1.3, 1).translate(0, ARM + 0.07, 0).toNonIndexed()]), shadow, folk.length);
    const pose = () => { folk.forEach((p, k) => { const on = glowing.value[p.i]; dm.position.set(p.x, p.y, p.z); dm.rotation.set(0, 0, 0); dm.scale.setScalar(p.s); dm.updateMatrix(); bust.setMatrixAt(k, dm.matrix); dm.position.set(p.x - 0.1, p.y + 0.08 * p.s, p.z + p.side * 0.2 * p.s); dm.rotation.set(p.side * (0.25 + Math.sin(S.t * 5.2 + p.o) * 0.42), 0, 0.25); dm.scale.setScalar(on > 0.4 ? p.s : 0.001); dm.updateMatrix(); arms.setMatrixAt(k, dm.matrix); }); bust.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true; };
    bust.frustumCulled = arms.frustumCulled = false; g.add(bust, arms); pose();
    /* glass: nearly nothing to see but what it mirrors */
    const paneM = new THREE.MeshStandardMaterial({ color: '#04060a', roughness: 0.06, transparent: true, opacity: 0.28, depthWrite: false }); paneM.customProgramCacheKey = () => 'pane'; paneM.onBeforeCompile = (s) => { s.uniforms.mirror = env; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float mirror;').replace('#include <envmap_physical_pars_fragment>', NO_SKY); };
    { const list = []; for (let i = 0; i < 8; i++) for (const d of [-0.88, 0, 0.88]) list.push(new THREE.PlaneGeometry(0.62, 0.78).rotateY(-H).translate(SIDE + 0.045, 1.59, FIRST - i * PITCH + d)); g.add(new THREE.Mesh(mergeGeometries(list), paneM)); }
    const cars = Array.from({ length: 8 }, () => ({ on: 0 }));

    /* ---- the night over the tracks */
    const skyM = new THREE.MeshBasicMaterial({ fog: false, side: THREE.BackSide, map: tex(1024, 256, (q) => { const a = q.createLinearGradient(0, 0, 0, 256); a.addColorStop(0, '#030406'); a.addColorStop(0.6, '#0a0e14'); a.addColorStop(1, '#1a1f26'); q.fillStyle = a; q.fillRect(0, 0, 1024, 256); for (let i = 0; i < 130; i++) { const x = rnd() * 1024, y = 60 + rnd() * 190, r = 24 + rnd() * 70, v = rnd() < 0.6; for (const X of [x, x - 1024, x + 1024]) { const k = q.createRadialGradient(X, y, 0, X, y, r); k.addColorStop(0, v ? 'rgba(74,82,94,.13)' : 'rgba(0,0,0,.2)'); k.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = k; q.fillRect(X - r, y - r, r * 2, r * 2); } } }) }); { const o = mesh(new THREE.CylinderGeometry(55, 55, 60, 48, 1, true), skyM, 0, 24, -10, g); o.userData.still = true; }

    /* ---- the last train: its beam in the dust, its steam */
    const soft = tex(128, 128, (q) => { const r = q.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); });
    const beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: '#ffeec4', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); beam.scale.setScalar(2.6); beam.position.copy(HEAD).z += 0.25; train.add(beam);
    const rayM = new THREE.ShaderMaterial({ uniforms: { k: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float far; varying vec3 n, p; void main() { far = uv.y; vec4 q = modelViewMatrix * vec4( position, 1.0 ); p = q.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * q; }', fragmentShader: 'varying float far; varying vec3 n, p; uniform float k; void main() { float e = abs( dot( normalize( n ), normalize( p ) ) ); gl_FragColor = vec4( vec3( 1.0, 0.92, 0.72 ) * k * 0.1 * pow( far, 2.2 ) * pow( e, 1.6 ) * smoothstep( 0.6, 4.0, - p.z ), 1.0 ); }' });
    { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 2.6, 18, 40, 1, true).rotateX(-H).translate(0, -0.5, 9), rayM); c.position.copy(HEAD); train.add(c); }
    const cloud = tex(128, 128, (q) => { for (let i = 0; i < 26; i++) { const a = rnd() * 7, d = rnd() * 32, r = 12 + rnd() * 20, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, k = q.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(255,255,255,.2)'); k.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = k; q.fillRect(0, 0, 128, 128); } });
    const puffs = Array.from({ length: 46 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, transparent: true, depthWrite: false, opacity: 0, rotation: rnd() * 7 })); s.visible = false; g.add(s); return Object.assign(s, { age: 9, life: 1, v: V(0, 0, 0), from: 1, to: 2, a: 0.5, turn: 0 }); }); let nextPuff = 0, steamT = 0;
    const puff = (x, y, z, v, from, to, life, a, color) => { const s = puffs[nextPuff = (nextPuff + 1) % puffs.length]; s.position.set(x, y, z); s.v.set(...v); Object.assign(s, { age: 0, life, from, to, a, turn: (rnd() - 0.5) * 0.5 }); s.material.color.set(color); s.visible = true; };

    /* ---- the bricks of the dead end: each has a place to land, where nobody will stand */
    const N = 300, one = broken(), bricks = new THREE.InstancedMesh(one, new THREE.MeshStandardMaterial({ map: clay(), bumpMap: clay(), bumpScale: 2.5, roughness: 1 }), N), fly = []; bricks.visible = false; bricks.frustumCulled = false; g.add(bricks); let flying = -1; { const c = new THREE.Color(); for (let i = 0; i < N; i++) bricks.setColorAt(i, c.setHSL(0.035 + rnd() * 0.03, 0.1 + rnd() * 0.22, 0.34 + rnd() * 0.26)); }
    const land = (b, t) => { const k = Math.min(1, t / b.T); dm.position.set(b.a.x + (b.b.x - b.a.x) * k, k < 1 ? b.a.y + b.up * t - 4.9 * t * t : b.b.y, b.a.z + (b.b.z - b.a.z) * k); if (k >= 1) { const u = Math.min(1, (t - b.T) / 0.5), e = 1 - (1 - u) ** 2; dm.position.z += b.skid * e; dm.rotation.set(0, b.yaw + b.turn * e * 0.3, 0); } else { const w = (1 - k) * b.spin; dm.rotation.set(w, b.yaw, w * 0.6); } dm.scale.setScalar(b.s); dm.scale.x *= b.half; dm.updateMatrix(); };

    /* the ticket in Felix's hand */
    const ticket = mesh(new THREE.PlaneGeometry(0.19, 0.12), new THREE.MeshBasicMaterial({ color: '#e8dcb8', side: THREE.DoubleSide })); ticket.name = 'ticket';

    let night = 0.1, shine = null; const lit = [...mats.values()].filter((m) => m.isMeshStandardMaterial);
    const weigh = () => { /* how strong every lamp is now */
        const v = W.value, set = (i, c, k) => v[i].set(c[0] * k, c[1] * k, c[2] * k); lamps.forEach((l, i) => set(i, COOL, l.on * 1.9)); set(6, WARM, lamps[0].on * 1.3); set(7, NIGHT, 3 + night * 14); const here = Math.max(0, 1 + train.position.z / 12); set(8, WARM, train.visible ? Math.min(1, here) * 1.5 : 0);
        GROUPS.forEach((q, k) => set(9 + k, WARM, (q.reduce((s, i) => s + cars[i].on, 0) / q.length) * 3.4)); const close = Math.max(lamps[0].on, lamps[1].on), all = lamps.reduce((s, l) => s + l.on, 0) / 6;
        near.value = 1 - 0.8 * close; env.value = 0.04 + 0.8 * (close * 0.6 + all * 0.4); trainK.value = 0.5 + 2.3 * (close * 0.6 + all * 0.4); cars.forEach((c, i) => { glowing.value[i] = 0.02 + c.on * 2.6; }); bulbs.color.setRGB(0.06 + 2 * lamps[0].on, 0.04 + 1.25 * lamps[0].on, 0.02 + 0.6 * lamps[0].on); skyM.color.setScalar(0.45 + night * 1.2); wired.color.setRGB(0.03 + 0.8 * lamps[0].on, 0.022 + 0.66 * lamps[0].on, 0.015 + 0.46 * lamps[0].on); bricks.material.emissive.setRGB(0.05, 0.047, 0.042).multiplyScalar(all);
        head.value.set(HEAD.x, HEAD.y, HEAD.z + train.position.z, train.visible ? beam.material.opacity : 0); rayM.uniforms.k.value = beam.material.opacity;
    };
    /* the picture that metal, tiles and glass mirror: taken once, with the lamps on */
    const photo = () => { if (shine) return; const sc = new THREE.Scene(), at = g.parent, seen = [train.visible, floorMesh?.visible]; for (const l of lamps) { l.keep = l.on; l.on = 1; l.m.color.setRGB(6, 7, 6.5); } train.visible = false; weigh(); sc.add(g); const keep = clean.value; clean.value = 0; if (floorMesh) floorMesh.onBeforeRender = () => {}; const p = new THREE.PMREMGenerator(renderer); shine = p.fromScene(sc, 0, 0.05, 60, { size: 256, position: V(0.2, 1.5, -4.6) }).texture; p.dispose(); clean.value = keep; if (floorMesh) floorMesh.onBeforeRender = () => reflect(floorMesh); at ? at.add(g) : g.removeFromParent(); [train.visible] = seen; for (const l of lamps) l.on = l.keep; for (const m of [...lit, paneM]) m.envMap = shine; };

    const api = {
        group: g, lamps, cars, ticket, train, beam, wall, end: END, far: FAR, nose: 11, sky: '#51637a',
        level(k) { night = k; }, light(i, k) { cars[i].on = k; },
        burst() {
            wall.visible = false; bricks.visible = true; flying = 0; fly.length = 0;
            for (let i = 0; i < N; i++) { const a = V(3.4 + (rnd() - 0.5) * 5, 0.1 + rnd() * 3.4, END), over = i < 7, rail = !over && i % 3 === 0, b = over ? V(-0.9 + rnd() * 1.6, 0.05, 3.5 + rnd() * 3) : rail ? V(rnd() < 0.5 ? 2.3 + rnd() * 0.5 : 5 + rnd() * 0.4, -1.1, END + 1 + rnd() * 14) : V(-3.1 + rnd() * 4.9, 0.06, END + 0.6 + rnd() * rnd() * 16), s = 0.45 + rnd() * 0.5; b.y = (rail ? -1.17 : 0) + 0.055 * s; const T = 0.5 + rnd() * 0.5 + (b.z - END) * (over ? 0.028 : 0.045); fly.push({ a, b, T, up: (b.y - a.y) / T + 4.9 * T, spin: (rnd() - 0.5) * 26, yaw: rnd() * 6, turn: rnd() - 0.5, skid: 0.2 + rnd() * 0.9, s, half: 0.5 + rnd() * 0.5 }); }
            for (let i = 0; i < 16; i++) puff(0.8 + rnd() * 5, rnd() * 3.6, END + 0.5 + rnd(), [(rnd() - 0.6) * 2.4, 0.2 + rnd() * 0.8, 2 + rnd() * 6], 1.2, 5 + rnd() * 3, 4 + rnd() * 3, 0.5, '#57504a');
        },
        reset() { wall.visible = true; bricks.visible = false; train.visible = false; train.position.set(0, 0, 0); beam.material.opacity = 1; flying = -1; night = 0.1; for (const s of puffs) { s.visible = false; s.age = 9; } for (const c of cars) c.on = 0; photo(); },
        frame(dt) {
            weigh(); if (cars.some((c) => c.on > 0.4)) api.waved = true; if (api.waved) { pose(); api.waved = cars.some((c) => c.on > 0.4); }
            if (flying >= 0 && flying < 4) { flying += dt; fly.forEach((b, i) => { land(b, flying); bricks.setMatrixAt(i, dm.matrix); }); bricks.instanceMatrix.needsUpdate = true; }
            if (train.visible) { steamT -= dt; const still = train.position.z > -0.5; if (steamT <= 0) { steamT = still ? 0.32 : 0.05; const z = train.position.z; if (still) { puff(2.1 + rnd() * 0.2, -0.45, -9 + rnd() * 10, [-0.22 - rnd() * 0.25, 0.22 + rnd() * 0.2, 0], 0.5, 2.1, 3.4, 0.2, '#b9c2c4'); } else { puff(3.75, 3.1, 8.9 + z, [(rnd() - 0.5) * 1.2, 2.4, 3], 0.6, 3.6, 2.2, 0.5, '#8d9294'); puff(2.2, -0.3, 8 + z - rnd() * 8, [-1.5 - rnd(), 0.7, 2], 0.5, 2.6, 1.8, 0.4, '#a9b0b2'); } } }
            for (const s of puffs) if (s.visible) { s.age += dt; const k = s.age / s.life; if (k >= 1) { s.visible = false; continue; } s.position.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-dt * 1.1)); s.material.rotation += s.turn * dt; s.scale.setScalar(s.from + (s.to - s.from) * Math.sqrt(k)); s.material.opacity = s.a * Math.min(1, k * 6) * (1 - k) ** 1.3 * (0.25 + 0.3 * trainK.value + (beam.material.opacity > 0.1 && train.visible ? 0.2 : 0)); }
        },
    };
    return api;
}

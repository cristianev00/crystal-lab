/* classroom.js - the last room: a computer classroom at night. The room, the furniture and their light are made in Blender
   (blender/floor6/classroom.py): one light map for the night lamps, one for the morning. The game draws the chairs, the
   monitors and the keyboards 48 times, turns the light up and down, and writes on the board and the screens. */
import * as THREE from 'three';
import { model3d, sunlight } from './art.js';
import { oldClock } from './clock.js';
import { board, CJK, MONO, word } from './places.js';
import { cam, Q, renderer, S, scene } from './stage.js';
import { dial, grime, H, mesh, rnd, tex } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), flat = (color) => new THREE.MeshBasicMaterial({ color });
const W = 9.6, Hh = 3.05, z0 = 4.8, z1 = -9.4, EYE = V(0, 1.3, -1.6);

/* baked light x level, a little of the moving lamps, and the room itself mirrored in what is smooth. The mirror picture is
   taken once from the middle of the room, and bent so that a lamp shines on the floor where it should */
const env = { value: 0 }, chunk = THREE.ShaderChunk;
const MIRROR = chunk.envmap_physical_pars_fragment
    .replace('return PI * envMapColor.rgb * envMapIntensity;', 'return vec3( 0.0 );')
    .replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
            vec3 far = max( ( vec3( ${(W / 2).toFixed(2)}, ${Hh.toFixed(2)}, ${z0.toFixed(2)} ) - vRoom ) / reflectVec, ( vec3( ${(-W / 2).toFixed(2)}, 0.0, ${z1.toFixed(2)} ) - vRoom ) / reflectVec );
            reflectVec = normalize( vRoom + reflectVec * max( 0.0, min( far.x, min( far.y, far.z ) ) ) - vec3( ${EYE.x.toFixed(2)}, ${EYE.y.toFixed(2)}, ${EYE.z.toFixed(2)} ) );`)
    .replaceAll('envMapColor.rgb * envMapIntensity', 'envMapColor.rgb * mirror');
/* the polished floor is a real mirror: the room is drawn once more from under it, small, and blurred where feet have been */
export const pool = new THREE.WebGLRenderTarget(768, 432, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 });
const under = new THREE.PerspectiveCamera(); export const reflM = { value: new THREE.Matrix4() }, clean = { value: 1 }; let busy = false;
export function reflect(floor) {
    if (busy || Q.tier >= 2) { clean.value = busy ? clean.value : 0; return; } busy = true; clean.value = 1;
    const at = cam.getWorldPosition(new THREE.Vector3()), to = cam.getWorldDirection(new THREE.Vector3()).add(at); at.y *= -1; to.y *= -1; under.position.copy(at); under.up.set(0, 1, 0).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())); under.up.y *= -1; under.up.negate(); under.lookAt(to); under.projectionMatrix.copy(cam.projectionMatrix); under.projectionMatrixInverse.copy(cam.projectionMatrixInverse); under.updateMatrixWorld(); under.matrixWorldInverse.copy(under.matrixWorld).invert();
    reflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
    const held = cam.children.filter((o) => !o.isLight && o.visible), old = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; for (const o of held) o.visible = false; floor.visible = false; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(pool); renderer.clear(); renderer.render(scene, under); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto; floor.visible = true; for (const o of held) o.visible = true; busy = false;
}
/* smudges: where hands, sleeves and wet shoes have been, the shine is duller */
let rubbed; export const smudge = () => (rubbed ??= { value: tex(512, 512, (q, w, h) => { q.fillStyle = '#808080'; q.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { const x = rnd() * w, y = rnd() * h, r = 12 + rnd() * 70, v = rnd() < 0.5 ? 255 : 0; for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { const k = q.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); k.addColorStop(0, `rgba(${v},${v},${v},${0.05 + rnd() * 0.12})`); k.addColorStop(1, `rgba(${v},${v},${v},0)`); q.fillStyle = k; q.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } q.lineCap = 'round'; for (let i = 0; i < 70; i++) { q.strokeStyle = `rgba(255,255,255,${0.04 + rnd() * 0.1})`; q.lineWidth = 0.6 + rnd() * 1.6; const x = rnd() * w, y = rnd() * h, a = rnd() * 7; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30, x + Math.cos(a + 0.5) * 60, y + Math.sin(a + 0.5) * 60); q.stroke(); } }) });
const FLOOR = `
    if ( clean > 0.5 ) { vec4 q = reflM * vec4( vRoom, 1.0 ); vec2 at = q.xy / q.w + ( rub - 0.5 ) * vec2( 0.006, 0.02 ); float lod = 0.4 + rub * 2.6, w = 0.0016 * exp2( lod ); vec3 c = textureLod( pool, at, lod ).rgb * 2.0;
        for ( int i = 0; i < 6; i ++ ) { float a = float( i ) * 1.047; c += textureLod( pool, at + vec2( cos( a ), sin( a ) * 1.9 ) * w, lod ).rgb; } radiance = c / 8.0 * ( 1.35 - rub * 0.5 ); }`;
function lit(m, near = 0.3, gloss = m.userData.gloss ?? 0.8) { /* near: how much of the moving lamps it takes */
    const n = new THREE.MeshStandardMaterial({ name: m.name, map: m.map, color: m.color, lightMap: m.emissiveMap, lightMapIntensity: 0, roughness: gloss, metalness: m.userData.shine ?? 0 });
    n.userData.base = (m.userData.lightmap_scale ?? 1) * Math.PI; n.userData.night = m.emissiveMap; if (m.emissiveMap) m.emissiveMap.userData.lightmap = m.userData.lightmap;
    const floor = m.name === 'floor'; n.customProgramCacheKey = () => (floor ? 'room-floor' : `room${near}`);
    n.onBeforeCompile = (s) => {
        s.uniforms.mirror = env; s.uniforms.smudge = smudge(); if (floor) Object.assign(s.uniforms, { pool: { value: pool.texture }, reflM, clean });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 roomAt = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\nroomAt = instanceMatrix * roomAt;\n#endif\nvRoom = ( modelMatrix * roomAt ).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom; uniform float mirror; uniform sampler2D smudge;' + (floor ? ' uniform sampler2D pool; uniform mat4 reflM; uniform float clean;' : '')).replace('#include <envmap_physical_pars_fragment>', MIRROR).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat rub = texture2D( smudge, vRoom.xz * 0.41 + vRoom.y * 0.3 ).r; roughnessFactor = clamp( roughnessFactor * ( 0.45 + rub * 1.1 ), 0.06, 1.0 );').replace('#include <lights_fragment_maps>', `reflectedLight.directDiffuse *= ${near.toFixed(2)}; reflectedLight.directSpecular *= ${near.toFixed(2)};\n#include <lights_fragment_maps>` + (floor ? FLOOR : ''));
    };
    return n;
}

export function classroom(desks) {
    const g = new THREE.Group(), std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
    /* ---- the model: the room as it is, and one chair, one monitor, one keyboard */
    const root = model3d('classroom'), mats = new Map(), pane = [], kinds = { chair: [], monitor: [], keyboard: [] };
    const own = (m) => { if (!mats.has(m)) { const x = m.userData; let n; if (x.emissive) n = flat(m.emissive.clone()); else if (x.unbaked) n = new THREE.MeshBasicMaterial({ map: m.map, side: THREE.DoubleSide }); else n = lit(m); mats.set(m, n); } return mats.get(m); };
    root.updateMatrixWorld(true);
    root.traverse((o) => { if (!o.isMesh) return; let kind = null; for (let p = o; p; p = p.parent) if (kinds[p.name]) kind = p.name; const m = own(o.material), geo = o.geometry; if (kind) return void kinds[kind].push([geo, m]); const n = new THREE.Mesh(geo, m); n.matrixAutoUpdate = false; n.matrix.copy(o.matrixWorld); n.userData.still = true; g.add(n); if (o.material.name.startsWith('outside')) pane.push(n); if (o.material.name === 'floor') n.onBeforeRender = () => reflect(n); });
    const baked = [...mats.values()].filter((m) => m.lightMap), one = (kind, p) => { const o = new THREE.Group(); for (const [geo, m] of kinds[kind]) { const n = mesh(geo, m, 0, 0, 0, o); n.userData.still = true; } p?.add(o); return o; };

    /* ---- what the game draws on: the board, the projector's screen; the two lamps of the electrical panel */
    const chalk = board(1024, 320), chalkM = new THREE.MeshBasicMaterial({ map: chalk.map }), front = (w, h, m, y, z) => { const o = mesh(new THREE.PlaneGeometry(w, h), m, 0, y, z, g); o.rotation.y = Math.PI; return o; }; front(4.14, 1.3, chalkM, 1.45, z0 - 0.03);
    const proj = board(512, 160), projM = new THREE.MeshBasicMaterial({ map: proj.map }); front(2.2, 0.69, projM, 2.58, z0 - 0.09);
    /* the projector's beam, in the dust */
    const beamM = new THREE.MeshBasicMaterial({ color: '#cfe0ea', transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexColors: true }); { const a = V(-0.08, 2.74, 0.6), c = [[-1.1, 2.235], [1.1, 2.235], [1.1, 2.925], [-1.1, 2.925]].map(([x, y]) => V(x, y, z0 - 0.1)), p = [], col = []; for (let i = 0; i < 4; i++) { p.push(a, c[i], c[(i + 1) % 4]); col.push(1, 1, 1, 0.12, 0.12, 0.12, 0.12, 0.12, 0.12); } const geo = new THREE.BufferGeometry().setFromPoints(p); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.add(new THREE.Mesh(geo, beamM)); }
    const red = flat('#ff2a1a'), green = flat('#23e05a'); for (const [m, x] of [[red, 3.13], [green, 3.27]]) mesh(new THREE.SphereGeometry(0.014, 12, 8), m, x, 1.8, z0 - 0.112, g);
    /* somebody who walks past the high windows, out in the corridor */
    const passer = mesh(new THREE.CircleGeometry(0.21, 28), new THREE.MeshBasicMaterial({ map: dial(256, { blank: true }), color: '#8b97a0' }), -W / 2 - 0.3, 2.4, 9, g); passer.rotation.y = H;
    /* the far ends of that corridor */
    const endM = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); for (const z of [z0 - 0.02, z1 + 0.02]) mesh(new THREE.PlaneGeometry(1.8, 1.6), endM, -W / 2 - 1, 2.3, z, g);
    /* ceiling lights in five rows */
    const PANEL = [[1, 1, 0.85], [0.8, 0, 0], [0, 0, 0.6], [0, 0.4, 0], [0, 0, 0]] /* most are out: the same numbers as in classroom.py */, lamps = [], rows = [], panels = [];
    for (let r = 0; r < 5; r++) { const row = []; [-2.9, 0, 2.9].forEach((x, c) => { const f = PANEL[r][c], show = flat('#fff'), p = mesh(new THREE.PlaneGeometry(1.16, 0.56), show, x, Hh - 0.006, 2.6 - r * 2.6, g); p.rotation.x = H; panels.push({ f, show }); if (!f) return; const l = { pos: V(x, 2.75, 2.6 - r * 2.6), on: 1, f, cool: true, m: flat('#fff'), power: 8 * f }; row.push(l); lamps.push(l); }); rows.push(row); }

    /* ---- 48 places at three long tables */
    const NZ = 8, zi = (i) => 0.1 - i * 1.08, seats = []; for (const x of [-3.05, 0, 3.05]) for (let i = 0; i < NZ; i++) for (const s of [-1, 1]) seats.push({ x, s, z: zi(i), i });
    const add = (geo, mat, f) => { const m = new THREE.InstancedMesh(geo, mat, seats.length), o = new THREE.Object3D(); seats.forEach((q, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); f(o, q); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; g.add(m); return m; };
    const many = (kind, f) => kinds[kind].map(([geo, m]) => add(geo, m, f));
    const onTable = (o, q) => { o.position.set(q.x + q.s * 0.17, 0.765, q.z); o.rotation.y = q.s * H; };
    const monitors = many('monitor', onTable); many('keyboard', onTable);
    many('chair', (o, q) => { o.position.set(q.x + q.s * 1.08, 0, q.z + (((q.i * 7 + q.x * 3) % 3) - 1) * 0.06); o.rotation.y = -q.s * H + (((q.i * 5 + q.s) % 4) - 1.5) * 0.12; });
    /* twelve of them can be woken: a red number on each, and a screen that turns to you */
    const chosen = seats.map((q, i) => ({ q, i })).filter(({ q }) => q.i === 0 || q.i === 2), pcsOf = [], zero = new THREE.Matrix4().makeScale(0, 0, 0);
    desks.forEach((v, k) => { const { q, i } = chosen[k]; for (const m of monitors) m.setMatrixAt(i, zero); const o = new THREE.Group(); o.position.set(q.x + q.s * 0.17, 0.765, q.z); o.rotation.y = q.s * H; g.add(o); one('monitor', o); const sc = board(192, 112), sm = new THREE.MeshBasicMaterial({ map: sc.map }); mesh(new THREE.PlaneGeometry(0.51, 0.29), sm, 0, 0.31, 0.0125, o); const st = board(128, 128); st.draw((c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = '#b3201c'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); word(c, String(v), 64, 68, `700 ${v > 99 ? 54 : 70}px ${MONO}`, '#fff'); }); const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: st.map, depthTest: true })); const big = Math.min(0.5, Math.max(0.22, (3.55 - q.z) * 0.05)); tag.scale.setScalar(big); tag.position.set(q.x + q.s * 0.3, 1.25 + big / 2, q.z); g.add(tag); const hit = mesh(new THREE.BoxGeometry(0.5, 0.6, 0.6), new THREE.MeshBasicMaterial({ visible: false }), q.x + q.s * 0.28, 1.1, q.z, g); const d = { v, o, yaw: q.s * H, side: q.s, tag, hit, x: q.x + q.s * 0.3, z: q.z, off() { sc.draw((c) => { c.fillStyle = '#050607'; c.fillRect(0, 0, 192, 112); }); }, show(text) { sc.draw((c) => { c.fillStyle = '#dfe8e4'; c.fillRect(0, 0, 192, 112); word(c, text, 96, 60, `700 92px ${MONO}`, '#101312'); }); }, blank() { sc.draw((c) => { c.fillStyle = '#0a0b0b'; c.fillRect(0, 0, 192, 112); c.fillStyle = '#cfc5aa'; c.beginPath(); c.arc(96, 56, 50, 0, 7); c.fill(); c.fillStyle = '#15110a'; c.beginPath(); c.arc(96, 56, 3, 0, 7); c.fill(); }); } }; d.off(); pcsOf.push(d); });
    for (const m of monitors) m.instanceMatrix.needsUpdate = true;

    /* ---- the teacher's desk: your own screen, and the old clock */
    const T = new THREE.Group(); T.position.set(0, 0, 2.5); g.add(T); const own2 = board(512, 300), ownM = new THREE.MeshBasicMaterial({ map: own2.map }), my = new THREE.Group(); my.position.set(-0.3, 0.965, -0.02); my.rotation.y = 0.12; T.add(my); one('monitor', my); one('keyboard', my); mesh(new THREE.PlaneGeometry(0.51, 0.29), ownM, 0, 0.31, 0.0125, my);
    const clock = new THREE.Group(); clock.position.set(0.36, 0.965, 0.08); clock.rotation.y = -0.12; T.add(clock); const old = oldClock((m) => { const n = lit(m, 0.8); baked.push(n); return n; }, () => { const n = lit(new THREE.MeshStandardMaterial({ name: 'glass', color: '#000' }), 1, 0.05); baked.push(n); return n; }); clock.add(old.group); const clockHit = mesh(new THREE.BoxGeometry(0.5, 0.6, 0.4), new THREE.MeshBasicMaterial({ visible: false }), 0, 0.25, 0, clock);
    /* everyone, for the offer: at every chair, looking at you, with no face */
    const crowd = new THREE.Group(); crowd.visible = false; g.add(crowd); { const who = (geo, mat, f) => { const m = add(geo, mat, f); crowd.add(m); }; const turn = (o, q) => { o.position.set(q.x + q.s * 1.02, 0, q.z); o.rotation.y = Math.atan2(-o.position.x, 3.4 - q.z); }, coat = std({ color: '#262c36' }), hair = std({ color: '#0d0e11' });
        /* somebody in a school jacket: shoulders, neck, two arms on the knees, hair behind a clock face that stopped at 23:59 */
        const V = (x, y) => new THREE.Vector2(x, y); who(new THREE.LatheGeometry([V(0.17, 0.5), V(0.18, 0.7), V(0.19, 0.95), V(0.215, 1.1), V(0.2, 1.17), V(0.13, 1.22), V(0.065, 1.25), V(0.055, 1.34)], 20).scale(1.12, 1, 0.66), coat, turn);
        for (const x of [-0.25, 0.25]) who(new THREE.CapsuleGeometry(0.052, 0.3, 4, 10).rotateX(-0.22).translate(x, 0.95, 0.04), coat, turn);
        who(new THREE.SphereGeometry(0.142, 22, 16).scale(1, 1.12, 0.95).translate(0, 1.455, -0.035), hair, turn);
        const stopped = tex(128, 128, (c) => { c.fillStyle = '#cfcab8'; c.fillRect(0, 0, 128, 128); c.strokeStyle = c.fillStyle = '#16130e'; c.lineCap = 'round'; for (let k = 0; k < 12; k++) { c.save(); c.translate(64, 64); c.rotate((k * Math.PI) / 6); c.fillRect(-2, -58, 4, k % 3 ? 8 : 13); c.restore(); } for (const [a, len, w] of [[-0.105, 46, 5], [-0.01, 30, 7]]) { c.lineWidth = w; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.sin(a) * len, 64 - Math.cos(a) * len); c.stroke(); } c.beginPath(); c.arc(64, 64, 6, 0, 7); c.fill(); });
        who(new THREE.CircleGeometry(0.122, 28).translate(0, 1.45, 0.115), new THREE.MeshStandardMaterial({ map: stopped, roughness: 0.6 }), turn); }
    /* one chair of its own, for the very end */
    const chair = one('chair', g); chair.position.set(1.9, 0, -7.9); chair.rotation.y = Math.PI; chair.visible = false;

    /* ---- morning: the sun comes in under the blinds, with the dust in it */
    const sun = new THREE.Group(); sun.visible = false; g.add(sun); const DIR = V(-0.83, -0.42, 0.28).normalize();
    const ray = tex(64, 64, (c) => { const a = c.createLinearGradient(0, 0, 64, 0); a.addColorStop(0, 'rgba(255,255,255,.85)'); a.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = a; c.fillRect(0, 0, 64, 64); c.globalCompositeOperation = 'destination-in'; const b = c.createLinearGradient(0, 0, 0, 64); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(0.3, '#000'); b.addColorStop(0.7, '#000'); b.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = b; c.fillRect(0, 0, 64, 64); });
    const rayM = new THREE.MeshBasicMaterial({ map: ray, color: '#ffd9a0', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    for (const z of [-7, -3.8, -0.6, 2.4]) for (const y of [0.9, 1.08, 1.26]) { const L = y / 0.42, a = V(W / 2 - 0.02, y, z - 1.05), b = V(W / 2 - 0.02, y, z + 1.05), geo = new THREE.BufferGeometry().setFromPoints([a, b, b.clone().addScaledVector(DIR, L), a.clone().addScaledVector(DIR, L)]); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 1, 0], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]); sun.add(new THREE.Mesh(geo, rayM)); }
    /* glare round each window, as an eye or a camera sees it */
    const glareM = new THREE.MeshBasicMaterial({ color: '#ffdfae', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, map: tex(128, 128, (c) => { const a = c.createRadialGradient(64, 64, 2, 64, 64, 64); a.addColorStop(0, '#fff'); a.addColorStop(0.35, '#555'); a.addColorStop(1, '#000'); c.fillStyle = a; c.fillRect(0, 0, 128, 128); }) });
    for (const z of [-7, -3.8, -0.6, 2.4]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.6), glareM); o.position.set(W / 2 - 0.3, 1.05, z); o.rotation.y = -H; sun.add(o); }
    const motes = new THREE.BufferGeometry(), spot = []; for (let i = 0; i < 260; i++) { const z = [-7, -3.8, -0.6, 2.4][i % 4], p = V(W / 2 - 0.05, 0.8 + rnd() * 0.6, z - 1 + rnd() * 2).addScaledVector(DIR, rnd() * 2.2); spot.push(p); } motes.setFromPoints(spot);
    const dust = new THREE.Points(motes, new THREE.PointsMaterial({ color: '#ffe2b4', size: 0.011, transparent: true, opacity: 0.75, depthWrite: false })); sun.add(dust);
    const night = pane[0]?.material, day = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, color: new THREE.Color(2.6, 2.45, 2.2), map: tex(256, 256, (c) => { const a = c.createLinearGradient(0, 0, 0, 256); a.addColorStop(0, '#dfeaf4'); a.addColorStop(0.5, '#fff3dc'); a.addColorStop(1, '#f2dcb6'); c.fillStyle = a; c.fillRect(0, 0, 256, 256); c.filter = 'blur(5px)'; c.fillStyle = '#b9b4ab'; c.fillRect(-10, 120, 130, 150); c.fillStyle = '#a3a08f'; for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(100 + rnd() * 170, 165 + rnd() * 80, 12 + rnd() * 20, 0, 7); c.fill(); } c.filter = 'none'; }) }), blind = baked.filter((m) => m.name.startsWith('blind'));

    /* the picture for the mirror, from the middle of the room with the lamps on (or in the morning) */
    const mirrors = {}; let morning = false;
    const photo = (name) => { if (!mirrors[name]) { const sc = new THREE.Scene(), at = g.parent, hid = [T, crowd, passer, chair].map((o) => [o, o.visible]), keep = baked.map((m) => m.lightMapIntensity); for (const [o] of hid) o.visible = false; for (const m of baked) { m.lightMapIntensity = m.userData.base; m.envMap = null; } for (const { f, show } of panels) show.color.setScalar(name === 'day' ? 0.4 : 6 * f + 0.1); sc.add(g); const p = new THREE.PMREMGenerator(renderer); mirrors[name] = p.fromScene(sc, 0, 0.05, 40, { size: 512, position: EYE }).texture; p.dispose(); at ? at.add(g) : g.removeFromParent(); for (const [o, v] of hid) o.visible = v; baked.forEach((m, i) => { m.lightMapIntensity = keep[i]; }); } for (const m of baked) m.envMap = mirrors[name]; };
    const api = {
        group: g, lamps, rows, pcs: pcsOf, crowd, chair, clock, clockHit, passer, red, green, T, projM, ownM, sky: '#8fa3b5', zi,
        /* the baked light follows the lamps of the story; in the dark a little of it stays, as eyes get used to a room */
        frame(dt) {
            const on = lamps[0].on; const k = morning ? 1.85 : on * 0.95 + S.ambient * 0.07;
            for (const m of baked) m.lightMapIntensity = m.userData.base * k; endM.color.set(morning ? '#aab2ae' : '#1c2a26').multiplyScalar(morning ? 1 : k); env.value = morning ? 0.8 : on * 0.9 + S.ambient * 0.03; chalkM.color.setScalar(morning ? 0.62 : 0.03 + k * 0.95);
            for (const { f, show } of panels) { const v = on * f * 1.5 + (morning ? 0.42 : k * 0.16); show.color.setRGB(v * 0.94, v, v * 0.96); } beamM.opacity = morning ? 0 : 0.016;
            if (morning) { const a = motes.attributes.position; for (let i = 0; i < a.count; i++) { a.setY(i, a.getY(i) - dt * 0.012 + Math.sin(S.t * 0.7 + i) * dt * 0.01); a.setX(i, a.getX(i) + Math.cos(S.t * 0.4 + i * 1.7) * dt * 0.012); } a.needsUpdate = true; }
        },
        /* the last picture of the game is in daylight */
        day(v) { morning = v; sun.visible = v; for (const m of baked) { const d = sunlight(m.userData.night); m.lightMap = v && d ? d : m.userData.night; } for (const p of pane) p.material = v ? day : night; for (const m of blind) m.emissive.set(v ? '#b08a55' : '#000'); photo(v ? 'day' : 'night'); },
        chalk(extra) { chalk.draw((q, w, h) => { const bg = q.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#25493a'); bg.addColorStop(1, '#17301f'); q.fillStyle = bg; q.fillRect(0, 0, w, h); grime(q, w, h, 14, 0.16);
            /* wiped with a dry cloth, in arcs */
            q.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = rnd() * w, y = rnd() * h, r = 60 + rnd() * 150, a = -2.6 + rnd() * 1.2; q.strokeStyle = `rgba(222,232,222,${0.012 + rnd() * 0.03})`; q.lineWidth = 14 + rnd() * 26; q.beginPath(); q.arc(x, y + r, r, a, a + 0.5 + rnd() * 0.9); q.stroke(); for (let j = 0; j < 5; j++) { q.strokeStyle = `rgba(235,240,232,${0.02 + rnd() * 0.05})`; q.lineWidth = 0.6 + rnd(); q.beginPath(); q.arc(x, y + r, r - 12 + rnd() * 24, a, a + 0.5 + rnd() * 0.8); q.stroke(); } }
            for (let i = 0; i < 900; i++) { q.fillStyle = `rgba(235,240,232,${rnd() * 0.12})`; q.fillRect(rnd() * w, h - rnd() * rnd() * h, 1, 1 + rnd() * 2); } ['1  回顾', '2  指针', '3  总结'].forEach((s, i) => word(q, s, 70, 56 + i * 62, `400 44px "Kaiti SC","KaiTi",STKaiti,${CJK}`, 'rgba(232,236,226,.88)', 'left')); if (extra) word(q, `4  ${extra}`, 70, 56 + 3 * 62, `400 50px "Kaiti SC","KaiTi",STKaiti,${CJK}`, 'rgba(255,255,250,.97)', 'left'); }); },
        project(s, color = '#1a2024', bg = '#c8d2d2') { proj.draw((q, w, h) => { q.fillStyle = bg; q.fillRect(0, 0, w, h); const v = q.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, w * 0.56); v.addColorStop(0, 'rgba(255,255,255,.22)'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,20,28,.5)'); q.fillStyle = v; q.fillRect(0, 0, w, h); word(q, s, w / 2, h / 2 + 4, `700 ${s.length > 6 ? 60 : 120}px ${MONO}`, color); }); },
        screen(lines, opt = {}) { own2.draw((q, w, h) => { q.fillStyle = opt.off ? '#050607' : '#e3e9e5'; q.fillRect(0, 0, w, h); if (opt.face) { q.save(); q.globalAlpha = opt.face; q.drawImage(opt.img, w / 2 - 110, 30, 220, 220); q.restore(); } if (lines) lines.forEach((s, i) => word(q, s.t, w / 2, s.y ?? 70 + i * 90, s.f, s.c ?? '#111')); }); },
        time: (text) => old.set(text),
        power(k, r = null) { rows.forEach((row, i) => { if (r === null || i === r) for (const l of row) l.on = k * l.f; }); },
        reset() { api.day(false); api.chalk(); api.project('23:59'); api.screen([{ t: 'key: _ _ _ _ _', y: 150, f: `700 58px ${MONO}` }]); api.time('23:59'); api.power(1); crowd.visible = chair.visible = false; passer.position.z = 9; for (const d of pcsOf) { d.off(); d.o.rotation.y = d.yaw; d.tag.visible = false; } },
    };
    api.reset(); return api;
}

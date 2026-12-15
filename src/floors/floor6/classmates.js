/* classmates.js - everyone, for the offer: four people made in Blender (blender/floor6/students.py), 48 times, with an old clock
   where the face was. They look at their screens; turn(1): every head is turned to you. The neck and the back twist in the shader. */
import * as THREE from 'three';
import { model3d } from './art.js';
import AT from './models/students.json';
import { Q } from './stage.js';
import { H, rnd, tex } from './world.js';

/* other colours for the cloth: so that four people are not four people. only: how bright the cloth may be that changes; was: how bright it is now */
const CLOTH = {
    jacket: { only: 0.07, was: 0.018, tints: [null, '#3d2023', '#2b3226', '#34322f'] },
    ponytail: { only: 9, was: 0.62, tints: [null, '#8a5a5c', '#46566b', '#2c2c30'] },
    long: { only: 0.1, was: 0.03, tints: [null, '#4a2b1c', '#263040', '#3a3a3c'] },
    hoodie: { only: 9, was: 0.17, tints: [null, '#141518', '#1c2740', '#4d2226'] },
};
const NAMES = Object.keys(CLOTH);

/* enamel that has been in the dark for a long time: Roman numbers, stains, hair cracks */
const enamel = () => tex(512, 512, (c) => {
    c.fillStyle = '#d3cab0'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 70; i++) { const x = rnd() * 512, y = rnd() * 512, r = 20 + rnd() * 90, k = c.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(${rnd() < 0.5 ? '120,92,48' : '232,226,206'},${0.03 + rnd() * 0.07})`); k.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = k; c.fillRect(0, 0, 512, 512); }
    const v = c.createRadialGradient(256, 256, 150, 256, 256, 262); v.addColorStop(0, 'rgba(70,46,18,0)'); v.addColorStop(1, 'rgba(70,46,18,.55)'); c.fillStyle = v; c.fillRect(0, 0, 512, 512); c.translate(256, 256);
    c.strokeStyle = c.fillStyle = '#17130d'; c.lineWidth = 1.6; for (const r of [232, 219]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); } for (let k = 0; k < 60; k++) { c.save(); c.rotate((k * Math.PI) / 30); c.fillRect(k % 5 ? -0.8 : -2.6, -232, k % 5 ? 1.6 : 5.2, 13); c.restore(); }
    c.font = '600 47px Georgia,"Times New Roman",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { c.save(); c.rotate((i * Math.PI) / 6); c.translate(0, -186); c.scale(0.82, 1.12); c.fillText(n, 0, 0); c.restore(); });
    c.lineWidth = 0.8; for (let i = 0; i < 5; i++) { let a = rnd() * 6.28, x = Math.cos(a) * 245, y = Math.sin(a) * 245; a += Math.PI + (rnd() - 0.5); c.strokeStyle = `rgba(50,36,16,${0.35 + rnd() * 0.35})`; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 12 + rnd() * 16; j++) { a += (rnd() - 0.5) * 0.7; x += Math.cos(a) * 11; y += Math.sin(a) * 11; c.lineTo(x, y); } c.stroke(); }
});

/* seats: { x, s, z, i } and how the chair of each stands; you: where the player is */
export function classmates(seats, chairAt, you) {
    const group = new THREE.Group(), geos = {}, maps = {}, clock = [], turn = { value: 0 }, mats = [], near = [], lite = []; model3d('students').traverse((o) => { if (!o.isMesh) return; const n = o.name.replace(/\W?\d*$/, ''); if (n.startsWith('clock')) clock.push(o); else { geos[n] = o.geometry; maps[n.split('_')[0]] = o.material; } });
    const face = enamel();
    const made = (m, kind, rigid) => {
        const at = AT[kind], c = CLOTH[kind]; m.userData.env = m.map === face ? 3 : rigid ? 1.5 : 2.3; m.side = THREE.DoubleSide; m.customProgramCacheKey = () => `mate${rigid}`;
        m.onBeforeCompile = (s) => {
            Object.assign(s.uniforms, { turn, neckZ: { value: at.neck }, chin: { value: at.y - at.r }, clothed: { value: new THREE.Vector2(c.only, c.was) } });
            s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 pose; attribute vec4 tint; ${rigid ? '' : 'attribute float _cloth;'} varying vec4 vTint; varying float vUp; uniform float turn, neckZ, chin;
vec3 spin( vec3 p, float a ) { float c = cos( a ), s = sin( a ); return vec3( p.x * c + p.z * s, p.y, p.z * c - p.x * s ); }
vec3 lean( vec3 p, float a ) { float c = cos( a ), s = sin( a ); return vec3( p.x * c - p.y * s, p.x * s + p.y * c, p.z ); }`)
                .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float headK = ${rigid ? '1.0' : 'smoothstep( chin - 0.085, chin + 0.02, position.y )'}, backK = ${rigid ? '1.0' : 'smoothstep( 0.68, 1.0, position.y )'}, toYou = mix( pose.y, pose.x, turn ), roll = pose.z * turn * headK;
objectNormal = spin( lean( objectNormal, roll ), toYou * ( 0.68 * headK + 0.32 * backK ) );`)
                .replace('#include <begin_vertex>', `#include <begin_vertex>
vUp = position.y; vTint = vec4( tint.rgb, tint.a * ${rigid ? '0.0' : '_cloth'} ); vec3 pivot = vec3( 0.0, chin, neckZ );
transformed = spin( lean( transformed - pivot, roll ), toYou * 0.68 * headK ) + pivot; transformed = spin( transformed, toYou * 0.32 * backK );`);
            s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint; varying float vUp; uniform vec2 clothed;')
                .replace('#include <map_fragment>', `#include <map_fragment>
{ float lum = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ), k = vTint.a * ( 1.0 - smoothstep( clothed.x * 0.7, clothed.x, lum ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vTint.rgb * min( 2.2, lum / clothed.y ), k ); diffuseColor.rgb *= mix( 0.3, 1.0, smoothstep( 0.42, 1.0, vUp ) ); }`);
        }; mats.push(m); return m;
    };
    /* who sits where: never the same person beside himself */
    const all = seats.map((q, i) => { const c = chairAt(q), kind = NAMES[(q.i + (q.s > 0 ? 2 : 0) + Math.round(q.x) * 3 + 96) % 4], to = Math.atan2(you.x - c.x, you.z - c.z) - c.turn, a = Math.atan2(Math.sin(to), Math.cos(to)); return { ...c, kind, q, close: q.z > -2.6, pose: [Math.max(-2, Math.min(2, a)), (rnd() - 0.5) * 0.24, rnd() < 0.4 ? (rnd() - 0.5) * 0.5 : 0], tint: CLOTH[kind].tints[(i * 7 + (i >> 3)) % 4], size: 0.97 + rnd() * 0.06 }; });
    const o = new THREE.Object3D(), col = new THREE.Color(), many = (geo, mat, list) => {
        const g = geo.clone(), m = new THREE.InstancedMesh(g, mat, list.length), pose = new Float32Array(list.length * 3), tint = new Float32Array(list.length * 4);
        list.forEach((p, i) => { o.position.set(p.x, 0, p.z); o.rotation.set(0, p.turn, 0); o.scale.setScalar(p.size); o.updateMatrix(); m.setMatrixAt(i, o.matrix); pose.set(p.pose, i * 3); if (p.tint) { col.set(p.tint); tint.set([col.r, col.g, col.b, 1], i * 4); } });
        g.setAttribute('pose', new THREE.InstancedBufferAttribute(pose, 3)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 4)); m.frustumCulled = false; m.raycast = () => {}; group.add(m); return m;
    };
    for (const kind of NAMES) {
        const mine = all.filter((p) => p.kind === kind), here = mine.filter((p) => p.close), there = mine.filter((p) => !p.close), from = maps[kind], at = AT[kind], body = made(new THREE.MeshStandardMaterial({ map: from.map, normalMap: from.normalMap, roughnessMap: from.roughnessMap, roughness: 1, metalness: 0 }), kind, false); body.map.anisotropy = 4;
        near.push(many(geos[`${kind}_near`], body, here)); lite.push(many(geos[`${kind}_far`], body, here)); many(geos[`${kind}_far`], body, there);
        for (const c of clock) { const what = c.material.name, g = c.geometry.clone().scale(at.r, at.r, at.r).translate(at.x, at.y, at.z), glass = /glass/.test(what); many(g, made(new THREE.MeshStandardMaterial(/dial/.test(what) ? { map: face, roughness: 0.55 } : /brass/.test(what) ? { color: '#7d5a2c', roughness: 0.36, metalness: 0.85 } : glass ? { color: '#0a0c0e', roughness: 0.04, transparent: true, opacity: 0.14, depthWrite: false } : { color: '#0c0b0a', roughness: 0.4 }), kind, true), mine); }
    }
    group.visible = false;
    return { group, mats, /* the room's own light on them, from its picture: gone when the lamps go */ light(k) { for (const m of mats) m.envMapIntensity = m.userData.env * k; }, turn(k) { turn.value = k; }, show(v) { group.visible = v; turn.value = 0; const weak = Q.tier >= 2; for (const m of near) m.visible = !weak; for (const m of lite) m.visible = weak; } };
}

/* figures.js - the household of Floor 5 at the last dinner. They died long ago: here they are light, like Clara, and they
   have what the paper never had: a face with its eyes closed in a smile, and legs (scripts/assets/floor6-household.py). */
import * as THREE from 'three';
import { prop } from './art.js';
import { spirit } from './family.js';

/* in metres on the face: the middle, the eyes, the brows, the mouth, half the distance between the eyes */
const FACES = { 'paper-maid': [0, 1.3535, 1.3715, 1.2915, 0.034], 'paper-servant': [0.009, 1.3435, 1.363, 1.2865, 0.032] };
const face = ([mid, eye, brow, mouth, apart]) => { const f = (v) => v.toFixed(4); return `
    if (vP.y > ${f(mouth - 0.075)} && dot(diffuseColor.rgb, vec3(.3, .59, .11)) > .25 && diffuseColor.b > diffuseColor.r * .3) diffuseColor.rgb *= vec3(1.08, .78, .74); /* skin, not paper */
    if (vP.z > 0.02 && abs(vP.y - ${f((eye + mouth) / 2)}) < 0.07) { float fx = vP.x - ${f(mid)}, ex = (abs(fx) - ${f(apart)}) / 0.0145, bx = (abs(fx) - ${f(apart + 0.001)}) / 0.019, mx = fx / 0.015;
        float eye = (1. - smoothstep(0.0007, 0.0019, abs(vP.y - ${f(eye)} - 0.0052 * (1. - ex * ex)))) * step(abs(ex), 1.05);
        float brow = (1. - smoothstep(0.0006, 0.0022, abs(vP.y - ${f(brow)} - 0.0035 * (1. - bx * bx)))) * step(abs(bx), 1.) * 0.75;
        float lips = (1. - smoothstep(0.0012, 0.0034, abs(vP.y - ${f(mouth)} - 0.0038 * mx * mx))) * step(abs(mx), 1.);
        float rose = exp(-pow((abs(fx) - ${f(apart + 0.006)}) / 0.013, 2.) - pow((vP.y - ${f(eye - 0.03)}) / 0.010, 2.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .34, .26), rose * .4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07, .035, .02), max(eye, brow)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .09, .07), lips); }
    `; };
export function household(name) {
    const group = new THREE.Group(), o = prop(name); if (!o) return { group }; group.add(o);
    const s = spirit(group, '#fff2e2', { bright: 1.0, deep: 1.35, rich: 1.1, face: face(FACES[name]) }); for (const p of s.parts) p.visible = false; s.glow(1); return { group, glow: s.glow };
}

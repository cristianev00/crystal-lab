/* boy.js - Felix, the game's own model, lit by the lantern, with a smile that can go on too long. */
import * as THREE from 'three';
import { modelBody } from '../floor5/kit/felixModel.ts';
import { spirit } from './family.js';

/* The smile takes the place of his own lips: they become skin (the colours come from scripts/assets/floor6-felix.sh), and the new
   mouth begins exactly where the old one was, then goes on: wider, up at the corners, and open. In metres on his face */
const GRIN = `
if (uSmile > 0.0 && f4P.z > 0.03) {
    float k = uSmile, on = smoothstep(0.0, 0.12, k), dx = f4P.x - 0.0028;
    vec2 q = vec2(dx, f4P.y - 1.217) / 0.03;
    vec3 skin = vec3(.4338, .2594, .1993) + vec3(.0807, .0547, .0567) * q.y + vec3(.0656, .0317, .0388) * q.y * q.y + vec3(.0087, .0143, .0126) * q.x - vec3(.0119, .0079, .0047) * q.x * q.y - vec3(.0403, .0201, .0196) * q.x * q.x;
    float old = 1.0 - smoothstep(0.82, 1.12, length(vec2(dx / 0.0285, (f4P.y - 1.2165) / 0.0135)));
    diffuseColor.rgb = mix(diffuseColor.rgb, skin, old * on);
    float w = mix(0.0215, 0.0395, k), x = dx / w, in1 = sqrt(max(0.0, 1.0 - x * x)), side = step(abs(x), 1.0);
    float mid = 1.2178 - 0.0035 * k + (0.0005 + 0.0165 * k) * x * x, y = f4P.y - mid;     /* the line between the lips */
    float up = 0.0052 * k * k * in1, down = 0.0062 * k * k * in1;                          /* how far it is open */
    float lipU = (0.0042 - 0.0016 * k) * pow(in1, 0.8) * (1.0 - 0.22 * exp(-pow(dx / 0.0035, 2.0))), lipD = (0.0054 - 0.0020 * k) * in1;
    float lips = smoothstep(-down - lipD - 0.0009, -down - lipD + 0.0009, y) * (1.0 - smoothstep(up + lipU - 0.0009, up + lipU + 0.0009, y)) * side;
    vec3 rose = mix(vec3(.50, .155, .135), vec3(.34, .085, .08), smoothstep(0.0, 1.0, k)) * (0.8 + 0.2 * smoothstep(0.0, 0.004, abs(y)));
    diffuseColor.rgb = mix(diffuseColor.rgb, rose, lips * on * 0.92);
    /* inside: dark, then two rows of teeth, too many of them */
    float gap = smoothstep(-down - 0.0006, -down + 0.0003, y) * (1.0 - smoothstep(up - 0.0003, up + 0.0006, y)) * side;
    float bite = -down * 0.42, top = step(bite, y), n = sign(dx) * abs(dx) * (1.0 + 11.0 * abs(dx)) / mix(0.0034, 0.0051, top), t = abs(fract(n) - 0.5) * 2.0, id = floor(n) + 40.0 * top;
    float tall = mix(bite + down, up - bite, top), row = clamp(mix(y + down, up - y, top) / max(tall, 0.0001), 0.0, 1.0);      /* 0 at the gum, 1 at the edge that bites */
    float edge = 0.00035 + 0.0005 * pow(t, 6.0) + 0.0003 * (0.5 + 0.5 * sin(id * 7.3));                                      /* round corners, not all the same length */
    float tooth = (1.0 - 0.62 * smoothstep(0.84, 1.0, t)) * smoothstep(edge, edge + 0.0004, abs(y - bite)) * smoothstep(0.0, 0.12, row) * (1.0 - 0.75 * pow(abs(x), 2.5));
    vec3 ivory = mix(vec3(.50, .36, .22), vec3(.66, .59, .46), smoothstep(0.0, 0.55, row)) * (0.9 + 0.1 * sin(id * 5.1)) * (1.0 - 0.18 * t * t) * mix(0.72, 1.0, top);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.018, .006, .006), ivory, tooth * smoothstep(0.3, 0.7, k)), gap * on);
    /* the dark corners, and the cheeks pushed up round them */
    float corner = exp(-pow((abs(dx) - w) / 0.0022, 2.0) - pow((f4P.y - mid) / 0.0026, 2.0)), fold = exp(-pow((length(vec2(abs(dx) - w * 0.62, (f4P.y - 1.2290) * 0.9)) - 0.0185) / 0.0016, 2.0)) * step(w * 0.75, abs(dx)) * smoothstep(1.2150, 1.2260, f4P.y) * (1.0 - smoothstep(1.2380, 1.2460, f4P.y));
    diffuseColor.rgb *= 1.0 - on * (0.5 * corner + 0.3 * fold * k);
}`;

export function boy() {
    const group = new THREE.Group();
    const body = modelBody(1.4);
    const smile = { value: 0 };
    let mat = null;
    if (body) {
        group.add(body.root);
        body.opacity(1);
        body.root.traverse((o) => { if (o.material?.userData?.f4) mat = o.material; });
        const before = mat.onBeforeCompile;
        mat.onBeforeCompile = (s, r) => {
            before(s, r);
            s.uniforms.uSmile = smile;
            s.fragmentShader = `uniform float uSmile;\n${s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n${GRIN}`)}`;
        };
        mat.customProgramCacheKey = () => 'f6-boy';
    }
    const pose = { phase: 0, amp: 0, raise: 0, carry: 0, stare: 0, gaze: null, gazeRate: 2 };
    const warm = new THREE.Color(1.0, 0.62, 0.3);
    const cold = new THREE.Color(0.3, 0.45, 0.62);
    let t = Math.random() * 9;
    const last = new THREE.Vector3();
    let light = null;
    return {
        group, pose, smile,
        /* 0 a living boy, 1 the same boy made of light */
        ghost(k) { if (!body || (!k && !light)) return; light ??= spirit(body.root, '#fff0de', { bright: 1.0, deep: 1.1, rich: 1.05 }); light.glow(Math.min(1, k * 1.25)); body.opacity(1 - k); for (const p of light.parts) { p.visible = k < 0.996; p.castShadow = k < 0.4; } },
        /* light 0..1 from the lantern, cool 0..1 from the shard or the snow */
        light(k, cool = 0.15) {
            if (!mat) return;
            const f = mat.userData.f4;
            f.f4KeyColor.value.copy(warm).multiplyScalar(k * 1.25).add(cold.clone().multiplyScalar(cool * 0.5));
            f.f4Ambient.value.copy(warm).multiplyScalar(k * 0.12).add(cold.clone().multiplyScalar(cool * 0.14));
            f.f4Rim.value.copy(cold).multiplyScalar(cool * 0.8);
            f.f4Desat.value = 0.3;
            f.f4Key.value.set(0.5, 0.35, 0.8).normalize();
            f.f4Feet.value = 0.9;
        },
        frame(dt, eye) {
            t += dt;
            const moved = Math.hypot(group.position.x - last.x, group.position.z - last.z);
            last.copy(group.position);
            if (moved > 0.0005 && moved < 1) { pose.phase += (moved / 0.62) * Math.PI; pose.amp = Math.min(1, pose.amp + dt * 6); }
            else pose.amp = Math.max(0, pose.amp - dt * 5);
            pose.gaze = eye;
            if (group.visible) body?.pose(pose, dt, t);
        },
    };
}

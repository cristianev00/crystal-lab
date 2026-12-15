/* boy.js - Felix, the game's own model, lit by the lantern, with a smile that can go on too long. */
import * as THREE from 'three';
import { modelBody } from '../floor5/kit/felixModel.ts';
import { spirit } from './family.js';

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
            s.fragmentShader = `uniform float uSmile;\n${s.fragmentShader.replace('#include <opaque_fragment>', `
            if (uSmile > 0.0 && f4P.z > 0.03) {
                float w = 0.015 + 0.0235 * uSmile;                          /* half the width of the mouth */
                float x = f4P.x / w;
                float y = f4P.y - (1.2095 + 0.0165 * uSmile * x * x);        /* the corners go up */
                float open = (0.0009 + 0.0052 * uSmile * uSmile) * sqrt(max(0.0, 1.0 - x * x));
                float m = (1.0 - smoothstep(open * 0.7, open + 0.0015, abs(y))) * step(abs(x), 1.0);
                float teeth = smoothstep(0.25, 0.5, abs(fract(f4P.x * 260.0) - 0.5) * 2.0 + 0.25) * step(abs(y), open * 0.62);
                vec3 mouth = mix(vec3(0.012, 0.006, 0.006), vec3(0.42, 0.37, 0.3) * (f4Ambient + f4KeyColor * 0.4), teeth * smoothstep(0.55, 0.95, uSmile));
                outgoingLight = mix(outgoingLight, mouth, m * smoothstep(0.0, 0.2, uSmile));
            }
            #include <opaque_fragment>`)}`;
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

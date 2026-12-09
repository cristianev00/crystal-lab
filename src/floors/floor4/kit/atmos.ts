/* atmos.ts  -  the air of a Floor 4 room: what makes the light visible.

   - beams: under every tube that is on, a faint cone of light down to the floor (additive, soft at its edges and its
            foot, brighter where you look along it), following the tube's level, so a flickering tube's beam flickers
   - motes: dust hanging in the air, drifting slowly (all on the GPU: the vertex shader moves them, nothing per frame on
            the CPU); a mote is nearly invisible in the dark and lights up when it drifts through a beam
   - mist:  on the platform (rooms 5 and 6), low layers of mist sliding slowly along the floor and out of the tunnel

   The low tier (Stage.lowQuality: the weak lab PCs) keeps the motes (fewer, smaller) and drops the beams and the mist,
   which cost fill rate. atmos(...).frame() follows the tubes' levels; .hide() / .show() for the finale's own lights. */
import * as THREE from 'three';
import type { BakedLamp } from '../../../engine/assets/bakedRoom.ts';
import type { Stage } from '../../../engine/render/stage.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface AtmosOptions {
    lamps: BakedLamp[];
    /* each lamp's level now (lights.ts level) */
    level(lamp: BakedLamp): number;
    /* the box of air the motes fill: [x0, x1], [y0, y1], [z0, z1] */
    box: { x: [number, number]; y: [number, number]; z: [number, number] };
    /* the floor's height */
    floor?: number;
    /* the mist layers of the platform: their extent [x0, x1], [z0, z1] */
    mist?: { x: [number, number]; z: [number, number]; drift?: [number, number] };
    /* the colour of the light (cold fluorescent) */
    tint?: string;
    /* how strong the beams are */
    beams?: number;
}

export interface Atmos {
    group: Three;
    frame(dt: number): void;
    /* the motes and beams react to a light: brighter by k for a moment (a train's lamp) */
    readonly motes: Three;
    setLow(low: boolean): void;
}

const MAX_LAMPS = 10;

function beamMaterial(tint: Three, strength: number): Three {
    return new THREE.ShaderMaterial({
        uniforms: { uLevel: { value: 1 }, uColor: { value: tint }, uStrength: { value: strength } },
        vertexShader: `varying float vH; varying vec3 vN; varying vec3 vV;
            void main(){
                vH = uv.y;
                vec4 w = modelMatrix * vec4(position, 1.0);
                vN = normalize(mat3(modelMatrix) * normal);
                vV = normalize(cameraPosition - w.xyz);
                gl_Position = projectionMatrix * viewMatrix * w;
            }`,
        fragmentShader: `uniform float uLevel, uStrength; uniform vec3 uColor; varying float vH; varying vec3 vN; varying vec3 vV;
            void main(){
                float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.4);   /* soft at its sides */
                float fall = smoothstep(0.0, 0.55, vH) * (0.35 + 0.65 * vH);       /* fades out before the floor */
                float a = edge * fall * uLevel * uStrength;
                gl_FragColor = vec4(uColor * a, 1.0);
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
    });
}

function moteMaterial(tint: Three): Three {
    const lamps = Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4(0, -100, 0, 0));
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uLamps: { value: lamps },
            uColor: { value: tint },
            uSize: { value: 26 },
            uBoost: { value: 0 },
            uBase: { value: 0.06 },
        },
        vertexShader: `uniform float uTime, uSize, uBase; uniform vec4 uLamps[${MAX_LAMPS}];
            attribute float aSeed; attribute vec3 aSpan; varying float vGlow;
            void main(){
                float s = aSeed;
                vec3 p = position;
                /* drift: a slow sway and a slow fall that wraps round the box (aSpan: its height and its floor) */
                p.x += sin(uTime * 0.21 + s * 6.3) * 0.18 + sin(uTime * 0.05 + s) * 0.3;
                p.z += cos(uTime * 0.17 + s * 4.1) * 0.18;
                p.y = aSpan.y + mod(p.y - aSpan.y - uTime * (0.025 + fract(s * 7.13) * 0.03), aSpan.x);
                float g = uBase;
                for (int i = 0; i < ${MAX_LAMPS}; i++) {
                    vec4 L = uLamps[i];
                    float below = clamp((L.y - p.y) / 3.6, 0.0, 1.0);
                    float r = length(p.xz - L.xz);
                    float rad = 0.35 + below * 1.1;
                    g += L.w * smoothstep(rad, rad * 0.25, r) * (0.4 + 0.6 * below);
                }
                vGlow = min(g, 1.4) * (0.55 + 0.45 * sin(uTime * (1.3 + s) + s * 20.0));   /* each one twinkles as it turns */
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                /* the ones right at the lens would be big soft blobs: fade them out and keep every mote small */
                vGlow *= smoothstep(0.7, 1.8, -mv.z);
                gl_PointSize = min(uSize * (0.5 + fract(s * 3.7)) / max(0.5, -mv.z), 8.0);
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `uniform vec3 uColor; uniform float uBoost; varying float vGlow;
            void main(){
                vec2 c = gl_PointCoord - 0.5;
                float d = dot(c, c);
                if (d > 0.25) discard;
                float a = (1.0 - d * 4.0) * (vGlow + uBoost) * 0.55;
                gl_FragColor = vec4(uColor * a, 1.0);
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
    });
}

/* a soft cloudy texture for the mist (value noise, a few octaves, tiled) */
function mistTexture(): Three {
    const N = 128;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const img = g.createImageData(N, N);
    const grid = (n: number) => {
        const v = Array.from({ length: n * n }, () => Math.random());
        return (x: number, y: number) => {
            const xi = Math.floor(x) % n;
            const yi = Math.floor(y) % n;
            const xf = x - Math.floor(x);
            const yf = y - Math.floor(y);
            const at = (i: number, j: number) => v[((j + n) % n) * n + ((i + n) % n)] as number;
            const sx = xf * xf * (3 - 2 * xf);
            const sy = yf * yf * (3 - 2 * yf);
            const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx;
            const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
            return a + (b - a) * sy;
        };
    };
    const octaves = [4, 8, 16].map((n) => ({ n, f: grid(n) }));
    for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
            let v = 0;
            let w = 0;
            octaves.forEach(({ n, f }, k) => {
                const amp = 0.5 ** k;
                v += f((x / N) * n, (y / N) * n) * amp;
                w += amp;
            });
            v = Math.max(0, Math.min(1, ((v / w - 0.35) / 0.5) ** 1.6));
            const i = (y * N + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
            img.data[i + 3] = Math.round(v * 255);
        }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
}

export function atmos(stage: Stage, o: AtmosOptions): Atmos {
    const group = new THREE.Group();
    group.name = 'f4_atmos';
    const tint = new THREE.Color(o.tint ?? '#d9e6ef');
    const floor = o.floor ?? 0;

    /* the beams: one cone per lit tube */
    const beams: { lamp: BakedLamp; mesh: Three }[] = [];
    for (const lamp of o.lamps) {
        if (!lamp.on) continue;
        const p = lamp.marker.position;
        const h = Math.max(0.5, p.y - floor - 0.05);
        const geo = new THREE.CylinderGeometry(0.32, 1.25, h, 18, 1, true);
        /* uv.y: 1 at the tube, 0 at the floor */
        geo.translate(0, -h / 2, 0);
        const mesh = new THREE.Mesh(geo, beamMaterial(tint.clone(), (o.beams ?? 1) * 0.085));
        mesh.position.set(p.x, p.y - 0.04, p.z);
        mesh.scale.set(1, 1, 0.55);
        mesh.renderOrder = 8;
        mesh.frustumCulled = true;
        group.add(mesh);
        beams.push({ lamp, mesh });
    }

    /* the motes */
    const low0 = !!stage.lowQuality;
    const count = 700;
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const span = new Float32Array(count * 3);
    const { box } = o;
    for (let i = 0; i < count; i++) {
        pos[i * 3] = box.x[0] + Math.random() * (box.x[1] - box.x[0]);
        pos[i * 3 + 1] = box.y[0] + Math.random() * (box.y[1] - box.y[0]);
        pos[i * 3 + 2] = box.z[0] + Math.random() * (box.z[1] - box.z[0]);
        seed[i] = Math.random();
        span[i * 3] = box.y[1] - box.y[0];
        span[i * 3 + 1] = box.y[0];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aSpan', new THREE.BufferAttribute(span, 3));
    const mm = moteMaterial(tint.clone().multiplyScalar(0.9));
    const motes = new THREE.Points(geo, mm);
    motes.frustumCulled = false;
    motes.renderOrder = 9;
    group.add(motes);
    const lampSlots = o.lamps.filter((l) => l.on).slice(0, MAX_LAMPS);
    lampSlots.forEach((l, i) => {
        const p = l.marker.position;
        (mm.uniforms.uLamps.value[i] as Three).set(p.x, p.y, p.z, 1);
    });

    /* the mist of the platform */
    const mists: { mesh: Three; speed: [number, number] }[] = [];
    if (o.mist) {
        const tex = mistTexture();
        const { x, z } = o.mist;
        const w = x[1] - x[0];
        const d = z[1] - z[0];
        const drift = o.mist.drift ?? [0.012, 0.004];
        for (let k = 0; k < 3; k++) {
            const t = tex.clone();
            t.needsUpdate = true;
            t.repeat.set(w / (6 + k * 3), d / (6 + k * 3));
            const mat = new THREE.MeshBasicMaterial({
                map: t,
                color: new THREE.Color('#9fb0b8').multiplyScalar(0.55 - k * 0.1),
                transparent: true,
                opacity: 0.32 - k * 0.07,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                fog: true,
            });
            const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.set((x[0] + x[1]) / 2, floor + 0.12 + k * 0.22, (z[0] + z[1]) / 2);
            mesh.renderOrder = 7;
            group.add(mesh);
            mists.push({ mesh, speed: [drift[0] * (1 + k * 0.6) * (k % 2 ? -1 : 1), drift[1] * (1 + k)] });
        }
    }

    let low = low0;
    const setLow = (v: boolean) => {
        low = v;
        for (const b of beams) b.mesh.visible = !v;
        for (const m of mists) m.mesh.visible = !v;
        geo.setDrawRange(0, v ? 260 : count);
        mm.uniforms.uSize.value = v ? 20 : 26;
    };
    setLow(low0);

    let t = 0;
    return {
        group,
        motes,
        setLow,
        frame(dt) {
            t += dt;
            if (!!stage.lowQuality !== low) setLow(!!stage.lowQuality);
            mm.uniforms.uTime.value = t;
            /* the faint motes everywhere follow the room's light: in the dark only the lamps' own show */
            let sum = 0;
            lampSlots.forEach((l, i) => {
                const k = Math.min(1.2, o.level(l));
                sum += k;
                (mm.uniforms.uLamps.value[i] as Three).w = k;
            });
            mm.uniforms.uBase.value = 0.06 * Math.min(1, sum / Math.max(1, lampSlots.length));
            if (!low) {
                for (const b of beams) {
                    const k = Math.min(1.25, o.level(b.lamp));
                    b.mesh.material.uniforms.uLevel.value = k;
                    b.mesh.visible = k > 0.02;
                }
                for (const m of mists) {
                    m.mesh.material.map.offset.x += m.speed[0] * dt;
                    m.mesh.material.map.offset.y += m.speed[1] * dt;
                }
            }
        },
    };
}

/* drizzle: fine rain falling through the light of a few lamps out in the open (room 5's yard, kit/yard.ts), the same
   kind of GPU-only points as the motes (the vertex shader moves them; nothing per frame on the CPU but the clock).
   Each drop is a thin streak, bright only in its lamp's cone. Hidden on the low tier. */
export interface Drizzle {
    points: Three;
    frame(dt: number): void;
}

export function drizzle(
    stage: Stage,
    pools: readonly [number, number, number, number][],
    o: { perPool?: number; tint?: string } = {},
): Drizzle {
    const per = o.perPool ?? 260;
    const count = per * pools.length;
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const lamp = new Float32Array(count * 4);
    pools.forEach(([x, y, z, r], p) => {
        for (let k = 0; k < per; k++) {
            const i = p * per + k;
            const a = Math.random() * Math.PI * 2;
            const d = r * Math.sqrt(Math.random());
            pos.set([x + Math.cos(a) * d, y, z + Math.sin(a) * d], i * 3);
            seed[i] = Math.random();
            lamp.set([x, y, z, r], i * 4);
        }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aLamp', new THREE.BufferAttribute(lamp, 4));
    const m = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color(o.tint ?? '#ffb070') },
            uScale: { value: 400 },
        },
        vertexShader: `uniform float uTime, uScale; attribute float aSeed; attribute vec4 aLamp; varying float vA;
            void main(){
                vec3 p = position;
                float fall = aLamp.y + 1.3;                     /* from the lamp to the ground */
                float y = mod(aSeed * fall - uTime * (5.5 + aSeed * 1.5), fall);
                p.y = aLamp.y - y;
                p.x += sin(uTime * 0.7 + aSeed * 30.0) * 0.08;
                /* bright in the lamp's cone, fading with the distance from its axis and below */
                float r = length(p.xz - aLamp.xz);
                float cone = aLamp.w * (0.25 + 0.75 * y / fall);
                vA = smoothstep(cone, cone * 0.2, r) * (0.35 + 0.65 * (1.0 - y / fall));
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                gl_PointSize = clamp(0.3 * uScale / max(1.0, -mv.z), 2.0, 22.0);
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `uniform vec3 uColor; varying float vA;
            void main(){
                vec2 c = gl_PointCoord - 0.5;
                float a = smoothstep(0.09, 0.0, abs(c.x)) * smoothstep(0.5, 0.1, abs(c.y)) * vA * 0.5;
                if (a < 0.004) discard;
                gl_FragColor = vec4(uColor * a, 1.0);
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
    });
    const points = new THREE.Points(geo, m);
    points.name = 'f4_drizzle';
    points.frustumCulled = false;
    points.renderOrder = 9;
    let t = 0;
    return {
        points,
        frame(dt) {
            t += dt;
            const low = !!stage.lowQuality;
            points.visible = !low;
            if (low) return;
            m.uniforms.uTime.value = t;
            const cam = stage.camera;
            const hpx = stage.renderer?.domElement?.height ?? 540;
            if (cam) m.uniforms.uScale.value = hpx / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
        },
    };
}

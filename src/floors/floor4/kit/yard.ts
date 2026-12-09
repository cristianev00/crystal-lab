/* yard.ts  -  room 5's view across the tracks (Floor 4 only): what the game adds to the baked station yard
   (blender/floor4/yard.py: tracks, the island platform, masts and wires, lamps, signals, the boundary wall and four
   1990s blocks, all in room5.glb with their own lightmap) and the city beyond it.

   yardDress(room)  at dress time (kit/dress.ts), before the room's field adopts its materials:
     - the yard's materials (extras yard: 1) take the room's fog at half its depth (the yard is out in the open air, the
       fog of the covered platform would swallow it at 30 m) and leave room.baked: the platform's tubes faltering and
       a power cut do not dim the yard's own lamps; a fright's creeping dark (kit/field.ts) still takes the yard too
     - the city at night (art/zhengzhou-night) on an arc round the rest camera, 50 m out, behind the blocks: never cut
       by the camera's far plane (60 m) however you turn; darker and sharper than the picture (its sky near-black
       blue, only the lights left bright; an unsharp mask at screen resolution in its shader)
     - the Erqi tower in front of the picture's own, seen in the gap between the first two blocks
     - two thin layers of haze (arcs, faintly lit from below by the yard's sodium) between the yard and the blocks and
       between the blocks and the city; soft halos round the lamp heads and the signal lenses (one draw call)
   yardLife(st)  the small life of the yard, from the room's frames:
     - a red aircraft light on the tower's top, blinking slowly
     - two windows of the blocks that go on and off now and then
     - drizzle falling through the lamps' light (kit/atmos.ts drizzle())
     - now and then a lorry's headlamps beyond the wall, passing along the road behind it
   Calm (#calm or the 惊吓 switch off) and the low tier: the beacon burns steady, the windows stay as they are, no lorry;
   the low tier also drops the drizzle and the haze. Nothing here touches the frights, the arrival or a code run. */
import * as THREE from 'three';
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { type Drizzle, drizzle } from './atmos.ts';
import { tower } from './models.ts';
import { sunk } from './props.ts';
import { scaresOn } from './scares.ts';
import type { Station } from './station.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

/* the rest camera of room 5 (blender/floor4/room5.py): everything far out is placed round it */
const EYE = new THREE.Vector3(-1.3, 1.6, 0.9);
/* headings are measured from -z towards +x (the rest view looks along about 7°, turning right goes up to about 80°) */
const dirOf = (deg: number) => {
    const h = THREE.MathUtils.degToRad(deg);
    return new THREE.Vector3(Math.sin(h), 0, -Math.cos(h));
};
const FOG_DEPTH = 0.5;

/* the picture of the city: its full width over HEADINGS degrees, the tower (u 0.51) at TOWER_HEADING */
const CITY = { radius: 56, headings: [19, 115] as const, crop: [0, 0.22, 1, 0.7] as const, bottom: 2.0 };
const TOWER_HEADING = 68;

export interface YardDressed {
    halos: Three | null;
    hazes: Three[];
    tower: Three | null;
    beacon: Three | null;
}

const dressed = new WeakMap<BakedRoom, YardDressed>();

/* the yard's baked and even materials: the open-air fog, and out of the room's dimming */
function openAir(room: BakedRoom): number {
    const seen = new Set<Three>();
    room.group.traverse((o: Three) => {
        if (!o.isMesh) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            if (!m?.userData?.yard || seen.has(m)) continue;
            seen.add(m);
            /* the lit windows and lamp lenses a little over white: they catch the stage's glow */
            if (m.name === 'yard_glow') m.color.multiplyScalar(1.4);
            const before = m.onBeforeCompile;
            m.onBeforeCompile = (shader: Three, renderer: Three) => {
                before?.call(m, shader, renderer);
                shader.vertexShader = shader.vertexShader.replace(
                    '#include <fog_vertex>',
                    `#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth *= ${FOG_DEPTH.toFixed(2)};\n#endif`,
                );
            };
            const key = m.customProgramCacheKey?.bind(m);
            m.customProgramCacheKey = () => `${key ? key() : ''}|f4-yard`;
            m.needsUpdate = true;
        }
    });
    for (let i = room.baked.length - 1; i >= 0; i--) if (seen.has(room.baked[i])) room.baked.splice(i, 1);
    return seen.size;
}

/* the city: the picture on an arc round the eye, darkened and sharpened in its shader */
function city(room: BakedRoom): Three | null {
    const s = sunk('zhengzhou-night', { crop: [...CITY.crop], dark: 1, fade: [0.06, 0.06, 0.18, 0.12], width: 3072 });
    if (!s) return null;
    s.map.generateMipmaps = true;
    s.map.minFilter = THREE.LinearMipmapLinearFilter;
    s.map.magFilter = THREE.LinearFilter;
    s.map.anisotropy = 8;
    const [h0, h1] = CITY.headings;
    const span = THREE.MathUtils.degToRad(h1 - h0);
    const height = (CITY.radius * span) / s.aspect;
    /* three's cylinder: theta 0 at +z, growing towards +x; heading h is theta = π - h. The arc is seen from inside, so
       its u runs the other way round: flip it so the picture reads left to right as you turn right */
    const geo = new THREE.CylinderGeometry(
        CITY.radius,
        CITY.radius,
        height,
        64,
        1,
        true,
        Math.PI - THREE.MathUtils.degToRad(h1),
        span,
    );
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    const m = new THREE.MeshBasicMaterial({ map: s.map, side: THREE.BackSide, fog: false, depthWrite: false });
    m.userData = { f4Prop: true };
    m.onBeforeCompile = (shader: Three) => {
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#ifdef USE_MAP
            vec2 f4d = fwidth( vMapUv ) * 1.2;
            vec3 f4c = texture2D( map, vMapUv ).rgb;
            vec3 f4n = texture2D( map, vMapUv + vec2( f4d.x, 0.0 ) ).rgb + texture2D( map, vMapUv - vec2( f4d.x, 0.0 ) ).rgb
                     + texture2D( map, vMapUv + vec2( 0.0, f4d.y ) ).rgb + texture2D( map, vMapUv - vec2( 0.0, f4d.y ) ).rgb;
            f4c = max( f4c + 0.9 * ( f4c - f4n * 0.25 ), 0.0 );          /* unsharp mask at the screen's own pixel */
            float f4l = dot( f4c, vec3( 0.2126, 0.7152, 0.0722 ) );
            /* the sky and the dark streets sink towards black; the windows and street lamps stay */
            f4c *= mix( 0.16, 1.0, smoothstep( 0.05, 0.42, f4l ) );
            f4c *= vec3( 0.86, 0.9, 1.0 ) * 0.8;
            diffuseColor.rgb *= f4c;
            #endif`,
        );
    };
    m.customProgramCacheKey = () => 'f4-yard-city';
    const mesh = new THREE.Mesh(geo, m);
    mesh.name = 'art_zhengzhou-night';
    mesh.position.set(EYE.x, CITY.bottom + height / 2, EYE.z);
    mesh.renderOrder = -10;
    room.group.add(mesh);
    return mesh;
}

/* a thin layer of haze on an arc round the eye: brightest near the ground (the sodium in the drizzle), gone by
   `top`; additive, so it only ever lifts the dark a little */
function haze(room: BakedRoom, radius: number, top: number, strength: number, tint: [number, number, number]): Three {
    const geo = new THREE.CylinderGeometry(
        radius,
        radius,
        top + 1.3,
        48,
        1,
        true,
        Math.PI - THREE.MathUtils.degToRad(118),
        THREE.MathUtils.degToRad(100),
    );
    const m = new THREE.ShaderMaterial({
        uniforms: { uStrength: { value: strength }, uTint: { value: new THREE.Color(...tint) }, uTime: { value: 0 } },
        vertexShader: `varying vec2 vUv; varying vec3 vW;
            void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `uniform float uStrength, uTime; uniform vec3 uTint; varying vec2 vUv; varying vec3 vW;
            float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
            float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
            void main(){
                float v = clamp(vUv.y, 0.0, 1.0);
                float a = pow(1.0 - v, 2.2) * smoothstep(0.0, 0.08, v);
                a *= 0.65 + 0.35 * n(vec2(vUv.x * 40.0 + uTime * 0.05, v * 3.0));
                a *= smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
                gl_FragColor = vec4(uTint * a * uStrength, 1.0);
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        fog: false,
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.name = 'f4_yard_haze';
    mesh.position.set(EYE.x, -1.25 + (top + 1.3) / 2, EYE.z);
    mesh.renderOrder = 6;
    room.group.add(mesh);
    return mesh;
}

/* soft halos (one Points): the lamp heads and signal lenses from the yard's yard_halo_<k> empties, then the beacon and
   the lorry's two lamps (their levels set every frame) */
function halos(room: BakedRoom, extra: number): Three | null {
    const spots: { p: Three; c: number[]; s: number }[] = [];
    room.group.updateMatrixWorld(true);
    room.group.traverse((o: Three) => {
        const n = (typeof o.userData?.name === 'string' && o.userData.name) || o.name;
        if (!/^yard_halo_\d+$/.test(n)) return;
        const p = new THREE.Vector3();
        o.getWorldPosition(p);
        spots.push({ p, c: (o.userData.color as number[]) ?? [1, 0.6, 0.3], s: Number(o.userData.size) || 1 });
    });
    if (!spots.length) return null;
    const count = spots.length + extra;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const level = new Float32Array(count).fill(1);
    spots.forEach((h, i) => {
        pos.set([h.p.x, h.p.y, h.p.z], i * 3);
        col.set(h.c, i * 3);
        size[i] = h.s;
    });
    for (let i = spots.length; i < count; i++) level[i] = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aLevel', new THREE.BufferAttribute(level, 1));
    const m = new THREE.ShaderMaterial({
        uniforms: { uScale: { value: 400 }, uLevel: { value: 1 } },
        vertexShader: `uniform float uScale; attribute vec3 aColor; attribute float aSize, aLevel; varying vec3 vC;
            void main(){
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vC = aColor * aLevel;
                gl_PointSize = aLevel > 0.001 ? clamp(aSize * uScale / max(1.0, -mv.z), 2.0, 96.0) : 0.0;
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `uniform float uLevel; varying vec3 vC;
            void main(){
                vec2 c = gl_PointCoord - 0.5;
                float d = dot(c, c) * 4.0;
                if (d > 1.0) discard;
                float a = exp(-d * 5.0) * 0.55 + exp(-d * 40.0) * 0.9;
                gl_FragColor = vec4(vC * a * uLevel, 1.0);
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
    });
    const pts = new THREE.Points(geo, m);
    pts.name = 'f4_yard_halos';
    pts.frustumCulled = false;
    pts.renderOrder = 9;
    pts.userData.fixed = spots.length;
    room.group.add(pts);
    return pts;
}

/* room 5 at dress time (kit/dress.ts); does nothing in a room without the yard */
export function yardDress(room: BakedRoom): YardDressed | null {
    if (!openAir(room)) return null;
    city(room);
    const hazes = [haze(room, 33, 9, 0.11, [0.5, 0.42, 0.34]), haze(room, 46, 16, 0.08, [0.3, 0.33, 0.42])];
    /* the Erqi tower: in front of the picture's own (its base about 2.9 m up, its top 14.1 m, 53 m out from the eye) */
    const at = EYE.clone().addScaledVector(dirOf(TOWER_HEADING), 53);
    const t = tower(room, {
        at: [at.x, 2.85, at.z],
        height: 11.8,
        yaw: Math.atan2(EYE.x - at.x, EYE.z - at.z),
    });
    let beacon: Three | null = null;
    if (t) {
        /* a little dimmer than kit/models.ts paints it: here it stands behind the haze, past the blocks */
        t.material.color.multiplyScalar(0.72);
        t.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(t);
        beacon = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + 0.15, (b.min.z + b.max.z) / 2);
    }
    const out: YardDressed = { halos: halos(room, 3), hazes, tower: t, beacon };
    dressed.set(room, out);
    return out;
}

/* ------------------------------------------------------------------ the life of the yard */

export function yardLife(st: Station): void {
    const { room, stage } = st;
    const d = dressed.get(room);
    if (!d) return;
    const pts = d.halos;
    const fixed: number = pts?.userData.fixed ?? 0;
    const pos = pts?.geometry.attributes.position;
    const col = pts?.geometry.attributes.aColor;
    const size = pts?.geometry.attributes.aSize;
    const level = pts?.geometry.attributes.aLevel;
    const BEACON = fixed;
    const LORRY = fixed + 1;
    if (pts && d.beacon) {
        pos.setXYZ(BEACON, d.beacon.x, d.beacon.y, d.beacon.z);
        col.setXYZ(BEACON, 1, 0.08, 0.04);
        size.setX(BEACON, 1.6);
    }
    if (pts)
        for (const i of [LORRY, LORRY + 1]) {
            col.setXYZ(i, 1, 0.9, 0.72);
            size.setX(i, 1.3);
        }
    const baseLevels = pts ? Array.from({ length: fixed }, (_, i) => level.getX(i)) : [];

    /* the blinking windows: their own nodes; on or off now and then */
    const blink = [0, 1].map((k) => room.node(`yard_win_blink${k}`) as Three).filter(Boolean);
    const next = blink.map(() => 8 + Math.random() * 25);

    /* drizzle in the light of the lamp heads (the big halos) */
    const pools: [number, number, number, number][] = [];
    for (let i = 0; i < fixed; i++) if (size.getX(i) > 2) pools.push([pos.getX(i), pos.getY(i), pos.getZ(i), 3.2]);
    const rain: Drizzle | null = pools.length ? drizzle(stage, pools, { tint: '#ffb070' }) : null;
    if (rain) room.group.add(rain.points);

    const lorry = { t: -1, wait: 14 + Math.random() * 20 };
    const view = new THREE.Vector3();
    let t = 0;
    st.frames.push((dt) => {
        t += dt;
        const low = !!stage.lowQuality;
        const lively = !low && scaresOn();
        rain?.frame(dt);
        for (const h of d.hazes) {
            h.visible = !low;
            h.material.uniforms.uTime.value = t;
        }
        if (!pts) return;
        /* halo size in pixels per metre at 1 m: the canvas's height over the view's height */
        const cam = stage.camera;
        const hpx = stage.renderer?.domElement?.height ?? 540;
        pts.material.uniforms.uScale.value = hpx / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
        /* a fright's creeping dark takes the halos with the lamps (kit/field.ts) */
        const sh = st.field.state();
        for (let i = 0; i < fixed; i++) {
            const along = pos.getX(i) * sh.dir[0] + pos.getZ(i) * sh.dir[1];
            const k = sh.k * THREE.MathUtils.smoothstep(along, sh.front - sh.soft, sh.front + sh.soft);
            level.setX(i, (baseLevels[i] as number) * (1 - k));
        }
        /* the beacon: a slow red blink (steady when calm or on the low tier) */
        if (d.beacon) level.setX(BEACON, lively ? (t % 2.4 < 0.9 ? 1 : 0.05) : 0.8);
        /* the lorry behind the wall: now and then, along the road, its lamps brightest when they face you */
        if (lively) {
            if (lorry.t < 0) {
                lorry.wait -= dt;
                if (lorry.wait <= 0) lorry.t = 0;
            } else {
                lorry.t += dt / 11;
                if (lorry.t >= 1) {
                    lorry.t = -1;
                    lorry.wait = 25 + Math.random() * 35;
                }
            }
        } else lorry.t = -1;
        const on = lorry.t >= 0;
        if (on) {
            const z = -34 + lorry.t * 40;
            view.set(EYE.x - 29, 0, EYE.z - z).normalize();
            const face = Math.max(0, view.z) ** 1.5;
            const fade =
                THREE.MathUtils.smoothstep(lorry.t, 0, 0.08) * (1 - THREE.MathUtils.smoothstep(lorry.t, 0.9, 1));
            for (const [k, dx] of [
                [0, -0.75],
                [1, 0.75],
            ] as const) {
                pos.setXYZ(LORRY + k, 29.2 + dx, 1.2, z);
                level.setX(LORRY + k, (0.25 + 0.75 * face) * fade);
            }
        } else {
            level.setX(LORRY, 0);
            level.setX(LORRY + 1, 0);
        }
        pos.needsUpdate = true;
        level.needsUpdate = true;
        col.needsUpdate = true;
        size.needsUpdate = true;
        /* the windows */
        if (lively)
            blink.forEach((w, i) => {
                next[i] = (next[i] as number) - dt;
                if ((next[i] as number) <= 0) {
                    w.visible = !w.visible;
                    next[i] = w.visible ? 20 + Math.random() * 40 : 6 + Math.random() * 18;
                }
            });
    });
}

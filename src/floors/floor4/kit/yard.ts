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
     - the blocks' windows (windows()): one mesh over every face the yard marks (empties yard_face_<k>), one shader
       drawing each block's own windows from a tiny texture of what each window is: its size and panes by the block
       (a tiled walk-up's balcony doors, a dormitory's strip windows, an older block's tall narrow ones behind iron
       grilles), dark or lit (a bulb, a fluorescent tube, a television), curtains of every colour drawn or half drawn,
       balconies with laundry, air conditioners, the stairwell's windows half a storey up; each a little brighter or
       dimmer than the next
     - two thin layers of haze (arcs, faintly lit from below by the yard's sodium) between the yard and the blocks and
       between the blocks and the city; soft halos round the lamp heads and the signal lenses (one draw call)
   yardLife(st)  the small life of the yard, from the room's frames:
     - a red aircraft light on the tower's top, blinking slowly
     - now and then a window of the blocks goes dark or lights up; the televisions flicker, a stairwell tube stutters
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
const EYE = new THREE.Vector3(-1.6, 1.62, 1.3);
/* headings are measured from -z towards +x (the rest view looks along about 24°, turning right goes up to about 95°) */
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
    windows: Windows | null;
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

/* ------------------------------------------------------------------ the blocks' windows */

/* a window, one texel of the windows texture (RGBA8):
     R  state (bits 0-2: 0 dark, 1 a bulb, 2 a television, 3 a fluorescent tube, 4 a lamp deep in the room),
        curtain (bits 3-4: 0 none, 1 open at the sides, 2 drawn, 3 half), its colour (bits 5-7)
     G  brightness
     B  what is in front of it: 1 a balcony, 2 an air conditioner, 4 an iron grille, 8 laundry, 16 a flickering
        television, 32 a stuttering tube
     A  its own phase (the flicker) */
const DARK = 0;
const BULB = 1;
const TV = 2;
const TUBE = 3;
const DEEP = 4;

/* each style: the window's share of its bay, its height and sill (m), its panes, the transom (share of the height;
   0: none). 0 a tiled walk-up (balcony doors and windows), 1 a dormitory (strip windows), 2 an older block (tall,
   narrow) */
const STYLES = [
    { wf: 0.52, h: 1.85, sill: 0.55, panes: 3, transom: 0.74 },
    { wf: 0.76, h: 1.3, sill: 1.0, panes: 4, transom: 0 },
    { wf: 0.4, h: 1.6, sill: 0.8, panes: 2, transom: 0.76 },
] as const;

interface Face {
    corner: Three;
    along: [number, number];
    normal: [number, number];
    w: number;
    storeys: number;
    bays: number;
    style: number;
    stair: number;
    seed: number;
    lit: number[];
    row: number;
}

export interface Windows {
    mesh: Three;
    data: Uint8Array;
    tex: Three;
    width: number;
    /* the windows that may change (not the always-lit ones): texel index */
    free: number[];
}

/* a small seeded random (mulberry32): the same windows on every visit */
function seeded(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function facesOf(room: BakedRoom): Face[] {
    const out: Face[] = [];
    room.group.updateMatrixWorld(true);
    room.group.traverse((o: Three) => {
        const n = (typeof o.userData?.name === 'string' && o.userData.name) || o.name;
        const m = /^yard_face_(\d+)$/.exec(n);
        if (!m) return;
        const u = o.userData;
        const corner = new THREE.Vector3();
        o.getWorldPosition(corner);
        room.group.worldToLocal(corner);
        out.push({
            corner,
            along: [Number(u.ax) || 0, Number(u.az) || 0],
            normal: [Number(u.nx) || 0, Number(u.nz) || 0],
            w: Number(u.w) || 0,
            storeys: Number(u.storeys) || 0,
            bays: Number(u.bays) || 1,
            style: Number(u.style) || 0,
            stair: u.stair === undefined ? -1 : Number(u.stair),
            seed: Number(u.seed) || 1,
            lit: Array.isArray(u.lit) ? u.lit.map(Number) : [],
            row: 0,
        });
    });
    return out.filter((f) => f.w > 0 && f.storeys > 0);
}

/* what each window of a face is, at midnight in 1996: about a third lit */
function layout(f: Face, data: Uint8Array, width: number, free: number[]): void {
    const rnd = seeded(f.seed * 7919);
    const forced = new Map<string, number>();
    for (let i = 0; i + 2 < f.lit.length; i += 3) forced.set(`${f.lit[i]},${f.lit[i + 1]}`, f.lit[i + 2] as number);
    for (let r = 0; r < f.storeys; r++)
        for (let c = 0; c < f.bays; c++) {
            const stair = c === f.stair;
            const always = forced.get(`${c},${r}`);
            let state = DARK;
            const x = rnd();
            if (always === 1) state = BULB;
            else if (always === 2) state = TV;
            else if (stair) state = x < 0.7 ? TUBE : DARK;
            else if (x < 0.15) state = BULB;
            else if (x < 0.22) state = TV;
            else if (x < 0.27) state = DEEP;
            else if (x < 0.31) state = TUBE;
            let curtain = 0;
            const y = rnd();
            if (!stair) curtain = y < 0.3 ? 1 : y < 0.6 ? 2 : y < 0.72 ? 3 : 0;
            const colour = Math.floor(rnd() * 8);
            let flags = 0;
            const z = rnd();
            if (!stair) {
                if (f.style === 0 && r > 0 && (c + (f.seed & 1)) % 2 === 0) {
                    flags |= 1;
                    if (rnd() < 0.35) flags |= 8;
                } else if (z < (f.style === 1 ? 0.3 : 0.12)) flags |= 2;
                if (f.style === 2 && r < 2) flags |= 4;
                else if (r === 0 && rnd() < 0.5) flags |= 4;
            }
            if (state === TV) flags |= 16;
            if (state === TUBE && rnd() < 0.3) flags |= 32;
            const k = ((f.row + r) * width + c) * 4;
            data[k] = state | (curtain << 3) | (colour << 5);
            data[k + 1] = Math.round(255 * (0.55 + 0.45 * rnd()));
            data[k + 2] = flags;
            data[k + 3] = Math.floor(rnd() * 256);
            if (always === undefined) free.push(k);
        }
}

const WIN_VERT = `attribute vec4 aFace; attribute vec4 aStyle;
    varying vec2 vP; varying vec4 vFace; varying vec4 vStyle; varying vec3 vW;
    #include <fog_pars_vertex>
    void main(){
        vP = uv; vFace = aFace; vStyle = aStyle;
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        #ifdef USE_FOG
        vFogDepth *= ${FOG_DEPTH.toFixed(2)};
        #endif
    }`;

const WIN_FRAG = `uniform sampler2D uWin; uniform float uTime, uGain, uShadeK; uniform vec4 uShade;
    uniform vec4 uStyleA[3]; uniform float uStyleB[3];
    varying vec2 vP; varying vec4 vFace; varying vec4 vStyle; varying vec3 vW;
    #include <fog_pars_fragment>
    /* the share of the pixel (centre x, width aa) inside [a, b] */
    float cover(float x, float a, float b, float aa){ return clamp((min(b, x + 0.5 * aa) - max(a, x - 0.5 * aa)) / aa, 0.0, 1.0); }
    float rect(vec2 p, vec4 r, vec2 aa){ return cover(p.x, r.x, r.z, aa.x) * cover(p.y, r.y, r.w, aa.y); }
    float bar(float x, float c, float hw, float aa){ return cover(x, c - hw, c + hw, aa); }
    float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
    float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
    vec3 cloth(float k){
        if (k < 0.5) return vec3(1.0, 0.82, 0.55);       /* cream */
        if (k < 1.5) return vec3(1.0, 0.45, 0.16);       /* orange */
        if (k < 2.5) return vec3(0.85, 0.2, 0.12);       /* red */
        if (k < 3.5) return vec3(0.45, 0.75, 0.35);      /* green */
        if (k < 4.5) return vec3(0.4, 0.55, 0.95);       /* blue */
        if (k < 5.5) return vec3(1.0, 0.5, 0.55);        /* pink, flowered */
        if (k < 6.5) return vec3(1.0, 0.78, 0.25);       /* yellow */
        return vec3(0.9, 0.9, 0.82);                     /* white net */
    }
    vec4 acc; /* premultiplied colour, coverage */
    void over(vec3 c, float a){ acc = acc * (1.0 - a) + vec4(c * a, a); }
    void main(){
        vec2 aa = max(fwidth(vP), vec2(1e-4));
        float w = vFace.x, bays = vFace.y, storeys = vFace.z, row0 = vFace.w;
        int style = int(vStyle.x + 0.5);
        float stairBay = vStyle.y;
        float bw = w / bays;
        float c = clamp(floor(vP.x / bw), 0.0, bays - 1.0);
        float lx = vP.x - c * bw;
        bool stair = abs(c - stairBay) < 0.5;
        /* the stairwell's windows sit half a storey up, between the floors */
        float py = stair ? vP.y - 1.5 : vP.y;
        float r = floor(py / 3.0);
        if (r < 0.0 || r > storeys - (stair ? 2.0 : 1.0)) discard;
        float ly = py - r * 3.0;
        vec4 tx = floor(texelFetch(uWin, ivec2(int(c), int(row0 + r)), 0) * 255.0 + 0.5);
        float state = mod(tx.r, 8.0), curtain = mod(floor(tx.r / 8.0), 4.0), colour = floor(tx.r / 32.0);
        float bright = tx.g / 255.0, phase = tx.a / 255.0;
        float flags = tx.b;
        bool balcony = mod(flags, 2.0) > 0.5, ac = mod(floor(flags / 2.0), 2.0) > 0.5;
        bool grille = mod(floor(flags / 4.0), 2.0) > 0.5, laundry = mod(floor(flags / 8.0), 2.0) > 0.5;
        bool flick = mod(floor(flags / 16.0), 2.0) > 0.5, stutter = mod(floor(flags / 32.0), 2.0) > 0.5;
        vec4 S = uStyleA[style];
        float transom = uStyleB[style];
        float ww = stair ? 0.7 : bw * S.x, wh = stair ? 1.0 : S.y, sill = stair ? 1.1 : S.z;
        float panes = stair ? 2.0 : S.w;
        if (stair) transom = 0.0;
        vec4 win = vec4((bw - ww) * 0.5, sill, (bw + ww) * 0.5, sill + wh);
        vec2 p = vec2(lx, ly);
        acc = vec4(0.0);

        /* the window: frame, glass, panes */
        float fr = 0.06;
        vec4 glassR = win + vec4(fr, fr, -fr, -fr);
        float inWin = rect(p, win, aa);
        if (inWin > 0.0) {
            float gx = (lx - glassR.x) / (glassR.z - glassR.x), gy = (ly - glassR.y) / (glassR.w - glassR.y);
            vec3 g;
            if (state < 0.5) {
                /* dark glass: a little of the sky's glow high up, the street's low down */
                g = mix(vec3(0.016, 0.014, 0.012), vec3(0.02, 0.026, 0.036), gy) * (0.7 + 0.6 * bright);
            } else {
                vec3 tint = state < 1.5 ? vec3(1.0, 0.6, 0.27) : state < 2.5 ? vec3(0.42, 0.58, 1.0)
                          : state < 3.5 ? vec3(0.78, 0.95, 0.88) : vec3(0.75, 0.42, 0.18);
                float k = bright * (state > 3.5 ? 0.45 : 1.0);
                /* the room's light: the ceiling lamp at the top, the floor and furniture darker */
                float room = mix(0.55, 1.0, smoothstep(0.0, 0.9, gy)) * (1.0 - 0.35 * smoothstep(0.25, 0.0, gy));
                if (state > 1.5 && state < 2.5) room = mix(1.0, 0.6, gy);   /* a television lights the room from low down */
                if (flick) { float f = n1(uTime * 5.0 + phase * 97.0); k *= 0.6 + 0.5 * f; tint = mix(tint, vec3(0.7, 0.8, 1.0), f * 0.4); }
                if (stutter) { float burst = step(0.82, n1(uTime * 0.35 + phase * 31.0)); k *= mix(1.0, step(0.45, h1(floor(uTime * 14.0) + phase * 13.0)), burst); }
                g = tint * k * room;
                /* curtains: the light through the cloth, its folds */
                vec3 cl = cloth(colour);
                float fold = 0.75 + 0.25 * sin(gx * 60.0 + phase * 6.0);
                if (curtain > 0.5 && curtain < 1.5) {
                    float side = max(smoothstep(0.24, 0.18, gx), smoothstep(0.76, 0.82, gx));
                    g = mix(g, tint * k * cl * 0.5 * fold, side);
                } else if (curtain > 1.5 && curtain < 2.5) {
                    float gap = smoothstep(0.04, 0.0, abs(gx - 0.5 - (phase - 0.5) * 0.3));
                    g = mix(tint * k * cl * 0.42 * fold, g, gap * 0.8);
                } else if (curtain > 2.5) {
                    g = mix(g, tint * k * cl * 0.3 * fold, step(gy, 0.45));
                }
                g *= uGain;
            }
            vec3 frameC = state < 0.5 ? vec3(0.03, 0.03, 0.028) : vec3(0.018, 0.016, 0.014);
            float glass = rect(p, glassR, aa);
            /* the panes' bars and the transom */
            float bars = 0.0;
            for (int i = 1; i < 4; i++) {
                if (float(i) >= panes) break;
                bars = max(bars, bar(lx, mix(glassR.x, glassR.z, float(i) / panes), 0.025, aa.x));
            }
            if (transom > 0.0) bars = max(bars, bar(ly, mix(glassR.y, glassR.w, transom), 0.03, aa.y));
            over(frameC, inWin);
            over(g, glass * (1.0 - bars));
            /* the sill under it */
            over(vec3(0.045, 0.044, 0.04), rect(p, vec4(win.x - 0.06, win.y - 0.07, win.z + 0.06, win.y), aa));
        }
        /* an iron grille (防盗窗) caged out over the window */
        if (grille) {
            vec4 gr = win + vec4(-0.08, -0.06, 0.08, 0.1);
            float inG = rect(p, gr, aa);
            float gb = max(bar(fract((lx - gr.x) / 0.13) * 0.13, 0.065, 0.011, aa.x), bar(fract((ly - gr.y) / 0.55) * 0.55, 0.275, 0.014, aa.y));
            gb = max(gb, 1.0 - rect(p, gr + vec4(0.03, 0.03, -0.03, -0.03), aa));
            over(vec3(0.02, 0.019, 0.018), inG * gb);
        }
        /* a balcony: the slab and a solid parapet across the bay, laundry on a line over it */
        if (balcony) {
            if (laundry) {
                float slot = floor((lx - 0.25) / 0.32);
                float hh = h1(slot + phase * 71.0 + r * 3.1);
                float ix = fract((lx - 0.25) / 0.32);
                float len = 0.35 + 0.45 * h1(slot * 1.7 + phase * 5.0);
                float item = step(0.35, hh) * cover(ix, 0.12, 0.88, aa.x / 0.32) * cover(ly, 2.15 - len, 2.15, aa.y);
                item *= cover(lx, 0.25, bw - 0.25, aa.x);
                vec3 lc = cloth(floor(hh * 8.0)) * 0.05;
                over(lc, item);
                over(vec3(0.02), bar(ly, 2.17, 0.008, aa.y) * cover(lx, 0.15, bw - 0.15, aa.x));
            }
            float par = rect(p, vec4(0.12, 0.0, bw - 0.12, 1.05), aa);
            float shade = 0.85 + 0.15 * n1(lx * 3.0 + r * 7.0);
            over(vec3(0.02, 0.019, 0.018) * shade, par);
            over(vec3(0.034, 0.033, 0.03), rect(p, vec4(0.1, 0.97, bw - 0.1, 1.07), aa));
        } else if (ac && !stair) {
            /* a window air conditioner under the window's right half, its grille */
            vec4 ar = vec4(win.z - 0.66, win.y - 0.56, win.z - 0.04, win.y - 0.1);
            float box = rect(p, ar, aa);
            float slats = bar(fract((ly - ar.y) / 0.06) * 0.06, 0.03, 0.01, aa.y) * rect(p, ar + vec4(0.05, 0.05, -0.3, -0.05), aa);
            over(mix(vec3(0.038, 0.038, 0.036), vec3(0.015), slats), box);
        }
        if (acc.a < 0.004) discard;
        vec3 col = acc.rgb / acc.a;
        /* a fright's creeping dark (kit/field.ts) */
        float along = dot(vW.xz, uShade.xy);
        col *= 1.0 - uShadeK * smoothstep(uShade.z - uShade.w, uShade.z + uShade.w, along);
        gl_FragColor = vec4(col, acc.a);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;

function windows(room: BakedRoom): Windows | null {
    const faces = facesOf(room);
    if (!faces.length) return null;
    const width = Math.max(...faces.map((f) => f.bays));
    let rows = 0;
    for (const f of faces) {
        f.row = rows;
        rows += f.storeys;
    }
    const data = new Uint8Array(width * rows * 4);
    const free: number[] = [];
    for (const f of faces) layout(f, data, width, free);
    const tex = new THREE.DataTexture(data, width, rows, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;

    /* one quad per face, a hand's breadth off the wall */
    const pos: number[] = [];
    const uv: number[] = [];
    const face: number[] = [];
    const style: number[] = [];
    const index: number[] = [];
    faces.forEach((f, i) => {
        const h = f.storeys * 3;
        const off = 0.03;
        for (const [u, v] of [
            [0, 0],
            [f.w, 0],
            [f.w, h],
            [0, h],
        ] as const) {
            pos.push(
                f.corner.x + f.along[0] * u + f.normal[0] * off,
                f.corner.y + v,
                f.corner.z + f.along[1] * u + f.normal[1] * off,
            );
            uv.push(u, v);
            face.push(f.w, f.bays, f.storeys, f.row);
            style.push(f.style, f.stair, f.seed, 0);
        }
        /* wound to face along the normal (along x up = (-az, 0, ax)) */
        const b = i * 4;
        const facing = f.along[0] * f.normal[1] - f.along[1] * f.normal[0];
        if (facing > 0) index.push(b, b + 1, b + 2, b, b + 2, b + 3);
        else index.push(b, b + 2, b + 1, b, b + 3, b + 2);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 4));
    geo.setAttribute('aStyle', new THREE.Float32BufferAttribute(style, 4));
    geo.setIndex(index);
    geo.computeBoundingSphere();
    const m = new THREE.ShaderMaterial({
        uniforms: {
            ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
            uWin: { value: tex },
            uTime: { value: 0 },
            uGain: { value: 1.25 },
            uShade: { value: new THREE.Vector4(0, -1, 1e4, 1) },
            uShadeK: { value: 0 },
            uStyleA: { value: STYLES.map((s) => new THREE.Vector4(s.wf, s.h, s.sill, s.panes)) },
            uStyleB: { value: STYLES.map((s) => s.transom) },
        },
        vertexShader: WIN_VERT,
        fragmentShader: WIN_FRAG,
        transparent: true,
        depthWrite: false,
        fog: true,
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.name = 'f4_yard_windows';
    mesh.renderOrder = 2;
    room.group.add(mesh);
    return { mesh, data, tex, width, free };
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
    const out: YardDressed = { halos: halos(room, 3), hazes, tower: t, beacon, windows: windows(room) };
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

    /* the windows: now and then one goes dark or lights up (more go dark than light up: it is midnight) */
    const win = d.windows;
    let nextSwitch = 6 + Math.random() * 10;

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
        if (win) {
            const u = win.mesh.material.uniforms;
            /* calm and the low tier: the televisions and the tubes hold still */
            if (lively) u.uTime.value = t;
            const sh0 = st.field.state();
            u.uShade.value.set(sh0.dir[0], sh0.dir[1], sh0.front, sh0.soft);
            u.uShadeK.value = sh0.k;
            if (lively && win.free.length) {
                nextSwitch -= dt;
                if (nextSwitch <= 0) {
                    nextSwitch = 7 + Math.random() * 16;
                    const k = win.free[Math.floor(Math.random() * win.free.length)] as number;
                    const s = (win.data[k] as number) & 7;
                    const on = s === 0 ? Math.random() < 0.4 : false;
                    if (s !== 0 || on) {
                        const next = on ? (Math.random() < 0.7 ? 1 : 4) : 0;
                        win.data[k] = ((win.data[k] as number) & ~7) | next;
                        win.tex.needsUpdate = true;
                    }
                }
            }
        }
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
    });
}

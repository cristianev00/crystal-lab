/* field.ts  -  light that moves over Floor 4's baked rooms. The rooms are lit by baked lightmaps (MeshBasicMaterial,
   engine/assets/bakedRoom.ts), so a three.js light does nothing to them; this adds two things to the room copy's own
   baked and evenly lit materials, in their shader (one small chunk, the same for every material of the room):

   - shade:  darkness that stands along a line on the floor and moves (the tubes dying bank by bank down the platform
             towards you): every point past `front` along `dir` is dark by `k`, with a soft edge `soft` metres wide
   - two lights: a soft round light (a position, a radius, a colour × strength) added to the baked light (a train's
             headlamp sweeping over the walls, the carriage windows spilling onto the platform, a lighter in the dark)

   The self-lit tubes and bulbs are left alone (lights.ts dims them); the props a room adds later (Felix, the train)
   are not touched. At rest the chunk costs a few multiply-adds per pixel. */
import * as THREE from 'three';
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface FieldLight {
    at(x: number, y: number, z: number): FieldLight;
    radius(r: number): FieldLight;
    color(r: number, g: number, b: number): FieldLight;
    /* strength 0 (off) … */
    power(k: number): FieldLight;
    readonly k: number;
}

export interface Field {
    /* darkness past `front` metres along dir (x, z on the floor), `k` deep (0 none … 1 black), edge `soft` metres */
    shade(o: { dir?: [number, number]; front?: number; soft?: number; k?: number }): void;
    readonly front: number;
    /* the shade as it stands now (room 5's yard: its halos follow the creeping dark) */
    state(): { dir: [number, number]; front: number; soft: number; k: number };
    lights: [FieldLight, FieldLight];
    reset(): void;
    /* take in what a room adds after the field was made (its baked-style props: kit/props.ts) */
    adopt(object: Three): void;
}

const VERT_DECL = 'varying vec3 vF4World;\n';
const FRAG_DECL = `varying vec3 vF4World;
uniform vec4 uF4Shade;
uniform float uF4ShadeK;
uniform vec4 uF4LPos[2];
uniform vec3 uF4LCol[2];
`;
const FRAG_CHUNK = `#include <aomap_fragment>
{
    float f4d = dot(vF4World.xz, uF4Shade.xy);
    reflectedLight.indirectDiffuse *= 1.0 - uF4ShadeK * smoothstep(uF4Shade.z - uF4Shade.w, uF4Shade.z + uF4Shade.w, f4d);
    for (int i = 0; i < 2; i++) {
        float f4r = max(uF4LPos[i].w, 0.001);
        float f4f = max(0.0, 1.0 - length(vF4World - uF4LPos[i].xyz) / f4r);
        reflectedLight.indirectDiffuse += uF4LCol[i] * (f4f * f4f);
    }
}
`;

export function field(room: BakedRoom): Field {
    const uniforms = {
        uF4Shade: { value: new THREE.Vector4(0, -1, 1e4, 1) },
        uF4ShadeK: { value: 0 },
        uF4LPos: { value: [new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0, 0, 0, 1)] },
        uF4LCol: { value: [new THREE.Vector3(), new THREE.Vector3()] },
    };
    const patch = (m: Three) => {
        if (!m?.isMeshBasicMaterial || m.userData.f4Field) return;
        if (!(m.userData.baked || m.userData.even)) return;
        m.userData.f4Field = true;
        const before = m.onBeforeCompile;
        m.onBeforeCompile = (shader: Three, renderer: Three) => {
            before?.call(m, shader, renderer);
            Object.assign(shader.uniforms, uniforms);
            shader.vertexShader =
                VERT_DECL +
                shader.vertexShader.replace(
                    '#include <project_vertex>',
                    `#include <project_vertex>
                vF4World = (modelMatrix * vec4(transformed, 1.0)).xyz;
                #ifdef USE_INSTANCING
                vF4World = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
                #endif`,
                );
            shader.fragmentShader = FRAG_DECL + shader.fragmentShader.replace('#include <aomap_fragment>', FRAG_CHUNK);
        };
        const key = m.customProgramCacheKey?.bind(m);
        m.customProgramCacheKey = () => `${key ? key() : ''}|f4-field`;
        m.needsUpdate = true;
    };
    room.group.traverse((o: Three) => {
        if (!o.isMesh) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) patch(m);
    });

    const light = (i: number): FieldLight => {
        const pos = uniforms.uF4LPos.value[i] as Three;
        const col = uniforms.uF4LCol.value[i] as Three;
        const base = new THREE.Vector3(1, 1, 1);
        let k = 0;
        const apply = () => col.copy(base).multiplyScalar(k);
        const self: FieldLight = {
            at(x, y, z) {
                pos.x = x;
                pos.y = y;
                pos.z = z;
                return self;
            },
            radius(r) {
                pos.w = r;
                return self;
            },
            color(r, g, b) {
                base.set(r, g, b);
                apply();
                return self;
            },
            power(v) {
                k = Math.max(0, v);
                apply();
                return self;
            },
            get k() {
                return k;
            },
        };
        return self;
    };
    const lights: [FieldLight, FieldLight] = [light(0), light(1)];
    const shade = uniforms.uF4Shade.value as Three;
    return {
        shade({ dir, front, soft, k }) {
            if (dir) {
                const n = Math.hypot(dir[0], dir[1]) || 1;
                shade.x = dir[0] / n;
                shade.y = dir[1] / n;
            }
            if (front !== undefined) shade.z = front;
            if (soft !== undefined) shade.w = Math.max(0.01, soft);
            if (k !== undefined) uniforms.uF4ShadeK.value = Math.max(0, Math.min(1, k));
        },
        get front() {
            return shade.z;
        },
        state: () => ({ dir: [shade.x, shade.y], front: shade.z, soft: shade.w, k: uniforms.uF4ShadeK.value }),
        lights,
        adopt(object) {
            object.traverse((o: Three) => {
                if (!o.isMesh) return;
                for (const m of Array.isArray(o.material) ? o.material : [o.material]) patch(m);
            });
        },
        reset() {
            uniforms.uF4ShadeK.value = 0;
            shade.z = 1e4;
            for (const l of lights) l.power(0);
        },
    };
}

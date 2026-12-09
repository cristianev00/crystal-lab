/* models.ts  -  the generated models of art/ that stand still in a room: the open 1930s suitcase and the red thermos
   (props: art/suitcase-open.glb 8k triangles, art/thermos.glb 7k, each one 1024 px colour map) and the Erqi tower far
   off in the night (art/erqi-tower.glb, 6k triangles).

   A prop is painted the way the room is lit (kit/props.ts lit(): its light goes down with the walls in a power cut and
   in a fright's creeping dark), and since that paint has no lights of its own, the model's shape is put into vertex
   colours once: a soft light from above and in front, darker underneath (like kit/train.ts's code-made carriage).
   One draw call each.

   The tower is not in a room's light at all: it stands out beyond the platform among the city's lights (room 5's
   panorama, kit/dress.ts), unlit, unfogged, floodlit warm from below like the real one at night.

   Each returns null when its model did not load: the room is then as it was. */
import * as THREE from 'three';
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { type ModelName, model } from './art.ts';
import { lit } from './props.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const KEY = new THREE.Vector3(0.3, 1, 0.55).normalize();

/* the model's one mesh, its geometry with the shading in vertex colours (made once, shared by every room) */
const shaded = new Map<string, { geo: Three; map: Three }>();
function shadedMesh(name: ModelName): { geo: Three; map: Three } | null {
    const have = shaded.get(name);
    if (have) return have;
    const src = model(name);
    if (!src) return null;
    let mesh: Three = null;
    src.traverse((o: Three) => {
        if (o.isMesh && !mesh) mesh = o;
    });
    if (!mesh) return null;
    mesh.updateWorldMatrix(true, false);
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.computeBoundingBox();
    const y0 = geo.boundingBox.min.y;
    const h = Math.max(0.001, geo.boundingBox.max.y - y0);
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    const n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
        n.fromBufferAttribute(nor, i);
        const lambert = Math.max(0, n.dot(KEY));
        /* wrapped light, and a little darker towards the bottom (the floor's shadow) */
        const k = (0.5 + 0.62 * lambert) * (0.8 + 0.25 * ((pos.getY(i) - y0) / h));
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.userData.shared = true;
    const out = { geo, map: mesh.material.map ?? null };
    shaded.set(name, out);
    return out;
}

export interface PropOptions {
    /* where its base stands (room coordinates) and the way its front looks (radians about y, 0 = towards +z) */
    at: [number, number, number];
    yaw?: number;
    /* the light on it, as the walls around it (kit/props.ts lit) */
    light?: number;
}

/* a still prop on the floor or a counter of a baked room */
export function prop(room: BakedRoom, name: 'suitcase-open' | 'thermos', o: PropOptions): Three | null {
    const s = shadedMesh(name);
    if (!s) return null;
    const m = lit(room, { map: s.map, light: o.light ?? 0.55 });
    m.vertexColors = true;
    const mesh = new THREE.Mesh(s.geo, m);
    mesh.name = `model_${name}`;
    mesh.position.set(...o.at);
    mesh.rotation.y = o.yaw ?? 0;
    room.group.add(mesh);
    return mesh;
}

/* the Erqi tower out in the night: its base at `at`, `height` metres tall (smaller than its real 63 m when it stands
   nearer than it really is, so it covers the same part of the sky), facing `yaw` */
export function tower(
    room: BakedRoom,
    o: { at: [number, number, number]; height: number; yaw?: number },
): Three | null {
    const s = shadedMesh('erqi-tower');
    if (!s) return null;
    const m = new THREE.MeshBasicMaterial({
        map: s.map,
        vertexColors: true,
        color: new THREE.Color(0.66, 0.54, 0.4),
        fog: false,
    });
    m.userData = { f4Prop: true };
    /* floodlit from below and its lit windows: brighter towards the top, the base in the dark of the streets */
    m.onBeforeCompile = (shader: Three) => {
        shader.vertexShader = `varying float f4H;\n${shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n f4H = position.y / 63.0;',
        )}`;
        shader.fragmentShader = `varying float f4H;\n${shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            diffuseColor.rgb *= mix( 0.35, 1.0, smoothstep( 0.0, 0.55, f4H ) );`,
        )}`;
    };
    m.customProgramCacheKey = () => 'f4-erqi-tower';
    const mesh = new THREE.Mesh(s.geo, m);
    mesh.name = 'model_erqi-tower';
    mesh.scale.setScalar(o.height / 63);
    mesh.position.set(...o.at);
    mesh.rotation.y = o.yaw ?? 0;
    /* drawn after the panorama it stands in front of (props.ts backdrop: renderOrder -10) */
    mesh.renderOrder = -9;
    room.group.add(mesh);
    return mesh;
}

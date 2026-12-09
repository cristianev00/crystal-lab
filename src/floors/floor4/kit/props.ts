/* props.ts  -  what Floor 4 adds to a baked room from art/ (posters, the photograph, the backdrops beyond the platform,
   the platform clock's paint), lit the way the room is: a MeshBasicMaterial whose "lightmap" is a plain white texel
   at the prop's light level, registered with the room copy's baked materials. So a power cut (room.dim, lights.ts)
   and a fright's creeping dark (field.shade, field.ts: adopt()) take the prop down with the walls around it, and it
   never glows out of the dark like something pasted on.

   lit(room, …) makes such a material; picture(room, name, …) a flat picture in the room (a poster on a wall, the
   photograph on a counter, a backdrop far out in the dark); each returns null when its picture did not load. */
import * as THREE from 'three';
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { type PictureName, pictureSize, texture } from './art.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

let white: Three = null;
const whiteTexel = () => {
    if (!white) {
        white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
        white.needsUpdate = true;
        white.userData.shared = true;
    }
    return white;
};

export interface LitOptions {
    map?: Three;
    color?: Three;
    /* how much light falls on it, as the baked walls around it (about 0.3 dim … 1 under a tube) */
    light?: number;
    alphaTest?: number;
    transparent?: boolean;
    /* far out in the dark: no fog (the picture carries its own haze), and no dimming with the room */
    backdrop?: boolean;
    side?: number;
}

export function lit(room: BakedRoom, o: LitOptions = {}): Three {
    const light = o.light ?? 0.6;
    const m = new THREE.MeshBasicMaterial({
        map: o.map ?? null,
        color: o.color ?? new THREE.Color(1, 1, 1),
        lightMap: whiteTexel(),
        lightMapIntensity: light * Math.PI,
        alphaTest: o.alphaTest ?? 0,
        transparent: !!o.transparent,
        side: o.side ?? THREE.FrontSide,
        fog: !o.backdrop,
    });
    if (o.backdrop) {
        m.userData = { f4Prop: true };
        m.depthWrite = false;
        return m;
    }
    m.userData = { baked: true, lightMapBase: light * Math.PI, f4Prop: true };
    room.baked.push(m);
    return m;
}

export interface PictureOptions {
    /* its centre, and the way its face looks (radians about y, 0 = towards +z) */
    at: [number, number, number];
    facing?: number;
    /* its width in metres (the height follows the picture), or both */
    width: number;
    height?: number;
    light?: number;
    backdrop?: boolean;
    /* cut along the picture's own alpha (the ticket) */
    cut?: boolean;
    /* tipped back (radians about its own x: a photograph lying on a counter is −π/2) */
    tilt?: number;
    /* a little turn in its own plane (a poster hung by one pin) */
    roll?: number;
}

export function picture(room: BakedRoom, name: PictureName, o: PictureOptions): Three | null {
    const map = texture(name);
    const size = pictureSize(name);
    if (!map || !size) return null;
    const w = o.width;
    const h = o.height ?? (w * size.h) / size.w;
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        lit(room, {
            map,
            light: o.light,
            backdrop: o.backdrop,
            alphaTest: o.cut ? 0.4 : 0,
        }),
    );
    mesh.name = `art_${name}`;
    mesh.position.set(...o.at);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(o.tilt ?? 0, o.facing ?? 0, o.roll ?? 0);
    if (o.backdrop) mesh.renderOrder = -10;
    room.group.add(mesh);
    return mesh;
}

/* props.ts  -  what Floor 4 adds to a baked room from art/ (posters, the photograph, the backdrops beyond the platform,
   the platform clock's paint), lit the way the room is: a MeshBasicMaterial whose "lightmap" is a plain white texel
   at the prop's light level, registered with the room copy's baked materials. So a power cut (room.dim, lights.ts)
   and a fright's creeping dark (field.shade, field.ts: adopt()) take the prop down with the walls around it, and it
   never glows out of the dark like something pasted on.

   lit(room, …) makes such a material; picture(room, name, …) a flat picture in the room (a poster on a wall, the
   photograph on a counter, a backdrop far out in the dark); each returns null when its picture did not load. */
import * as THREE from 'three';
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { picture as artPicture, type PictureName, pictureSize, texture } from './art.ts';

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

const ray = new THREE.Raycaster();
const from = new THREE.Vector3();
const normal = new THREE.Vector3();

/* the baked surface behind a point, looking along -n: its mesh, material and lightmap uv there */
function bakedHit(room: BakedRoom, at: Three, n: Three): { mesh: Three; uv1: Three } | null {
    from.copy(at).addScaledVector(n, 0.4);
    ray.set(from, n.clone().negate());
    ray.far = 0.8;
    for (const h of ray.intersectObject(room.group, true)) {
        const m = h.object.material;
        if (h.object.name.startsWith('art_') || !m?.userData?.baked || m.userData.f4Prop) continue;
        if (!h.uv1 || !m.lightMap) return null;
        return { mesh: h.object, uv1: h.uv1 };
    }
    return null;
}

/* a picture on a wall that takes the wall's own baked light: the lightmap of the wall behind it, at the lightmap
   coordinates of the wall behind each corner (one even light from its middle when the corners land elsewhere: a
   tile edge, another part). So it carries the wall's grime of light, the tube's falloff, the shadow of the pipe above. */
export function onWall(
    room: BakedRoom,
    name: PictureName,
    o: {
        at: [number, number, number];
        facing: number;
        width: number;
        roll?: number;
        grime?: number;
        /* tipped back about its own x: a photograph lying on a counter is -π/2 */
        tilt?: number;
        /* how far off the surface (a poster's paper on the wall, a photograph lying on wood) */
        lift?: number;
    },
): Three | null {
    const map = texture(name);
    const size = pictureSize(name);
    if (!map || !size) return null;
    room.group.updateMatrixWorld(true);
    const w = o.width;
    const h = (w * size.h) / size.w;
    const geo = new THREE.PlaneGeometry(w, h);
    const mesh = new THREE.Mesh(geo);
    mesh.name = `art_${name}`;
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(o.tilt ?? 0, o.facing, o.roll ?? 0);
    mesh.position.set(...o.at);
    mesh.updateMatrixWorld(true);
    normal.set(0, 0, 1).applyQuaternion(mesh.quaternion);
    const centre = new THREE.Vector3(...o.at);
    const mid = bakedHit(room, centre, normal);
    if (!mid) {
        mesh.material = lit(room, { map, light: 0.5 });
        room.group.add(mesh);
        return mesh;
    }
    /* the plane's corners, in its own order (PlaneGeometry: top-left, top-right, bottom-left, bottom-right) */
    const pos = geo.attributes.position;
    const uv1 = new Float32Array(pos.count * 2);
    let even = false;
    for (let i = 0; i < pos.count; i++) {
        const c = new THREE.Vector3(pos.getX(i), pos.getY(i), 0).applyMatrix4(mesh.matrixWorld);
        const hit = bakedHit(room, c, normal);
        if (!hit || hit.mesh !== mid.mesh) even = true;
        uv1[i * 2] = hit ? hit.uv1.x : mid.uv1.x;
        uv1[i * 2 + 1] = hit ? hit.uv1.y : mid.uv1.y;
    }
    /* corners on one chart: their mean must land near the middle's coordinates, else the chart folds between them */
    if (!even) {
        let x = 0;
        let y = 0;
        for (let i = 0; i < 4; i++) {
            x += uv1[i * 2] / 4;
            y += uv1[i * 2 + 1] / 4;
        }
        if (Math.hypot(x - mid.uv1.x, y - mid.uv1.y) > 0.01) even = true;
    }
    if (even)
        for (let i = 0; i < pos.count; i++) {
            uv1[i * 2] = mid.uv1.x;
            uv1[i * 2 + 1] = mid.uv1.y;
        }
    geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    const wall = mid.mesh.material;
    const base = wall.userData.lightMapBase ?? wall.lightMapIntensity;
    const m = new THREE.MeshBasicMaterial({
        map,
        color: new THREE.Color(1, 1, 1).multiplyScalar(o.grime ?? 0.86),
        lightMap: wall.lightMap,
        lightMapIntensity: base,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
    });
    m.userData = { baked: true, lightMapBase: base, f4Prop: true };
    room.baked.push(m);
    mesh.material = m;
    mesh.position.addScaledVector(normal, o.lift ?? 0.006);
    room.group.add(mesh);
    return mesh;
}

/* the part of a picture to show, in its own fractions (0,0 top-left … 1,1 bottom-right), darkened and sunk into the
   dark at its edges: a canvas made once per call (the room's own; Stage.clear disposes it) */
export function sunk(
    name: PictureName,
    o: {
        crop?: [number, number, number, number];
        /* the picture's brightness (it is far out in a dark night) */
        dark?: number;
        /* how far in from each edge it fades to black: [left, right, top, bottom], fractions of the crop */
        fade?: [number, number, number, number];
        width?: number;
        /* turned left for right (the platform on the other side) */
        mirror?: boolean;
    } = {},
): { map: Three; aspect: number } | null {
    const img = artPicture(name);
    if (!img) return null;
    const [u0, v0, u1, v1] = o.crop ?? [0, 0, 1, 1];
    const sw = (u1 - u0) * img.naturalWidth;
    const sh = (v1 - v0) * img.naturalHeight;
    const w = Math.round(Math.min(o.width ?? 2048, sw));
    const h = Math.round((w * sh) / sw);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    if (o.mirror) {
        g.translate(w, 0);
        g.scale(-1, 1);
    }
    g.drawImage(img, u0 * img.naturalWidth, v0 * img.naturalHeight, sw, sh, 0, 0, w, h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'multiply';
    const k = Math.round(255 * (o.dark ?? 0.5));
    g.fillStyle = `rgb(${k},${k},${k})`;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    const [fl, fr, ft, fb] = o.fade ?? [0.15, 0.15, 0.1, 0.15];
    const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
        const gr = g.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, 'rgba(0,0,0,1)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(rx, ry, rw, rh);
    };
    if (fl > 0) edge(0, 0, fl * w, 0, 0, 0, fl * w, h);
    if (fr > 0) edge(w, 0, w - fr * w, 0, w - fr * w, 0, fr * w, h);
    if (ft > 0) edge(0, 0, 0, ft * h, 0, 0, w, ft * h);
    if (fb > 0) edge(0, h, 0, h - fb * h, 0, h - fb * h, w, fb * h);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return { map, aspect: w / h };
}

/* a picture far out in the night beyond the room (the city past the platform, the track into the fog): not lit by
   the room, not in its fog, drawn behind everything */
export function backdrop(
    room: BakedRoom,
    name: PictureName,
    o: {
        at: [number, number, number];
        facing: number;
        width: number;
        crop?: [number, number, number, number];
        dark?: number;
        fade?: [number, number, number, number];
        mirror?: boolean;
    },
): Three | null {
    const s = sunk(name, o);
    if (!s) return null;
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(o.width, o.width / s.aspect),
        new THREE.MeshBasicMaterial({ map: s.map, fog: false, depthWrite: false }),
    );
    mesh.material.userData = { f4Prop: true };
    mesh.name = `art_${name}`;
    mesh.position.set(...o.at);
    mesh.rotation.y = o.facing;
    mesh.renderOrder = -10;
    room.group.add(mesh);
    return mesh;
}

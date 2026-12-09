/* platformClock.ts  -  the green cast-iron platform clock (art/platform-clock.glb (the drop's station-clock.glb): 11k triangles, 160 parts, separate
   hour, minute and second hands, set to 12:00, dial facing +z) in place of a baked room's plain wall clock.

   The baked clocks belong to the Blender rooms (blender/floor4/kit.py station_clock): their case and dial are merged
   into the room's detail mesh, and only the hands are their own nodes. So the baked clock cannot be taken out; it is
   covered instead. The cast-iron clock hangs flush on the same wall, centred on the baked dial and scaled so that
   its case (0.4 m in radius at full size) is wider than the baked rim: from any angle the baked clock is inside it.
   Its curved bracket and wall plate (made to hang it out from a pillar's side) are left off; the collar on top
   stays as its hanger. The baked hands are hidden (by the node names on the clock marker). Its parts are merged
   per material (static, and each hand), so it costs a handful of draw calls, not 160. It is painted as the room is
   lit (kit/props.ts), so it goes dark with the walls when the lights die.

   platformClock(room, id) is null when the model did not load: the room keeps its baked clock. set(h, m) turns the
   hands like BakedClock.set; the second hand stands still (the station's clocks stopped at 23:59). */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BakedClock, BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { model } from './art.ts';
import { lit } from './props.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

/* the model's own measures (scripts/assets: inspected from the GLB) */
const CASE_R = 0.4;
const CASE_DEPTH = 0.105;
const CENTRE_Y = 0.4;
const LEFT_OFF = /bracket|wall plate|plate bolt|rear_dial/i;
const KEEP = /collar/i;
const HANDS = ['Hour_Hand', 'Minute_Hand', 'Second_Hand'];

/* all meshes under `root` (but not under `skip`), merged by material, in root's space */
function merged(root: Three, skip: (o: Three) => boolean, paint: (m: Three) => Three): Three {
    const groups = new Map<Three, Three[]>();
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const walk = (o: Three) => {
        if (o !== root && skip(o)) return;
        if (o.isMesh) {
            const g = o.geometry.clone();
            for (const k of Object.keys(g.attributes))
                if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
            if (!g.attributes.uv) {
                const n = g.attributes.position.count;
                g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
            }
            g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
            const list = groups.get(o.material) ?? [];
            list.push(g.index ? g.toNonIndexed() : g);
            groups.set(o.material, list);
        }
        for (const c of o.children) walk(c);
    };
    walk(root);
    const out = new THREE.Group();
    for (const [m, geos] of groups) {
        const geo = mergeGeometries(geos, false);
        if (!geo) continue;
        geo.userData.shared = false;
        out.add(new THREE.Mesh(geo, paint(m)));
    }
    return out;
}

/* one built clock, cloned per room (the merge is done once; each room paints its copy) */
let built: { body: Three; hands: Record<string, Three> } | null = null;
function build(): typeof built {
    const src = model('platform-clock');
    if (!src) return null;
    const keep = (m: Three) => m; /* the GLB's own material, read again per room (userData.paint) */
    const handNodes = HANDS.map((n) => src.getObjectByName(n)).filter(Boolean);
    const isHand = (o: Three) => handNodes.includes(o);
    const body = merged(src, (o) => isHand(o) || (LEFT_OFF.test(o.name) && !KEEP.test(o.name)), keep);
    const hands: Record<string, Three> = {};
    for (const h of handNodes) {
        const g = merged(h, () => false, keep);
        /* the hand turns about its own node: put the merged parts back at its pivot */
        const pivot = new THREE.Group();
        pivot.position.copy(h.position);
        pivot.add(g);
        hands[h.name] = pivot;
    }
    for (const o of [body, ...Object.values(hands)])
        o.traverse((m: Three) => {
            if (m.geometry) m.geometry.userData.shared = true;
        });
    return { body, hands };
}

export function platformClock(room: BakedRoom, id: string, light = 0.45): BakedClock | null {
    built ??= build();
    if (!built) return null;
    const m = room.markers.require('clock', id);
    /* the baked dial's radius, from its hour hand's length (kit.py: hour hand = r * 0.55 + 0.06 long) */
    const hourHand = room.node(String(m.props.hour));
    const minuteHand = room.node(String(m.props.minute));
    let r = 0.3;
    const handMesh = hourHand?.children?.[0];
    if (handMesh?.geometry) {
        handMesh.geometry.computeBoundingBox();
        const b = handMesh.geometry.boundingBox;
        r = Math.max(0.2, Math.min(0.4, (b.max.y - b.min.y - 0.06) / 0.55));
    }
    const scale = (r + 0.045 + 0.035) / CASE_R;
    const wallZ = m.position.z - 0.08;
    const clock = new THREE.Group();
    clock.name = `platform_clock_${id}`;
    clock.add(built.body.clone());
    const hands: Record<string, Three> = {};
    for (const [n, h] of Object.entries(built.hands)) {
        hands[n] = h.clone();
        clock.add(hands[n]);
    }
    /* painted as the room is lit (kit/props.ts): it dims with the walls in a power cut */
    const paints = new Map<Three, Three>();
    clock.traverse((o: Three) => {
        if (!o.isMesh) return;
        const src = o.material;
        let p = paints.get(src);
        if (!p) {
            p = lit(room, { map: src.map ?? null, color: src.color?.clone(), light });
            paints.set(src, p);
        }
        o.material = p;
    });
    clock.scale.setScalar(scale);
    clock.position.set(m.position.x, m.position.y - CENTRE_Y * scale, wallZ + (CASE_DEPTH + 0.012) * scale);
    room.group.add(clock);
    if (hourHand) hourHand.visible = false;
    if (minuteHand) minuteHand.visible = false;
    const dir = Number(m.props.clockwise ?? 1) === 0 ? 1 : -1; /* clockwise seen from +z is a negative angle */
    const self: BakedClock = {
        marker: m,
        set(h, mm) {
            hands.Minute_Hand?.rotation.set(0, 0, dir * (mm / 60) * Math.PI * 2);
            hands.Hour_Hand?.rotation.set(0, 0, dir * (((h % 12) + mm / 60) / 12) * Math.PI * 2);
        },
    };
    hands.Second_Hand?.rotation.set(0, 0, dir * (41 / 60) * Math.PI * 2);
    return self;
}

/* markers.ts  -  find the Blender markers in a loaded room GLB (artifacts/architecture.md §6, artifacts/blender-pipeline.md).

   In Blender every spot the game needs is an Empty named `M.<role>.<id>` with custom properties (role, id, and data
   such as focus_fov, look_at, cell, count). The exporter writes them as glTF extras and three.js's GLTFLoader copies
   extras into `object.userData` (it also keeps the original node name in `userData.name`, because it strips the dots
   from `object.name`). So a marker is found by its userData, never by its name.

   This module is typed structurally (it needs only name, userData, children and matrixWorld), so it does not import
   three.js and can be tested in plain Node. Transforms are world transforms, read from matrixWorld after an update. */

export interface Vec3 {
    x: number;
    y: number;
    z: number;
}

export interface Quat {
    x: number;
    y: number;
    z: number;
    w: number;
}

/** The parts of a three.js Object3D this module reads. */
export interface MarkerNode {
    name: string;
    userData: Record<string, unknown>;
    children: readonly MarkerNode[];
    matrixWorld: { elements: ArrayLike<number> };
    updateWorldMatrix?: (updateParents: boolean, updateChildren: boolean) => void;
}

export interface Marker<P extends Record<string, unknown> = Record<string, unknown>> {
    role: string;
    id: string;
    /** The Blender name, e.g. `M.focus.board`. */
    name: string;
    object: MarkerNode;
    position: Vec3;
    quaternion: Quat;
    scale: Vec3;
    /** Where the marker looks (its local -Z in world space, unit length), like a three.js camera. */
    forward: Vec3;
    /** Every custom property except role and id (look_at, focus_fov, cell, count, ...). */
    props: P;
}

export class MarkerError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'MarkerError';
    }
}

export interface MarkerIndex {
    room: string;
    all: readonly Marker[];
    has(role: string, id: string): boolean;
    get(role: string, id: string): Marker | undefined;
    /** The marker, or a MarkerError naming the room and the marker. */
    require(role: string, id: string): Marker;
    /** Every marker of one role, sorted by id. */
    list(role: string): Marker[];
    /** Which of `required` ('role.id' strings, a room scene's `markers` list) are missing. */
    missing(required: readonly string[]): string[];
    /** Throw one MarkerError listing every missing marker. */
    assert(required: readonly string[]): void;
}

const key = (role: string, id: string) => `${role}.${id}`;

function walk(node: MarkerNode, out: MarkerNode[]) {
    out.push(node);
    for (const c of node.children) walk(c, out);
}

/** Split a column-major 4x4 matrix (three.js layout) into position, rotation and scale. */
export function decompose(e: ArrayLike<number>): { position: Vec3; quaternion: Quat; scale: Vec3 } {
    let sx = Math.hypot(e[0], e[1], e[2]);
    const sy = Math.hypot(e[4], e[5], e[6]);
    const sz = Math.hypot(e[8], e[9], e[10]);
    const det =
        e[0] * (e[5] * e[10] - e[9] * e[6]) - e[4] * (e[1] * e[10] - e[9] * e[2]) + e[8] * (e[1] * e[6] - e[5] * e[2]);
    if (det < 0) sx = -sx;
    const m11 = e[0] / sx;
    const m21 = e[1] / sx;
    const m31 = e[2] / sx;
    const m12 = e[4] / sy;
    const m22 = e[5] / sy;
    const m32 = e[6] / sy;
    const m13 = e[8] / sz;
    const m23 = e[9] / sz;
    const m33 = e[10] / sz;
    const tr = m11 + m22 + m33;
    let q: Quat;
    if (tr > 0) {
        const s = 0.5 / Math.sqrt(tr + 1);
        q = { w: 0.25 / s, x: (m32 - m23) * s, y: (m13 - m31) * s, z: (m21 - m12) * s };
    } else if (m11 > m22 && m11 > m33) {
        const s = 2 * Math.sqrt(1 + m11 - m22 - m33);
        q = { w: (m32 - m23) / s, x: 0.25 * s, y: (m12 + m21) / s, z: (m13 + m31) / s };
    } else if (m22 > m33) {
        const s = 2 * Math.sqrt(1 + m22 - m11 - m33);
        q = { w: (m13 - m31) / s, x: (m12 + m21) / s, y: 0.25 * s, z: (m23 + m32) / s };
    } else {
        const s = 2 * Math.sqrt(1 + m33 - m11 - m22);
        q = { w: (m21 - m12) / s, x: (m13 + m31) / s, y: (m23 + m32) / s, z: 0.25 * s };
    }
    return { position: { x: e[12], y: e[13], z: e[14] }, quaternion: q, scale: { x: sx, y: sy, z: sz } };
}

/** Index every marker under `root` (the loaded gltf.scene, or a clone of it). `room` names the room in errors. */
export function indexMarkers(root: MarkerNode, room: string): MarkerIndex {
    root.updateWorldMatrix?.(true, true);
    const nodes: MarkerNode[] = [];
    walk(root, nodes);
    const byKey = new Map<string, Marker>();
    for (const object of nodes) {
        const { role, id, ...rest } = object.userData;
        if (typeof role !== 'string' || (typeof id !== 'string' && typeof id !== 'number')) continue;
        const sid = String(id);
        const { name: blenderName, ...props } = rest;
        const name = typeof blenderName === 'string' ? blenderName : object.name;
        const k = key(role, sid);
        const dup = byKey.get(k);
        if (dup) throw new MarkerError(`${room}: marker ${k} is placed twice (${dup.name} and ${name})`);
        const e = object.matrixWorld.elements;
        const t = decompose(e);
        const fl = Math.hypot(e[8], e[9], e[10]) || 1;
        byKey.set(k, {
            role,
            id: sid,
            name,
            object,
            ...t,
            forward: { x: -e[8] / fl, y: -e[9] / fl, z: -e[10] / fl },
            props,
        });
    }
    const all = [...byKey.values()].sort((a, b) => key(a.role, a.id).localeCompare(key(b.role, b.id)));
    const split = (s: string): [string, string] => {
        const i = s.indexOf('.');
        if (i <= 0) throw new MarkerError(`${room}: '${s}' is not a marker name; write it as 'role.id'`);
        return [s.slice(0, i), s.slice(i + 1)];
    };
    const index: MarkerIndex = {
        room,
        all,
        has: (role, id) => byKey.has(key(role, id)),
        get: (role, id) => byKey.get(key(role, id)),
        require(role, id) {
            const m = byKey.get(key(role, id));
            if (m) return m;
            const sameId = all.filter((x) => x.id === id).map((x) => key(x.role, x.id));
            const hint = sameId.length ? ` (found ${sameId.join(', ')}: wrong role?)` : '';
            throw new MarkerError(
                `${room}: marker ${key(role, id)} is missing${hint}. In Blender it is an Empty named ` +
                    `M.${role}.${id} with custom properties role='${role}' and id='${id}'; export with extras on.`,
            );
        },
        list: (role) => all.filter((m) => m.role === role).sort((a, b) => a.id.localeCompare(b.id)),
        missing: (required) =>
            required.filter((s) => {
                const [r, i] = split(s);
                return !byKey.has(key(r, i));
            }),
        assert(required) {
            const miss = index.missing(required);
            if (miss.length)
                throw new MarkerError(`${room}: missing marker${miss.length > 1 ? 's' : ''} ${miss.join(', ')}`);
        },
    };
    return index;
}

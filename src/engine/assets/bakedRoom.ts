/* bakedRoom.ts  -  a baked Blender room GLB (artifacts/blender-pipeline.md) turned into a room the game can show.

   Load once:   await loadBakedRooms(import.meta.glob('./models/*.glb', { eager: true, query: '?url', import: 'default' }))
   Per build:   const room = bakedRoom('room1', scene.markers)   (synchronous: a fresh copy of the loaded room)

   What the loader does with what the GLB carries:
   - baked materials (extras.lightmap): MeshBasicMaterial with the lightmap from emissiveTexture (texCoord 1, so
     texture.channel is already 1). three.js's basic shader multiplies a lightmap by 1/π, so the intensity is
     lightmap_scale × π: the texel × lightmap_scale is the light, as the bake meant it.
   - self-lit parts (extras.unbaked + emissive, the tubes and bulbs): MeshBasicMaterial in their emissive colour.
   - evenly lit parts (extras.unbaked + light, the flaps): MeshBasicMaterial with colour × light.
   Each copy gets its own materials (a dimmed room never leaks into the next one) and shares the textures and the
   geometry (marked shared, so Stage.clear does not throw them away). Flap faces get their own geometry, because a
   glyph is shown by shifting the face's UVs inside the atlas.

   Then, read from the markers: the rest camera and focus shots, the door (swing its leaf), the lamps (their tubes, on,
   off, flickering), the clocks (set the hands), the split-flap rows (show a character on a cell). Nothing here is
   Floor 4 specific beyond the marker roles of the pipeline. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { loadGLBs } from './gltf.ts';
import { indexMarkers, type Marker, type MarkerIndex, type Vec3 } from './markers.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations (see ../env.d.ts)
type Three = any;

const sources = new Map<string, Three>();

/* ------------------------------------------------------------------ materials */

const keep = (t: Three): Three => {
    if (t) t.userData.shared = true; /* Stage.clear() leaves shared textures alone */
    return t;
};

/* one GLB material → what the game draws (or the material itself when it is not a baked one) */
export function bakeMaterial(m: Three): Three {
    const x = (m.userData ?? {}) as Record<string, unknown>;
    const common = {
        name: m.name,
        transparent: !!m.transparent,
        opacity: m.opacity ?? 1,
        alphaTest: m.alphaTest ?? 0,
        side: m.side ?? THREE.FrontSide,
    };
    if (x.lightmap && m.emissiveMap) {
        const intensity = (typeof x.lightmap_scale === 'number' ? x.lightmap_scale : 1) * Math.PI;
        const b = new THREE.MeshBasicMaterial({
            ...common,
            map: keep(m.map),
            color: m.color.clone(),
            lightMap: keep(m.emissiveMap),
            lightMapIntensity: intensity,
        });
        b.userData = { ...x, baked: true, lightMapBase: intensity };
        return b;
    }
    if (x.unbaked && x.emissive) {
        const c = (m.emissive ?? new THREE.Color(1, 1, 1)).clone().multiplyScalar(m.emissiveIntensity ?? 1);
        const b = new THREE.MeshBasicMaterial({ ...common, color: c });
        b.userData = { ...x, selfLit: true, colorBase: c.clone() };
        return b;
    }
    if (x.unbaked) {
        const k = typeof x.light === 'number' ? x.light : 1;
        const b = new THREE.MeshBasicMaterial({
            ...common,
            map: keep(m.map),
            color: m.color.clone().multiplyScalar(k),
        });
        b.userData = { ...x, even: true };
        return b;
    }
    return m;
}

function convert(root: Three): void {
    const done = new Map<Three, Three>();
    const one = (m: Three) => {
        if (!done.has(m)) done.set(m, bakeMaterial(m));
        return done.get(m);
    };
    root.traverse((o: Three) => {
        if (!o.isMesh) return;
        o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
        if (o.geometry) o.geometry.userData.shared = true;
    });
}

/* ------------------------------------------------------------------ loading */

/* Parse every inlined room GLB and keep it, by file name ('room1'). Returns the names that loaded. */
export async function loadBakedRooms(
    urls: Record<string, string>,
    onError: (name: string, error: unknown) => void = (name, e) => console.warn(`room model ${name}:`, e),
): Promise<string[]> {
    const glbs = await loadGLBs(urls, onError);
    for (const [name, g] of glbs) {
        convert(g.scene);
        sources.set(name, g.scene);
    }
    return [...glbs.keys()];
}

export const hasBakedRoom = (name: string): boolean => sources.has(name);

/* ------------------------------------------------------------------ the pieces of a room */

export interface Shot {
    camera: Vec3;
    look: Vec3;
    fov: number;
}

export interface BakedDoor {
    marker: Marker;
    leaf: Three;
    /* where the door is, for Stage.doorShot */
    at: { x: number; z: number };
    readonly angle: number;
    set(angle: number): void;
    open(duration?: number): Promise<void>;
    close(duration?: number): Promise<void>;
    rattle(): Promise<void>;
}

export interface BakedLamp {
    id: string;
    marker: Marker;
    /* a lamp that is off in the bake has no tube to light */
    on: boolean;
    flicker: boolean;
    material: Three | null;
    /* 0 dark … 1 as baked (more glows harder) */
    level(k: number): void;
}

export interface GlyphFace {
    mesh: Three;
    readonly glyph: string;
    show(ch: string): void;
}

export interface FlapCell {
    top: GlyphFace;
    bot: GlyphFace;
    readonly glyph: string;
    show(ch: string): void;
}

export interface FlapAtlas {
    chars: string;
    cols: number;
    rows: number;
    /* +1 when row r of the atlas starts at v = r / rows (three's glTF convention), -1 when v runs upwards */
    vSign: number;
}

export interface FlapRow {
    id: string;
    marker: Marker;
    atlas: FlapAtlas;
    cells: FlapCell[];
    text(): string;
}

export interface BakedClock {
    marker: Marker;
    set(hour: number, minute: number): void;
}

export interface BakedRoom {
    name: string;
    group: Three;
    markers: MarkerIndex;
    node(name: string): Three | undefined;
    /* the baked materials of this copy: dim them all for a power cut */
    baked: Three[];
    /* every baked material at k × its baked light */
    dim(k: number): void;
    shot(role: 'camera' | 'focus', id: string): Shot;
    door(id: string): BakedDoor;
    lamps(): BakedLamp[];
    clock(id: string): BakedClock;
    flapRow(id: string): FlapRow;
}

const vec = (v: unknown, fallback: Vec3): Vec3 =>
    Array.isArray(v) && v.length >= 3 ? { x: Number(v[0]), y: Number(v[1]), z: Number(v[2]) } : fallback;

/* where a marker looks: its look_at, else 5 m along its forward */
const lookOf = (m: Marker): Vec3 =>
    vec(m.props.look_at, {
        x: m.position.x + m.forward.x * 5,
        y: m.position.y + m.forward.y * 5,
        z: m.position.z + m.forward.z * 5,
    });

/* the atlas cell of a character: [column, row]; unknown characters show the first cell (the blank) */
export function atlasCell(atlas: Pick<FlapAtlas, 'chars' | 'cols'>, ch: string): [number, number] {
    const i = Math.max(0, atlas.chars.indexOf(ch));
    return [i % atlas.cols, Math.floor(i / atlas.cols)];
}

/* A mesh whose UVs lie inside one glyph cell of the atlas: show another glyph by shifting all its UVs by the
   difference between the two cells. The mesh gets its own copy of the geometry. */
export function glyphFace(mesh: Three, atlas: FlapAtlas, glyph: string): GlyphFace {
    mesh.geometry = mesh.geometry.clone();
    mesh.geometry.userData = {};
    const uv = mesh.geometry.attributes.uv;
    const base = Float32Array.from(uv.array as ArrayLike<number>);
    const [c0, r0] = atlasCell(atlas, glyph);
    let current = glyph;
    return {
        mesh,
        get glyph() {
            return current;
        },
        show(ch: string) {
            if (ch === current) return;
            current = ch;
            const [c, r] = atlasCell(atlas, ch);
            const du = (c - c0) / atlas.cols;
            const dv = (atlas.vSign * (r - r0)) / atlas.rows;
            const a = uv.array as Float32Array;
            for (let i = 0; i < a.length; i += 2) {
                a[i] = base[i] + du;
                a[i + 1] = base[i + 1] + dv;
            }
            uv.needsUpdate = true;
        },
    };
}

/* which way v runs in the atlas: compare a face's UV centre with the cell its glyph should be in */
function atlasVSign(faces: { mesh: Three; glyph: string }[], atlas: Omit<FlapAtlas, 'vSign'>): number {
    for (const f of faces) {
        const a = f.mesh.geometry?.attributes?.uv?.array as ArrayLike<number> | undefined;
        if (!a?.length) continue;
        let v = 0;
        for (let i = 1; i < a.length; i += 2) v += a[i];
        v /= a.length / 2;
        const [, row] = atlasCell(atlas, f.glyph);
        const down = Math.floor(v * atlas.rows);
        const up = atlas.rows - 1 - down;
        if (down === row && up !== row) return 1;
        if (up === row && down !== row) return -1;
    }
    return 1;
}

/* ------------------------------------------------------------------ one copy of a room */

/* A fresh copy of a loaded room. `required` is the room scene's markers list: a missing one throws (MarkerError). */
export function bakedRoom(name: string, required: readonly string[] = []): BakedRoom {
    const source = sources.get(name);
    if (!source) throw new Error(`room model ${name} is not loaded (loadBakedRooms first)`);
    const group = source.clone(true);

    /* own materials for this copy */
    const own = new Map<Three, Three>();
    const baked: Three[] = [];
    const mine = (m: Three) => {
        if (!own.has(m)) {
            const c = m.clone();
            c.userData = { ...m.userData };
            own.set(m, c);
            if (c.userData.baked) baked.push(c);
        }
        return own.get(m);
    };
    const nodes = new Map<string, Three>();
    group.traverse((o: Three) => {
        const n = (typeof o.userData?.name === 'string' && o.userData.name) || o.name;
        if (n && !nodes.has(n)) nodes.set(n, o);
        if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(mine) : mine(o.material);
    });
    const node = (n: string) => nodes.get(n);
    const markers = indexMarkers(group, name);
    markers.assert(required);
    const rows = new Map<string, FlapRow>();

    const room: BakedRoom = {
        name,
        group,
        markers,
        node,
        baked,
        dim(k) {
            for (const m of baked) m.lightMapIntensity = m.userData.lightMapBase * k;
        },
        shot(role, id) {
            const m = markers.require(role, id);
            const fov = Number(role === 'focus' ? m.props.focus_fov : m.props.fov) || 42;
            return { camera: { ...m.position }, look: lookOf(m), fov };
        },
        door(id) {
            const m = markers.require('door', id);
            const leaf = node(String(m.props.leaf));
            if (!leaf) throw new Error(`${name}: door ${id} names leaf ${m.props.leaf}, which is not in the room`);
            const open = Number(m.props.open) || 1.5;
            const set = (a: number) => {
                leaf.rotation.set(0, a, 0);
            };
            return {
                marker: m,
                leaf,
                at: { x: m.position.x, z: m.position.z },
                get angle() {
                    return leaf.rotation.y;
                },
                set,
                open: async (duration = 1.6) => {
                    await gsap.to(leaf.rotation, { y: open, duration, ease: 'power2.inOut' });
                },
                close: async (duration = 0.8) => {
                    await gsap.to(leaf.rotation, { y: 0, duration, ease: 'power2.in' });
                },
                rattle: async () => {
                    const y = leaf.rotation.y;
                    await gsap
                        .timeline()
                        .to(leaf.rotation, { y: y + 0.035, duration: 0.05 })
                        .to(leaf.rotation, { y: y - 0.01, duration: 0.05 })
                        .to(leaf.rotation, { y: y + 0.025, duration: 0.05 })
                        .to(leaf.rotation, { y, duration: 0.08 });
                },
            };
        },
        lamps() {
            return markers.list('lamp').map((m) => {
                const tube = node(String(m.props.mesh));
                const meshes: Three[] = [];
                tube?.traverse((o: Three) => {
                    if (o.isMesh) meshes.push(o);
                });
                const on = m.props.state !== 'off' && meshes.length > 0;
                /* one material per lamp, so each can flicker on its own */
                const material = on ? meshes[0].material.clone() : null;
                if (material) {
                    material.userData = { ...meshes[0].material.userData };
                    for (const o of meshes) o.material = material;
                }
                const base = material?.userData.colorBase ?? material?.color.clone();
                return {
                    id: m.id,
                    marker: m,
                    on,
                    flicker: Number(m.props.flicker) === 1,
                    material,
                    level(k: number) {
                        if (material) material.color.copy(base).multiplyScalar(Math.max(0, k));
                    },
                };
            });
        },
        clock(id) {
            const m = markers.require('clock', id);
            const hour = node(String(m.props.hour));
            const minute = node(String(m.props.minute));
            const dir = Number(m.props.clockwise ?? 1) === 0 ? 1 : -1; /* clockwise seen from +z is a negative angle */
            return {
                marker: m,
                set(h, mm) {
                    if (minute) minute.rotation.set(0, 0, dir * (mm / 60) * Math.PI * 2);
                    if (hour) hour.rotation.set(0, 0, dir * (((h % 12) + mm / 60) / 12) * Math.PI * 2);
                },
            };
        },
        flapRow(id) {
            /* once per copy: the faces own their geometry, a second call must not clone it again */
            const made = rows.get(id);
            if (made) return made;
            const m = markers.require('flapRow', id);
            const p = m.props;
            const count = Number(p.count) || 0;
            const prefix = String(p.prefix);
            const partial = {
                chars: String(p.atlas_chars ?? ' '),
                cols: Number(p.atlas_cols) || 1,
                rows: Number(p.atlas_rows) || 1,
            };
            const text = String(p.text ?? '');
            const raw: { top: Three; bot: Three; glyph: string }[] = [];
            for (let k = 0; k < count; k++) {
                const top = node(`${prefix}${k}_top`);
                const bot = node(`${prefix}${k}_bot`);
                if (!top || !bot) throw new Error(`${name}: flap row ${id} has no cell ${prefix}${k}_top/_bot`);
                const glyph = String(top.userData.glyph ?? text[k] ?? ' ');
                raw.push({ top, bot, glyph });
            }
            const atlas: FlapAtlas = {
                ...partial,
                vSign: atlasVSign(
                    raw.flatMap((r) => [
                        { mesh: r.top, glyph: r.glyph },
                        { mesh: r.bot, glyph: r.glyph },
                    ]),
                    partial,
                ),
            };
            const cells = raw.map((r) => {
                const top = glyphFace(r.top, atlas, r.glyph);
                const bot = glyphFace(r.bot, atlas, r.glyph);
                return {
                    top,
                    bot,
                    get glyph() {
                        return top.glyph;
                    },
                    show(ch: string) {
                        top.show(ch);
                        bot.show(ch);
                    },
                };
            });
            const row: FlapRow = { id, marker: m, atlas, cells, text: () => cells.map((c) => c.glyph).join('') };
            rows.set(id, row);
            return row;
        },
    };
    return room;
}

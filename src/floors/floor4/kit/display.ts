/* display.ts  -  the letter rows of rooms 2–5 (marker role `display`, artifacts/blender-pipeline.md "Display rows"):
   one mesh per row, one quad per cell, every UV of a quad inside its glyph's atlas cell. The engine's bakedRoom only
   knows split-flap rows (two nodes per cell), so the display rows are read here.

   Cell k is the quad whose vertices lie, in the node's local space, within half a pitch of x = k × pitch (plus
   gap_after[1] after index gap_after[0]). Draco reorders vertices, so cells are found by x, never by vertex order.
   Showing a character moves that quad's UVs by the difference between two atlas cells; lighting it (an atlas with a
   lit bank, `lit_rows` > 0) moves them down by `lit_rows` rows more. The atlas has atlas_rows × (1 + lit) rows in all.
   cellsOf() is pure (plain arrays), so the tests use it. */
import * as THREE from 'three';
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import type { Marker } from '../../../engine/assets/markers.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface DisplayAtlas {
    chars: string;
    cols: number;
    /* rows of one bank */
    rows: number;
    /* rows of the lit bank (0: none) */
    lit: number;
}

export interface DisplayRow {
    id: string;
    marker: Marker;
    mesh: Three;
    count: number;
    atlas: DisplayAtlas;
    /* what each cell shows now */
    readonly text: string;
    readonly litCells: boolean[];
    show(k: number, ch: string, lit?: boolean): void;
    /* the whole row at once (padded with blanks, characters the atlas lacks as '-' or blank) */
    set(text: string): void;
    light(k: number, on: boolean): void;
    /* the centre of cell k in world space */
    cellCentre(k: number): Three;
}

/* which vertices belong to which cell, from their local x */
export function cellsOf(
    xs: ArrayLike<number>,
    count: number,
    pitch: number,
    gap: [number, number] | null = null,
): number[][] {
    const cells: number[][] = Array.from({ length: count }, () => []);
    const centre = (k: number) => k * pitch + (gap && k > gap[0] ? gap[1] : 0);
    for (let i = 0; i < xs.length; i++) {
        const x = xs[i] as number;
        let best = -1;
        let dist = Number.POSITIVE_INFINITY;
        for (let k = 0; k < count; k++) {
            const d = Math.abs(x - centre(k));
            if (d < dist) {
                dist = d;
                best = k;
            }
        }
        if (best >= 0 && dist <= pitch * 0.75) (cells[best] as number[]).push(i);
    }
    return cells;
}

/* Which vertices belong to which cell. The cells of a row touch (a cell is as wide as the pitch), so a vertex on a
   shared edge is as near to one cell as to the next and float noise decides: sort whole triangles by their centre
   instead, and give each cell the vertices of its triangles. */
function cellVertices(geometry: Three, count: number, pitch: number, gap: [number, number] | null): number[][] {
    const pos = geometry.attributes.position;
    const index = geometry.index;
    if (!index) {
        const xs = Array.from({ length: pos.count }, (_, i) => pos.getX(i) as number);
        return cellsOf(xs, count, pitch, gap);
    }
    const tris = index.count / 3;
    const centres = Array.from({ length: tris }, (_, t) => {
        let x = 0;
        for (let j = 0; j < 3; j++) x += pos.getX(index.getX(t * 3 + j));
        return x / 3;
    });
    return cellsOf(centres, count, pitch, gap).map((ts) => {
        const vs = new Set<number>();
        for (const t of ts) for (let j = 0; j < 3; j++) vs.add(index.getX(t * 3 + j));
        return [...vs];
    });
}

/* the atlas index of a character as this atlas can show it */
export function glyphIndex(atlas: Pick<DisplayAtlas, 'chars'>, ch: string): number {
    const up = ch.toUpperCase();
    let i = atlas.chars.indexOf(up);
    if (i < 0) i = atlas.chars.indexOf('-');
    return Math.max(0, i);
}

export function displayRow(room: BakedRoom, id: string): DisplayRow {
    const marker = room.markers.require('display', id);
    const p = marker.props;
    const node = room.node(String(p.node));
    if (!node) throw new Error(`${room.name}: display ${id} names node ${p.node}, which is not in the room`);
    let mesh: Three = null;
    node.traverse((o: Three) => {
        if (!mesh && o.isMesh) mesh = o;
    });
    if (!mesh) throw new Error(`${room.name}: display ${id} has no mesh`);
    /* own geometry: the UVs of this copy of the room change */
    mesh.geometry = mesh.geometry.clone();
    mesh.geometry.userData = {};
    const count = Number(p.count) || 0;
    const pitch = Number(p.pitch) || 0.1;
    const gap = Array.isArray(p.gap_after)
        ? ([Number(p.gap_after[0]), Number(p.gap_after[1])] as [number, number])
        : null;
    const atlas: DisplayAtlas = {
        chars: String(p.atlas_chars ?? ' '),
        cols: Number(p.atlas_cols) || 1,
        rows: Number(p.atlas_rows) || 1,
        lit: Number(p.lit_rows) || 0,
    };
    const total = atlas.rows + atlas.lit;
    const pos = mesh.geometry.attributes.position;
    const uv = mesh.geometry.attributes.uv;
    const cells = cellVertices(mesh.geometry, count, pitch, gap);
    const base = Float32Array.from(uv.array as ArrayLike<number>);
    const text0 = String(p.text ?? '').padEnd(count, ' ');

    /* which way v runs: the baked glyph of each cell sits in row r of the atlas; v = r / total (+1) or upwards (-1) */
    let vSign = 1;
    for (let k = 0; k < count; k++) {
        const vs = cells[k] as number[];
        if (!vs.length) continue;
        const v = vs.reduce((s, i) => s + (base[i * 2 + 1] as number), 0) / vs.length;
        const row = Math.floor(glyphIndex(atlas, text0[k] as string) / atlas.cols);
        const down = Math.floor(v * total);
        const up = total - 1 - down;
        if (down === row && up !== row) {
            vSign = 1;
            break;
        }
        if (up === row && down !== row) {
            vSign = -1;
            break;
        }
    }

    const glyphs = [...text0].map((c) => c);
    const lit = glyphs.map(() => false);
    const baseCell = [...text0].map((c) => glyphIndex(atlas, c));
    const apply = (k: number) => {
        const vs = cells[k];
        if (!vs) return;
        const from = baseCell[k] as number;
        const to = glyphIndex(atlas, glyphs[k] as string);
        const du = ((to % atlas.cols) - (from % atlas.cols)) / atlas.cols;
        const rows =
            Math.floor(to / atlas.cols) - Math.floor(from / atlas.cols) + (lit[k] && atlas.lit ? atlas.lit : 0);
        const dv = (vSign * rows) / total;
        const a = uv.array as Float32Array;
        for (const i of vs) {
            a[i * 2] = (base[i * 2] as number) + du;
            a[i * 2 + 1] = (base[i * 2 + 1] as number) + dv;
        }
        uv.needsUpdate = true;
    };

    const row: DisplayRow = {
        id,
        marker,
        mesh,
        count,
        atlas,
        get text() {
            return glyphs.join('');
        },
        get litCells() {
            return [...lit];
        },
        show(k, ch, on) {
            if (k < 0 || k >= count) return;
            const c = atlas.chars.includes(ch.toUpperCase()) ? ch.toUpperCase() : ch === ' ' ? ' ' : '-';
            if (glyphs[k] === c && (on === undefined || lit[k] === on)) return;
            glyphs[k] = c;
            if (on !== undefined) lit[k] = on;
            apply(k);
        },
        set(text) {
            for (let k = 0; k < count; k++) row.show(k, text[k] ?? ' ');
        },
        light(k, on) {
            if (k < 0 || k >= count || lit[k] === on) return;
            lit[k] = on;
            apply(k);
        },
        cellCentre(k) {
            const vs = cells[k] ?? [];
            const c = { x: 0, y: 0, z: 0 };
            for (const i of vs) {
                c.x += pos.getX(i);
                c.y += pos.getY(i);
                c.z += pos.getZ(i);
            }
            const n = Math.max(1, vs.length);
            mesh.updateWorldMatrix(true, false);
            const v = mesh.localToWorld(new THREE.Vector3(c.x / n, c.y / n, c.z / n));
            return v;
        },
    };
    return row;
}

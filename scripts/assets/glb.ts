/* glb.ts  -  read what the asset check needs straight from a .glb: the JSON chunk (nodes, extras, meshes) and the
   pixel size of each embedded image. No three.js and no decoding: Draco only compresses the vertex data, the node
   tree and its extras stay plain JSON. */
import { readFileSync, statSync } from 'node:fs';

export interface GltfNode {
    name?: string;
    mesh?: number;
    children?: number[];
    extras?: Record<string, unknown>;
}

export interface Gltf {
    nodes?: GltfNode[];
    meshes?: { primitives: { indices?: number; mode?: number; attributes: Record<string, number> }[] }[];
    accessors?: { count: number }[];
    images?: { name?: string; mimeType?: string; bufferView?: number }[];
    bufferViews?: { byteOffset?: number; byteLength: number }[];
    materials?: { name?: string; extras?: Record<string, unknown> }[];
    extensionsUsed?: string[];
}

export interface GlbMarker {
    role: string;
    id: string;
    node: string;
}

export interface GlbInfo {
    bytes: number;
    json: Gltf;
    markers: GlbMarker[];
    triangles: number;
    drawCalls: number;
    images: { name: string; mime: string; width: number; height: number; bytes: number }[];
}

export function readGlb(path: string): { json: Gltf; bin: Buffer } {
    const buf = readFileSync(path);
    if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error(`${path} is not a GLB file`);
    let at = 12;
    let json: Gltf | null = null;
    let bin = Buffer.alloc(0);
    while (at < buf.length) {
        const len = buf.readUInt32LE(at);
        const type = buf.readUInt32LE(at + 4);
        const chunk = buf.subarray(at + 8, at + 8 + len);
        if (type === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8')) as Gltf;
        else if (type === 0x004e4942) bin = chunk;
        at += 8 + len;
    }
    if (!json) throw new Error(`${path} has no JSON chunk`);
    return { json, bin };
}

/** Width and height of a PNG, JPEG or WebP image (0 x 0 if the format is not recognised). */
export function imageSize(b: Buffer): { width: number; height: number } {
    if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47)
        return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
        const kind = b.toString('ascii', 12, 16);
        if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
        if (kind === 'VP8L') {
            const v = b.readUInt32LE(21);
            return { width: (v & 0x3fff) + 1, height: ((v >> 14) & 0x3fff) + 1 };
        }
        if (kind === 'VP8X') return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
    }
    if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
        let i = 2;
        while (i + 9 < b.length) {
            if (b[i] !== 0xff) break;
            const m = b[i + 1];
            const len = b.readUInt16BE(i + 2);
            if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
                return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
            i += 2 + len;
        }
    }
    return { width: 0, height: 0 };
}

export function inspectGlb(path: string): GlbInfo {
    const { json, bin } = readGlb(path);
    const markers: GlbMarker[] = [];
    let triangles = 0;
    let drawCalls = 0;
    for (const n of json.nodes ?? []) {
        const ex = n.extras;
        if (ex && typeof ex.role === 'string' && (typeof ex.id === 'string' || typeof ex.id === 'number'))
            markers.push({ role: ex.role, id: String(ex.id), node: n.name ?? '' });
        if (n.mesh === undefined) continue;
        for (const p of json.meshes?.[n.mesh]?.primitives ?? []) {
            drawCalls++;
            if ((p.mode ?? 4) !== 4) continue;
            const acc = p.indices !== undefined ? json.accessors?.[p.indices] : json.accessors?.[p.attributes.POSITION];
            triangles += Math.floor((acc?.count ?? 0) / 3);
        }
    }
    const images = (json.images ?? []).map((im, k) => {
        const bv = im.bufferView !== undefined ? json.bufferViews?.[im.bufferView] : undefined;
        const data = bv ? bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength) : Buffer.alloc(0);
        return { name: im.name ?? `image${k}`, mime: im.mimeType ?? '?', ...imageSize(data), bytes: data.length };
    });
    return { bytes: statSync(path).size, json, markers, triangles, drawCalls, images };
}

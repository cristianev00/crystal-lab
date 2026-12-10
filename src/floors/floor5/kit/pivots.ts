/* pivots.ts  -  undo three.js's pivot guess on room 4's markers.

   The Blender room gives some markers a custom property `pivot` that says, in words, where the thing hangs from
   (bell.bN "hook", curtain.dN "top", lantern.dN "hook"). three.js r187's GLTFLoader reads an `extras.pivot` as the
   GLTFExporter's pivot pattern (a number triple): it sets node.pivot from it, subtracts it from the node's position
   and zeroes the first child's position. With a word for a pivot that leaves the marker at NaN (the five bells, their
   tags, the lanterns and the curtains vanish) and the bell 0.15 m too high on its cord.

   The engine and the Blender files are not this room's to change, so the room puts them back: once, before the first
   room (a prepare step), the GLB's own JSON chunk is read for every node whose `pivot` is not a number triple
   (its translation, and its first child's); after bakedRoom() each copy gets those transforms back and no pivot.
   (Better, later: rename the property in blender/floor5, e.g. `hang`, and drop this file.) */

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

interface Fix {
    translation: [number, number, number];
    child: string | null;
    childTranslation: [number, number, number];
}

const fixes = new Map<string, Map<string, Fix>>();

interface GltfNode {
    name?: string;
    translation?: number[];
    children?: number[];
    extras?: Record<string, unknown>;
}

const vec = (v: number[] | undefined): [number, number, number] => [v?.[0] ?? 0, v?.[1] ?? 0, v?.[2] ?? 0];

/* the nodes of one GLB whose `pivot` three.js would misread */
export function pivotFixes(json: { nodes?: GltfNode[] }): Map<string, Fix> {
    const out = new Map<string, Fix>();
    const nodes = json.nodes ?? [];
    for (const n of nodes) {
        const p = n.extras?.pivot;
        if (p === undefined || !n.name || !n.children?.length) continue;
        if (Array.isArray(p) && p.length === 3 && p.every((x) => typeof x === 'number')) continue;
        const c = nodes[n.children[0] as number];
        out.set(n.name, {
            translation: vec(n.translation),
            child: c?.name ?? null,
            childTranslation: vec(c?.translation),
        });
    }
    return out;
}

/* read the JSON chunk of a binary glTF */
export function glbJson(buf: ArrayBuffer): { nodes?: GltfNode[] } {
    const view = new DataView(buf);
    const len = view.getUint32(12, true);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len)));
}

/* the prepare step: every room GLB of the floor (the same glob the manifest loads) */
export async function loadPivotFixes(urls: Record<string, string>): Promise<void> {
    await Promise.all(
        Object.entries(urls).map(async ([path, url]) => {
            const name = (path.split('/').pop() as string).replace(/\.glb$/, '');
            try {
                fixes.set(name, pivotFixes(glbJson(await (await fetch(url)).arrayBuffer())));
            } catch (e) {
                console.warn(`room model ${name}: pivots not read`, e);
            }
        }),
    );
}

/* put a copy of the room right (its group, as bakedRoom() made it); returns how many nodes were fixed */
export function fixPivots(name: string, group: Three): number {
    const list = fixes.get(name);
    if (!list?.size) return 0;
    let n = 0;
    group.traverse((o: Three) => {
        const f = list.get(o.userData?.name);
        if (!f) return;
        o.pivot = null;
        o.position.set(...f.translation);
        const c = o.children.find((x: Three) => (x.userData?.name ?? x.name) === f.child);
        c?.position.set(...f.childTranslation);
        n++;
    });
    group.updateMatrixWorld(true);
    return n;
}

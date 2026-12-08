/* gltf.ts  -  ONE glTF loader for every floor, with Draco (about 5x smaller files).
   The decoder ships with three.js and is inlined here, so the single offline file needs no network: its two files
   (the JS wrapper as text, the wasm as a data URL) are handed to the DRACOLoader directly.

   Today Floors 2 and 3 still carry their own copies (src/levels/floor2/assets.js: a plain GLTFLoader without Draco,
   src/levels/floor3/assets.js: makeGLTFLoader(), the same code as below). Those files belong to the room port (step
   2/3 of the migration): there, replace floor3's makeGLTFLoader with this one and floor2's `new GLTFLoader()` with
   makeGLTFLoader() (Draco is only fetched when a file is Draco-compressed, so Floor 2's plain GLBs load the same),
   and load each floor's GLBs with loadGLBs(). Nothing imports this module yet, so no build carries it. */
import dracoWasmUrl from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url';
import dracoWrapper from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?raw';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations (see ../env.d.ts)
type Three = any;

let dracoShared: Three = null;

/* a GLTFLoader that also reads Draco-compressed files; the decoder is set up once and shared */
export function makeGLTFLoader(): Three {
    const loader = new GLTFLoader();
    if (!dracoShared) {
        dracoShared = new DRACOLoader();
        dracoShared._loadLibrary = (_url: string, type: string) =>
            type === 'text' ? Promise.resolve(dracoWrapper) : fetch(dracoWasmUrl).then((r) => r.arrayBuffer());
    }
    loader.setDRACOLoader(dracoShared);
    return loader;
}

export interface LoadedGLB {
    name: string;
    scene: Three;
    animations: Three[];
}

/* Parse every inlined GLB of a floor (the result of import.meta.glob(..., { eager: true, query: '?url',
   import: 'default' })). A file that fails is reported to `onError` and skipped; the others still load. */
export async function loadGLBs(
    urls: Record<string, string>,
    onError: (name: string, error: unknown) => void = () => {},
): Promise<Map<string, LoadedGLB>> {
    const loader = makeGLTFLoader();
    const out = new Map<string, LoadedGLB>();
    await Promise.all(
        Object.entries(urls).map(async ([path, url]) => {
            const name = (path.split('/').pop() as string).replace(/\.glb$/, '');
            try {
                const gltf = await loader.parseAsync(await (await fetch(url)).arrayBuffer(), '');
                out.set(name, { name, scene: gltf.scene, animations: gltf.animations });
            } catch (error) {
                onError(name, error);
            }
        }),
    );
    return out;
}

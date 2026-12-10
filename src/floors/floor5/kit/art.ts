/* art.ts  -  the one model Floor 5 borrows from Floor 4: Felix (src/floors/floor4/art/felix.glb, the project owner's
   own generation, see that folder's LICENSE.txt). Only this file is inlined, not the rest of Floor 4's art and films
   (Floor 4's kit/art.ts globs all of them). loadArt() is one of the floor's prepare steps; a model that fails to load
   is reported and left out, and kit/felix.ts then draws the plain code-made figure. */
import { loadGLBs } from '../../../engine/assets/gltf.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const glbs = import.meta.glob<string>('../../floor4/art/felix.glb', { eager: true, query: '?url', import: 'default' });

export type ModelName = 'felix';

const models = new Map<string, Three>();
let loaded = false;

export async function loadArt(): Promise<void> {
    if (loaded || typeof document === 'undefined') return;
    loaded = true;
    const got = await loadGLBs(glbs, (name, e) => console.warn(`Floor 5 art ${name}:`, e));
    for (const [name, g] of got) {
        g.scene.traverse((o: Three) => {
            if (o.geometry) o.geometry.userData.shared = true;
            for (const m of o.material ? [].concat(o.material) : [])
                if ((m as Three).map) (m as Three).map.userData.shared = true;
        });
        models.set(name, g.scene);
    }
}

/* the loaded model itself: clone it (SkeletonUtils.clone) before adding it to a room */
export const model = (name: ModelName): Three | null => models.get(name) ?? null;

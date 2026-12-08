/* picking.ts  -  which touchable thing of the room (stage.pickables) is under the pointer.
   Moved from src/three/stage.js without changes. */
import * as THREE from 'three';
import type { Stage } from './stage.ts';

export interface Pickable {
    object: unknown;
    react(): unknown;
    busy?: boolean;
}

/* Which touchable thing is under the pointer (or null). Not during close-ups or walking. */
export function hit(stage: Stage, e: PointerEvent): Pickable | null {
    if (!stage.pickables.length || stage.sway < 0.9 || stage.walking > 0) return null;
    const r = stage.container.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    stage.raycaster.setFromCamera(ndc, stage.camera);
    const hits = stage.raycaster.intersectObjects(
        stage.pickables.map((p) => p.object),
        true,
    );
    if (!hits.length) return null;
    let o = hits[0].object;
    while (o) {
        const p = stage.pickables.find((q) => q.object === o);
        if (p) return p;
        o = o.parent;
    }
    return null;
}

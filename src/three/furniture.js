/* Furniture from Kenney's Furniture Kit (CC0, www.kenney.nl — see src/models/KENNEY-LICENSE.txt).
   The .glb files are inlined into the single offline HTML by Vite. They are loaded once at start-up;
   furniture() then clones a model synchronously, so level build() functions stay synchronous.
   Kenney's flat colours are swapped for the shared material roles, so the pieces match the rooms. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { M, contactShadow } from './dressing.js';

const urls = import.meta.glob('../models/*.glb', { eager: true, query: '?url', import: 'default' });
const models = new Map();          /* name -> template Group, bottom-centred at the origin */

const fabricCache = new Map();
const fabric = (color) => {
    if (!fabricCache.has(color)) fabricCache.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.9, envMapIntensity: 0.4 }));
    return fabricCache.get(color);
};
const woodCache = new Map();
const wood = (color) => {
    if (!woodCache.has(color)) woodCache.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.55, envMapIntensity: 0.6 }));
    return woodCache.get(color);
};

export async function loadFurniture() {
    const loader = new GLTFLoader();
    await Promise.all(Object.entries(urls).map(async ([path, url]) => {
        const name = path.split('/').pop().replace(/\.glb$/, '');
        try {
            const buf = await (await fetch(url)).arrayBuffer();
            const gltf = await loader.parseAsync(buf, '');
            const tpl = gltf.scene;
            const box = new THREE.Box3().setFromObject(tpl);
            const c = box.getCenter(new THREE.Vector3());
            tpl.position.set(-c.x, -box.min.y, -c.z);
            const holder = new THREE.Group();
            holder.add(tpl);
            holder.userData.size = box.getSize(new THREE.Vector3());
            models.set(name, holder);
        } catch (err) {
            console.warn('furniture: could not load', name, err);   /* the room still works without it */
        }
    }));
}

/* Material roles by Kenney material name. */
function swap(name, o) {
    const n = (name || '').toLowerCase();
    if (n === 'wood') return o.wood ? wood(o.wood) : M.woodWarm();
    if (n === 'wooddark' || n === '_defaultmat') return M.woodDark();
    if (n.startsWith('carpet')) return n.includes('white') ? M.paper() : fabric(o.fabric || '#6b2430');
    if (n === 'metaldark') return M.darkMetal();
    if (n.startsWith('metal')) return o.metal === 'brass' ? M.brass() : M.steel();
    if (n === 'lamp') return M.lampGlow();
    if (n === 'plant') return M.leaf();
    return M.woodDark();
}

/**
 * Place a Kenney model. Kenney's units are about half real size, hence scale 2.
 * Options: x, y, z, rotY, scale, wood (colour), fabric (colour), metal ('steel' | 'brass'), shadow.
 * Returns the placed group, or null if the model is missing.
 */
export function furniture(parent, name, { x = 0, y = 0, z = 0, rotY = 0, scale = 2, shadow = true, ...o } = {}) {
    const tpl = models.get(name);
    if (!tpl) return null;
    const g = tpl.clone(true);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.scale.setScalar(scale);
    g.traverse((m) => {
        if (!m.isMesh) return;
        m.material = Array.isArray(m.material) ? m.material.map((k) => swap(k.name, o)) : swap(m.material.name, o);
        m.castShadow = true;
        m.receiveShadow = true;
    });
    parent.add(g);
    if (shadow && y === 0) {
        const s = tpl.userData.size;
        const w = Math.max(s.x, s.z) * scale * 1.15;
        contactShadow(parent, x, z, w, w);
    }
    return g;
}

/* assets.js  -  Floor 2's real models and surfaces, from Poly Haven (CC0, polyhaven.com; see src/models2/POLYHAVEN-LICENSE.txt).
   Each model was slimmed in Blender (fewer triangles, 512 px textures, one .glb) so weak lab PCs can run it.
   They are inlined into the single offline HTML, loaded once at start-up, and cloned synchronously by the rooms.
   If a model is missing, place() returns null and the room keeps its simple stand-in. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
import { contactShadow } from '../../three/dressing.js';
import { sound } from '../../sound.js';
import { beam, glow } from './light.js';

const glbs = import.meta.glob('../../models2/*.glb', { eager: true, query: '?url', import: 'default' });
const jpgs = import.meta.glob('../../models2/*.jpg', { eager: true, query: '?url', import: 'default' });
const models = new Map();
const rooms = new Map();          /* whole rooms built in Blender: name -> { scene, animations } */

export async function loadAssets() {
    const loader = new GLTFLoader();
    await Promise.all(Object.entries(glbs).map(async ([path, url]) => {
        const name = path.split('/').pop().replace(/\.glb$/, '');
        try {
            const gltf = await loader.parseAsync(await (await fetch(url)).arrayBuffer(), '');
            const tpl = gltf.scene;
            if (name.startsWith('room')) { rooms.set(name, { scene: tpl, animations: gltf.animations }); return; }
            tpl.traverse((m) => {
                if (!m.isMesh) return;
                m.castShadow = true;
                m.receiveShadow = true;
                const mats = Array.isArray(m.material) ? m.material : [m.material];
                for (const k of mats) k.envMapIntensity = 0.8;
            });
            const box = new THREE.Box3().setFromObject(tpl);
            const c = box.getCenter(new THREE.Vector3());
            tpl.position.set(-c.x, -box.min.y, -c.z);
            const holder = new THREE.Group();
            holder.add(tpl);
            holder.userData.size = box.getSize(new THREE.Vector3());
            models.set(name, holder);
        } catch (err) {
            console.warn('floor 2: could not load', name, err);
        }
    }));
}

export const has = (name) => models.has(name) || rooms.has(name);

/* Place a model, bottom-centred. Give height (metres) or width, or a plain scale. */
export function place(parent, name, { x = 0, y = 0, z = 0, rotY = 0, height, width, scale = 1, fit, shadow = true } = {}) {
    const tpl = models.get(name);
    if (!tpl) return null;
    const size = tpl.userData.size;
    const s = height ? height / size.y : width ? width / Math.max(size.x, size.z) : scale;
    const g = tpl.clone(true);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    if (fit) g.scale.set(fit[0] / size.x, fit[1] / size.y, fit[2] / size.z); else g.scale.setScalar(s);
    parent.add(g);
    if (shadow && y === 0) contactShadow(parent, x, z, Math.max(size.x, size.z) * s * 1.2);
    return g;
}

/* Swap the simple cone shade of a pendant() for a real lamp model, keeping its bulb and lights.
   kind 'industrial': the caged factory lamp (workshop rooms), its light falls in a cone to the floor.
   kind 'lantern': an old wooden lantern on a chain (the bell room, the study), glowing all round like a flame. */
export function dressLamp(lamp, kind = 'industrial') {
    const lantern = kind === 'lantern';
    const tpl = models.get(lantern ? 'wooden_lantern_01' : 'hanging_industrial_lamp');
    if (!tpl) return;
    const [cordMesh, shade, bulb] = lamp.group.children;
    cordMesh.visible = false;
    shade.visible = false;
    const g = tpl.clone(true);
    if (lantern) {
        g.scale.setScalar(1.15);
        const bb = new THREE.Box3().setFromObject(g);
        const c = bb.getCenter(new THREE.Vector3());
        g.position.set(-c.x, bulb.position.y - c.y + 0.03, -c.z);      /* the flame sits in the middle of the glass */
        bulb.scale.setScalar(0.35);                                      /* a small flame, not a bulb */
        g.traverse((m) => {                                              /* the glass panes glow with the flame inside */
            if (!m.isMesh || !/glass/i.test(m.material.name)) return;
            m.material = m.material.clone();
            Object.assign(m.material, { transparent: true, opacity: 0.55, depthWrite: false });
            m.material.emissive = new THREE.Color('#ff9d45');
            m.material.emissiveIntensity = 0.9;
        });
        const top = bulb.position.y + (bb.max.y - c.y) + 0.03;
        const chainMat = new THREE.MeshStandardMaterial({ color: '#2a2622', metalness: 0.8, roughness: 0.45 });
        const hang = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, -top, 6), chainMat);
        hang.position.y = top / 2;                                       /* from the lantern's ring up to the ceiling */
        lamp.group.add(hang);
    } else {
        g.scale.setScalar(0.8);
        g.position.y = bulb.position.y - 0.12;      /* the shade's rim sits just under the bulb; the chain runs up through the ceiling */
    }
    lamp.group.add(g);
    /* visible light that follows the bulb's flicker: the caged lamp throws a soft cone through the dust to the floor;
       the lantern glows round its glass */
    const bulbMat = bulb.material;
    const level = () => Math.min(1, bulbMat.emissiveIntensity / 1.4);
    const halo = glow(lantern ? 0.9 : 0.55, lantern ? '#ffb45e' : '#ffc27a', 0.5);
    halo.position.y = bulb.position.y - 0.02;
    halo.onBeforeRender = () => { halo.material.opacity = (lantern ? 0.6 : 0.5) * level(); };
    lamp.group.add(halo);
    if (lantern) return;
    const drop = lamp.group.position.y + bulb.position.y - 0.15;
    const cone = beam([0, bulb.position.y - 0.12, 0], [0, bulb.position.y - 0.12 - drop, 0], { radius: 1.0, top: 0.16, opacity: 0.07 });
    lamp.group.add(cone);
    const tick = cone.onBeforeRender;
    cone.onBeforeRender = (...a) => { tick(...a); cone.material.uniforms.uOpacity.value = 0.07 * level(); };
}

/* Real surfaces for the tower: bronze-tinted metal plates on the walls, dark oak on the floor. */
const texCache = new Map();
function tex(name, repeat, color = true) {
    const key = `${name}|${repeat}`;
    if (texCache.has(key)) return texCache.get(key);
    const url = Object.entries(jpgs).find(([p]) => p.endsWith(`/${name}.jpg`))?.[1];
    if (!url) return null;
    const t = new THREE.TextureLoader().load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    t.anisotropy = 4;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, t);
    return t;
}

export function towerSurfaces(roomGroup, { w = 6, d = 5, tint = '#e8a878' } = {}) {
    const wallMap = tex('metal_plate_02_Diffuse', [w / 1.5, 2]);
    const wallNor = tex('metal_plate_02_nor_gl', [w / 1.5, 2], false);
    const floorMap = tex('dark_wooden_planks_Diffuse', [w / 2, d / 2]);
    const floorNor = tex('dark_wooden_planks_nor_gl', [w / 2, d / 2], false);
    if (!wallMap || !floorMap) return;
    roomGroup.traverse((m) => {
        if (!m.isMesh || !m.material.map) return;
        const isFloor = Math.abs(m.rotation.x + Math.PI / 2) < 0.01;
        if (isFloor) {
            m.material.map = floorMap;
            m.material.normalMap = floorNor;
            m.material.color.set('#a8826a');
            m.material.roughness = 0.75;
        } else {
            m.material.map = wallMap;
            m.material.normalMap = wallNor;
            m.material.color.set(tint);
            m.material.metalness = 0.3;
            m.material.roughness = 0.5;
        }
        m.material.needsUpdate = true;
    });
}

/* ------------------------------------------------------------------ rooms built in Blender */

/* A room exported from Blender (see blender/build_room1.py): its walls, floor and furniture carry
   baked light (a lightmap on the second UV set) and ignore live lamps; the named moving parts stay
   live. Returns null if the room file is missing, so the level can fall back to its built-in version.
   tints: material name -> colour, applied on top of the texture (the bake stores light, not colour). */
export function bakedRoom(name, { light = 6.5, doorLight = '#ffc47a' } = {}) {
    const raw = rooms.get(name);
    if (!raw) return null;
    const tune = Number(new URLSearchParams(location.search).get('lm'));   /* QA knob: ?lm=6 tries another baked-light strength */
    if (tune > 0) light = tune;
    const root = raw.scene.clone(true);
    const lightMap = tex(`${name}_lightmap`, [1, 1]);
    if (lightMap) { lightMap.flipY = false; lightMap.channel = 1; lightMap.wrapS = lightMap.wrapT = THREE.ClampToEdgeWrapping; }
    /* the rooms are exported without their tiled textures; the shared copies are applied here by material name */
    const surface = {
        plates: [tex('metal_plate_02_Diffuse', [1, 1]), '#e8a878'],
        floor: [tex('dark_wooden_planks_Diffuse', [1, 1]), '#a8826a'],
        oak: [tex('dark_wooden_planks_Diffuse', [1, 1]), '#7a5238'],
    };
    const fromModel = (matName) => {
        for (const tpl of models.values()) {
            let found = null;
            tpl.traverse((m) => { if (!found && m.isMesh && m.material.name === matName && m.material.map) found = m.material.map; });
            if (found) return found;
        }
        return null;
    };
    const nodes = {};
    root.traverse((o) => { if (o.name) nodes[o.name] = o; });
    nodes.room_static.traverse((m) => {
        if (!m.isMesh) return;
        const old = m.material;
        const known = surface[old.name];
        const map = known ? known[0] : fromModel(old.name.replace(/\.\d+$/, ''));
        m.material = new THREE.MeshBasicMaterial({
            name: old.name,
            map,
            color: known ? new THREE.Color(known[1]) : map ? new THREE.Color('#ffffff') : old.color.clone(),
            lightMap,
            lightMapIntensity: light,
        });
        m.castShadow = false;
        m.receiveShadow = false;
    });
    root.traverse((m) => {
        if (!m.isMesh || m.material.isMeshBasicMaterial) return;
        const known = surface[m.material.name];          /* moving parts made of oak or plates get the shared texture too */
        if (known && known[0]) { m.material = m.material.clone(); m.material.map = known[0]; m.material.color.set(known[1]); m.material.needsUpdate = true; }
        m.castShadow = true;
        m.receiveShadow = true;
        m.material.envMapIntensity = 1.0;
    });

    /* the door: the door_open clip from Blender (the wheel turns, then the door swings) */
    const mixer = new THREE.AnimationMixer(root);
    const clip = raw.animations.find((a) => a.name === 'door_open');
    const action = clip ? mixer.clipAction(clip) : null;
    if (action) { action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; }
    const hinge = nodes.door_hinge;
    const rest = new Map();                         /* every node's starting pose, so reset() undoes all clips */
    root.traverse((o) => rest.set(o, { p: o.position.clone(), q: o.quaternion.clone() }));
    const glow = new THREE.PointLight(doorLight, 0, 6, 1.6);
    glow.position.copy(hinge.position).add(new THREE.Vector3(0.5, 1.4, 0.6));
    root.add(glow);
    const exit = {
        async open() {
            sound('creak', { rate: 0.8 });
            if (action) { action.reset().play(); }
            gsap.delayedCall(0.8, () => { sound('clank'); sound('latch'); sound('ironDoor', { volume: 0.55, delay: 0.1 }); });
            gsap.to(glow, { intensity: 2.2, delay: 0.8, duration: 1.2 });
            await new Promise((r) => gsap.delayedCall(clip ? clip.duration : 1, r));
        },
        async rattle() {
            sound('latch'); sound('latch', { delay: 0.26, rate: 0.9 }); sound('thud', { delay: 0.12, volume: 0.4 });
            const tl = gsap.timeline();
            for (let i = 0; i < 4; i++) tl.to(hinge.rotation, { y: -0.035, duration: 0.06, ease: 'power2.out' }).to(hinge.rotation, { y: 0, duration: 0.07, ease: 'power2.in' });
            await tl;
        },
        close() {
            mixer.stopAllAction();
            for (const [o, pose] of rest) { o.position.copy(pose.p); o.quaternion.copy(pose.q); }
            glow.intensity = 0;
        },
        frame: (dt) => mixer.update(dt),
    };
    /* touching the closed door: it is locked, it rattles */
    exit.pickable = { object: nodes.door_leaf, react: () => (Math.abs(hinge.rotation.y) < 0.05 && !(action && action.isRunning()) ? exit.rattle() : null) };
    /* play another clip made in Blender (latch_open, box_open …); resolves when it ends */
    const clips = {};
    const play = (clipName) => {
        const c = raw.animations.find((a) => a.name === clipName);
        if (!c) return Promise.resolve();
        const act = clips[clipName] || (clips[clipName] = mixer.clipAction(c));
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
        act.reset().play();
        return new Promise((r) => gsap.delayedCall(c.duration, r));
    };
    const stop = (clipName) => { if (clips[clipName]) clips[clipName].stop(); };
    return { root, nodes, exit, play, stop };
}

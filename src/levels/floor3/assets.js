/* assets.js  -  Floor 3's rooms (built and light-baked in Blender: blender/music.py, blender/rooms3/) and surfaces.
   A copy of Floor 2's loader that reads src/models3, so each floor's file only carries its own models.
   The wallpaper is a damask pattern drawn in code; the wood is Poly Haven's dark planks (CC0). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import dracoWrapper from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?raw';
import dracoWasmUrl from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url';
import { gsap } from 'gsap';
import { contactShadow } from '../../three/dressing.js';
import { sound } from '../../sound.js';
import { beam, glow } from '../floor2/light.js';

const glbs = import.meta.glob('../../models3/*.glb', { eager: true, query: '?url', import: 'default' });
const jpgs = import.meta.glob('../../models3/*.jpg', { eager: true, query: '?url', import: 'default' });
const models = new Map();
/* some Poly Haven woods are very dark under candlelight: lift them a little so they read */
/* Clara's portrait (src/models3/clara_portrait.jpg) replaces the painting in the gilt frame */
const PAINT = { fancy_picture_frame_01_canvas: 'clara_portrait' };
const LIFT = { ClassicConsole_01: 2.0, GothicCabinet_01: 1.6, sofa_03: 1.3 };
const rooms = new Map();          /* whole rooms built in Blender: name -> { scene, animations } */

/* a glTF loader that reads Draco-compressed files (about 5x smaller). The decoder ships with three.js and is inlined
   here, so the single offline file needs no network: its two files are handed to the loader directly. */
let dracoShared = null;
export function makeGLTFLoader() {
    const loader = new GLTFLoader();
    if (!dracoShared) {
        dracoShared = new DRACOLoader();
        dracoShared._loadLibrary = (url, type) => (type === 'text'
            ? Promise.resolve(dracoWrapper)
            : fetch(dracoWasmUrl).then((r) => r.arrayBuffer()));
    }
    loader.setDRACOLoader(dracoShared);
    return loader;
}

export async function loadAssets() {
    const loader = makeGLTFLoader();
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
            console.warn('floor 3: could not load', name, err);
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

/* The music room's wallpaper: a deep wine-red damask, drawn once on a canvas (tiles seamlessly). */
let damaskTex = null;
function damask() {
    if (damaskTex) return damaskTex;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#5a1c22'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(200,140,90,0.16)';
    const motif = (cx, cy, s) => {                 /* a simple damask flower: petals round a centre, a stem and two leaves */
        for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            g.beginPath(); g.ellipse(cx + Math.cos(a) * 14 * s, cy + Math.sin(a) * 14 * s, 9 * s, 5 * s, a, 0, Math.PI * 2); g.fill();
        }
        g.beginPath(); g.arc(cx, cy, 6 * s, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(cx - 16 * s, cy + 34 * s, 12 * s, 5 * s, -0.6, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(cx + 16 * s, cy + 34 * s, 12 * s, 5 * s, 0.6, 0, Math.PI * 2); g.fill();
        g.fillRect(cx - 1.5 * s, cy + 10 * s, 3 * s, 36 * s);
    };
    for (const [x, y] of [[64, 54], [192, 54], [0, 182], [128, 182], [256, 182]]) motif(x, y, 1.4);
    damaskTex = new THREE.CanvasTexture(c);
    damaskTex.colorSpace = THREE.SRGBColorSpace;
    damaskTex.wrapS = damaskTex.wrapT = THREE.RepeatWrapping;
    damaskTex.anisotropy = 4;
    damaskTex.userData.shared = true;
    return damaskTex;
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
    const lmap = (file) => {
        const t = tex(file, [1, 1]);
        if (t) { t.flipY = false; t.channel = 1; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
        return t;
    };
    /* two baked meshes: the architecture (room_static) and the fine detail (room_detail), each with its own lightmap */
    const baked = [['room_static', lmap(`${name}_lightmap`)], ['room_detail', lmap(`${name}_detail_lightmap`)]];
    /* the rooms are exported without their tiled textures; the shared copies are applied here by material name */
    const surface = {
        wallpaper: [damask(), '#ffffff'],
        /* Poly Haven CC0, tinted to match the Blender materials (blender/music.py) */
        floor: [tex('herringbone_parquet_Diffuse', [1, 1]), '#cfbbad'],
        oak: [tex('lacquered_cherry_wood_Diffuse', [1, 1]), '#f2e4d8'],
        panel: [tex('lacquered_cherry_wood_Diffuse', [1, 1]), '#e6d4c6'],
        ceiling: [tex('dark_paneled_wood_Diffuse', [1, 1]), '#dacdc4'],
        velvet: [tex('velour_velvet_Diffuse', [1, 1]), '#823f4d'],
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
    for (const [node, lightMap] of baked) nodes[node]?.traverse((m) => {
        if (!m.isMesh) return;
        const old = m.material;
        const base = old.name.replace(/\.\d+$/, '');      /* Blender may export 'oak' as 'oak.001' */
        const known = surface[base];
        let map = known ? known[0] : fromModel(base);
        if (PAINT[base]) {                                /* our own picture in a Poly Haven frame (if it has been made) */
            const own = tex(PAINT[base], [1, 1]);
            if (own) { own.flipY = false; own.wrapS = own.wrapT = THREE.ClampToEdgeWrapping; map = own; }
        }
        m.material = new THREE.MeshBasicMaterial({
            name: old.name,
            map,
            color: known ? new THREE.Color(known[1]) : map ? new THREE.Color('#ffffff').multiplyScalar(LIFT[base] || 1) : old.color.clone(),
            lightMap,
            lightMapIntensity: light,
            /* leaf cards (the palm) and other cut-out textures: keep the holes */
            alphaTest: (old.transparent || old.alphaTest > 0 || old.alphaMap) ? 0.5 : 0,
            transparent: false,
            side: (old.transparent || old.alphaTest > 0) ? THREE.DoubleSide : THREE.FrontSide,
        });
        m.castShadow = false;
        m.receiveShadow = false;
    });
    root.traverse((m) => {
        if (!m.isMesh || m.material.isMeshBasicMaterial) return;
        const known = surface[m.material.name.replace(/\.\d+$/, '')];   /* moving parts made of oak or plates get the shared texture too */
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

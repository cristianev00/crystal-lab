/* haunt.js  -  the clockmaker's ghost (Floor 2).
   The clockmaker never left the tower: his ghost repeats the same moment again and again, a loop with no update.
   Every loop the students fix weakens his loop; the bonus room breaks it and he is set free.

   The ghost is a veiled figure made with Blender's cloth simulation (blender/build_ghost.py), drawn with a
   see-through shader that glows at its edges. His shadow is a silhouette rendered in Blender.
   He lives in each room's Blender scene (node ghost_root) and his one repeated moment is the Blender clip
   'ghost_loop': a few steps, a look at his pocket watch, a shake, another look. Always on; classroom-friendly
   (glimpses and shadows, no screams). */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { sparks } from '../../three/kit.js';
import { sound } from '../../sound.js';

const shadowUrl = Object.values(import.meta.glob('../../models2/ghost_shadow.png', { eager: true, query: '?url', import: 'default' }))[0];

/* how strong the haunting is: 1 on a fresh floor, fading as rooms are solved, 0 once the bonus is solved */
function strength() {
    let solved = [];
    try { solved = JSON.parse(localStorage.getItem('escape2b.solved') || '[]'); } catch { /* private window */ }   /* the save slot of floors.js */
    if (solved.includes(6)) return 0;
    return Math.max(0.35, 1 - solved.length * 0.13);
}

const vertex = /* glsl */`
    uniform float uTime;
    varying vec3 vNormalV;
    varying vec3 vViewDir;
    varying float vY;
    void main() {
        vec3 p = position;
        p.x += sin(uTime * 1.3 + p.y * 3.0) * 0.015 * smoothstep(1.2, 0.0, p.y);   /* the hem drifts */
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        vY = p.y;
        gl_Position = projectionMatrix * mv;
    }`;
const fragment = /* glsl */`
    uniform float uTime;
    uniform float uOpacity;
    uniform vec3 uColor;
    varying vec3 vNormalV;
    varying vec3 vViewDir;
    varying float vY;
    void main() {
        float rim = 1.0 - abs(dot(normalize(vNormalV), normalize(vViewDir)));
        float glow = pow(rim, 1.6) * 0.9 + 0.07;
        float flicker = 0.85 + 0.15 * sin(uTime * 17.0) * sin(uTime * 5.3);
        float hem = smoothstep(0.0, 0.45, vY);                       /* the feet dissolve into the floor */
        float a = glow * flicker * hem * uOpacity;
        gl_FragColor = vec4(uColor * (0.6 + rim), a);
    }`;

/* baked: the room from bakedRoom() (its ghost_root node and play()); wall: { x0, x1, z } where his shadow
   crosses; lamp: a pendant() that stutters when the shadow passes; poltergeist(): a room-specific touch
   (the bell sways by itself, a lamp lights by itself, the clock hand runs backwards …). */
export function haunting(group, { baked, wall, lamp = null, poltergeist = null } = {}) {
    const power = strength();

    const uniforms = { uTime: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color('#bcd8ff') } };
    const veil = new THREE.ShaderMaterial({
        uniforms, vertexShader: vertex, fragmentShader: fragment,
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#cfe9ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const ghost = baked.nodes.ghost_root || null;
    const spot = ghost ? { x: ghost.position.x, z: ghost.position.z } : null;
    const watchMat = new THREE.MeshBasicMaterial({ color: '#e8d6a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    if (ghost && baked.nodes.ghost_watch) baked.nodes.ghost_watch.visible = false;   /* the watch read as a white blob: his gesture says enough */
    if (ghost) {
        ghost.traverse((m) => {
            if (!m.isMesh) return;
            m.material = m.name.startsWith('ghost_eye') ? eyeMat : m.name.startsWith('watch') ? watchMat : veil;
            m.castShadow = false;
            m.receiveShadow = false;
            m.renderOrder = 5;
        });
        ghost.visible = false;
    }
    const cold = new THREE.PointLight('#9fc4ff', 0, 3, 2);
    group.add(cold);
    /* he floats: a holder above his Blender clip that bobs and drifts a little, and lets him rise out of the floor
       as he appears and sink back as he fades (the clip itself still plays his steps and his look at the watch) */
    const float = new THREE.Group();
    const rise = { v: 0 };
    if (ghost) { ghost.parent.add(float); float.add(ghost); }

    let shadow = null;
    if (wall && shadowUrl) {
        const tex = new THREE.TextureLoader().load(shadowUrl);
        tex.colorSpace = THREE.SRGBColorSpace;
        shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.8), new THREE.MeshBasicMaterial({ map: tex, color: '#000000', transparent: true, opacity: 0, depthWrite: false }));
        shadow.position.set(wall.x0, 1.35, wall.z);
        shadow.renderOrder = 4;
        group.add(shadow);
    }

    if (ghost) cold.position.set(spot.x, 1.4, spot.z + 0.3);
    let busy = false;
    let next = 3 + Math.random() * 3;               /* he shows himself soon after you walk in */
    /* a visit: he walks to the room's device and, as he bends over it, the device reacts (he causes it) */
    const kinds = ghost ? ['visit', shadow && 'shadow', 'visit'].filter(Boolean) : [shadow && 'shadow', poltergeist && 'poltergeist'].filter(Boolean);
    let turn = 0;

    /* he appears and lives his one moment again (the Blender clip 'ghost_loop'): a few steps,
       a look at his pocket watch, a shake, another look. Every glimpse is exactly the same. */
    async function glimpse(p = power) {                 /* p: how clearly he shows (his strength, or more when he guides) */
        ghost.visible = true;
        gsap.fromTo(rise, { v: -0.3 }, { v: 0, duration: 1.1, ease: 'power2.out' });   /* he rises out of the floor */
        sound('whisper', { volume: 0.32 * p, rate: 0.92 });                 /* a breath of a whisper, barely there */
        gsap.to(cold, { intensity: 1.2 * p, duration: 0.5 });
        gsap.to(eyeMat, { opacity: 0.9 * p, duration: 0.5, delay: 0.3 });
        gsap.to(watchMat, { opacity: 0.8 * p, duration: 0.5 });
        gsap.to(uniforms.uOpacity, { value: 0.6 * p, duration: 0.6 });
        gsap.delayedCall(2.2, () => sound('tickReal', { volume: 0.25 * p, rate: 1.5 }));   /* his pocket watch */
        gsap.delayedCall(3.2, () => sound('tickReal', { volume: 0.25 * p, rate: 1.5 }));
        await baked.play('ghost_loop');
        gsap.to(eyeMat, { opacity: 0, duration: 0.3 });
        gsap.to(watchMat, { opacity: 0, duration: 0.4 });
        gsap.to(cold, { intensity: 0, duration: 0.8 });
        gsap.to(rise, { v: -0.18, duration: 0.8, ease: 'power1.in' });          /* and sinks away */
        await gsap.to(uniforms.uOpacity, { value: 0, duration: 0.8 });
        ghost.visible = false;
    }

    async function visit() {
        const walk = glimpse();
        if (poltergeist) gsap.delayedCall(2.2, () => { Promise.resolve(poltergeist(power)).catch(() => {}); });
        await walk;
    }

    /* the lamp stutters and his shadow crosses the wall */
    async function shadowPass() {
        if (lamp) [false, true, false].forEach((on, k) => gsap.delayedCall(k * 0.08, () => lamp.set(on, true)));
        sound('bulb2', { volume: 0.25 });
        shadow.position.x = wall.x0;
        gsap.to(shadow.material, { opacity: 0.95 * power, duration: 0.3 });
        await gsap.to(shadow.position, { x: wall.x1, duration: 2.6, ease: 'none' });
        await gsap.to(shadow.material, { opacity: 0, duration: 0.4 });
        if (lamp) lamp.set(true, true);
    }

    /* QA hook (threejs-qa-release): trigger a scare on demand instead of waiting for it */
    window.__HAUNT__ = { visit: () => ghost && visit(), glimpse: () => ghost && glimpse(), shadow: () => shadow && shadowPass(), poltergeist: () => poltergeist && poltergeist(power) };

    return {
        frame(dt, t) {
            uniforms.uTime.value = t;
            float.position.set(Math.sin(t * 0.55) * 0.035, Math.sin(t * 1.25) * 0.04 + rise.v, Math.sin(t * 0.4 + 1) * 0.02);   /* floating, never still */
            float.scale.y = 1 + Math.sin(t * 1.05) * 0.012;                                                           /* the veil breathes */
            if (busy || power === 0 || kinds.length === 0) return;
            next -= dt;
            if (next > 0) return;
            next = (12 + Math.random() * 8) / power;
            busy = true;
            const kind = kinds[turn++ % kinds.length];
            const done = () => { busy = false; };
            if (kind === 'visit') visit().then(done);
            else if (kind === 'glimpse') glimpse().then(done);
            else if (kind === 'shadow') shadowPass().then(done);
            else Promise.resolve(poltergeist(power)).then(done);
        },
        /* show himself now (a room can ask for it, e.g. to lead stuck students to a clue); false if he is busy */
        async appear() {
            if (!ghost || busy) return false;
            busy = true;
            await glimpse(Math.max(power, 0.85));              /* he wants to be found: clear even when faint */
            busy = false;
            next = (12 + Math.random() * 8) / power;
            return true;
        },
        /* the ending: he stands still, looks at you, and rises away as light */
        async free(at) {
            if (!ghost) return;
            busy = true;
            gsap.killTweensOf(rise); rise.v = 0;              /* he stands on the floor for his farewell */
            const p = at || spot;
            baked.stop('ghost_loop');
            ghost.position.set(p.x, 0, p.z);
            ghost.rotation.set(0, 0, 0);
            ghost.visible = true;
            gsap.to(watchMat, { opacity: 1, duration: 0.8 });
            sound('wail', { volume: 0.18, rate: 1.1 });              /* far away and faint: a sigh rather than a scream */
            gsap.to(cold, { intensity: 2, duration: 1 });
            gsap.to(eyeMat, { opacity: 1, duration: 0.8 });
            await gsap.to(uniforms.uOpacity, { value: 1.2, duration: 1.2 });
            await new Promise((r) => gsap.delayedCall(1.2, r));
            sparks(group, new THREE.Vector3(p.x, 1.2, p.z), { count: 60, color: '#d8ecff', speed: 0.5, size: 0.05, gravity: 0.6, life: 2.2 });
            sound('chime', { volume: 0.5 });
            gsap.to(ghost.position, { y: 0.8, duration: 2.4, ease: 'power1.in' });
            gsap.to(eyeMat, { opacity: 0, duration: 1.6 });
            gsap.to(watchMat, { opacity: 0, duration: 1.6 });
            gsap.to(cold, { intensity: 0, duration: 2.4 });
            await gsap.to(uniforms.uOpacity, { value: 0, duration: 2.4 });
            ghost.visible = false;
        },
    };
}

/* ghost.js  -  Clara, the clockmaker's sister, as the players see her: a glowing sepia etching, the same drawing
   style as her brother on the Class 1 slides. Each pose is an image on a pure black background
   (src/models3/ghost_piano.png, ghost_sing.png, ghost_pass.png). It is drawn on a card that always faces the camera,
   with additive blending, so the black disappears and only she glows. The smoky bottom of the drawing ripples
   slowly and she breathes. A pose with no image yet is simply not shown, so the rooms work without them.

   const clara = ghostFigure(group, 'piano', { at: [x, y, z], height: 1.1 });
   group.add happens inside; clara.frame goes in the room's frames; clara.show(seconds) / clara.hide(seconds). */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { makeGLTFLoader } from './assets.js';

const files = import.meta.glob('../../models3/ghost_*.{png,jpg}', { eager: true, query: '?url', import: 'default' });
const url = (pose) => Object.entries(files).find(([p]) => p.includes(`/ghost_${pose}.`))?.[1] || null;
export const hasGhost = (pose) => !!url(pose);

const cache = new Map();
function texture(pose) {
    if (!cache.has(pose)) {
        const t = new THREE.TextureLoader().load(url(pose));
        t.colorSpace = THREE.SRGBColorSpace;
        t.userData.shared = true;
        cache.set(pose, t);
    }
    return cache.get(pose);
}

const vertex = /* glsl */`
    varying vec2 vUv;
    void main() {
        vUv = uv;
        /* a card that always faces the camera, standing up (it only turns about its vertical axis) */
        vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 scale = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), 1.0);
        centre.xy += position.xy * scale.xy;
        gl_Position = projectionMatrix * centre;
    }`;
const fragment = /* glsl */`
    uniform sampler2D map;
    uniform float uTime, uOpacity, uAspect;
    uniform vec3 uTint;
    varying vec2 vUv;
    void main() {
        vec2 uv = vUv;
        float low = 1.0 - smoothstep(0.0, 0.45, uv.y);                    /* the smoke at the bottom moves the most */
        uv.x += low * 0.018 * sin(uv.y * 14.0 + uTime * 1.3) + 0.004 * sin(uv.y * 31.0 - uTime * 2.1);
        uv.y += low * 0.008 * sin(uv.x * 9.0 + uTime * 0.9);
        vec3 c = texture2D(map, uv).rgb;
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        float edge = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x) * smoothstep(1.0, 0.95, vUv.y);
        float fadeLow = smoothstep(0.0, 0.18, vUv.y);                     /* she dissolves into nothing at the bottom */
        float flicker = 0.93 + 0.07 * sin(uTime * 7.3) * sin(uTime * 3.1);
        gl_FragColor = vec4(c * uTint * uOpacity * edge * fadeLow * flicker, 1.0);
        if (lum * uOpacity < 0.004) discard;
    }`;

/* pose: 'piano' | 'sing' | 'pass'. at: where the bottom-centre of the card stands. height: metres. */
export function ghostFigure(group, pose, { at = [0, 0, 0], height = 1.2, tint = '#ffe9c8', opacity = 0.9 } = {}) {
    const api = { ok: false, frame: () => {}, show: async () => {}, hide: async () => {}, set: () => {}, mesh: null };
    if (!hasGhost(pose)) return api;
    const map = texture(pose);
    const mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: map }, uTime: { value: 0 }, uOpacity: { value: 0 }, uAspect: { value: 0.75 }, uTint: { value: new THREE.Color(tint) } },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.translate(0, 0.5, 0);                                  /* the card's origin is its bottom centre */
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...at);
    mesh.renderOrder = 5;
    mesh.frustumCulled = false;
    const fit = () => { const img = map.image; const aspect = img && img.width ? img.width / img.height : 0.75; mesh.scale.set(height * aspect, height, 1); };
    fit();
    if (!map.image?.width) map.onUpdate = fit;
    mesh.visible = false;
    group.add(mesh);
    const base = mesh.position.y;
    const state = { o: 0 };
    const apply = () => { mat.uniforms.uOpacity.value = state.o * opacity; mesh.visible = state.o > 0.001; };
    Object.assign(api, {
        ok: true,
        mesh,
        frame(dt, t) {
            mat.uniforms.uTime.value = t;
            mesh.position.y = base + Math.sin(t * 0.8) * 0.012;           /* she breathes */
        },
        async show(seconds = 1.2, to = 1) { gsap.killTweensOf(state); await gsap.to(state, { o: to, duration: seconds, ease: 'power1.inOut', onUpdate: apply }); },
        async hide(seconds = 1.2) { gsap.killTweensOf(state); await gsap.to(state, { o: 0, duration: seconds, ease: 'power1.in', onUpdate: apply }); },
        set(v) { gsap.killTweensOf(state); state.o = v; apply(); },
    });
    return api;
}

/* Clara drifting slowly past (rooms 2-5): an onHum for presence(). She fades in at `from`, glides to `to`, fades out. */
export function passer(group, { from, to, height = 1.75 }) {
    const g = ghostFigure(group, 'pass', { at: from, height, opacity: 0.75 });
    const onHum = g.ok ? async (notes, { start, gap }) => {
        g.mesh.position.set(...from);
        const total = start + notes.length * gap + 1.2;
        gsap.to(g.mesh.position, { x: to[0], z: to[2], duration: total + 1.4, ease: 'none' });
        await g.show(1.0, 0.85);
        await new Promise((r) => setTimeout(r, Math.max(0, total - 1.0) * 1000));
        await g.hide(1.4);
    } : null;
    return { frame: g.frame, onHum, ghost: g };
}

/* ---------------- Clara in 3D ----------------
   src/ghost3/clara.glb: a 3D model of her (made from the drawing), rigged and animated in Blender
   (blender/assets/clara_rigged.blend): clip 'sing' (a 4 s loop: she breathes, her head sways, her hand rises and opens)
   and clip 'bow'. She is drawn as a ghost: her texture turned to warm sepia, a glowing rim where her surface turns
   away from us, fading to nothing towards the smoke at the bottom, additive so she glows and is see-through. */
const ghostFiles = import.meta.glob('../../ghost3/*.glb', { eager: true, query: '?url', import: 'default' });
const modelPromises = new Map();
function loadClara(model = 'clara') {
    const url = Object.entries(ghostFiles).find(([p]) => p.endsWith(`/${model}.glb`))?.[1];
    if (!url) return Promise.resolve(null);
    if (!modelPromises.has(model)) modelPromises.set(model, fetch(url).then((r) => r.arrayBuffer()).then((buf) => makeGLTFLoader().parseAsync(buf, '')).catch(() => null));
    return modelPromises.get(model);
}

/* her face is solid and real (from the neck up); her body is see-through with a glowing rim, fading into smoke below.
   uHeight: her height in metres in the room, so the neck line is found whatever her scale. */
function ghostMaterial(map, height = 1.7, neck = 0.76) {
    /* toneMapped off: the scene's filmic tone mapping greys out the colours of her eyes and lips */
    const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: true, side: THREE.FrontSide, toneMapped: false });
    m.userData.uniforms = { uOpacity: { value: 0 }, uTime: { value: 0 }, uBase: { value: 0 }, uHeight: { value: height }, uNeck: { value: neck } };
    m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, m.userData.uniforms);
        sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vGN; varying vec3 vGV; varying float vGY; varying vec3 vGW;')
            .replace('#include <project_vertex>', `#include <project_vertex>
                #ifdef USE_SKINNING
                vGN = normalize(normalMatrix * objectNormal);
                #else
                vGN = normalize(normalMatrix * normal);
                #endif
                vGV = -mvPosition.xyz;
                vGW = (modelMatrix * vec4(transformed, 1.0)).xyz;
                vGY = vGW.y;`);
        sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vGN; varying vec3 vGV; varying float vGY; varying vec3 vGW;\nuniform float uOpacity; uniform float uTime; uniform float uBase; uniform float uHeight; uniform float uNeck;')
            .replace('#include <opaque_fragment>', `
                vec3 tex = diffuseColor.rgb;
                float lum = dot(tex, vec3(0.299, 0.587, 0.114));
                vec3 sepia = vec3(1.0, 0.82, 0.6) * lum;
                float rim = pow(1.0 - abs(dot(normalize(vGN), normalize(vGV))), 2.2);
                float h = vGY - uBase;
                float head = smoothstep(uHeight * (uNeck - 0.03), uHeight * (uNeck + 0.03), h);                 /* from the neck up */
                float fade = smoothstep(0.05, 0.75, h + 0.06 * sin(h * 9.0 + uTime * 1.4));   /* the smoke thins out below */
                float flicker = 0.94 + 0.06 * sin(uTime * 7.3) * sin(uTime * 3.1);
                /* her face: its own colours, a touch more contrast so the eyes, lashes and lips read; no glow on it */
                vec3 face = pow(tex, vec3(1.12)) * 1.04;
                vec3 base = mix(sepia * 0.9, face, 0.15 + 0.85 * head);
                vec3 col = base * mix(flicker, 1.0, head) + vec3(1.0, 0.82, 0.55) * rim * 0.45 * (1.0 - head);
                /* her hair (the dark part of the head): warm brown-black with a glossy edge and fine highlights
                   running along the finger waves, as if candlelight caught the set hair */
                /* all dark hair above her shoulders, including the curls that hang beside her face */
                float hair = smoothstep(uHeight * (uNeck - 0.14), uHeight * (uNeck - 0.08), h) * (1.0 - smoothstep(0.1, 0.2, lum));
                vec3 N = normalize(vGN);
                float edge = pow(1.0 - abs(dot(N, normalize(vGV))), 1.5);
                float waves = pow(max(0.0, sin(dot(vGW, vec3(48.0, 150.0, 36.0)) + 1.7 * sin(vGW.x * 22.0))), 8.0);
                vec3 hairCol = face * vec3(1.05, 0.92, 0.8) + vec3(0.55, 0.43, 0.33) * (edge * 0.16 + waves * 0.13 * (0.4 + 0.6 * max(N.y, 0.0)));
                col = mix(col, hairCol, hair);
                float alpha = mix(0.3 + rim * 0.4, 0.97, max(head, hair)) * fade * uOpacity;
                gl_FragColor = vec4(col, alpha);`);
    };
    return m;
}

/* clara3d(group, { at, rotY, height }) -> { ok, group, frame, show, hide, sing(), bow(), glide(to, seconds) } */
export function clara3d(parent, { at = [0, 0, 0], rotY = 0, height = 1.7, model = 'clara', neck = 0.76, idle = null } = {}) {
    const holder = new THREE.Group();
    holder.position.set(...at);
    holder.rotation.y = rotY;
    holder.visible = false;
    parent.add(holder);
    const st = { o: 0 };
    let mixer = null; let clips = {}; const mats = [];
    const api = {
        ok: false, group: holder,
        bones: {},
        ready: loadClara(model).then((gltf) => {
            if (!gltf) return;
            const scene = gltf.scene.clone(true);
            /* a skinned clone needs its own skeleton binding */
            const src = []; gltf.scene.traverse((o) => src.push(o));
            const dst = []; scene.traverse((o) => dst.push(o));
            dst.forEach((o, k) => { if (o.isSkinnedMesh) o.bind(new THREE.Skeleton(o.skeleton.bones.map((b) => dst[src.indexOf(b)])), o.bindMatrix); });
            const box = new THREE.Box3().setFromObject(scene);
            scene.scale.setScalar(height / Math.max(0.01, box.max.y - box.min.y));
            scene.traverse((o) => {
                if (!o.isMesh) return;
                const m = ghostMaterial(o.material.map, height, neck);
                o.material = m; o.frustumCulled = false; o.renderOrder = 6;
                mats.push(m);
            });
            holder.add(scene);
            scene.traverse((o) => { if (o.isBone) { api.bones[o.name] = o; o.userData.rest = o.rotation.clone(); } });   /* e.g. handR, handL, head */
            mixer = new THREE.AnimationMixer(scene);
            for (const c of gltf.animations) clips[c.name] = mixer.clipAction(c);
            api.ok = true;
        }),
        frame(dt, t) {
            if (!api.ok) return;
            mixer.update(dt);
            idle?.(t, api.bones);
            holder.position.y = at[1] + Math.sin(t * 0.8) * 0.02;            /* she floats */
            for (const m of mats) { m.userData.uniforms.uTime.value = t; m.userData.uniforms.uOpacity.value = st.o; m.userData.uniforms.uBase.value = holder.position.y; }
            holder.visible = st.o > 0.002;
        },
        async show(seconds = 1.2, to = 0.9) { await api.ready; gsap.killTweensOf(st); await gsap.to(st, { o: to, duration: seconds, ease: 'power1.inOut' }); },
        async hide(seconds = 1.2) { gsap.killTweensOf(st); await gsap.to(st, { o: 0, duration: seconds, ease: 'power1.in' }); },
        sing() { if (!api.ok) return; clips.bow?.stop(); const a = clips.sing; if (a) { a.setLoop(THREE.LoopRepeat, Infinity); a.reset().fadeIn(0.4).play(); } },
        async bow() {
            if (!api.ok || !clips.bow) return;
            const b = clips.bow; b.setLoop(THREE.LoopOnce, 1); b.clampWhenFinished = true;
            clips.sing?.fadeOut(0.3); b.reset().fadeIn(0.3).play();
            await new Promise((r) => setTimeout(r, b.getClip().duration * 1000));
        },
        /* move one bone a little and back (a hand pressing a key): rotation about its own x axis */
        tap(name, amount = 0.3, down = 0.05, up = 0.16) {
            const b = api.bones[name]; if (!b) return;
            const r0 = b.userData.rest.x;
            gsap.killTweensOf(b.rotation);
            gsap.timeline().to(b.rotation, { x: r0 + amount, duration: down, ease: 'power2.in' }).to(b.rotation, { x: r0, duration: up, ease: 'power2.out' });
        },
        glide(to, seconds) { return gsap.to(holder.position, { x: to[0], z: to[2], duration: seconds, ease: 'none' }); },
        place(p, rotY2) { holder.position.set(...p); if (rotY2 !== undefined) holder.rotation.y = rotY2; },
    };
    return api;
}

/* the 3D Clara drifting past (rooms 2-5), humming: she floats along, turned the way she goes, singing softly */
export function passer3d(group, { from, to, height = 1.65 }) {
    const c = clara3d(group, { at: from, height, rotY: Math.atan2(to[0] - from[0], to[2] - from[2]) });
    const onHum = async (notes, { start, gap }) => {
        await c.ready;
        if (!c.ok) return;
        c.place(from);
        const total = start + notes.length * gap + 1.2;
        c.sing();
        c.glide(to, total + 1.4);
        await c.show(1.0, 0.75);
        await new Promise((r) => setTimeout(r, Math.max(0, total - 1.0) * 1000));
        await c.hide(1.4);
    };
    return { frame: c.frame, onHum, ghost: c };
}

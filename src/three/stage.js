/* stage.js  -  the 3D window: renderer, soft shadows, glow, a breathing camera, room changes. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/* Dust hanging in the air of every room: slow drift, slow sinking, wraps round. Catches light faintly. */
function makeDust(count = 220) {
    const box = { x0: -2.7, x1: 2.7, y0: 0.15, y1: 2.8, z0: -3.9, z1: -0.6 };
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
        pos[i * 3] = box.x0 + Math.random() * (box.x1 - box.x0);
        pos[i * 3 + 1] = box.y0 + Math.random() * (box.y1 - box.y0);
        pos[i * 3 + 2] = box.z0 + Math.random() * (box.z1 - box.z0);
        seed[i] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.4, 'rgba(255,255,255,0.35)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    const material = new THREE.PointsMaterial({ color: '#f4e6c8', size: 0.022, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    let time = 0;
    points.step = (dt) => {
        if (!points.visible) return;
        time += dt;
        for (let i = 0; i < count; i++) {
            const k = seed[i];
            pos[i * 3] += Math.sin(time * 0.25 + k) * 0.012 * dt;
            pos[i * 3 + 1] -= (0.012 + (k % 1) * 0.02) * dt;
            pos[i * 3 + 2] += Math.cos(time * 0.2 + k * 1.7) * 0.01 * dt;
            if (pos[i * 3 + 1] < box.y0) pos[i * 3 + 1] = box.y1;
        }
        geo.attributes.position.needsUpdate = true;
        material.opacity = 0.38 + Math.sin(time * 0.7) * 0.08;   /* a slow shimmer */
    };
    return points;
}

/* Display-space horror grade after tone mapping: dark vignette, cold shadows, a little less colour, film grain. */
const VignetteShader = {
    uniforms: { tDiffuse: { value: null }, uStrength: { value: 0.75 }, uSize: { value: 0.72 }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uStrength, uSize, uTime; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
            vec4 c = texture2D(tDiffuse, vUv);
            float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
            c.rgb = mix(vec3(l), c.rgb, 0.78);                                   /* drained colour */
            c.rgb += (vec3(-0.012, 0.0, 0.03)) * (1.0 - smoothstep(0.0, 0.45, l)); /* cold, blue-green shadows */
            c.rgb = max(c.rgb - 0.012, 0.0) * 1.012;                             /* deeper blacks */
            float d = distance(vUv, vec2(0.5));
            c.rgb *= mix(1.0, smoothstep(uSize, uSize - 0.5, d), uStrength);
            c.rgb += (hash(vUv * 731.0 + fract(uTime * 7.3)) - 0.5) * 0.035;     /* film grain */
            gl_FragColor = c;
        }`,
};
import { gsap } from 'gsap';

/* Mood: the escape room is kept dim and a little scary. Practical lights, screens and clues keep full strength. */
export const MOOD = { exposure: 0.8, env: 0.42, ambient: 0.36, haze: '#08070b', hazeDensity: 0.075 };

export class Stage {
    constructor(container) {
        this.container = container;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.05, 60);
        this.look = new THREE.Vector3(0, 1.4, -2);
        this.rest = { x: 0, y: 1.55, z: 3.6 };
        this.camera.position.set(this.rest.x, this.rest.y, this.rest.z);
        this.updaters = new Set();
        this.clock = new THREE.Clock();
        this.sway = 1;
        this.gaze = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, on: false };
        this.walking = 0;                             /* > 0 while walking in first person: the head bobs with each step */
        this.pickables = [];                          /* things in the room you can touch: [{ object, react }] */
        this.raycaster = new THREE.Raycaster();
        this.onStep = null;

        /* Some lab PCs have no 3D (WebGL). The code checks still work; only the picture is missing. */
        let renderer = null;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        } catch (e) {
            renderer = null;
        }
        this.renderer = renderer;
        if (!renderer) {
            const note = document.createElement('div');
            note.className = 'no-3d';
            note.innerHTML = '这台电脑不能显示 3D 画面。<br>代码检查照常进行，结果看右边的输出。<span>This PC cannot show 3D. Your code is still checked: see the output.</span>';
            container.appendChild(note);
            const tick = () => {
                const dt = Math.min(this.clock.getDelta(), 0.05);
                for (const fn of this.updaters) fn(dt, this.clock.elapsedTime);
                requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
            return;
        }

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.info.autoReset = false;               /* count every pass of a frame, for the QA inspector */
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = MOOD.exposure;
        this.exposure = MOOD.exposure;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        container.appendChild(renderer.domElement);

        /* Image-based lighting: metal, brass, glass and ice need something to reflect. */
        const pmrem = new THREE.PMREMGenerator(renderer);
        this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
        this.scene.environment = this.envMap;
        this.scene.environmentIntensity = 0.45;

        /* HDR buffer so only true emissive signals (screens, LEDs, bulbs) bloom, never lit walls. */
        const hdr = new THREE.WebGLRenderTarget(800, 450, { type: THREE.HalfFloatType, samples: 4 });
        this.composer = new EffectComposer(renderer, hdr);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloom = new UnrealBloomPass(new THREE.Vector2(800, 450), 0.42, 0.3, 1.35);
        this.composer.addPass(this.bloom);
        this.composer.addPass(new OutputPass());
        this.vignette = new ShaderPass(VignetteShader);
        this.composer.addPass(this.vignette);

        new ResizeObserver(() => this.resize()).observe(container);
        this.resize();

        /* On a slow PC, drop shadows, glow and resolution once, after watching a few seconds. */
        this.lowQuality = false;
        this.nextFlicker = 6;
        this.dust = makeDust();
        this.scene.add(this.dust);
        const watch = { frames: 0, time: 0 };
        renderer.setAnimationLoop(() => {
            const raw = this.clock.getDelta();
            const dt = Math.min(raw, 0.05);
            const t = this.clock.elapsedTime;
            /* only count frames while the page is visible and running normally: a hidden or paused tab
               (student switched windows) gives huge gaps that would wrongly look like a slow PC */
            if (!this.lowQuality && t > 1.5 && watch.time < 3 && !document.hidden && raw < 0.25) {
                watch.frames++;
                watch.time += raw;
                if (watch.time >= 3 && watch.frames / watch.time < 24) this.setLowQuality();
            }
            for (const fn of this.updaters) fn(dt, t);
            /* the camera breathes a little, so the room feels alive */
            this.camera.position.x = this.rest.x + Math.sin(t * 0.35) * 0.05 * this.sway;
            this.camera.position.y = this.rest.y + Math.sin(t * 0.5) * 0.025 * this.sway;
            this.camera.position.z = this.rest.z;
            if (this.walking > 0) {                   /* first-person steps: the head bobs and rocks a little */
                this.stepPhase = (this.stepPhase || 0) + dt * 7.5 * this.walking;
                this.camera.position.y += Math.abs(Math.sin(this.stepPhase)) * 0.035 * this.walking - 0.017;
                this.camera.position.x += Math.sin(this.stepPhase * 0.5) * 0.02 * this.walking;
                const step = Math.floor(this.stepPhase / Math.PI);
                if (step !== this.lastStep) { this.lastStep = step; this.onStep?.(); }
            }
            this.camera.lookAt(this.look);
            if (this.gaze.on) {                       /* look around: turn the head a little, never while a close-up is running */
                const g = this.gaze;
                const k = 1 - Math.exp(-dt * 5);
                g.yaw += (g.toYaw - g.yaw) * k;
                g.pitch += (g.toPitch - g.pitch) * k;
                const f = THREE.MathUtils.clamp((this.sway - 0.3) / 0.7, 0, 1);
                this.camera.rotateY(g.yaw * f);
                this.camera.rotateX(g.pitch * f);
            }
            if (this.trauma > 0) {                    /* a heavy hit (the bell, midnight): the view jolts and settles */
                this.trauma = Math.max(0, this.trauma - dt * 1.6);
                const q = this.trauma * this.trauma;
                this.camera.rotateZ(Math.sin(t * 61) * 0.012 * q);
                this.camera.rotateX(Math.sin(t * 47 + 1) * 0.01 * q);
                this.camera.rotateY(Math.sin(t * 53 + 2) * 0.01 * q);
            }
            this.vignette.uniforms.uTime.value = t;
            this.dust.step(dt);
            /* now and then the power falters: two or three quick dips of the whole room */
            if (t > this.nextFlicker && this.sway > 0.5) {   /* never during a close-up or a door shot (it would undo the fade) */
                this.nextFlicker = t + 9 + Math.random() * 14;
                this.onFlicker?.();
                const dips = 2 + Math.floor(Math.random() * 2);
                const tl = gsap.timeline();
                for (let i = 0; i < dips; i++) {
                    tl.to(renderer, { toneMappingExposure: this.exposure * (0.45 + Math.random() * 0.25), duration: 0.04 })
                      .to(renderer, { toneMappingExposure: this.exposure, duration: 0.06 + Math.random() * 0.12 });
                }
            }
            renderer.info.reset();
            this.composer.render();
            const info = renderer.info;
            window.__THREE_GAME_DIAGNOSTICS__ = {
                renderer: { calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures },
                lowQuality: this.lowQuality,
                pixelRatio: renderer.getPixelRatio(),
            };
        });
    }

    /* Look around with the mouse or trackpad: hovering turns the view a little (about 12°),
       dragging looks further (about 35°) and the view eases back when you let go. No walking. */
    enableLook() {
        const g = this.gaze;
        const el = this.container;
        g.on = true;
        el.style.cursor = 'grab';
        let drag = null, keyLook = false;
        const hover = (e) => {
            const r = el.getBoundingClientRect();
            return { yaw: -((e.clientX - r.left) / r.width - 0.5) * 0.42, pitch: -((e.clientY - r.top) / r.height - 0.5) * 0.18 };
        };
        el.addEventListener('pointermove', (e) => {
            if (!drag) {                              /* a hand cursor over things you can touch */
                const now = performance.now();
                if (now - (this.lastHover || 0) > 60) { this.lastHover = now; el.style.cursor = this.hit(e) ? 'pointer' : 'grab'; }
            }
            if (drag) {
                if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) >= 6) keyLook = false;   /* a real drag takes over from the keys */
                g.toYaw = THREE.MathUtils.clamp(drag.yaw - (e.clientX - drag.x) * 0.004, -0.62, 0.62);
                g.toPitch = THREE.MathUtils.clamp(drag.pitch - (e.clientY - drag.y) * 0.003, -0.3, 0.3);
            } else if (!keyLook) {
                const h = hover(e);
                g.toYaw = h.yaw; g.toPitch = h.pitch;
            }
        });
        el.addEventListener('pointerdown', (e) => {
            drag = { x: e.clientX, y: e.clientY, yaw: g.toYaw, pitch: g.toPitch, t: performance.now() };
            el.setPointerCapture?.(e.pointerId);
            el.style.cursor = 'grabbing';
        });
        const release = (e) => {
            if (!drag) return;
            const click = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6 && performance.now() - drag.t < 450;
            drag = null;
            if (click) { const p = this.hit(e); if (p && !p.busy) { p.busy = true; Promise.resolve(p.react()).finally(() => { p.busy = false; }); } }
            el.style.cursor = 'grab';
            if (keyLook) return;                      /* the keys turned the view: a click keeps it there */
            const h = hover(e);
            g.toYaw = h.yaw; g.toPitch = h.pitch;
        };
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
        el.addEventListener('pointerleave', () => { if (!drag && !keyLook) { g.toYaw = 0; g.toPitch = 0; } });
        /* Arrow keys look around too, as far as dragging does. They are ignored while the student types code
           (the editor needs the arrows for the cursor) or fills in any other field. */
        window.addEventListener('keydown', (e) => {
            const step = { ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] }[e.key];
            if (!step || e.altKey || e.ctrlKey || e.metaKey) return;
            const t = e.target;
            if (t?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"], .cm-editor, .CodeMirror')) return;
            if (!el.isConnected || el.offsetParent === null) return;
            e.preventDefault();
            keyLook = true;
            g.toYaw = THREE.MathUtils.clamp(g.toYaw + step[0], -0.62, 0.62);
            g.toPitch = THREE.MathUtils.clamp(g.toPitch + step[1], -0.3, 0.3);
        });
        /* a quiet hint the first time */
        const hint = document.createElement('div');
        hint.className = 'look-hint';
        hint.innerHTML = '拖动画面或按方向键，可以环顾四周<span>drag or use the arrow keys to look around</span>';
        el.appendChild(hint);
        setTimeout(() => hint.classList.add('gone'), 6000);
    }

    /* Which touchable thing is under the pointer (or null). Not during close-ups or walking. */
    hit(e) {
        if (!this.pickables.length || this.sway < 0.9 || this.walking > 0) return null;
        const r = this.container.getBoundingClientRect();
        const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        this.raycaster.setFromCamera(ndc, this.camera);
        const hits = this.raycaster.intersectObjects(this.pickables.map((p) => p.object), true);
        if (!hits.length) return null;
        let o = hits[0].object;
        while (o) { const p = this.pickables.find((q) => q.object === o); if (p) return p; o = o.parent; }
        return null;
    }

    /* QA: render now and return the picture (the WebGL buffer is cleared after each frame). */
    snapshot() {
        if (!this.renderer) return null;
        this.renderer.info.reset();
        this.composer.render();
        return this.renderer.domElement.toDataURL('image/png');
    }

    setLowQuality() {
        if (!this.renderer || this.lowQuality) return;
        this.lowQuality = true;
        this.renderer.setPixelRatio(0.75);
        this.renderer.shadowMap.enabled = false;
        this.bloom.enabled = false;
        this.scene.environmentIntensity = 0.2;   /* the vignette/grade pass stays: it is one cheap full-screen pass and carries the mood */
        this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
        this.resize();
    }

    resize() {
        if (!this.renderer) return;
        const w = this.container.clientWidth || 800;
        const h = this.container.clientHeight || 450;
        this.renderer.setSize(w, h, false);
        this.composer.setSize(w, h);
        this.bloom.resolution.set(w, h);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    }

    onFrame(fn) { this.updaters.add(fn); return () => this.updaters.delete(fn); }

    /* Put a new room on stage; the old one is thrown away. */
    show(room) {
        if (this.room) this.clear();
        this.room = room;
        this.scene.add(room.group);
        this.scene.background = new THREE.Color(room.background || 0x0b0b14);
        this.exposure = room.exposure ?? MOOD.exposure;     /* a room can be brighter than the house mood (Floor 3) */
        this.renderer.toneMappingExposure = this.exposure;
        if (!this.lowQuality) this.scene.environmentIntensity = (room.envIntensity ?? 0.45) * MOOD.env;
        room.group.traverse((o) => { if (o.isHemisphereLight) o.intensity *= MOOD.ambient; });
        this.dust.visible = room.dust !== false;        /* the frozen room has its own snow */
        this.scene.fog = room.fog || new THREE.FogExp2(MOOD.haze, MOOD.hazeDensity);   /* dark haze swallows the corners */
        this.pendingRelease?.kill();
        this.home = null;
        gsap.killTweensOf(this.rest);
        gsap.killTweensOf(this.look);
        this.rest = { ...room.camera };
        this.look.copy(room.look);
        this.pickables = room.pickables || [];
        gsap.killTweensOf(this.camera);                 /* a door shot may have been cut short: normal lens again */
        this.camera.fov = 42;
        this.camera.updateProjectionMatrix();
        if (this.renderer) { gsap.killTweensOf(this.renderer); this.renderer.toneMappingExposure = MOOD.exposure; }
        this.sway = 1;
        for (const fn of room.frames || []) this.updaters.add(fn);
    }

    clear() {
        const room = this.room;
        this.room = null;
        if (room.stop) room.stop();
        for (const fn of room.frames || []) this.updaters.delete(fn);
        this.scene.remove(room.group);
        room.group.traverse((o) => {
            gsap.killTweensOf(o.position); gsap.killTweensOf(o.rotation); gsap.killTweensOf(o.scale);
            if (o.material) {
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                for (const m of mats) {
                    gsap.killTweensOf(m);
                    for (const key of ['map', 'emissiveMap', 'roughnessMap', 'alphaMap']) if (m[key] && !m[key].userData.shared) m[key].dispose();
                    m.dispose();
                }
            }
            if (o.isLight) { gsap.killTweensOf(o); o.shadow?.dispose(); o.dispose?.(); }   /* frees the light's shadow map on the GPU (it leaked one per room) */
            if (o.geometry) o.geometry.dispose();
        });
    }

    /* Walk the camera forward (through a door), used when a room is solved. */
    async push(to, duration = 1.4) {
        this.sway = 0;
        this.pendingRelease?.kill();
        if (this.home) {                         /* coming from a close-up: aim back at the room while moving */
            const h = this.home.look;
            /* a level may be tilting the view itself (looking down at a key); leave its y alone then */
            const aim = gsap.getTweensOf(this.look).length ? { x: h.x, z: h.z } : { x: h.x, y: h.y, z: h.z };   /* includes tweens that start this frame */
            gsap.to(this.look, { ...aim, duration, ease: 'power2.inOut' });
            this.home = null;
        }
        await gsap.to(this.rest, { ...to, duration, ease: 'power2.inOut' });
    }

    /* First person: turn to the door, walk to it and through it into the corridor (the room is solved).
       door = { x, z } is the doorway in the back wall. */
    async walkThrough(door, duration = 3.2) {
        this.pendingRelease?.kill();
        this.home = null;
        this.sway = 0;
        gsap.killTweensOf(this.rest);
        gsap.killTweensOf(this.look);
        await Promise.all([
            gsap.to(this.look, { x: door.x, y: 1.45, z: door.z - 3, duration: 0.9, ease: 'power2.inOut' }),
            gsap.to(this.rest, { y: 1.6, duration: 0.9 }),
        ]);
        gsap.to(this, { walking: 1, duration: 0.4 });
        if (this.renderer) gsap.to(this.renderer, { toneMappingExposure: 0.02, duration: 0.9, delay: duration - 0.9, ease: 'power1.in' });   /* into the dark corridor */
        await gsap.to(this.rest, { x: door.x, z: door.z - 0.6, duration, ease: 'sine.inOut' });
        await gsap.to(this, { walking: 0, duration: 0.3 });
    }

    /* Shake the view: amount 0..1 (adds up, fades by itself). */
    shake(amount = 0.5) { this.trauma = Math.min(1, (this.trauma || 0) + amount); }

    /* The room is solved: a little film shot of the door.
       1. the camera pulls back and up for a wide angle on the door, 2. the door opens while we watch,
       3. the camera zooms in through the doorway into the dark corridor.
       door = { x, z } is the doorway in the back wall; open() opens it. */
    async doorShot(door, open, { toLight = false } = {}) {
        this.pendingRelease?.kill();
        this.home = null;
        this.sway = 0;
        this.walking = 0;
        gsap.killTweensOf(this.rest);
        gsap.killTweensOf(this.look);
        const cam = this.camera;
        const baseFov = cam.fov;
        const fov = (v, duration, ease) => gsap.to(cam, { fov: v, duration, ease, onUpdate: () => cam.updateProjectionMatrix() });
        const side = door.x > 0 ? -1 : 1;                 /* stand a little to the other side: a three-quarter view of the door */
        /* 1. pull back */
        await Promise.all([
            gsap.to(this.rest, { x: door.x * 0.3 + side * 0.9, y: 2.05, z: 1.75, duration: 1.3, ease: 'power2.inOut' }),
            gsap.to(this.look, { x: door.x, y: 1.15, z: door.z, duration: 1.3, ease: 'power2.inOut' }),
            fov(baseFov + 8, 1.3, 'power2.inOut'),
        ]);
        /* 2. the door opens, the camera drifts very slowly so the shot is not frozen */
        gsap.to(this.rest, { x: `+=${-side * 0.15}`, duration: 2.5, ease: 'sine.inOut' });
        await open();
        await new Promise((r) => setTimeout(r, 350));
        /* 3. zoom in through the doorway and fade into the dark */
        gsap.killTweensOf(this.rest);
        const dur = 2.1;
        if (this.renderer) gsap.to(this.renderer, { toneMappingExposure: toLight ? 4 : 0.02, duration: toLight ? 1.2 : 0.8, delay: dur - (toLight ? 1.2 : 0.8), ease: 'power1.in' });   /* the last door of a floor: into the light */
        await Promise.all([
            gsap.to(this.rest, { x: door.x, y: 1.5, z: door.z - 0.5, duration: dur, ease: 'power2.in' }),
            gsap.to(this.look, { x: door.x, y: 1.4, z: door.z - 3, duration: dur * 0.7, ease: 'power2.inOut' }),
            fov(baseFov - 6, dur, 'power2.in'),
        ]);
        cam.fov = baseFov;
        cam.updateProjectionMatrix();
    }

    /* First person: step into a new room from the doorway behind you, then settle where you stand. */
    async enter(duration = 1.8) {
        if (!this.room) return;
        const to = { ...this.rest };
        this.rest = { ...to, z: to.z + 1.6 };
        this.sway = 0;
        gsap.to(this, { walking: 1, duration: 0.3 });
        await gsap.to(this.rest, { z: to.z, duration, ease: 'power1.out' });
        await gsap.to(this, { walking: 0, duration: 0.4 });
        this.sway = 1;
    }

    /* Close-up on the device the student's code controls, so they see their value arrive there. */
    async focus(shot, duration = 0.9) {
        if (!shot) return;
        this.pendingRelease?.kill();
        if (!this.home) this.home = { rest: { ...this.rest }, look: this.look.clone() };
        this.sway = 0.3;
        await Promise.all([
            gsap.to(this.rest, { ...shot.camera, duration, ease: 'power2.inOut', overwrite: 'auto' }),
            gsap.to(this.look, { ...shot.look, duration, ease: 'power2.inOut', overwrite: 'auto' }),
        ]);
    }

    /* Back to the room view, after a pause so the result can be read. */
    release(delay = 0, duration = 1.1) {
        this.pendingRelease?.kill();
        if (!this.home) return;
        this.pendingRelease = gsap.delayedCall(delay, () => {
            const h = this.home;
            if (!h) return;
            this.home = null;
            this.sway = 1;
            gsap.to(this.rest, { ...h.rest, duration, ease: 'power2.inOut', overwrite: 'auto' });
            gsap.to(this.look, { x: h.look.x, y: h.look.y, z: h.look.z, duration, ease: 'power2.inOut', overwrite: 'auto' });
        });
    }
}

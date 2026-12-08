/* props.js  -  furniture shared by the rooms: doors, lamps, windows, frames. */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { box, canvasTexture, cylinder, mat } from './kit.js';
import { sound } from '../sound.js';

/* A wooden door in a frame. The panel turns on its hinge (left edge). */
/* next = { wall: Texture, floor: Texture, light: '#hex', hint: 'books' | 'gear' | 'frost' | 'candle' }:
   a small room built behind the doorway, in the colours of the room you go to next. */
function roomBehind(g, w, h, next) {
    const D = 1.9;
    const W = w + 0.9;
    const H = h + 0.45;
    const behind = new THREE.Group();
    behind.position.z = -0.02;
    const wallMat = mat('#ffffff', { map: next.wall, roughness: 0.8 });
    const floorMat = mat('#ffffff', { map: next.floor, roughness: 0.65 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
    back.position.set(0, H / 2, -D);
    const floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.set(0, 0.002, -D / 2);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat('#1c1a20'));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, H, -D / 2);
    behind.add(back, floorPlane, ceil);
    for (const sx of [-1, 1]) {
        const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
        side.rotation.y = -sx * Math.PI / 2;
        side.position.set(sx * W / 2, H / 2, -D / 2);
        behind.add(side);
    }
    behind.add(box(W, 0.12, 0.03, mat('#2b1b12'), 0, 0.06, -D + 0.015, false));
    const brass = mat('#c9a04a', { metalness: 1, roughness: 0.32 });
    if (next.hint === 'gear') {
        for (const [gx, gy, r] of [[-0.35, 1.5, 0.32], [0.25, 1.15, 0.2]]) {
            const gear = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.22, 8, 24), brass);
            gear.position.set(gx, gy, -D + 0.05);
            behind.add(gear);
        }
    } else if (next.hint === 'books') {
        for (let i = 0; i < 9; i++) {
            const b = box(0.07, 0.26 + (i % 3) * 0.04, 0.2, mat(['#7a2e2e', '#2e4a7a', '#2f6b4a', '#8a6a2a'][i % 4]), -0.45 + i * 0.1, 1.05, -D + 0.14, false);
            behind.add(b);
        }
        behind.add(box(1.0, 0.04, 0.26, mat('#4a2c1c'), 0, 0.9, -D + 0.14, false));
    } else if (next.hint === 'frost') {
        const ice = new THREE.MeshStandardMaterial({ color: '#cfefff', roughness: 0.15, transparent: true, opacity: 0.85 });
        for (let i = 0; i < 9; i++) {
            const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18 + (i % 3) * 0.08, 6), ice);
            c.rotation.x = Math.PI;
            c.position.set(-W / 2 + 0.2 + i * (W - 0.4) / 8, H - 0.12, -D + 0.08);
            behind.add(c);
        }
    } else if (next.hint === 'candle') {
        behind.add(box(0.6, 0.04, 0.2, mat('#4a2f22'), 0.2, 1.0, -D + 0.12, false));
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffb35c', emissiveIntensity: 3 }));
        flame.position.set(0.2, 1.17, -D + 0.12);
        behind.add(box(0.05, 0.13, 0.05, mat('#f3ead2'), 0.2, 1.085, -D + 0.12, false), flame);
    }
    const lamp = new THREE.PointLight(next.light || '#ffd9a0', 0, 3.4, 2);
    lamp.position.set(0, H - 0.35, -D * 0.55);
    behind.add(lamp);
    g.add(behind);
    return lamp;
}

export function door({ x = 0, z = -3.98, w = 1.05, h = 2.15, color = '#6b3a26', light = '#ffcf87', next = null } = {}) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const frameMat = mat('#2e1c14', { roughness: 0.6 });
    g.add(box(w + 0.16, 0.1, 0.12, frameMat, 0, h + 0.05, 0.04));
    g.add(box(0.08, h, 0.12, frameMat, -w / 2 - 0.04, h / 2, 0.04));
    g.add(box(0.08, h, 0.12, frameMat, w / 2 + 0.04, h / 2, 0.04));

    /* what is behind the door: the next room (or, without one, a softly lit corridor) */
    let beyond = null;
    let behindLamp = null;
    if (next) {
        behindLamp = roomBehind(g, w, h, next);
    } else {
        beyond = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: '#000', emissive: light, emissiveIntensity: 0 }));
        beyond.position.set(0, h / 2, -0.01);
        g.add(beyond);
    }

    const hinge = new THREE.Group();
    hinge.position.set(-w / 2, 0, 0.03);
    g.add(hinge);
    const panelMat = mat(color, { roughness: 0.55 });
    const panel = box(w, h, 0.06, panelMat, w / 2, h / 2, 0);
    hinge.add(panel);
    const inset = mat(new THREE.Color(color).multiplyScalar(0.82), { roughness: 0.6 });
    hinge.add(box(w * 0.72, h * 0.32, 0.02, inset, w / 2, h * 0.72, 0.04));
    hinge.add(box(w * 0.72, h * 0.32, 0.02, inset, w / 2, h * 0.3, 0.04));
    const brass = mat('#d4a64a', { metalness: 0.85, roughness: 0.3 });
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), brass);
    knob.position.set(w - 0.12, h * 0.48, 0.07);
    knob.castShadow = true;
    hinge.add(knob);

    const glow = new THREE.PointLight(light, 0, 6, 1.6);
    glow.position.set(0, h * 0.6, 0.6);
    g.add(glow);

    return {
        group: g,
        hinge,
        panel,
        panelMat,
        async open(duration = 1.3) {
            sound('latch');
            sound('doorOpen', { delay: 0.15 });
            if (beyond) gsap.to(beyond.material, { emissiveIntensity: 1.75, duration: 0.8 });
            if (behindLamp) gsap.to(behindLamp, { intensity: 6, duration: 0.9 });
            gsap.to(glow, { intensity: next ? 1.6 : 4, duration: 1.2 });
            await gsap.to(hinge.rotation, { y: -1.47, duration, ease: 'power3.out' });   /* 84°: stops before the wall */
        },
        /* locked: the door is pulled against the lock and rattles, but does not open */
        async rattle() {
            sound('latch'); sound('latch', { delay: 0.26, rate: 0.9 }); sound('thud', { delay: 0.12, volume: 0.4 });
            const tl = gsap.timeline();
            for (let i = 0; i < 4; i++) tl.to(hinge.rotation, { y: -0.035, duration: 0.06, ease: 'power2.out' }).to(hinge.rotation, { y: 0, duration: 0.07, ease: 'power2.in' });
            await tl;
        },
        close() {
            hinge.rotation.y = 0;
            if (beyond) beyond.material.emissiveIntensity = 0;
            if (behindLamp) behindLamp.intensity = 0;
            glow.intensity = 0;
        },
    };
}

/* A hanging lamp with a cone of light and a soft glow. */
export function pendant({ x = 0, y = 3, z = -1.5, cord = 0.7, color = '#2f6b5a', light = '#ffd9a0', intensity = 9 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(cylinder(0.008, cord, mat('#222'), 0, -cord / 2, 0, 6));
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.24, 32, 1, true), mat(color, { side: THREE.DoubleSide, roughness: 0.4, metalness: 0.3 }));
    shade.position.y = -cord - 0.08;
    shade.castShadow = true;
    g.add(shade);
    const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff7dd', emissive: light, emissiveIntensity: 0 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), bulbMat);
    bulb.position.y = -cord - 0.2;
    g.add(bulb);
    const lamp = new THREE.SpotLight(light, 0, 9, 0.85, 0.55, 1.4);
    lamp.position.set(0, -cord - 0.2, 0);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.bias = -0.0004;
    lamp.target.position.set(0, -y, 0);
    g.add(lamp, lamp.target);
    const fill = new THREE.PointLight(light, 0, 5, 1.8);
    fill.position.set(0, -cord - 0.3, 0);
    g.add(fill);

    let on = false;
    const api = {
        group: g,
        get on() { return on; },
        set(value, instant) {
            on = value;
            const d = instant ? 0 : 0.35;
            gsap.to(lamp, { intensity: value ? intensity : 0, duration: d });
            gsap.to(fill, { intensity: value ? intensity * 0.18 : 0, duration: d });
            gsap.to(bulbMat, { emissiveIntensity: value ? 1.4 : 0, duration: d });
        },
        async flickerOn() {
            for (const v of [1, 0, 1, 0, 1]) { api.set(!!v, true); await new Promise((r) => setTimeout(r, 70)); }
            api.set(true);
        },
        sway(stage) {
            let gust = 0;                                   /* now and then a draught swings it harder, then it settles */
            let next = 5 + Math.random() * 8;
            return stage.onFrame((dt, t) => {
                next -= dt;
                if (next <= 0) { next = 9 + Math.random() * 12; gust = 1; }
                gust *= Math.exp(-dt * 0.45);
                const a = 1 + gust * 2.5;
                g.rotation.z = Math.sin(t * 0.9) * 0.03 * a;
                g.rotation.x = Math.sin(t * 0.7) * 0.02 * a + (g.userData.push || 0);   /* push: a touch swings it */
            });
        },
    };
    return api;
}

/* A framed window with a sky behind it (day or night). */
export function windowWithSky({ x = -1.8, y = 1.65, z = -3.97, w = 1.1, h = 1.2 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const day = canvasTexture(256, 256, (ctx) => {
        const grad = ctx.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, '#5fb7ff'); grad.addColorStop(1, '#cfeeff');
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#ffffff';
        for (const [cx, cy, s] of [[60, 160, 1], [190, 200, 0.7]]) {
            ctx.beginPath(); ctx.arc(cx, cy, 22 * s, 0, 7); ctx.arc(cx + 26 * s, cy - 8 * s, 26 * s, 0, 7); ctx.arc(cx + 54 * s, cy, 20 * s, 0, 7); ctx.fill();
        }
        ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(80, 70, 26, 0, 7); ctx.fill();
    });
    const night = canvasTexture(256, 256, (ctx) => {
        const grad = ctx.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, '#070a24'); grad.addColorStop(1, '#232457');
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(255,250,220,${Math.random()})`; ctx.fillRect(Math.random() * 256, Math.random() * 200, 2, 2); }
        ctx.fillStyle = '#f6e7b8'; ctx.beginPath(); ctx.arc(180, 70, 24, 0, 7); ctx.fill();
        ctx.fillStyle = '#0c0f2e'; ctx.beginPath(); ctx.arc(192, 62, 22, 0, 7); ctx.fill();
    });
    /* day sky is opaque and drawn first; the night sky fades over it without ever hiding it from the depth test */
    const dayMat = new THREE.MeshBasicMaterial({ map: day });
    const nightMat = new THREE.MeshBasicMaterial({ map: night, transparent: true, opacity: 0, depthWrite: false });
    const plane = new THREE.PlaneGeometry(w, h);
    const daySky = new THREE.Mesh(plane, dayMat);
    const nightSky = new THREE.Mesh(plane, nightMat);
    nightSky.renderOrder = 2;
    nightSky.position.z = 0.002;
    g.add(daySky, nightSky);
    const frame = mat('#f0e6d2', { roughness: 0.5 });
    g.add(box(w + 0.12, 0.06, 0.1, frame, 0, h / 2 + 0.03, 0.04));
    g.add(box(w + 0.12, 0.06, 0.1, frame, 0, -h / 2 - 0.03, 0.04));
    g.add(box(0.06, h, 0.1, frame, -w / 2 - 0.03, 0, 0.04));
    g.add(box(0.06, h, 0.1, frame, w / 2 + 0.03, 0, 0.04));
    g.add(box(0.04, h, 0.06, frame, 0, 0, 0.04));
    g.add(box(w, 0.04, 0.06, frame, 0, 0.05, 0.04));
    g.add(box(w + 0.3, 0.05, 0.22, frame, 0, -h / 2 - 0.08, 0.1));
    const sun = new THREE.DirectionalLight('#fff4d6', 2.2);
    sun.position.set(x + 1, y + 2, z + 0.5);
    sun.target.position.set(x + 1.5, 0, -1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    return {
        group: g,
        sun,
        setNight(night, duration = 0.7) {
            gsap.to(nightMat, { opacity: night ? 1 : 0, duration });
            gsap.to(sun, { intensity: night ? 0.15 : 2.2, duration });
            gsap.to(sun.color, { r: night ? 0.55 : 1, g: night ? 0.62 : 0.96, b: night ? 1 : 0.84, duration });
        },
    };
}

/* A picture frame holding a canvas drawing. */
export function framedPicture(w, h, draw, { x = 0, y = 1.6, z = -3.97, frame = '#3a2416' } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const tex = canvasTexture(256, Math.round(256 * h / w), draw);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', { map: tex, roughness: 0.8 }));
    pic.position.z = 0.03;
    g.add(pic);
    const fm = mat(frame, { roughness: 0.45, metalness: 0.2 });
    g.add(box(w + 0.1, 0.05, 0.05, fm, 0, h / 2 + 0.025, 0.03));
    g.add(box(w + 0.1, 0.05, 0.05, fm, 0, -h / 2 - 0.025, 0.03));
    g.add(box(0.05, h, 0.05, fm, -w / 2 - 0.025, 0, 0.03));
    g.add(box(0.05, h, 0.05, fm, w / 2 + 0.025, 0, 0.03));
    return g;
}

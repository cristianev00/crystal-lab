/* kit.js  -  building blocks for the rooms: materials, boxes, glowing screens, sparks. */
import * as THREE from 'three';
import { gsap } from 'gsap';

/* ------------------------------------------------------------------ textures drawn in code */

export function canvasTexture(w, h, draw, repeat) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    draw(ctx, w, h);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (repeat) {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(repeat[0], repeat[1]);
    }
    return t;
}

function noise(ctx, w, h, amount, alpha) {
    for (let i = 0; i < amount; i++) {
        ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${alpha * Math.random()})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
}

export const textures = {
    wallpaper(base, stripe) {
        return canvasTexture(256, 256, (ctx, w, h) => {
            ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = stripe;
            for (let x = 0; x < w; x += 64) ctx.fillRect(x + 8, 0, 22, h);
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            for (let x = 0; x < w; x += 64) ctx.fillRect(x + 40, 0, 4, h);
            noise(ctx, w, h, 900, 0.05);
        }, [3, 1.5]);
    },
    planks(base) {
        return canvasTexture(512, 512, (ctx, w, h) => {
            ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
            for (let y = 0; y < h; y += 64) {
                const shade = Math.random() * 0.18;
                ctx.fillStyle = `rgba(0,0,0,${shade})`; ctx.fillRect(0, y, w, 64);
                ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, y, w, 3);
                const cut = Math.random() * w;
                ctx.fillRect(cut, y, 3, 64);
                ctx.strokeStyle = 'rgba(0,0,0,0.12)';
                for (let k = 0; k < 4; k++) {
                    ctx.beginPath(); ctx.moveTo(0, y + 12 + k * 12 + Math.random() * 6);
                    ctx.bezierCurveTo(w * 0.3, y + 10 + k * 12, w * 0.6, y + 20 + k * 12, w, y + 12 + k * 12);
                    ctx.stroke();
                }
            }
            noise(ctx, w, h, 2500, 0.06);
        }, [3, 3]);
    },
    plaster(base) {
        return canvasTexture(256, 256, (ctx, w, h) => {
            ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
            noise(ctx, w, h, 2500, 0.05);
        }, [2, 2]);
    },
    brick(base, mortar) {
        return canvasTexture(256, 256, (ctx, w, h) => {
            ctx.fillStyle = mortar; ctx.fillRect(0, 0, w, h);
            for (let r = 0; r < 8; r++) {
                for (let c = -1; c < 4; c++) {
                    const x = c * 64 + (r % 2) * 32 + 3;
                    const tone = 0.85 + Math.random() * 0.3;
                    ctx.fillStyle = base;
                    ctx.globalAlpha = tone > 1 ? 1 : tone;
                    ctx.fillRect(x, r * 32 + 3, 58, 26);
                    ctx.globalAlpha = 1;
                }
            }
            noise(ctx, w, h, 2000, 0.08);
        }, [3, 2]);
    },
};

/* ------------------------------------------------------------------ meshes */

export function mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts });
}

export function box(w, h, d, material, x = 0, y = 0, z = 0, shadows = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material instanceof THREE.Material ? material : mat(material));
    m.position.set(x, y, z);
    m.castShadow = shadows;
    m.receiveShadow = true;
    return m;
}

export function cylinder(r, h, material, x = 0, y = 0, z = 0, segments = 24) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, segments), material instanceof THREE.Material ? material : mat(material));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
}

/* A room seen from the front: floor, back wall, side walls, ceiling. */
export function room({ w = 6, d = 5, h = 3, wall, floor, ceiling = '#2a2630', side, doorway = null }) {
    const g = new THREE.Group();
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat('#ffffff', { map: floor, roughness: 0.6 }));
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, -d / 2 + 1);
    floorMesh.receiveShadow = true;
    g.add(floorMesh);

    /* back wall; with a doorway it gets a real hole so the next room can be seen through it */
    let backGeo;
    if (doorway) {
        const shape = new THREE.Shape();
        shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(w / 2, h); shape.lineTo(-w / 2, h); shape.lineTo(-w / 2, 0);
        const hole = new THREE.Path();
        const hx = doorway.x - doorway.w / 2;
        hole.moveTo(hx, 0); hole.lineTo(hx, doorway.h); hole.lineTo(hx + doorway.w, doorway.h); hole.lineTo(hx + doorway.w, 0); hole.lineTo(hx, 0);
        shape.holes.push(hole);
        backGeo = new THREE.ShapeGeometry(shape);
        const pos = backGeo.attributes.position;
        const uv = backGeo.attributes.uv;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, pos.getY(i) / h);
        uv.needsUpdate = true;
    } else {
        backGeo = new THREE.PlaneGeometry(w, h);
        backGeo.translate(0, h / 2, 0);
    }
    const back = new THREE.Mesh(backGeo, mat('#ffffff', { map: wall }));
    back.position.set(0, 0, -d + 1);
    back.receiveShadow = true;
    g.add(back);

    for (const sideX of [-1, 1]) {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(d, h), mat('#ffffff', { map: side || wall }));
        s.rotation.y = -sideX * Math.PI / 2;
        s.position.set(sideX * w / 2, h / 2, -d / 2 + 1);
        s.receiveShadow = true;
        g.add(s);
    }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(ceiling));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, h, -d / 2 + 1);
    g.add(ceil);

    /* skirting board along the back and sides */
    if (doorway) {                                   /* skirting stops at the doorway */
        const left = doorway.x - doorway.w / 2 + w / 2;
        const right = w / 2 - (doorway.x + doorway.w / 2);
        g.add(box(left, 0.14, 0.04, mat('#3b261c'), -w / 2 + left / 2, 0.07, -d + 1.02, false));
        g.add(box(right, 0.14, 0.04, mat('#3b261c'), w / 2 - right / 2, 0.07, -d + 1.02, false));
    } else {
        g.add(box(w, 0.14, 0.04, mat('#3b261c'), 0, 0.07, -d + 1.02, false));
    }
    for (const sideX of [-1, 1]) {
        const b = box(0.04, 0.14, d, mat('#3b261c'), sideX * (w / 2 - 0.02), 0.07, -d / 2 + 1, false);
        g.add(b);
    }
    return g;
}

/* A small glowing display. draw(ctx, w, h) paints it; call screen.draw again to change it. */
export function screen(width, height, pxW, pxH) {
    const canvas = document.createElement('canvas');
    canvas.width = pxW;
    canvas.height = pxH;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearFilter;
    const material = new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 1.6, roughness: 0.3 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    return {
        mesh,
        material,
        draw(fn) {
            ctx.clearRect(0, 0, pxW, pxH);
            fn(ctx, pxW, pxH);
            tex.needsUpdate = true;
        },
    };
}

/* A paper note with handwriting (drawn as text). */
export function note(width, height, lines, opts = {}) {
    const tex = canvasTexture(512, Math.round(512 * height / width), (ctx, w, h) => {
        ctx.fillStyle = opts.paper || '#f3ead2'; ctx.fillRect(0, 0, w, h);
        noise(ctx, w, h, 1500, 0.05);
        ctx.fillStyle = opts.ink || '#2b2118';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const size = opts.size || 54;
        lines.forEach((line, i) => {
            ctx.font = `${i === 0 && opts.title ? 700 : 500} ${size}px "PingFang SC","Microsoft YaHei",sans-serif`;
            ctx.fillText(line, w / 2, h * (i + 1) / (lines.length + 1));
        });
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat('#ffffff', { map: tex, roughness: 0.9 }));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
}

/* 3x5 pixel digits for screens */
const GLYPHS = {
    0: '####.##.##.####', 1: '.#.##..#..#.###', 2: '###..#####..###', 3: '###..####..####',
    4: '#.##.####..#..#', 5: '####..###..####', 6: '####..####.####', 7: '###..#.#..#..#.',
    8: '####.#####.####', 9: '####.####..####', ':': '....#.....#....', '-': '......###......', ' ': '...............',
};
export function pixelText(ctx, str, x, y, cell, color) {
    ctx.fillStyle = color;
    let cx = x;
    for (const ch of String(str)) {
        const g = GLYPHS[ch] || GLYPHS[' '];
        for (let k = 0; k < 15; k++) if (g[k] === '#') ctx.fillRect(cx + (k % 3) * cell, y + Math.floor(k / 3) * cell, cell - 1, cell - 1);
        cx += 4 * cell;
    }
}
export const pixelWidth = (str, cell) => String(str).length * 4 * cell - cell;

/* ------------------------------------------------------------------ sparks */

const sparkTexture = (() => {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
})();

/* A burst of glowing particles from a point. */
export function sparks(parent, at, { count = 40, color = '#ffe9a8', speed = 1.2, size = 0.06, life = 1.2, gravity = -0.6, additive = true, opacity = 1 } = {}) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
        pos.set([at.x, at.y, at.z], i * 3);
        const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.1, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
        vel.push(v);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const material = new THREE.PointsMaterial({ color, size, map: sparkTexture, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const points = new THREE.Points(geo, material);
    parent.add(points);
    const state = { k: 0 };
    gsap.to(state, {
        k: 1,
        duration: life,
        ease: 'none',
        onUpdate() {
            const dt = 1 / 60;
            for (let i = 0; i < count; i++) {
                vel[i].y += gravity * dt;
                pos[i * 3] += vel[i].x * dt;
                pos[i * 3 + 1] += vel[i].y * dt;
                pos[i * 3 + 2] += vel[i].z * dt;
            }
            geo.attributes.position.needsUpdate = true;
            material.opacity = opacity * (1 - state.k);
        },
        onComplete() { parent.remove(points); geo.dispose(); material.dispose(); },
    });
}

/* Dust floating in the light. */
export function dust(parent, box3, count = 60, color = '#fff2cc') {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seeds = [];
    for (let i = 0; i < count; i++) {
        pos.set([
            box3.min.x + Math.random() * (box3.max.x - box3.min.x),
            box3.min.y + Math.random() * (box3.max.y - box3.min.y),
            box3.min.z + Math.random() * (box3.max.z - box3.min.z),
        ], i * 3);
        seeds.push(Math.random() * 10);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const material = new THREE.PointsMaterial({ color, size: 0.02, map: sparkTexture, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    const points = new THREE.Points(geo, material);
    parent.add(points);
    const base = pos.slice();
    points.update = (dt, t) => {
        for (let i = 0; i < count; i++) {
            pos[i * 3] = base[i * 3] + Math.sin(t * 0.3 + seeds[i]) * 0.08;
            pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.2 + seeds[i] * 2) * 0.1;
        }
        geo.attributes.position.needsUpdate = true;
    };
    return points;
}

/* ---- reactions to a wrong answer: the device itself shows that something went wrong ---- */

/* Shake an object along one axis and put it back exactly where it was. */
export function shake(obj, { axis = 'x', amp = 0.015, times = 8, step = 0.045, rot = false } = {}) {
    const target = rot ? obj.rotation : obj.position;
    const base = target[axis];
    const tl = gsap.timeline({ onComplete: () => { target[axis] = base; } });
    for (let i = 0; i < times; i++) tl.to(target, { [axis]: base + (i % 2 ? -amp : amp) * (1 - i / times), duration: step, ease: 'none' });
    tl.to(target, { [axis]: base, duration: step });
    return tl;
}

/* A puff of dark smoke that rises and thins out. */
export function smoke(parent, at, { count = 18, color = '#3a3836', size = 0.16, life = 1.6 } = {}) {
    sparks(parent, at, { count, color, speed: 0.18, size, life, gravity: 0.35, additive: false, opacity: 0.55 });
}

/* A short red flash from a point: a warning light that pops and fades. */
export function redFlash(parent, at, { intensity = 1.5, distance = 2.5, duration = 0.9 } = {}) {
    const light = new THREE.PointLight('#ff3020', intensity, distance, 2);
    light.position.copy(at);
    parent.add(light);
    gsap.to(light, { intensity: 0, duration, ease: 'power2.in', onComplete: () => parent.remove(light) });
}

/* Static noise on a small screen, for a moment. */
export async function staticNoise(disp, frames = 6) {
    for (let f = 0; f < frames; f++) {
        disp.draw((ctx, w, h) => {
            ctx.fillStyle = '#0b0b0b'; ctx.fillRect(0, 0, w, h);
            for (let i = 0; i < (w * h) / 6; i++) {
                const v = Math.random() * 200 | 0;
                ctx.fillStyle = `rgb(${v + 40},${v / 3 | 0},${v / 3 | 0})`;
                ctx.fillRect(Math.random() * w | 0, Math.random() * h | 0, 2, 2);
            }
        });
        await wait(0.05);
    }
}

export const wait = (seconds) => new Promise((resolve) => gsap.delayedCall(seconds, resolve));

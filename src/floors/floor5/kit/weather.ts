/* weather.ts  -  the air of the 冬至 courtyard: snow falling lightly over the yard, and warm air rising from the open
   cave room's 炕 (marker fx.steam). The snow is one Points object (a soft round flake, no texture file); the steam a
   handful of soft sprites that rise, widen and fade. On the low tier the snow thins to a third and stops falling, and
   the steam keeps only two puffs, still. swell(k) makes the steam stronger for a while (the room's fright). */
import * as THREE from 'three';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

function softDot(inner: string, outer: string): Three {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, inner);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

export interface Snow {
    points: Three;
    frame(dt: number, low: boolean): void;
}

export function snow(box: { x: [number, number]; y: [number, number]; z: [number, number] }, count = 900): Snow {
    const pos = new Float32Array(count * 3);
    const drift = new Float32Array(count);
    const span = (r: [number, number]) => r[0] + Math.random() * (r[1] - r[0]);
    for (let i = 0; i < count; i++) {
        pos[i * 3] = span(box.x);
        pos[i * 3 + 1] = span(box.y);
        pos[i * 3 + 2] = span(box.z);
        drift[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
        size: 0.035,
        map: softDot('rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
        color: new THREE.Color(0.78, 0.82, 0.9),
        transparent: true,
        depthWrite: false,
        sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.name = 'snow';
    points.frustumCulled = false;
    points.raycast = () => {};
    let t = 0;
    return {
        points,
        frame(dt, low) {
            /* the low tier: a third of the flakes, held still */
            geo.setDrawRange(0, low ? Math.floor(count / 3) : count);
            if (low) return;
            t += dt;
            const a = geo.attributes.position.array as Float32Array;
            for (let i = 0; i < count; i++) {
                const k = i * 3;
                a[k + 1] = (a[k + 1] as number) - dt * (0.35 + (i % 5) * 0.05);
                a[k] = (a[k] as number) + Math.sin(t * 0.7 + (drift[i] as number)) * dt * 0.12;
                if ((a[k + 1] as number) < box.y[0]) {
                    a[k + 1] = box.y[1];
                    a[k] = span(box.x);
                    a[k + 2] = span(box.z);
                }
            }
            geo.attributes.position.needsUpdate = true;
        },
    };
}

export interface Steam {
    group: Three;
    /* 1 as ever … 3 the fright's swell */
    level: number;
    frame(dt: number, low: boolean): void;
}

export function steam(at: { x: number; y: number; z: number }, radius = 0.35, puffs = 7): Steam {
    const group = new THREE.Group();
    group.name = 'steam';
    const tex = softDot('rgba(255,255,255,0.55)', 'rgba(255,255,255,0)');
    const list = Array.from({ length: puffs }, (_, k) => {
        const s = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: tex,
                color: new THREE.Color(0.72, 0.68, 0.62),
                transparent: true,
                opacity: 0,
                depthWrite: false,
            }),
        );
        s.raycast = () => {};
        group.add(s);
        return { s, age: k / puffs, dx: (Math.random() - 0.5) * radius };
    });
    const self: Steam = {
        group,
        level: 1,
        frame(dt, low) {
            list.forEach((p, k) => {
                if (low && k > 1) {
                    p.s.visible = false;
                    return;
                }
                p.s.visible = true;
                if (!low) p.age += dt / (3.2 / Math.sqrt(self.level));
                if (p.age > 1) {
                    p.age -= 1;
                    p.dx = (Math.random() - 0.5) * radius;
                }
                const a = p.age;
                const lv = self.level;
                p.s.position.set(at.x + p.dx * (1 + a), at.y + a * (1.1 + 0.5 * lv), at.z + 0.1 * a);
                const size = (0.35 + a * 0.9) * (0.8 + 0.25 * lv);
                p.s.scale.set(size, size, 1);
                p.s.material.opacity = Math.sin(Math.PI * a) * 0.14 * lv;
            });
        },
    };
    return self;
}

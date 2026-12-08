/* handprint.ts  -  a small hand print breathed onto glass from the other side (Floor 4, room 2's window).
   A canvas drawing of a child's palm and fingers in soft condensation, on a plane just in front of the glass. It
   fogs in from the palm outwards (a mask that grows), holds, and fades. Nothing else: no blood, no claws. */

import { gsap } from 'gsap';
import * as THREE from 'three';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface Handprint {
    mesh: Three;
    /* fog in over `seconds` */
    appear(seconds?: number): Promise<void>;
    /* fade out over `seconds` */
    fade(seconds?: number): Promise<void>;
    /* gone at once */
    clear(): void;
}

let tex: Three = null;
/* the print: palm, five short fingers, a little smeared, white on transparent */
function texture(): Three {
    if (tex) return tex;
    const N = 256;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.filter = 'blur(5px)';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    /* palm */
    g.beginPath();
    g.ellipse(N * 0.5, N * 0.66, N * 0.17, N * 0.19, 0, 0, Math.PI * 2);
    g.fill();
    /* fingers: little rounded strokes fanning out */
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    const fingers: [number, number, number, number][] = [
        [-0.13, 0.52, -0.62, 0.15],
        [-0.06, 0.47, -0.2, 0.22],
        [0.02, 0.46, 0.0, 0.23],
        [0.1, 0.48, 0.18, 0.21],
        [0.17, 0.64, 0.95, 0.13],
    ];
    for (const [x, y, a, l] of fingers) {
        g.lineWidth = N * (l > 0.2 ? 0.07 : 0.075);
        g.beginPath();
        g.moveTo(N * (0.5 + x), N * y);
        g.lineTo(N * (0.5 + x + Math.sin(a) * l), N * (y - Math.cos(a) * l));
        g.stroke();
    }
    /* droplets of condensation running down from it */
    g.filter = 'blur(1.5px)';
    for (let i = 0; i < 5; i++) {
        const x = N * (0.38 + Math.random() * 0.26);
        const y0 = N * (0.78 + Math.random() * 0.05);
        g.lineWidth = 2 + Math.random() * 2;
        g.strokeStyle = 'rgba(255,255,255,0.5)';
        g.beginPath();
        g.moveTo(x, y0);
        g.lineTo(x + (Math.random() - 0.5) * 3, y0 + N * (0.06 + Math.random() * 0.12));
        g.stroke();
    }
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export function handprint(
    parent: Three,
    at: { x: number; y: number; z: number },
    {
        size = 0.16,
        yaw = 0,
        tilt = 0,
        color = '#c9d6dc',
    }: { size?: number; yaw?: number; tilt?: number; color?: string } = {},
): Handprint {
    const mat = new THREE.ShaderMaterial({
        uniforms: {
            uMap: { value: texture() },
            uGrow: { value: 0 },
            uAlpha: { value: 0 },
            uColor: { value: new THREE.Color(color) },
        },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform sampler2D uMap; uniform float uGrow, uAlpha; uniform vec3 uColor; varying vec2 vUv;
            void main(){
                float a = texture2D(uMap, vUv).a;
                /* the breath spreads from the palm outwards */
                float r = length((vUv - vec2(0.5, 0.36)) * vec2(1.0, 1.15));
                float m = smoothstep(uGrow, uGrow - 0.18, r);
                gl_FragColor = vec4(uColor, a * m * uAlpha * 0.55);
            }`,
        transparent: true,
        depthWrite: false,
        fog: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    mesh.position.set(at.x, at.y, at.z);
    mesh.rotation.set(tilt, yaw, (Math.random() - 0.5) * 0.3);
    mesh.renderOrder = 9;
    mesh.visible = false;
    parent.add(mesh);
    const u = mat.uniforms;
    return {
        mesh,
        async appear(seconds = 1.6) {
            gsap.killTweensOf(u.uGrow);
            gsap.killTweensOf(u.uAlpha);
            mesh.visible = true;
            u.uGrow.value = 0;
            u.uAlpha.value = 1;
            await gsap.to(u.uGrow, { value: 0.85, duration: seconds, ease: 'power2.out' });
        },
        async fade(seconds = 3) {
            gsap.killTweensOf(u.uAlpha);
            await gsap.to(u.uAlpha, { value: 0, duration: seconds, ease: 'sine.in' });
            mesh.visible = false;
        },
        clear() {
            gsap.killTweensOf(u.uGrow);
            gsap.killTweensOf(u.uAlpha);
            u.uAlpha.value = 0;
            mesh.visible = false;
        },
    };
}

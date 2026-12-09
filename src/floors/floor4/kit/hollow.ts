/* hollow.ts  -  Felix's hollow face (art/felix-hollow.glb: a head-and-shoulders bust, black eyes, wet hair, his
   scarf; the head 0.22 m tall, the bust 0.35 m; 58k triangles, 2048 px textures with a normal map) for the one hit of the room 5 jump scare: a third of a second right
   in front of the camera. Lit like Felix (kit/felixModel.ts ghostMaterial) but solid, with less of the colour taken
   out, a hard light from the tubes above and a cold rim; the shoulders fade into the dark.

   hit(camera) puts it about 0.45 m in front of the eye, a little below it, square to the view with a small tilt, and
   lets it come at you by a few centimetres while it is there; hide() takes it away. hollowFace() is null when the
   model did not load: the room then keeps its old hit (the full figure). */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { model } from './art.ts';
import { ghostMaterial } from './felixModel.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface Hollow {
    group: Three;
    readonly shown: boolean;
    /* there, at once, in front of this camera; it comes `lunge` metres nearer over `seconds` */
    hit(camera: Three, o?: { distance?: number; lunge?: number; seconds?: number }): void;
    hide(): void;
}

const at = new THREE.Vector3();
const ahead = new THREE.Vector3();
const eye = new THREE.Vector3();

export function hollowFace(): Hollow | null {
    const src = model('felix-hollow');
    if (!src) return null;
    const bust = src.clone(true);
    bust.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(bust);
    const size = box.getSize(new THREE.Vector3());
    /* centred on its eyes' height (about 65 % up the bust: the scarf and shoulders are the lower third), facing +z */
    const eyes = box.min.y + size.y * 0.65;
    bust.position.set(-(box.min.x + box.max.x) / 2, -eyes, -(box.min.z + box.max.z) / 2);
    const mats = new Map<Three, Three>();
    bust.traverse((o: Three) => {
        if (!o.isMesh) return;
        const m =
            mats.get(o.material) ??
            ghostMaterial(o.material, {
                see: false,
                desat: 0.3,
                feet: 0,
                fade: [box.min.y, box.min.y + size.y * 0.3],
                name: 'felix-hollow',
            });
        mats.set(o.material, m);
        const u = m.userData.f4;
        u.f4KeyColor.value.setRGB(0.95, 0.97, 1.0);
        u.f4Ambient.value.setRGB(0.07, 0.08, 0.095);
        u.f4Rim.value.setRGB(0.16, 0.22, 0.3);
        /* the bust fades at its base: blend it (still written to depth, drawn last) */
        m.transparent = true;
        m.depthWrite = true;
        o.material = m;
        o.renderOrder = 30;
        o.frustumCulled = false;
    });
    const tilt = new THREE.Group();
    tilt.add(bust);
    const group = new THREE.Group();
    group.name = 'felix-hollow';
    group.add(tilt);
    group.visible = false;
    let tween: Three = null;
    const self: Hollow = {
        group,
        get shown() {
            return group.visible;
        },
        hit(camera, { distance = 0.44, lunge = 0.08, seconds = 0.36 } = {}) {
            camera.getWorldPosition(eye);
            camera.getWorldDirection(ahead);
            const place = (d: number) => {
                at.copy(eye).addScaledVector(ahead, d);
                at.y -= 0.025;
                if (group.parent) group.parent.worldToLocal(at);
                group.position.copy(at);
                const look = eye.clone();
                if (group.parent) group.parent.worldToLocal(look);
                group.lookAt(look);
            };
            place(distance);
            tilt.rotation.set(0.04, 0, (Math.random() < 0.5 ? -1 : 1) * (0.1 + Math.random() * 0.08));
            group.visible = true;
            tween?.kill();
            const k = { d: distance };
            tween = gsap.to(k, {
                d: distance - lunge,
                duration: seconds,
                ease: 'power2.in',
                onUpdate: () => place(k.d),
            });
        },
        hide() {
            tween?.kill();
            tween = null;
            group.visible = false;
        },
    };
    return self;
}

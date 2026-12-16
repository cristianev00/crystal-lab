/* beyond.ts  -  what you see through room 4's side door when it opens. The passage behind the door is baked with no
   light in it, so the open door showed only black. At the passage's end hangs a picture of the courtyard you go to
   next (art/next-yard.webp: room 5 itself, rendered from this game), and its light falls on the passage walls and out
   over the threshold as the leaf swings. Nothing is shown while the door is shut, and no lights are added (the low
   tier pays nothing for it). Without the picture the passage still has its warm light. */
import * as THREE from 'three';
import type { BakedDoor } from '../../../engine/assets/bakedRoom.ts';
import { pictureImage } from './art.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface Beyond {
    group: Three;
    /* follow the door: call it every frame */
    frame(): void;
}

/* the passage kit.side_door (blender/floor5/kit.py) builds behind a door in the left wall: the wall's thickness, then
   `length` metres with walls `half` metres either side of the door's middle */
const PASSAGE = { wall: 0.45, length: 3, half: 0.8, height: 3 };

/* a soft fall of light: full at one edge (u = 0), gone at the other, fading to nothing at the top and bottom too */
function fall(sides: boolean): Three {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const along = g.createLinearGradient(0, 0, 128, 0);
    along.addColorStop(0, 'rgba(255,255,255,1)');
    along.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    along.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = along;
    g.fillRect(0, 0, 128, 64);
    if (sides) {
        const across = g.createLinearGradient(0, 0, 0, 64);
        across.addColorStop(0, 'rgba(0,0,0,0)');
        across.addColorStop(0.3, 'rgba(0,0,0,1)');
        across.addColorStop(0.7, 'rgba(0,0,0,1)');
        across.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalCompositeOperation = 'destination-in';
        g.fillStyle = across;
        g.fillRect(0, 0, 128, 64);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

export function beyond(door: BakedDoor): Beyond {
    const group = new THREE.Group();
    group.name = 'beyond_door';
    const { x, z } = door.at;
    const near = x - PASSAGE.wall;
    const end = near - PASSAGE.length;
    const glows: { mat: Three; full: number }[] = [];
    const add = (geo: Three, mat: Three): Three => {
        const m = new THREE.Mesh(geo, mat);
        m.raycast = () => {};
        group.add(m);
        return m;
    };
    const glow = (w: number, h: number, color: number, full: number, sides: boolean): Three => {
        const mat = new THREE.MeshBasicMaterial({
            map: fall(sides),
            color,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            fog: false,
        });
        glows.push({ mat, full });
        return add(new THREE.PlaneGeometry(w, h), mat);
    };

    /* the next courtyard, filling the end of the passage */
    const img = pictureImage('next-yard');
    if (img) {
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        const mat = new THREE.MeshBasicMaterial({ map: tex, fog: false });
        /* the picture already went through the room's exposure once, and goes through it again here: a little under 1,
           so its snow stays snow and does not burn out */
        mat.color.setScalar(0.8);
        const pic = add(new THREE.PlaneGeometry(PASSAGE.half * 2, PASSAGE.height), mat);
        pic.rotation.y = Math.PI / 2; /* facing the yard (+x) */
        pic.position.set(end + 0.03, PASSAGE.height / 2, z);
    }
    /* its light along the two walls and the floor of the passage */
    for (const side of [-1, 1]) {
        const w = glow(PASSAGE.length, PASSAGE.height, 0xff9a5a, 0.09, false);
        w.position.set((near + end) / 2, PASSAGE.height / 2, z + side * (PASSAGE.half - 0.012));
    }
    const floor = glow(PASSAGE.length, PASSAGE.half * 2, 0xc9b6c8, 0.14, false);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((near + end) / 2, 0.025, z);
    /* and out over the threshold, onto the snow of this yard */
    const out = glow(2.6, 1.7, 0xffa868, 0.4, true);
    out.rotation.x = -Math.PI / 2;
    out.position.set(x + 1.3, 0.16, z);

    group.visible = false;
    const full = Math.abs(Number(door.marker.props.open)) || 1.45;
    return {
        group,
        frame() {
            const k = Math.min(1, Math.abs(door.angle) / full);
            group.visible = k > 0.004;
            for (const g of glows) g.mat.opacity = g.full * k;
        },
    };
}

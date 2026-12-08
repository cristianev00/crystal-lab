/* train.ts  -  the last train of the finale, until it has a baked model: one old green carriage made in code, unlit
   like the baked rooms (MeshBasicMaterial), with real headlights (bright enough to bloom), a row of warm windows, a
   sliding door and two red tail lights. It runs along the x axis: its front is at local x = 0 and the body goes back
   along +x, so it comes in from +x (path.train0, in the tunnel) to its stop (path.train1) and leaves towards −x.

   arrive(from, to) drives it in and brakes; openDoor(), closeDoor(); leave() takes it out along −x, its tail lights
   going away down the tunnel. */
import { gsap } from 'gsap';
import * as THREE from 'three';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface Train {
    group: Three;
    /* where its door is, along x from the front (the boy walks to it) */
    doorX: number;
    arrive(from: Three, to: Three, seconds?: number): Promise<void>;
    openDoor(): Promise<void>;
    closeDoor(): Promise<void>;
    leave(distance?: number, seconds?: number): Promise<void>;
}

function glowTexture(): Three {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,250,230,1)');
    grad.addColorStop(0.2, 'rgba(255,236,200,0.55)');
    grad.addColorStop(1, 'rgba(255,220,170,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

export function train({
    length = 18,
    width = 2.8,
    side = 1,
}: {
    length?: number;
    width?: number;
    side?: 1 | -1;
} = {}): Train {
    const group = new THREE.Group();
    group.name = 'last_train';
    const basic = (color: string | number, k = 1) =>
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
    const body = basic('#20382a', 0.55);
    const dark = basic('#0b0f0d');
    const stripe = basic('#b9a060', 0.35);
    const floorY = -0.15;
    const top = 2.85;
    const h = top - floorY;
    /* the body and its rounded roof */
    const box = new THREE.Mesh(new THREE.BoxGeometry(length, h, width), body);
    box.position.set(length / 2, floorY + h / 2, 0);
    const roof = new THREE.Mesh(
        new THREE.CylinderGeometry(width / 2, width / 2, length, 20, 1, false, 0, Math.PI),
        basic('#3b423e', 0.45),
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.scale.set(1, 1, 0.22);
    roof.position.set(length / 2, top, 0);
    const under = new THREE.Mesh(new THREE.BoxGeometry(length - 1, 0.9, width - 0.4), dark);
    under.position.set(length / 2, floorY - 0.45, 0);
    group.add(box, roof, under);
    /* a thin yellow line along the side */
    const line = new THREE.Mesh(new THREE.PlaneGeometry(length - 0.2, 0.06), stripe);
    line.position.set(length / 2, 0.75, side * (width / 2 + 0.006));
    if (side < 0) line.rotation.y = Math.PI;
    group.add(line);

    /* the windows on the platform side: warm, a little brighter than the hall (they bloom faintly) */
    const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.4, 0.2) });
    const doorX = 2.2;
    for (let x = 1.2; x < length - 0.8; x += 1.55) {
        if (Math.abs(x - doorX) < 0.9) continue;
        const w = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.72), winMat);
        w.position.set(x, 1.55, side * (width / 2 + 0.008));
        if (side < 0) w.rotation.y = Math.PI;
        group.add(w);
    }
    /* the door: a lit doorway behind a sliding leaf */
    const doorway = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 2.0),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.37, 0.19) }),
    );
    doorway.position.set(doorX, 0.95, side * (width / 2 + 0.004));
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.02, 0.04), basic('#2a4434', 0.6));
    leaf.position.set(doorX, 0.95, side * (width / 2 + 0.03));
    const leafWin = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), winMat);
    leafWin.position.set(0, 0.45, side * 0.022);
    leaf.add(leafWin);
    if (side < 0) {
        doorway.rotation.y = Math.PI;
        leafWin.rotation.y = Math.PI;
    }
    group.add(doorway, leaf);

    /* the front: a cab window, two headlights (with glow), and at the back two red tail lights */
    const cab = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.7, 0.8), basic('#1a2420', 0.8));
    cab.position.set(-0.006, 1.85, 0);
    cab.rotation.y = -Math.PI / 2;
    group.add(cab);
    const glow = glowTexture();
    const lamps: Three[] = [];
    for (const z of [-0.85, 0.85]) {
        const lamp = new THREE.Mesh(
            new THREE.CircleGeometry(0.13, 20),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 3.8) }),
        );
        lamp.position.set(-0.01, 0.55, z);
        lamp.rotation.y = -Math.PI / 2;
        const halo = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: glow,
                color: new THREE.Color(1, 0.95, 0.85),
                transparent: true,
                opacity: 0.9,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }),
        );
        halo.scale.set(1.8, 1.8, 1);
        halo.position.set(-0.15, 0.55, z);
        group.add(lamp, halo);
        lamps.push(halo);
        const tail = new THREE.Mesh(
            new THREE.CircleGeometry(0.09, 16),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.25, 0.15) }),
        );
        tail.position.set(length + 0.01, 0.55, z);
        tail.rotation.y = Math.PI / 2;
        const red = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: glow,
                color: new THREE.Color(1, 0.15, 0.1),
                transparent: true,
                opacity: 0.7,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }),
        );
        red.scale.set(0.8, 0.8, 1);
        red.position.set(length + 0.1, 0.55, z);
        group.add(tail, red);
    }
    group.visible = false;
    const leafAt = leaf.position.x;

    return {
        group,
        doorX,
        async arrive(from, to, seconds = 7) {
            group.position.set(from.x, from.y - 1.4 + 0.0, from.z);
            group.visible = true;
            await gsap.to(group.position, { x: to.x, duration: seconds, ease: 'power3.out' });
        },
        async openDoor() {
            await gsap.to(leaf.position, { x: leafAt + 1.0, duration: 1.1, ease: 'power2.inOut' });
        },
        async closeDoor() {
            await gsap.to(leaf.position, { x: leafAt, duration: 0.9, ease: 'power2.inOut' });
        },
        async leave(distance = 40, seconds = 7) {
            await gsap.to(group.position, { x: `-=${distance}`, duration: seconds, ease: 'power2.in' });
            group.visible = false;
        },
    };
}

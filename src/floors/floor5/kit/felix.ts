/* felix.ts  -  Felix in Floor 5: the Floor 4 boy (the rigged model through ./felixModel.ts, a copy of Floor 4's)
   standing still in the snow at the character marker, small, seen from behind, looking at the doors. Idle only: a
   slow breath, the head drifting, nothing else; he never moves, never turns to you, never comes and goes (no scares
   use him in room 4). On the low tier he holds his pose (no bones moved per frame); when the model did not load he is
   a plain dark figure of a few lathed pieces, like Floor 4's fallback. */
import * as THREE from 'three';
import type { Marker } from '../../../engine/assets/markers.ts';
import { modelBody, type PoseState } from './felixModel.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface IdleFelix {
    group: Three;
    /* the rigged model (false: the code-made figure) */
    readonly model: boolean;
    /* drive the idle pose; `still` holds it (the low tier) */
    frame(dt: number, still: boolean): void;
}

/* a dark figure in a long coat and a cap, for when the model is missing */
function figure(height: number): Three {
    const k = height / 1.45;
    const mat = new THREE.MeshBasicMaterial({ color: '#07080a', transparent: true, opacity: 0.88 });
    const g = new THREE.Group();
    const coat = new THREE.Mesh(
        new THREE.LatheGeometry(
            [
                [0, 0.05],
                [0.2, 0.05],
                [0.19, 0.5],
                [0.17, 0.95],
                [0.18, 1.12],
                [0.09, 1.2],
                [0, 1.21],
            ].map(([r, y]) => new THREE.Vector2(r, y)),
            16,
        ),
        mat,
    );
    coat.scale.set(1, 1, 0.65);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), mat);
    head.position.y = 1.31;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.115, 0.05, 14), mat);
    cap.position.y = 1.4;
    g.add(coat, head, cap);
    g.scale.setScalar(k);
    return g;
}

/* a soft dark patch in the snow where he stands */
function shadow(): Three {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(0,0,0,0.6)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.7, 0.45),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }),
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.012;
    return plane;
}

export function idleFelix(marker: Marker | null, o: { opacity?: number } = {}): IdleFelix {
    const height = Number(marker?.props.height) || 1.45;
    const group = new THREE.Group();
    group.name = 'felix';
    const body = modelBody(height);
    if (body) {
        body.opacity(o.opacity ?? 0.9);
        group.add(body.root);
    } else group.add(figure(height));
    group.add(shadow());
    if (marker) {
        group.position.set(marker.position.x, marker.position.y, marker.position.z);
        const look = Array.isArray(marker.props.look_at) ? (marker.props.look_at as number[]) : null;
        if (look) group.rotation.y = Math.atan2(look[0] - marker.position.x, look[2] - marker.position.z);
    }
    const pose: PoseState = { phase: 0, amp: 0, raise: 0, carry: 0, stare: 0, gaze: null, gazeRate: 0.6 };
    let t = Math.random() * 20;
    let posed = false;
    return {
        group,
        model: !!body,
        frame(dt, still) {
            if (!body || (still && posed)) return;
            t += dt;
            body.pose(pose, posed ? dt : 1, t);
            posed = true;
        },
    };
}

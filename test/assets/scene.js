/* A small hand-made three.js scene shaped like what GLTFLoader gives for a Floor 4 room: a root group, a parent that
   is moved, turned and scaled, and marker Object3Ds whose userData holds the glTF extras (plus userData.name, the
   original node name, which GLTFLoader keeps because it strips dots from object.name). Plain JS: three.js ships no
   types in this repo, and markers.ts only needs the shape. */
import * as THREE from 'three';

function marker(name, extras) {
    const o = new THREE.Object3D();
    o.name = name.replace(/\./g, '');
    o.userData = { name, ...extras };
    return o;
}

export function makeRoom() {
    const root = new THREE.Group();
    root.name = 'Scene';
    const board = new THREE.Group();
    board.position.set(1, 2, -3);
    board.rotation.y = Math.PI / 2;
    board.scale.setScalar(2);
    root.add(board);

    const focus = marker('M.focus.board', { role: 'focus', id: 'board', focus_fov: 30, look_at: [0, 3, -7] });
    focus.position.set(0, 3, 4);
    focus.lookAt(0, 3, -7); /* an Object3D that is not a camera looks down +Z with lookAt; turn it like a camera: */
    focus.rotateY(Math.PI);
    root.add(focus);

    const row = marker('M.flapRow.r0', { role: 'flapRow', id: 'r0', count: 8, cell: [0.2, 0.3] });
    row.position.set(0.5, 0, 0); /* local to the board: world = board.position + R(y 90) * (2 * 0.5, 0, 0) */
    board.add(row);

    const lamp = marker('M.lamp.L1', { role: 'lamp', id: 'L1', flicker: 1 });
    lamp.position.set(0, 3.75, -5.6);
    root.add(lamp);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    mesh.name = 'room_static';
    root.add(mesh);
    root.updateMatrixWorld(true);
    return { root, board, THREE };
}

export function duplicate(root) {
    root.add(marker('M.lamp.L1.001', { role: 'lamp', id: 'L1' }));
    return root;
}

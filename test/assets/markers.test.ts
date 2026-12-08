import { describe, expect, it } from 'vitest';
import { decompose, indexMarkers, MarkerError } from '../../src/engine/assets/markers.ts';
import { duplicate, makeRoom } from './scene.js';

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('markers.ts', () => {
    it('indexes markers by role and id from userData, with world transforms and props', () => {
        const { root } = makeRoom();
        const m = indexMarkers(root, 'room1');
        expect(m.all.map((x) => `${x.role}.${x.id}`)).toEqual(['flapRow.r0', 'focus.board', 'lamp.L1']);

        const row = m.require('flapRow', 'r0');
        expect(row.name).toBe('M.flapRow.r0'); /* the Blender name, not the stripped object.name */
        close(row.position.x, 1);
        close(row.position.y, 2);
        close(row.position.z, -3 - 1); /* turned 90 deg about y and scaled 2: local +x 0.5 -> world -z 1 */
        close(row.scale.x, 2);
        expect(row.props).toEqual({ count: 8, cell: [0.2, 0.3] });

        const focus = m.require('focus', 'board');
        close(focus.position.z, 4);
        close(focus.forward.x, 0);
        close(focus.forward.z, -1); /* looks at the board like a camera (local -Z) */
        expect(focus.props.focus_fov).toBe(30);
        expect(m.list('lamp').map((x) => x.id)).toEqual(['L1']);
    });

    it('require() names the room and the marker when it is missing', () => {
        const m = indexMarkers(makeRoom().root, 'room1');
        expect(() => m.require('door', 'room2')).toThrow(MarkerError);
        expect(() => m.require('door', 'room2')).toThrow(/room1: marker door\.room2 is missing/);
        expect(() => m.require('camera', 'board')).toThrow(/found focus\.board: wrong role/);
    });

    it('missing() and assert() check a room scene contract', () => {
        const m = indexMarkers(makeRoom().root, 'room1');
        expect(m.missing(['focus.board', 'flapRow.r0'])).toEqual([]);
        expect(m.missing(['focus.board', 'flapRow.r1', 'camera.rest'])).toEqual(['flapRow.r1', 'camera.rest']);
        expect(() => m.assert(['flapRow.r1'])).toThrow('room1: missing marker flapRow.r1');
        expect(() => m.missing(['nodot'])).toThrow(/'role\.id'/);
    });

    it('a marker placed twice is an error', () => {
        const { root } = makeRoom();
        expect(() => indexMarkers(duplicate(root), 'room4')).toThrow(/room4: marker lamp\.L1 is placed twice/);
    });

    it('decompose() agrees with three.js', () => {
        const { board, THREE } = makeRoom();
        const q = new THREE.Quaternion();
        board.getWorldQuaternion(q);
        const d = decompose(board.matrixWorld.elements);
        for (const k of ['x', 'y', 'z', 'w'] as const) close(Math.abs(d.quaternion[k]), Math.abs(q[k]));
    });
});

/* flaps.ts  -  Floor 4's split-flap boards, animated. A row of a baked room (engine/assets/bakedRoom.ts flapRow)
   turns its flaps the way a real Solari board does: the top half of the old character falls forward over the
   bottom half, the new top half is already behind it, and when it lands the new bottom half is there. Two thin
   "leaves" per cell (copies of the cell's top and bottom faces) play the falling half; the cells' own faces only
   change glyph (a UV shift). Every landing calls onClack, which plays the clack. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { type FlapRow, type GlyphFace, glyphFace } from '../../../engine/assets/bakedRoom.ts';
import { flipPath, padRow } from './board.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const X = new THREE.Vector3(1, 0, 0);
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

interface Leaf {
    face: GlyphFace;
    base: Three /* the face's own rest rotation */;
    angle(a: number): void;
}

export interface FlapBoard {
    row: FlapRow;
    readonly text: string;
    readonly busy: boolean;
    /* wait until the board stands still */
    idle(): Promise<void>;
    /* show text at once, no animation */
    set(text: string): void;
    /* every cell turns round to its character of text, left to right, `stagger` seconds apart */
    spell(text: string, options?: { stagger?: number; maxFlips?: number; volume?: number }): Promise<void>;
    /* these cells turn to blank one after the other, `gap` seconds apart */
    blank(cells: number[], gap?: number): Promise<void>;
    /* the flaps catch and shiver three times, as if the mechanism jammed */
    stutter(cells?: number[]): Promise<void>;
    stop(): void;
}

export function flapBoard(
    row: FlapRow,
    { onClack = () => {}, flip = 0.085 }: { onClack?: (volume: number) => void; flip?: number } = {},
): FlapBoard {
    const count = row.cells.length;
    let stopped = false;
    let running: Promise<void> = Promise.resolve();
    let busy = 0;

    /* the leaves: copies of each cell's faces, a hair in front of them, hidden until a flap falls */
    const leafOf = (face: GlyphFace): Leaf => {
        const src = face.mesh;
        const m = new THREE.Mesh(src.geometry, src.material);
        m.name = `${src.name}_leaf`;
        const n = src.geometry.attributes.normal;
        const normal = n ? new THREE.Vector3(n.getX(0), n.getY(0), n.getZ(0)) : new THREE.Vector3(0, 0, 1);
        normal.applyQuaternion(src.quaternion).normalize();
        m.position.copy(src.position).addScaledVector(normal, 0.004);
        m.quaternion.copy(src.quaternion);
        m.scale.copy(src.scale);
        m.visible = false;
        src.parent.add(m);
        const base = src.quaternion.clone();
        const q = new THREE.Quaternion();
        return {
            face: glyphFace(m, row.atlas, face.glyph),
            base,
            angle(a: number) {
                m.quaternion.copy(base).multiply(q.setFromAxisAngle(X, a));
            },
        };
    };
    const leaves = row.cells.map((c) => ({ top: leafOf(c.top), bot: leafOf(c.bot) }));

    /* one flap falls: from what cell i shows now to `to` */
    function flipOnce(i: number, to: string, volume: number, settle = false): Promise<void> {
        const cell = row.cells[i];
        const leaf = leaves[i];
        if (!cell || !leaf || stopped) return Promise.resolve();
        const from = cell.top.glyph;
        leaf.top.face.show(from);
        leaf.top.angle(0);
        leaf.top.face.mesh.visible = true;
        cell.top.show(to); /* the new top half is already behind the falling one */
        const p = { a: 0 };
        return new Promise<void>((done) => {
            const tl = gsap.timeline({ onComplete: () => done() });
            tl.to(p, {
                a: Math.PI / 2,
                duration: flip * 0.5,
                ease: 'power1.in',
                onUpdate: () => leaf.top.angle(p.a),
            })
                .add(() => {
                    leaf.top.face.mesh.visible = false;
                    leaf.bot.face.show(to);
                    p.a = -Math.PI / 2;
                    leaf.bot.angle(p.a);
                    leaf.bot.face.mesh.visible = true;
                })
                .to(p, {
                    a: 0,
                    duration: flip * 0.5,
                    ease: 'power2.in',
                    onUpdate: () => leaf.bot.angle(p.a),
                })
                .add(() => {
                    if (!stopped) onClack(volume);
                    if (!settle) {
                        cell.bot.show(to);
                        leaf.bot.face.mesh.visible = false;
                    }
                });
            /* the last flap of a turn hits the stop and bounces twice before it lies still */
            if (settle)
                tl.to(p, { a: -0.32, duration: flip * 0.22, ease: 'power1.out', onUpdate: () => leaf.bot.angle(p.a) })
                    .to(p, { a: 0, duration: flip * 0.22, ease: 'power1.in', onUpdate: () => leaf.bot.angle(p.a) })
                    .to(p, { a: -0.09, duration: flip * 0.14, ease: 'power1.out', onUpdate: () => leaf.bot.angle(p.a) })
                    .to(p, { a: 0, duration: flip * 0.14, ease: 'power1.in', onUpdate: () => leaf.bot.angle(p.a) })
                    .add(() => {
                        cell.bot.show(to);
                        leaf.bot.face.mesh.visible = false;
                    });
        });
    }

    async function turn(i: number, to: string, delay: number, maxFlips: number, volume: number): Promise<void> {
        if (delay) await wait(delay);
        const cell = row.cells[i];
        if (!cell) return;
        const path = flipPath(cell.glyph, to, maxFlips, row.atlas.chars);
        for (let k = 0; k < path.length; k++) {
            if (stopped) return;
            await flipOnce(i, path[k] as string, volume, k === path.length - 1);
        }
    }

    /* one animation at a time: a new one waits for the last */
    const queue = (job: () => Promise<void>): Promise<void> => {
        busy++;
        running = running.then(job).finally(() => {
            busy--;
        });
        return running;
    };

    return {
        row,
        get text() {
            return row.text();
        },
        get busy() {
            return busy > 0;
        },
        idle: () => running,
        set(text) {
            const t = padRow(text, count, row.atlas.chars);
            row.cells.forEach((c, i) => {
                c.show(t[i] as string);
            });
        },
        spell(text, { stagger = 0.055, maxFlips = 5, volume = 1 } = {}) {
            const t = padRow(text, count, row.atlas.chars);
            return queue(async () => {
                await Promise.all(row.cells.map((_, i) => turn(i, t[i] as string, i * stagger, maxFlips, volume)));
            });
        },
        blank(cells, gap = 0.3) {
            return queue(async () => {
                for (const i of cells) {
                    if (stopped) return;
                    await turn(i, ' ', 0, 1, 1);
                    await wait(gap);
                }
            });
        },
        stutter(cells) {
            const which = cells ?? row.cells.map((_, i) => i);
            return queue(async () => {
                await Promise.all(
                    which.map(async (i, k) => {
                        const leaf = leaves[i];
                        const cell = row.cells[i];
                        if (!leaf || !cell) return;
                        await wait(k * 0.02 + Math.random() * 0.05);
                        leaf.top.face.show(cell.glyph);
                        leaf.top.face.mesh.visible = true;
                        const p = { a: 0 };
                        for (let n = 0; n < 3 && !stopped; n++) {
                            await gsap.to(p, {
                                a: 0.45 + Math.random() * 0.35,
                                duration: 0.04,
                                ease: 'power1.out',
                                onUpdate: () => leaf.top.angle(p.a),
                            });
                            await gsap.to(p, {
                                a: 0,
                                duration: 0.05,
                                ease: 'power2.in',
                                onUpdate: () => leaf.top.angle(p.a),
                            });
                            if (!stopped) onClack(0.55);
                            await wait(0.03 + Math.random() * 0.06);
                        }
                        leaf.top.face.mesh.visible = false;
                    }),
                );
            });
        },
        stop() {
            stopped = true;
        },
    };
}

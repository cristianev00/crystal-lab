/* check.ts  -  the asset check of a Blender floor (artifacts/architecture.md §6 step 3, budgets §8).
   For every room listed in blender/floor<N>/markers.json, the optimised GLB must exist, fit the budgets and carry every
   required marker with the right role. Any miss fails with exit code 1 and names the room and the marker.

     pnpm assets:check                    Floor 4, GLBs in blender/out/floor4/opt
     tsx scripts/assets/check.ts 4 --dir src/floors/floor4/models --room 1 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectGlb } from './glb.ts';

export const BUDGET = {
    bytes: 6 * 1024 * 1024, // one room GLB after gltf-transform: 6 MB (2048 px lightmaps; was 1.5 MB with 1024 px ones)
    texturePx: 2048, // the longest side of any texture
    triangles: 150_000,
    drawCalls: 150,
};

export interface Required {
    role: string;
    id: string;
}

export interface RoomResult {
    room: string;
    file: string;
    ok: boolean;
    problems: string[];
    bytes: number;
    triangles: number;
    drawCalls: number;
    markers: { role: string; id: string; node: string }[];
    textures: { name: string; width: number; height: number; bytes: number; mime: string }[];
}

export const ROOT = resolve(import.meta.dirname, '..', '..');

export function readRequired(floor: number): Record<string, Required[]> {
    const p = join(ROOT, 'blender', `floor${floor}`, 'markers.json');
    return JSON.parse(readFileSync(p, 'utf8')) as Record<string, Required[]>;
}

export function checkRoom(room: string, file: string, required: Required[]): RoomResult {
    if (!existsSync(file)) {
        return {
            room,
            file,
            ok: false,
            problems: [`${room}: no GLB at ${file}`],
            bytes: 0,
            triangles: 0,
            drawCalls: 0,
            markers: [],
            textures: [],
        };
    }
    const g = inspectGlb(file);
    const problems: string[] = [];
    const mb = (b: number) => `${(b / 1024 / 1024).toFixed(2)} MB`;
    if (g.bytes > BUDGET.bytes) problems.push(`${room}: ${mb(g.bytes)} is over the ${mb(BUDGET.bytes)} budget`);
    if (g.triangles > BUDGET.triangles) problems.push(`${room}: ${g.triangles} triangles, budget ${BUDGET.triangles}`);
    if (g.drawCalls > BUDGET.drawCalls)
        problems.push(`${room}: about ${g.drawCalls} draw calls, budget ${BUDGET.drawCalls}`);
    for (const t of g.images) {
        if (Math.max(t.width, t.height) > BUDGET.texturePx)
            problems.push(`${room}: texture ${t.name} is ${t.width}x${t.height}, over ${BUDGET.texturePx} px`);
    }
    const seen = new Map<string, number>();
    for (const m of g.markers) {
        const k = `${m.role}.${m.id}`;
        seen.set(k, (seen.get(k) ?? 0) + 1);
        if (m.node !== `M.${m.role}.${m.id}`)
            problems.push(`${room}: node ${m.node} carries marker ${k} but is not named M.${k}`);
    }
    for (const [k, n] of seen) if (n > 1) problems.push(`${room}: marker ${k} is placed ${n} times`);
    for (const want of required) {
        const k = `${want.role}.${want.id}`;
        if (seen.has(k)) continue;
        const other = g.markers.filter((m) => m.id === want.id).map((m) => m.role);
        problems.push(
            other.length
                ? `${room}: marker ${k} has the wrong role (found id '${want.id}' with role ${other.join(', ')})`
                : `${room}: marker ${k} is missing`,
        );
    }
    return {
        room,
        file,
        ok: problems.length === 0,
        problems,
        bytes: g.bytes,
        triangles: g.triangles,
        drawCalls: g.drawCalls,
        markers: g.markers,
        textures: g.images,
    };
}

export function checkFloor(floor: number, dir: string, rooms?: number[]): RoomResult[] {
    const required = readRequired(floor);
    const names = Object.keys(required).filter((r) => !rooms?.length || rooms.includes(Number(r.replace('room', ''))));
    return names.map((r) => checkRoom(r, join(dir, `${r}.glb`), required[r]));
}

export function printResults(results: RoomResult[]): boolean {
    for (const r of results) {
        const kb = (r.bytes / 1024).toFixed(0);
        console.log(
            `${r.ok ? 'PASS' : 'FAIL'} ${r.room}  ${kb} KB  ${r.triangles} tris  ~${r.drawCalls} draw calls  ` +
                `${r.markers.length} markers  ${r.textures.length} textures (max ${Math.max(0, ...r.textures.map((t) => Math.max(t.width, t.height)))} px)`,
        );
        for (const p of r.problems) console.log(`  ✗ ${p}`);
    }
    return results.every((r) => r.ok);
}

function main() {
    const argv = process.argv.slice(2);
    const floor = Number(argv.find((a) => /^\d+$/.test(a)) ?? 4);
    const di = argv.indexOf('--dir');
    const dir = resolve(ROOT, di >= 0 ? argv[di + 1] : join('blender', 'out', `floor${floor}`, 'opt'));
    const rooms = argv.flatMap((a, i) => (a === '--room' ? [Number(argv[i + 1])] : []));
    const ok = printResults(checkFloor(floor, dir, rooms));
    console.log(ok ? `asset check: floor ${floor} OK` : `asset check: floor ${floor} FAILED`);
    process.exit(ok ? 0 : 1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();

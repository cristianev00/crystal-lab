import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test as base } from '@playwright/test';
import { type StaticServer, serveStatic } from '../../../scripts/golden/static-server';
import type { Program, RoomLogic } from '../../../src/engine/contract.ts';
import { type Floor4Data, roomData } from '../../../src/floors/floor4/data.ts';
import { rooms } from '../../../src/floors/floor4/logic.ts';
import { compile } from '../../../src/minic.js';
import { type FloorDef, type FloorNumber, ROOT } from './floors';
import { Game } from './game';
import type { FloorPlan, Outcome, RoomPlan } from './golden';

/* Floor 4 (末班车 The last train, strings) for the browser tests. The shared support (floors.ts, golden.ts,
   fixtures.ts) knows Floors 1-3 only and reads their golden records; Floor 4 has no golden record yet, so its plan is
   made here from the rooms' own logic (src/floors/floor4/rooms/*.logic.ts) for the PC the URL pins (#seed=1), and the
   floor is built here (globalSetup builds Floors 1-3 only). Game, flows and the checks every test ends with are the
   shared ones. */

export const FLOOR4_SEED = 1;

export const FLOOR4: FloorDef = {
    /* Game only reads `number` to know whether hints cost stars (from Floor 3 on) */
    number: 4 as FloorNumber,
    script: 'build:floor4',
    dir: path.join(ROOT, 'dist-floor4'),
    hash: `#seed=${FLOOR4_SEED}`,
    store: 'escape4.',
};

/** This PC's numbers (the same roomData the game calls with #seed=1). */
export const DATA: Floor4Data = roomData(FLOOR4_SEED);
export const LOGIC = rooms as unknown as RoomLogic<Floor4Data>[];

/* what an untouched starter gives, as the game would show it: the student's own main runs first (a crash there is a
   PROBLEM), then the room's check */
function starterOutcome(logic: RoomLogic<Floor4Data>): { outcome: Outcome; line: number | null } {
    try {
        const program = compile(logic.starter(DATA)) as unknown as Program & { has(n: string): boolean };
        if (logic.fn !== 'main' && program.has('main')) program.run('main', []);
        return { outcome: logic.check(program, DATA).ok ? 'solved' : 'notYet', line: null };
    } catch (e) {
        const line = (e as { line?: number }).line;
        return { outcome: 'problem', line: typeof line === 'number' && line > 0 ? line : null };
    }
}

export function floor4Plan(): FloorPlan {
    const plan: RoomPlan[] = LOGIC.map((logic, index) => {
        const text = logic.text(DATA, false);
        const name = logic.label ? logic.label.zh : `第 ${logic.id} 关`;
        const start = starterOutcome(logic);
        return {
            index,
            id: logic.id,
            title: { zh: text.zh.title, en: text.en.title },
            stars: logic.stars,
            bonus: !!logic.bonus,
            short: logic.label ? logic.label.short : String(logic.id),
            starter: logic.starter(DATA),
            answer: logic.answer(DATA),
            starterOutcome: start.outcome,
            starterProblemLine: start.line,
            hints: logic.hints(DATA),
            lockTitle: (earned) =>
                `${name} ${text.zh.title} · ${text.en.title}${earned === undefined ? '' : `  ${'★'.repeat(earned)}`}`,
        };
    });
    return {
        number: 4 as FloorNumber,
        title: { zh: '密室逃脱 · 钟表匠的房子 · 第四层', en: 'ESCAPE ROOM · FLOOR 4' },
        rooms: plan,
        done: { zh: '第四层通关！', en: 'Floor 4 done' },
        pc: null,
    };
}

/* ------------------------------------------------------------------ the build */

const newest = (dir: string): number => {
    let t = 0;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        t = Math.max(t, e.isDirectory() ? newest(p) : fs.statSync(p).mtimeMs);
    }
    return t;
};

function runBuild(): Promise<void> {
    return new Promise((resolve, reject) => {
        const env = { ...process.env };
        delete env.VITE_FLOOR;
        const child = spawn('pnpm', ['run', FLOOR4.script], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
        let output = '';
        child.stdout.on('data', (c: Buffer) => {
            output += c;
        });
        child.stderr.on('data', (c: Buffer) => {
            output += c;
        });
        child.on('error', reject);
        child.on('close', (code) =>
            code === 0 ? resolve() : reject(new Error(`pnpm run ${FLOOR4.script} failed (exit ${code}):\n${output}`)),
        );
    });
}

/* Build dist-floor4 once for all workers when the source is newer than it: the first worker to make the lock folder
   builds, the others wait for the lock to go. */
async function ensureBuilt(): Promise<void> {
    const file = path.join(FLOOR4.dir, 'index.html');
    const lock = path.join(ROOT, 'dist-floor4.lock');
    const stale = () => !fs.existsSync(file) || fs.statSync(file).mtimeMs < newest(path.join(ROOT, 'src'));
    for (let tries = 0; tries < 600; tries++) {
        if (!stale() && !fs.existsSync(lock)) return;
        try {
            fs.mkdirSync(lock);
        } catch {
            await new Promise((r) => setTimeout(r, 500));
            continue;
        }
        try {
            if (stale()) await runBuild();
        } finally {
            fs.rmSync(lock, { recursive: true, force: true });
        }
        return;
    }
    throw new Error('timed out waiting for another worker to build dist-floor4');
}

/* ------------------------------------------------------------------ the fixtures (as support/fixtures.ts, for Floor 4) */

interface Fixtures {
    server: StaticServer;
    plan: FloorPlan;
    game: Game;
}

export const test = base.extend<Fixtures, { built: true }>({
    built: [
        // biome-ignore lint/correctness/noEmptyPattern: Playwright reads a fixture's dependencies from this pattern
        async ({}, use) => {
            await ensureBuilt();
            await use(true);
        },
        { scope: 'worker' },
    ],

    server: async ({ built }, use) => {
        void built;
        const server = await serveStatic(FLOOR4.dir);
        await use(server);
        await server.close();
    },

    baseURL: async ({ server }, use) => {
        await use(server.origin);
    },

    // biome-ignore lint/correctness/noEmptyPattern: Playwright reads a fixture's dependencies from this pattern
    plan: async ({}, use) => {
        await use(floor4Plan());
    },

    game: async ({ page, plan, server }, use, testInfo) => {
        const game = new Game(page, FLOOR4, plan, server.origin);
        await use(game);
        if (testInfo.status === testInfo.expectedStatus) game.expectNoProblems();
    },
});

export { expect } from '@playwright/test';

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/* `pnpm golden:coverage`: how much of each room's run() does the golden record actually reach?

   It runs the golden check with V8 coverage switched on, then lists, for every room file, the statements and the
   branches inside run() that no recorded program ever executed. A line listed here is behaviour that a port could
   change without the golden record noticing; either add a near-miss to plans.ts that reaches it, or know why it cannot
   be reached. (Exit 1 if a whole statement is never reached, so it can guard a change to the near-miss lists.) */

const ROOT = path.resolve(import.meta.dirname, '../..');

interface Loc {
    start: { line: number };
    end: { line: number };
}
interface FileCoverage {
    statementMap: Record<string, Loc>;
    s: Record<string, number>;
    branchMap: Record<string, { loc: Loc; locations: Loc[] }>;
    b: Record<string, number[]>;
    fnMap: Record<string, { name: string; loc: Loc }>;
}

const reports = fs.mkdtempSync(path.join(os.tmpdir(), 'golden-coverage-'));
const vitest = spawnSync(
    'pnpm',
    [
        'exec',
        'vitest',
        'run',
        '--project',
        'golden',
        '--coverage.enabled',
        '--coverage.provider=v8',
        `--coverage.reportsDirectory=${reports}`,
        '--coverage.reporter=json',
        '--coverage.include=src/levels/**/*.js',
    ],
    { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, GOLDEN_MODE: undefined } },
);
if (vitest.status !== 0) {
    console.error(`The golden check failed (exit ${vitest.status}); run pnpm golden:check to see why.`);
    process.exit(1);
}

const coverage = JSON.parse(fs.readFileSync(path.join(reports, 'coverage-final.json'), 'utf8')) as Record<
    string,
    FileCoverage
>;
let unreachedStatements = 0;
let partialBranches = 0;
for (const file of Object.keys(coverage).sort()) {
    const c = coverage[file] as FileCoverage;
    const run = Object.values(c.fnMap).find((f) => f.name === 'run');
    if (!run) continue;
    const inside = (loc: Loc) => loc.start.line >= run.loc.start.line && loc.end.line <= run.loc.end.line;
    const statements = Object.entries(c.statementMap).filter(([, loc]) => inside(loc));
    const missed = statements.filter(([id]) => c.s[id] === 0).map(([, loc]) => loc.start.line);
    const missedBranches: number[] = [];
    for (const [id, branch] of Object.entries(c.branchMap)) {
        if (!inside(branch.loc)) continue;
        (c.b[id] ?? []).forEach((count, k) => {
            const line = (branch.locations[k] ?? branch.loc).start.line;
            if (count === 0 && line !== undefined && !missed.includes(line)) missedBranches.push(line);
        });
    }
    unreachedStatements += missed.length;
    partialBranches += new Set(missedBranches).size;
    const rel = path.relative(ROOT, file);
    console.log(
        `${rel.padEnd(32)} run(): ${statements.length - missed.length}/${statements.length} statements reached` +
            (missedBranches.length ? `, ${new Set(missedBranches).size} line(s) with a branch never taken` : ''),
    );
    const source = fs.readFileSync(file, 'utf8').split('\n');
    for (const line of [...new Set([...missed, ...missedBranches])].sort((a, b) => a - b)) {
        const kind = missed.includes(line) ? 'never reached' : 'one side never taken';
        console.log(`    line ${line} (${kind}): ${(source[line - 1] ?? '').trim().slice(0, 140)}`);
    }
}
fs.rmSync(reports, { recursive: true, force: true });
console.log(
    `\n${unreachedStatements} statement(s) in run() never reached, ${partialBranches} line(s) with a branch never taken.`,
);
process.exit(unreachedStatements > 0 ? 1 : 0);

import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'vitest';
import { captureFloor } from './capture';
import { diff, formatDifferences, stringify } from './serialize';
import type { FloorRecord, Json } from './types';

/* `pnpm golden:record` (GOLDEN_MODE=record) writes test/golden/floorN.json from the code as it is now.
   `pnpm golden:check`  (default)              captures again and fails, printing the first differences, if anything changed.
   `pnpm test` runs this in check mode, so a refactor that changes what a room says or decides cannot go unnoticed. */

const RECORD = process.env.GOLDEN_MODE === 'record';
const DIR = path.resolve(import.meta.dirname, '../../test/golden');
const file = (n: number) => path.join(DIR, `floor${n}.json`);

class GoldenMismatch extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'GoldenMismatch';
        this.stack = `${this.name}: ${message}`;
    }
}

const stats = (r: FloorRecord) => {
    const instances = r.rooms.flatMap((room) => Object.values(room.instances));
    return `${r.rooms.length} rooms, ${instances.length} room instances, ${instances.reduce((n, i) => n + i.verdicts.length, 0)} verdicts`;
};

describe.each([1, 2, 3] as const)('Floor %i', (n) => {
    test(RECORD ? 'records the golden file' : 'matches the golden file', async () => {
        const record = await captureFloor(n);
        const text = stringify(record as unknown as Json);
        if (RECORD) {
            /* today's code must give the same JSON every time (random numbers, clocks) or the record is useless */
            const again = stringify((await captureFloor(n)) as unknown as Json);
            if (again !== text) {
                const result = diff(JSON.parse(text) as Json, JSON.parse(again) as Json);
                throw new GoldenMismatch(`Floor ${n} is not deterministic.\n${formatDifferences(`floor${n}`, result)}`);
            }
            fs.mkdirSync(DIR, { recursive: true });
            fs.writeFileSync(file(n), text);
            console.log(
                `recorded ${path.relative(process.cwd(), file(n))}: ${stats(record)}, ${(text.length / 1024).toFixed(0)} KB`,
            );
            return;
        }
        if (!fs.existsSync(file(n)))
            throw new GoldenMismatch(`${file(n)} does not exist. Run pnpm golden:record first.`);
        const saved = JSON.parse(fs.readFileSync(file(n), 'utf8')) as Json;
        const result = diff(saved, JSON.parse(text) as Json);
        if (result.total > 0) throw new GoldenMismatch(formatDifferences(`floor${n}`, result));
        console.log(`floor${n}.json matches: ${stats(record)}`);
    });
});

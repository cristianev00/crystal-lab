import fs from 'node:fs';
import path from 'node:path';
import type { StorageRecord } from './types';

/* The localStorage keys each floor's code reads and writes, found by reading the source (no browser needed).
   Students' saved progress and code live under these names, so they must not change when the code is ported:
   the golden file freezes the list. Only key NAMES are recorded, never file names or line numbers, because those
   move when the code does. */

const SRC = path.resolve(import.meta.dirname, '../../src');

function sourceFiles(dir: string): string[] {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...sourceFiles(full));
        else if (/\.(js|ts)$/.test(entry.name)) out.push(full);
    }
    return out.sort();
}

export function scanStorage(prefix: string): StorageRecord {
    const slotKeys = new Set<string>();
    const literalKeys = new Set<string>();
    const kept = new Set<string>();
    for (const file of sourceFiles(SRC)) {
        const text = fs.readFileSync(file, 'utf8');
        /* a whole key written out: 'escape3.seed', 'escape2b.cuckooEvery' (a slot prefix on its own, 'escape3.', is not one) */
        for (const m of text.matchAll(/['"`](escape(?:2b|3)?\.[A-Za-z][\w.]*)['"`]/g)) literalKeys.add(m[1] as string);
        /* the page's store: store.get('solved', []), store.set('level', 3) ... under the floor's prefix */
        for (const m of text.matchAll(/\bstore\.(?:get|set)\(\s*['"]([A-Za-z][\w.]*)['"]/g))
            slotKeys.add(m[1] as string);
        /* the code of each room: 'code.' + id + (codeVersion ? '.' + codeVersion : '') */
        if (/codeKey\s*=[^;\n]*'code\.'/.test(text)) slotKeys.add('code.<id>[.<codeVersion>]');
        /* clearProgress keeps these when a PC starts fresh: k !== FLOOR.store + 'sound' */
        for (const m of text.matchAll(/k !== FLOOR\.store \+ '([^']+)'/g)) kept.add(m[1] as string);
    }
    const keys = new Set<string>();
    for (const s of slotKeys) keys.add(prefix + s);
    for (const k of literalKeys) if (k.startsWith(prefix)) keys.add(k);
    return { prefix, keys: [...keys].sort(), keptOnReset: [...kept].sort() };
}

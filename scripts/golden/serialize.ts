import type { Json } from './types';

/* Canonical JSON for the golden files: object keys sorted, and anything that fits on one line stays on one line, so
   one recorded call is one line in a diff. Same input, same bytes, on every machine. */

const MAX_INLINE = 180;

function compact(value: Json): string {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(compact).join(', ')}]`;
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}: ${compact(value[k] as Json)}`).join(', ')}}`;
}

function pretty(value: Json, indent: string): string {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    const flat = compact(value);
    if (flat.length <= MAX_INLINE) return flat;
    const inner = `${indent}  `;
    if (Array.isArray(value)) {
        return `[\n${value.map((v) => inner + pretty(v, inner)).join(',\n')}\n${indent}]`;
    }
    const keys = Object.keys(value).sort();
    const body = keys.map((k) => `${inner}${JSON.stringify(k)}: ${pretty(value[k] as Json, inner)}`);
    return `{\n${body.join(',\n')}\n${indent}}`;
}

export function stringify(value: Json): string {
    return `${pretty(value, '')}\n`;
}

/* a value as the golden file will hold it: no undefined, no functions, plain data only */
export function normalize(value: unknown): Json {
    return JSON.parse(JSON.stringify(value ?? null)) as Json;
}

/* ------------------------------------------------------------------ diff */

export interface Difference {
    path: string;
    saved: string;
    now: string;
}

/* One kind of difference: a change that touches every seed of a room (80 of them on Floor 3) is one place, not 80. */
export interface Place {
    /* the path with the seed or instance name replaced by *, for example $.rooms[room2.js].instances.*.text.teacherOff.en.task */
    shape: string;
    count: number;
    /* the first difference of this kind, with its real path */
    example: Difference;
}

export interface DiffResult {
    total: number;
    places: Place[];
}

/* instance names (a seed, `default`, `every=4`) and the per-PC seeds of Floor 3 are what repeats */
const shapeOf = (path: string): string =>
    path.replace(/\.instances\.[^.[]+/g, '.instances.*').replace(/\.pcs\.[^.[]+/g, '.pcs.*');

const show = (v: Json | undefined): string => {
    if (v === undefined) return '(missing)';
    const s = compact(v);
    return s.length > 200 ? `${s.slice(0, 197)}...` : s;
};

const isObject = (v: Json | undefined): v is { [key: string]: Json } =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

/* arrays of objects that carry a `file` or `key` are matched by it, so an inserted room or variant does not shift the rest */
const keyOf = (item: Json | undefined): string | null => {
    if (!isObject(item)) return null;
    if (typeof item.file === 'string') return item.file;
    if (typeof item.key === 'string') return item.key;
    return null;
};

export function diff(saved: Json, now: Json): DiffResult {
    const places = new Map<string, Place>();
    let total = 0;
    const add = (path: string, a: Json | undefined, b: Json | undefined) => {
        total++;
        const shape = shapeOf(path);
        const place = places.get(shape);
        if (place) place.count++;
        else places.set(shape, { shape, count: 1, example: { path, saved: show(a), now: show(b) } });
    };
    const walk = (path: string, a: Json | undefined, b: Json | undefined): void => {
        if (a === undefined || b === undefined) {
            add(path, a, b);
            return;
        }
        if (Array.isArray(a) && Array.isArray(b)) {
            const keyed =
                a.length > 0 && b.length > 0 && a.every((x) => keyOf(x) !== null) && b.every((x) => keyOf(x) !== null);
            if (keyed) {
                const byKeyA = new Map(a.map((x) => [keyOf(x) as string, x]));
                const byKeyB = new Map(b.map((x) => [keyOf(x) as string, x]));
                for (const k of new Set([...byKeyA.keys(), ...byKeyB.keys()]))
                    walk(`${path}[${k}]`, byKeyA.get(k), byKeyB.get(k));
                const orderA = [...byKeyA.keys()].join(',');
                const orderB = [...byKeyB.keys()].join(',');
                if (
                    orderA !== orderB &&
                    [...byKeyA.keys()].every((k) => byKeyB.has(k)) &&
                    byKeyA.size === byKeyB.size
                ) {
                    add(`${path} (order)`, [...byKeyA.keys()], [...byKeyB.keys()]);
                }
                return;
            }
            /* a list of plain items (recorded calls): report only the first place where they part, not every shifted line */
            const shared = Math.min(a.length, b.length);
            let first = -1;
            for (let i = 0; i < shared; i++) {
                if (compact(a[i] as Json) !== compact(b[i] as Json)) {
                    first = i;
                    break;
                }
            }
            if (first >= 0) walk(`${path}[${first}]`, a[first], b[first]);
            if (a.length !== b.length) add(`${path}.length`, a.length, b.length);
            return;
        }
        if (isObject(a) && isObject(b)) {
            for (const k of new Set([...Object.keys(a), ...Object.keys(b)]).values()) {
                walk(`${path}.${k}`, a[k], b[k]);
            }
            return;
        }
        if (compact(a) !== compact(b)) add(path, a, b);
    };
    walk('$', saved, now);
    return { total, places: [...places.values()] };
}

/* What a failing check prints: every place that changed once, with how many differences it has and one example. */
export function formatDifferences(name: string, result: DiffResult, maxPlaces = 12): string {
    const lines = [
        `${name}: ${result.total} difference(s) in ${result.places.length} place(s) from the golden record` +
            (result.places.length > maxPlaces ? ` (the first ${maxPlaces} places)` : ''),
    ];
    for (const place of result.places.slice(0, maxPlaces)) {
        const many = place.count > 1 ? `  x${place.count}, for example:` : '';
        lines.push(`  ${place.shape}${many}`);
        if (place.count > 1) lines.push(`      at ${place.example.path}`);
        lines.push(`      saved: ${place.example.saved}`, `      now:   ${place.example.now}`);
    }
    return lines.join('\n');
}

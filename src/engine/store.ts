/* store.ts  -  this floor's saves in localStorage, under its slot ('escape.', 'escape2b.', 'escape3.').
   Values are JSON. A private window (no storage) reads the fallback and forgets the writes.

   Lab PCs are shared: after 6 hours without use the floor starts fresh, so the next class does not find the last
   student's answers. 'sound' and 'seed' always survive that (as before); a manifest may name more. */

export interface Store {
    readonly slot: string;
    get<T>(key: string, fallback: T): T;
    set(key: string, value: unknown): void;
    /* drop this floor's progress and code (keeps the names kept across resets) */
    clearProgress(): void;
}

export const FRESH_AFTER = 6 * 60 * 60 * 1000;

interface Slot {
    store: string;
    keep: readonly string[];
}

/* is the whole localStorage key k one that survives a fresh start? */
function kept(FLOOR: Slot, k: string): boolean {
    /* every floor keeps these two (the golden record's storage scan reads this line, so keep its shape) */
    // biome-ignore lint/style/useTemplate: scripts/golden/storage-scan.ts reads the kept names from this exact text
    if (!(k !== FLOOR.store + 'sound' && k !== FLOOR.store + 'seed')) return true;
    return FLOOR.keep.some((name) => k === FLOOR.store + name);
}

export function createStore(slot: string, keepAcrossReset: readonly string[] = []): Store {
    const FLOOR: Slot = { store: slot, keep: keepAcrossReset };
    return {
        slot,
        get<T>(key: string, fallback: T): T {
            try {
                const v = localStorage.getItem(slot + key);
                return v === null ? fallback : (JSON.parse(v) as T);
            } catch {
                return fallback;
            }
        },
        set(key: string, value: unknown): void {
            try {
                localStorage.setItem(slot + key, JSON.stringify(value));
            } catch {
                /* private window */
            }
        },
        clearProgress(): void {
            try {
                for (const k of Object.keys(localStorage).filter((k) => k.startsWith(slot) && !kept(FLOOR, k)))
                    localStorage.removeItem(k);
            } catch {
                /* private window */
            }
        },
    };
}

/* Start fresh after 6 hours without use, then keep 'lastUsed' up to date once a minute while the page is open. */
export function freshStartIfStale(store: Store, now = Date.now()): void {
    if (now - store.get('lastUsed', 0) > FRESH_AFTER) store.clearProgress();
    store.set('lastUsed', Date.now());
    setInterval(() => store.set('lastUsed', Date.now()), 60 * 1000);
}

/* flags.ts  -  the URL switches, read when asked (never cached at import time, so a test can change the hash).
     #teacher   teacher mode: every room open, the answer button, teacher notes
     #seed=N    pin this PC's per-PC numbers to seed N (tests, screenshots)
     #lock      with #teacher: show the bonus room's riddle lock as a student sees it
     #calm      no scares (Floor 3)
   pcSeed(slot) is this PC's seed, kept under `<slot>seed`. */

const hash = (): string => {
    try {
        return location.hash;
    } catch {
        return '';
    }
};

export const isTeacher = (): boolean => /teacher/.test(hash());
export const isLock = (): boolean => /lock/.test(hash());
export const isCalm = (): boolean => /calm/.test(hash());

/* the #seed=N of the URL, or null */
export function hashSeed(): number | null {
    const m = /seed=(\d+)/.exec(hash());
    return m ? Number(m[1]) : null;
}

export interface Flags {
    teacher: boolean;
    seed: number | null;
    lock: boolean;
    calm: boolean;
}

export const flags = (): Flags => ({ teacher: isTeacher(), seed: hashSeed(), lock: isLock(), calm: isCalm() });

/* a seed for this page when localStorage cannot keep one (private window, storage switched off): drawn once from
   crypto.getRandomValues, so two such PCs do not share one fixed number (floor3/data.js floorSeed() falls back to
   the constant 20261203, which gives every such PC the same numbers: students could copy each other) */
let memorySeed = 0;
function pageSeed(): number {
    if (!memorySeed) {
        const a = new Uint32Array(1);
        try {
            crypto.getRandomValues(a);
        } catch {
            a[0] = Math.floor(Math.random() * 2e9);
        }
        memorySeed = 1 + ((a[0] ?? 0) % 2e9);
    }
    return memorySeed;
}

/* This PC's seed, the same rule as floor3/data.js floorSeed(): #seed=N wins; else the saved `<slot>seed`; else a new
   random one, saved. Only the fallback differs (see pageSeed). */
export function pcSeed(slot: string): number {
    const pinned = hashSeed();
    if (pinned !== null) return pinned;
    try {
        const key = `${slot}seed`;
        let v = Number(localStorage.getItem(key));
        if (!v) {
            v = 1 + Math.floor(Math.random() * 2e9);
            localStorage.setItem(key, String(v));
        }
        return v;
    } catch {
        return pageSeed();
    }
}

/* lock.ts  -  the back hall's 字码锁 (spec: "Wrong keys"), pure so the tests use it. Floor 4's kit/gate.ts in Floor 5's
   save slot (not imported: gate.ts reads Floor 4's data and notebook).

   A wrong key counts only once latest() works: the check reached the lock (its last step is main() → 字码锁 lock) with a
   printed line that is not the starter's 0 0 0 0 0. LOCKOUT.wrongInARow wrong keys in a row jam the lock for
   LOCKOUT.seconds: after the first jam hint 1 shows on the code book, after the second hint 2. The count starts again
   after each jam; a right key ends it. Kept on the PC (localStorage), so a reload does not lift a jam. */
import type { CheckResult } from '../../../engine/contract.ts';
import { LOCKOUT } from '../data.ts';
import { SLOT } from './notebook.ts';

export interface LockState {
    /* wrong keys since the last jam */
    wrong: number;
    /* jams so far (1: hint 1 shown, 2 or more: hint 2 too) */
    locks: number;
    /* the time (ms) the jam lifts, 0 when the lock turns */
    until: number;
}

export const FRESH_LOCK: LockState = { wrong: 0, locks: 0, until: 0 };

export type LockRun = 'right' | 'wrong' | 'notCounted';

/* the five numbers main printed, when it printed five whole numbers */
export function keyOf(typed: string): number[] | null {
    const nums = typed.trim().split(/\s+/).map(Number);
    return nums.length === 5 && nums.every(Number.isInteger) ? nums : null;
}

export function lockRun(result: CheckResult): LockRun {
    if (result.ok) return 'right';
    const last = result.steps[result.steps.length - 1];
    if (!last || !/^main\(\)/.test(last.call) || last.good) return 'notCounted';
    const typed = last.got.trim();
    if (typed === '' || typed === '—') return 'notCounted';
    const key = keyOf(typed);
    if (key?.every((x) => x === 0)) return 'notCounted';
    return 'wrong';
}

export function afterRun(
    state: LockState,
    run: LockRun,
    now: number,
    rule: { wrongInARow: number; seconds: number } = LOCKOUT,
): { state: LockState; lock: 0 | 1 | 2 } {
    if (run === 'right') return { state: { ...FRESH_LOCK, locks: state.locks }, lock: 0 };
    if (run === 'notCounted') return { state, lock: 0 };
    const wrong = state.wrong + 1;
    if (wrong < rule.wrongInARow) return { state: { ...state, wrong }, lock: 0 };
    const locks = state.locks + 1;
    return { state: { wrong: 0, locks, until: now + rule.seconds * 1000 }, lock: locks >= 2 ? 2 : 1 };
}

export const lockLeft = (state: LockState, now: number): number => Math.max(0, Math.ceil((state.until - now) / 1000));

const KEY = `${SLOT}lock`;

export function loadLock(): LockState {
    try {
        const v = localStorage.getItem(KEY);
        return v ? { ...FRESH_LOCK, ...(JSON.parse(v) as Partial<LockState>) } : { ...FRESH_LOCK };
    } catch {
        return { ...FRESH_LOCK };
    }
}

export function saveLock(state: LockState): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
        /* private window */
    }
}

/* ring k's turn (radians about its local x) to bring position p (1-8) to the front. The ring.rK marker says -k*step,
   but in the exported ring the baked digits run the other way (position 2 sits above the front cell at rest, and a
   negative turn brings position 8 up): +k*step is what brings cell k to the front over its baked number. */
export const ringAngle = (position: number, step = Math.PI / 4): number =>
    position >= 1 && position <= 8 ? (position - 1) * step : 0;

/* gate.ts  -  the ticket gate's lock (story: "Wrong passwords"), pure so the tests use it.

   A wrong password counts only once same() works (the check reached the gate: its last step is main() → the gate,
   with a typed word that is not the starter's ?????). LOCKOUT.wrongInARow wrong passwords in a row bring the shutter
   down for LOCKOUT.seconds: after the first lock-out hint 1 shows on the codebook, after the second hint 2. The count
   starts again after each lock-out; a right password ends it. The state is kept on the PC (localStorage, inside the
   floor's save slot) so a reload does not lift a lock-out. */
import type { CheckResult } from '../../../engine/contract.ts';
import { LOCKOUT } from '../data.ts';
import { SLOT } from './notebook.ts';

export interface GateState {
    /* wrong passwords since the last lock-out */
    wrong: number;
    /* lock-outs so far (1: hint 1 shown, 2 or more: hint 2 too) */
    locks: number;
    /* the time (ms) the shutter lifts, 0 when it is up */
    until: number;
}

export const FRESH_GATE: GateState = { wrong: 0, locks: 0, until: 0 };

export type GateRun = 'right' | 'wrong' | 'notCounted';

/* what a run means for the gate */
export function gateRun(result: CheckResult): GateRun {
    if (result.ok) return 'right';
    const last = result.steps[result.steps.length - 1];
    if (!last || !/^main\(\)/.test(last.call) || last.good) return 'notCounted';
    const typed = last.got.trim();
    if (typed === '' || typed === '—' || /^\?+$/.test(typed)) return 'notCounted';
    return 'wrong';
}

/* the gate after a run at time `now` (ms); `lock` is 1 or 2 when this run brings the shutter down (which hint) */
export function afterRun(
    state: GateState,
    run: GateRun,
    now: number,
    rule: { wrongInARow: number; seconds: number } = LOCKOUT,
): { state: GateState; lock: 0 | 1 | 2 } {
    if (run === 'right') return { state: { ...FRESH_GATE, locks: state.locks }, lock: 0 };
    if (run === 'notCounted') return { state, lock: 0 };
    const wrong = state.wrong + 1;
    if (wrong < rule.wrongInARow) return { state: { ...state, wrong }, lock: 0 };
    const locks = state.locks + 1;
    return { state: { wrong: 0, locks, until: now + rule.seconds * 1000 }, lock: locks >= 2 ? 2 : 1 };
}

/* whole seconds until the shutter lifts (0: it is up) */
export const lockLeft = (state: GateState, now: number): number => Math.max(0, Math.ceil((state.until - now) / 1000));

const KEY = `${SLOT}gate`;

export function loadGate(): GateState {
    try {
        const v = localStorage.getItem(KEY);
        return v ? { ...FRESH_GATE, ...(JSON.parse(v) as Partial<GateState>) } : { ...FRESH_GATE };
    } catch {
        return { ...FRESH_GATE };
    }
}

export function saveGate(state: GateState): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
        /* private window */
    }
}

/* the codebook's hints (story doc, "Hint after lock 1 / lock 2") */
export const GATE_HINTS = [
    {
        zh: '每一行只对应一个房间：第 1 个字母看第 1 行，第 2 个看第 2 行……在那一行里找那个房间的结果。',
        en: "Each row is one room: letter 1 is in row 1, letter 2 in row 2… In that row, find that room's result.",
    },
    {
        zh: '笔记本里有五个结果。翻回空白的那几块，就是查错的那几行：在那一行里找和结果一模一样的数。',
        en: 'The notebook has the five results. The flaps that spun back are the rows you misread: find the exact same number in that row.',
    },
] as const;

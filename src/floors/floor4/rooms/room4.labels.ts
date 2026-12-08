/* room4.labels.ts  -  what room 4's luggage labels do with a CheckResult, as plain data (pure, tested in
   test/floor4/devices.test.ts). The scene (room4.scene.ts) only animates these beats.

   The three labels hang on the shelves, smudged ('#' is an ink blot). A step's got is what repair() left in the
   label and what it returned, written like `"DONGGUAN" 2` (strings.ts shown(), with '…' when the array lost its
   '\0'), or '—' when the program stopped. For each test the check ran, the cells that changed turn (a blot fades into
   the letter written there), then the label's tag shows the number repair() returned. */
import type { CheckResult } from '../../../engine/contract.ts';
import type { RepairTest } from '../data.ts';

export interface LabelBeat {
    row: number;
    from: string;
    /* what the label reads after repair() (null: the program stopped) */
    shows: string | null;
    /* the number repair() returned (null: the program stopped) */
    count: number | null;
    /* the cells that change, left to right */
    changed: number[];
    good: boolean;
    finale: boolean;
}

/* `"DONGGUAN" 2` → { text: 'DONGGUAN', count: 2 }; null for '—' */
export function parseGot(got: string): { text: string; count: number } | null {
    const m = /^"(.*?)…?"\s+(-?\d+)$/s.exec(got.trim());
    if (!m) return null;
    return { text: m[1] as string, count: Number(m[2]) };
}

export function labelBeats(result: CheckResult, tests: readonly RepairTest[]): LabelBeat[] {
    const n = result.steps.length;
    return result.steps.slice(0, n).map((s, i) => {
        const from = tests[i]?.smudged ?? '';
        const parsed = parseGot(s.got);
        const shows = parsed ? parsed.text : null;
        const changed = shows
            ? [...from].map((c, k) => (shows[k] !== undefined && shows[k] !== c ? k : -1)).filter((k) => k >= 0)
            : [];
        return {
            row: i,
            from,
            shows,
            count: parsed ? parsed.count : null,
            changed,
            good: s.good,
            finale: result.ok && i === n - 1,
        };
    });
}

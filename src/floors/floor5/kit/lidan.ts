/* lidan.ts  -  what room 5's 礼单 shows for a run (pure, so the tests use it): which test steps tick which side's
   lines on the open page (list 1, main's list), and how the run ends on the page.
   - error:      a C error before anything was read back: a blot of ink, nothing else;
   - countOnly:  tally counts but never totals (the starter): the side's lines tick, the 合计 column stays blank, the
                 lantern over the table gutters;
   - wrongTotal: tally totals wrongly (+= 1, = instead of +=, every gift whatever its side): the lines tick and the
                 brush writes its total in the 合计 column, and the ink fades at once;
   - side:       tally is right but main asks for another side (the groom's, the shops'): that side's lines light gold,
                 then fade back;
   - none:       tally is right but main asks for no side at all (still 0): the lamp gutters, nothing lights;
   - right:      the bride's lines light gold one by one, the clockmaker's last, and the bride's total is written in
                 gold; then the curtain (room5.scene.ts). */
import type { CheckResult } from '../../../engine/contract.ts';
import { CLOCKMAKER, type Floor5Data, tallyOf } from '../data.ts';
import { zhAmount } from './brush.ts';

export type LidanKind = 'error' | 'countOnly' | 'wrongTotal' | 'side' | 'none' | 'right';

export interface LidanTick {
    /* the step to reveal, and the side whose lines tick on the page (null: a test on another list) */
    step: number;
    side: number | null;
    good: boolean;
}

export interface LidanPlan {
    kind: LidanKind;
    /* the tally steps in order, up to the first that failed */
    ticks: LidanTick[];
    /* the step of main's line (-1: main was not run) */
    main: number;
    /* the side whose lines light (side and right), in the order they light: page rows */
    light: number[];
    /* what the brush writes in the 合计 column ('' = nothing) */
    total: string;
}

const CALL = /^tally\((\w+),\s*\d+,\s*(-?\d+)\)/;
const pair = (s: string): [number, number] | null => {
    const m = /^(-?\d+)\s+(-?\d+)$/.exec(s.trim());
    return m ? [Number(m[1]), Number(m[2])] : null;
};

/* the page rows of one side of list 1, the clockmaker's last */
export function sideRows(d: Floor5Data, side: number): number[] {
    const list = d.room5.tests[0];
    const rows = list.map((g, k) => (g.side === side ? k : -1)).filter((k) => k >= 0);
    return [...rows.filter((k) => list[k]?.from !== CLOCKMAKER), ...rows.filter((k) => list[k]?.from === CLOCKMAKER)];
}

export function lidanPlan(result: CheckResult, d: Floor5Data): LidanPlan {
    const ticks: LidanTick[] = [];
    let main = -1;
    let bad: { step: number; got: string; want: string } | null = null;
    for (const [i, s] of result.steps.entries()) {
        const m = CALL.exec(s.call);
        if (m) {
            ticks.push({ step: i, side: m[1] === 'g' ? Number(m[2]) : null, good: s.good });
            if (!s.good) {
                bad = { step: i, got: s.got, want: s.want ?? '' };
                break;
            }
        } else if (/^main\(\)/.test(s.call)) main = i;
    }
    const plan = (kind: LidanKind, light: number[] = [], total = ''): LidanPlan => ({
        kind,
        ticks,
        main,
        light,
        total,
    });
    if (bad) {
        const got = pair(bad.got);
        const want = pair(bad.want);
        if (!got) return plan('error');
        if (want && got[0] === want[0] && got[1] === 0 && want[1] !== 0) return plan('countOnly');
        return plan('wrongTotal', [], `${zhAmount(got[1])}元`);
    }
    if (main < 0) return plan('error');
    const step = result.steps[main];
    if (!step || step.got === '—') return plan('error');
    const R = d.room5;
    const list = R.tests[0];
    if (result.ok) return plan('right', sideRows(d, R.bride), `${zhAmount(tallyOf(list, R.bride).total)}元`);
    for (const s of [R.groom, R.shop]) {
        const t = tallyOf(list, s);
        if (step.got.trim() === `${t.count} ${t.total}`) return plan('side', sideRows(d, s));
    }
    return plan('none');
}

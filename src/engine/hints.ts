/* hints.ts  -  the hint economy. When the manifest says hintCost (Floor 3 on), the second hint of a room costs a
   star: a room solved after seeing it earns one star less (never fewer than one). Teachers and rooms already solved
   or already paid for are not asked again. Paid rooms are saved under 'paidHints'. */
import type { Store } from './store.ts';

export interface StarRoom {
    id: number;
    stars: number;
}

export interface Hints {
    readonly cost: boolean;
    /* stars the student gets for this room */
    earned(room: StarRoom): number;
    /* must the student agree to pay before seeing hint number `shown` (0-based) of this room? */
    mustPay(room: StarRoom, shown: number, solved: boolean): boolean;
    pay(room: StarRoom): void;
    /* the small "(−1 ★)" after the hint's title */
    costLabel(shown: number): string;
}

export function createHints(store: Store, cost: boolean, teacher: boolean): Hints {
    const paidHints: number[] = store.get('paidHints', []);
    return {
        cost,
        earned: (l) => Math.max(1, l.stars - (paidHints.includes(l.id) ? 1 : 0)),
        mustPay: (l, shown, solved) => cost && shown >= 1 && !teacher && !paidHints.includes(l.id) && !solved,
        pay(l) {
            paidHints.push(l.id);
            store.set('paidHints', paidHints);
        },
        costLabel: (shown) => (cost && shown >= 1 ? ' <small>（−1 ★）</small>' : ''),
    };
}

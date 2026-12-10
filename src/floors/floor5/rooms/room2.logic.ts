/* Floor 5 · Room 2 ★★  账房 The counting house (artifacts/floor5-rooms-spec.md). Tonight's ledger page is open, its
   amounts in 苏州码子; the brass strip on the abacus gives 〇〡〢〣〤〥〦〧〨〩 → 0-9 (the key the bonus's code book needs).
   total(book, n) walks one step off the page (i <= n) and adds only the quantities. No hidden clue: the code and the
   task box give everything. Concept: walk an array of records and total a field. Two fixes. */
import type { CheckStep, Program, RoomLogic } from '../../../engine/contract.ts';
import { amount, type Entry, type Floor5Data, ITEM_ZH, pageTotal, SUZHOU_DIGITS, suzhou } from '../data.ts';
import { entryCell, initRows, result, tryRun } from '../structs.ts';

const source = (d: Floor5Data, cond: string, line: string) => {
    const page = d.room2.pages[0];
    return `#include <stdio.h>
typedef struct { int day; char item[12]; int qty; int price; } Entry;

int total(Entry book[], int n)
{
    int sum = 0;
    for (int i = 0; ${cond}; i++)
        ${line}
    return sum;
}

int main(void)
{
    Entry book[] = {
${initRows(page.map(entryCell), '        ', 3, ' };')}
    printf("%d\\n", total(book, ${page.length}));
    return 0;
}`;
};

const ANSWER_LINE = 'sum += book[i].qty * book[i].price;';

/* the ledger page as the scene draws it on display.ledger, numbers in 苏州码子 */
export const ledgerRows = (d: Floor5Data): { zh: string; qty: string; price: string; amount: string }[] =>
    d.room2.pages[0].map((e) => ({
        zh: ITEM_ZH[e.item] ?? e.item,
        qty: suzhou(e.qty),
        price: suzhou(e.price),
        amount: suzhou(amount(e)),
    }));
/* the brass strip on the abacus: 〇 0 · 〡 1 · … · 〩 9 */
export const stripText = (): string => [...SUZHOU_DIGITS].map((c, k) => `${c} ${k}`).join(' · ');

const sum = (page: readonly Entry[], f: (e: Entry) => number) => page.reduce((t, e) => t + f(e), 0);

export const room2: RoomLogic<Floor5Data> = {
    id: 2,
    codeVersion: 1,
    stars: 2,
    label: { zh: '第 2 间', en: 'ROOM 2', short: '2' },
    text(d, teacher) {
        const n = d.room2.pages[0].length;
        const total = pageTotal(d.room2.pages[0]);
        return {
            zh: {
                title: '账房',
                concept: '结构体数组 · 走一遍，把一个字段加起来',
                story: '账房里，今晚这一页账还摊着，数字是苏州码子。算盘框上钉着一条铜条：〇〡〢〣〤〥〦〧〨〩。',
                note: teacher
                    ? `本机：第一页 ${n} 行，合计 ${total}（老师可见）　·　两处：循环条件、加什么`
                    : `账都在 main 里（${n} 行）　·　两处：循环条件、加什么`,
                task: 'total 要算这一页一共花了多少块大洋：每一行 个数 × 单价，再加起来。现在循环多走了一步，加的也只是个数。',
                call: `账本这一页 → book（${n} 行），行数 → n`,
            },
            en: {
                title: 'The counting house',
                concept: 'arrays of structs · walk them and total a field',
                story: "Tonight's ledger page is still open, its numbers in 苏州码子. A brass strip on the abacus frame reads 〇〡〢〣〤〥〦〧〨〩.",
                note: teacher
                    ? `this PC: page 1 has ${n} lines, total ${total} (teacher only) · two fixes: the loop condition, what is added`
                    : `the page is in main (${n} lines) · two fixes: the loop condition, what is added`,
                task: 'total should give what the whole page cost in silver dollars: for each line how many × the price, all added up. Right now the loop takes one step too many, and it adds only the quantities.',
                call: `the ledger page → book (${n} lines), how many lines → n`,
            },
            calls: [`total(book, ${n})`, '…'],
        };
    },
    hints() {
        return [
            {
                zh: '数组有 n 条记录：book[0] 到 book[n-1]。i <= n 会多走一步，走到账本外面去了。',
                en: 'The array has n records: book[0] to book[n-1]. i <= n takes one step too many, off the edge of the page.',
            },
            {
                zh: '每一行的钱 = 个数 × 单价：sum += book[i].qty * book[i].price; 循环条件写 i < n。',
                en: "Each line's money is how many × the price: sum += book[i].qty * book[i].price; and the loop runs while i < n.",
            },
        ];
    },
    fn: 'total',
    starter: (d) => source(d, 'i <= n', 'sum += book[i].qty;'),
    answer: (d) => source(d, 'i < n', ANSWER_LINE),
    check(p: Program, d: Floor5Data) {
        const steps: CheckStep[] = [];
        for (const [k, page] of d.room2.pages.entries()) {
            const n = page.length;
            const call = `total(${k === 0 ? 'book' : `page${k + 1}`}, ${n})`;
            const want = pageTotal(page);
            const tried = tryRun(
                p,
                'total',
                [page.map((e) => ({ ...e })), n],
            );
            if (!tried.ok) {
                steps.push({ call, got: '—', want: String(want), good: false, note: tried.error });
                const off = /outside the array/.test(tried.error.en);
                return result(
                    false,
                    steps,
                    off
                        ? {
                              zh: `算盘珠一路往上打，最后一颗飞出了档：book[${n}] 在账本外面（只有 book[0] 到 book[${n - 1}]）。循环条件要写 i < n。`,
                              en: `The beads run up the rods and the last one flies off: book[${n}] is past the page (it has book[0] to book[${n - 1}]). The loop must run while i < n.`,
                          }
                        : { zh: `程序停下了：${tried.error.zh}`, en: `The program stopped: ${tried.error.en}` },
                    tried.raw,
                );
            }
            const got = tried.r.value;
            const good = got === want;
            steps.push({ call, got: String(got), want: String(want), good });
            if (good) continue;
            if (got === sum(page, (e) => e.qty))
                return result(false, steps, {
                    zh: `算盘珠走到 ${got} 卡住了，又退了回去：${got} 只是个数加起来。每一行的钱是 个数 × 单价：book[i].qty * book[i].price。`,
                    en: `The beads run to ${got}, jam and slide back: ${got} only adds the quantities. Each line's money is how many × the price: book[i].qty * book[i].price.`,
                });
            if (got === sum(page, (e) => e.price))
                return result(false, steps, {
                    zh: `${got} 只是单价加起来。每一行还要乘上个数：book[i].qty * book[i].price。`,
                    en: `${got} only adds the prices. Each line must be multiplied by how many: book[i].qty * book[i].price.`,
                });
            if (got === pageTotal(page.slice(1)))
                return result(false, steps, {
                    zh: `第一行（${ITEM_ZH[page[0].item] ?? page[0].item}）没算进去：数组从 book[0] 开始，i 要从 0 开始。`,
                    en: `The first line (${page[0].item}) is missing: the array starts at book[0], so i starts at 0.`,
                });
            if (got === amount(page[n - 1]))
                return result(false, steps, {
                    zh: `${got} 只是最后一行。sum = 每次都把前面的冲掉了：要写 sum +=，一行一行加上去。`,
                    en: `${got} is only the last line. sum = throws away what came before each time: write sum += to add line after line.`,
                });
            return result(false, steps, {
                zh: `这一页 ${n} 行，合计应该是 ${want}，可 total 算出 ${got}。`,
                en: `This page has ${n} lines and should total ${want}, but total gives ${got}.`,
            });
        }
        const t = pageTotal(d.room2.pages[0]);
        return result(true, steps, {
            zh: `算盘珠一档一档拨到 ${t}。毛笔在这一页底下用苏州码子写上 ${suzhou(t)}，盖了一个红印：孟记。`,
            en: `The beads slide, rod by rod, to ${t}. A brush writes ${suzhou(t)} at the foot of the page in 苏州码子 and stamps it in red: 孟记.`,
        });
    },
    nearMisses: [
        { what: 'i <= n kept (off the page)', find: () => 'i < n;', replace: () => 'i <= n;' },
        { what: 'only the qty added', find: () => ANSWER_LINE, replace: () => 'sum += book[i].qty;' },
        { what: 'only the price added', find: () => ANSWER_LINE, replace: () => 'sum += book[i].price;' },
        { what: 'starts at i = 1', find: () => 'int i = 0;', replace: () => 'int i = 1;' },
        { what: '= instead of +=', find: () => ANSWER_LINE, replace: () => 'sum = book[i].qty * book[i].price;' },
    ],
};

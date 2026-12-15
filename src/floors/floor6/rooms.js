/* rooms.js - the six C tasks of Floor 6 (pointers), written as the engine's ContractRooms (src/engine/contract.ts), so the page's own
   task box, hints, editor, RUN and OUTPUT work with them unchanged. The scenes' build/play are added by main.js. */
const bi = (zh, en) => ({ zh, en });
const done = (ok, steps, zh, en, error) => ({ ok, steps, message: bi(zh, en), ...(error === undefined ? {} : { error }) });
function attempt(p, name, args) {
    try { return { r: p.run(name, args) }; } catch (e) { if (typeof e?.en !== 'string') throw e; return { e }; }
}
const last = (s) => s.trim().split('\n').at(-1) ?? '';

/* this PC's numbers, from its own seed. The results of rooms 1-5 (drawer, people, 8 notes, the way out, passengers) are
   all different: in the classroom they are the numbers on five of the desks. */
export function roomData(seed) {
    let s = (Math.abs(Math.floor(seed)) * 2654435761) % 2147483647 || 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 8; i++) r();
    const you = 11 + Math.floor(r() * 38); let it = 51 + Math.floor(r() * 48); if (it % 10 === you % 10) it = it === 98 ? 97 : it + 1;
    const int = (a, b) => a + Math.floor(r() * (b - a + 1)), used = new Set([8, it, you]); const fresh = (f) => { for (;;) { const v = f(); if (!used.has(v)) { used.add(v); return v; } } };
    const drawer = fresh(() => int(21, 49)), people = fresh(() => int(10, 15));
    /* the train: 8 carriages; the ticket says from which one (1 = the first) and how many */
    let cars, from, many = 4, total; do { cars = Array.from({ length: 8 }, () => int(3, 17)); from = int(2, 4); total = cars.slice(from - 1, from - 1 + many).reduce((a, b) => a + b, 0); } while (used.has(total) || cars.slice(from, from + many).reduce((a, b) => a + b, 0) === total || cars.slice(0, 4).reduce((a, b) => a + b, 0) === total); used.add(total);
    /* the classroom: five digits, one on each right desk; six seats, one holds the key made of them */
    const digits = Array.from({ length: 5 }, () => int(1, 9)), key = Number(digits.join('')), seat = int(2, 5), seats = []; while (seats.length < 6) { const v = seats.length === seat ? key : int(11111, 99999); if (seats.length !== seat && (v === key || seats.includes(v) || String(v).includes('0'))) continue; seats.push(v); }
    const desks = [drawer, people, 8, it, total]; while (desks.length < 12) desks.push(fresh(() => int(5, 96)));
    const order = desks.map((v) => ({ v, k: r() })).sort((a, b) => a.k - b.k).map((q) => q.v);
    return { you, it, drawer, people, cars, from, many, total, digits, key, seat, seats, results: [drawer, people, 8, it, total], desks: order };
}

/* ---------------------------------------------------------------- room 1: read what is at an address */
const drawerCode = (d, what) => `#include <stdio.h>

/* 打开抽屉：返回地址 p 里的数 */
int look(int *p)
{
    return ${what};
}

int main(void)
{
    int drawer = ${d.drawer};    /* 抽屉里的钥匙 */
    printf("%d\\n", look(&drawer));
    return 0;
}`;
export const room1 = {
    id: 1, codeVersion: 1, stars: 1, label: { zh: '第 1 间', en: 'ROOM 1', short: '1' }, fn: 'look',
    text: () => ({
        zh: { title: '一千口钟', concept: '指针 · *p 是地址里的值', story: '一千口钟，都停在 23:59 这一分钟里，却都在滴答。钥匙在其中一个抽屉里。', note: 'p 是一个地址（address），像抽屉的门牌号',
            task: 'look 总是返回 0。让它返回抽屉里的数：地址 p 里的值。', call: '抽屉的地址 → p' },
        en: { title: 'A thousand clocks', concept: 'pointers · *p is the value at the address', story: 'A thousand clocks, all inside the minute 23:59, all ticking. The key is in one of the drawers.', note: 'p is an address, like the number on a drawer',
            task: 'look always returns 0. Make it return the number in the drawer: the value at the address p.', call: 'the address of the drawer → p' },
        calls: ['look(&drawer)', '…'],
    }),
    hints: () => [
        bi('p 只是抽屉的门牌号。要看里面的东西，得先把抽屉打开。', 'p is only the number on the drawer. To see what is inside, you must open it.'),
        bi('在 p 前面加一个 *：*p 就是地址 p 里的值。', 'Put a * in front of p: *p is the value at the address p.'),
    ],
    starter: (d) => drawerCode(d, '0'), answer: (d) => drawerCode(d, '*p'),
    check(p, d) {
        const steps = [];
        for (const x of [d.drawer, 7, 100]) {
            const t = attempt(p, 'look', [[x]]), call = `look: *p=${x}`; if (t.e) { steps.push({ call, got: '—', good: false }); return done(false, steps, '', '', t.e); }
            const got = t.r.value, good = got === x && t.r.args[0][0] === x; steps.push({ call, got: String(got), good }); if (good) continue;
            if (t.r.args[0][0] !== x) return done(false, steps, '抽屉里的数被改掉了。这里只要看，不要放东西进去。', 'The number in the drawer was changed. Only look; do not put anything in.');
            return done(false, steps, got === 0 ? `抽屉没有动。里面是 ${x}，你的函数却说 0。` : `抽屉里是 ${x}，你的函数却说 ${got}。每个抽屉里的数都不一样：返回地址 p 里的值。`, got === 0 ? `The drawer does not move. It holds ${x}, but your function says 0.` : `The drawer holds ${x}, but your function says ${got}. Every drawer holds a different number: return the value at the address p.`);
        }
        const m = attempt(p, 'main', []); if (m.e) { steps.push({ call: 'main()', got: '—', good: false }); return done(false, steps, '', '', m.e); }
        const said = last(m.r.output), good = said === String(d.drawer); steps.push({ call: 'main()', got: said || '—', good });
        return good ? done(true, steps, `抽屉滑开了。里面有一把钥匙，上面刻着 ${d.drawer}。`, `The drawer slides open. Inside is a key with ${d.drawer} cut into it.`)
            : done(false, steps, `look 对了，可是 main 没有打印 ${d.drawer}。把 main 改回原来的样子。`, `look is right, but main does not print ${d.drawer}. Put main back the way it was.`);
    },
};

/* ---------------------------------------------------------------- room 2: change it through its address */
const countCode = (d, param, body, arg) => `#include <stdio.h>

/* 画里多了一个人：把 count 加 1 */
void one_more(${param})
{
    ${body};
}

int main(void)
{
    int people = ${d.people - 1};    /* 画里的人 */
    one_more(${arg});
    printf("%d\\n", people);
    return 0;
}`;
export const room2 = {
    id: 2, codeVersion: 1, stars: 2, label: { zh: '第 2 间', en: 'ROOM 2', short: '2' }, fn: 'one_more',
    text: (d) => ({
        zh: { title: '画', concept: '指针 · 通过地址修改变量', story: '墙上挂着铅笔画：你逃出来的每一个房间。每一张里都有你。是谁画的？', note: `计数器说 ${d.people - 1} 个人。可是少算了一个。`,
            task: 'one_more 只改了副本，people 没有变。把 people 的地址传给它，让它通过地址加 1。要改三处。', call: 'people 的地址 → count' },
        en: { title: 'The drawings', concept: 'pointers · change a variable through its address', story: 'Pencil drawings on the wall: every room you escaped from. You are in each of them. Who drew them?', note: `The counter says ${d.people - 1} people. One was not counted.`,
            task: 'one_more only changes a copy, so people stays the same. Give it the address of people, and add 1 through that address. Three places to change.', call: 'the address of people → count' },
        calls: ['one_more(&people)', '…'],
    }),
    hints: () => [
        bi('函数拿到的 count 是一张复印件。改复印件，原件不会变。要给函数原件的地址。', 'The function gets a photocopy in count. Changing the copy does not change the original. Give the function the address of the original.'),
        bi('三处：参数写 int *count；里面写 *count = *count + 1;；调用写 one_more(&people);', 'Three places: the parameter int *count; inside, *count = *count + 1;; and the call one_more(&people);'),
    ],
    starter: (d) => countCode(d, 'int count', 'count = count + 1', 'people'), answer: (d) => countCode(d, 'int *count', '*count = *count + 1', '&people'),
    check(p, d) {
        const steps = [], par = p.signature?.('one_more')?.params?.[0];
        if (par && !par.ptr && !par.isArray) { const m = attempt(p, 'main', []); if (m.e) return done(false, [{ call: 'main()', got: '—', good: false }], '', '', m.e); steps.push({ call: 'main()', got: last(m.r.output) || '—', good: false, count: d.people - 1 }); return done(false, steps, `计数器还是 ${d.people - 1}。count 是一个副本：函数改了它，然后把它扔掉了。参数应该是一个地址：int *count。`, `The counter still says ${d.people - 1}. count is a copy: the function changes it and throws it away. The parameter should be an address: int *count.`); }
        for (const x of [d.people - 1, 0, 41]) {
            const t = attempt(p, 'one_more', [[x]]), call = `one_more: *count=${x}`; if (t.e) { steps.push({ call, got: '—', good: false }); return done(false, steps, '', '', t.e); }
            const got = t.r.args[0][0], good = got === x + 1; steps.push({ call, got: String(got), good, count: x === d.people - 1 ? got : undefined }); if (good) continue;
            return done(false, steps, got === x ? '数没有变。是不是把地址加了 1，而不是把地址里的数加 1？写 *count = *count + 1;' : `${x} 应该变成 ${x + 1}，可是变成了 ${got}。`, got === x ? 'The number did not change. Did you add 1 to the address instead of to the number stored there? Write *count = *count + 1;' : `${x} should become ${x + 1}, but it became ${got}.`);
        }
        const m = attempt(p, 'main', []); if (m.e) { steps.push({ call: 'main()', got: '—', good: false }); return done(false, steps, '', '', m.e); }
        const said = last(m.r.output), good = said === String(d.people); steps.push({ call: 'main()', got: said || '—', good });
        return good ? done(true, steps, `计数器咔哒一声：${d.people}。多出来的那个人，在每一张画里都站在你身后。`, `The counter clicks: ${d.people}. The one who was not counted is standing behind you in every drawing.`)
            : done(false, steps, `one_more 对了，可是 main 打印的不是 ${d.people}。main 里要写 one_more(&people);`, `one_more is right, but main does not print ${d.people}. main needs one_more(&people);`);
    },
};

/* ---------------------------------------------------------------- room 3: whose whistle has the ending? */
const felix = (cond) => `#include <stdio.h>

/* 谁吹的音符多，谁就是真的：身边的 1，门后的 2 */
int real_one(int *a, int *b)
{
    if (${cond})
        return 1;
    return 2;
}

int main(void)
{
    int beside = 7;    /* 身边的菲利克斯吹了 7 个音 */
    int behind = 8;    /* 门后的菲利克斯吹了 8 个音 */
    printf("%d\\n", real_one(&beside, &behind));
    return 0;
}`;
export const room3 = {
    id: 3, codeVersion: 1, stars: 2, label: { zh: '第 3 间', en: 'ROOM 3', short: '3' }, fn: 'real_one',
    text: () => ({
        zh: { title: '两个菲利克斯', concept: '指针 · *a 是地址里的值', story: '钟表铺里有两个菲利克斯。一个站在你身边，一个在门后面。他们都吹了妈妈的歌。只有一个人知道结尾。', note: 'a 和 b 是地址（address）· 只改一行',
            task: '数一数谁吹的音符多，就知道谁是真的。可是 real_one 比较的是两个地址，不是地址里的音符数。让它比较地址里的值。', call: '身边的音符数的地址 → a，门后的音符数的地址 → b' },
        en: { title: 'Two Felixes', concept: 'pointers · *a is the value at the address', story: 'Two Felixes in the workshop: one beside you, one behind the door. Both whistled their mother’s song. Only one of them knows the ending.', note: 'a and b are addresses · change one line',
            task: 'Count the notes and you will know who is real. But real_one compares the two addresses, not the notes stored there. Make it compare the values at those addresses.', call: 'the address of each whistle’s note count → a and b' },
        calls: ['real_one(&beside, &behind)', '…'],
    }),
    hints: () => [
        bi('a 里面存的是地址，像门牌号。门牌号大，不等于里面的数大。', 'a holds an address, like a house number. A bigger house number does not mean a bigger value inside.'),
        bi('在指针前面加 *，就得到地址里的值：*a 是身边那个人的音符数。两边都要加 *。', 'Put * in front of a pointer to get the value at that address: *a is how many notes the one beside you whistled. Both sides need a *.'),
    ],
    starter: () => felix('a > b'), answer: () => felix('*a > *b'),
    check(p) {
        const steps = [];
        for (const [x, y] of [[7, 8], [8, 7], [3, 8], [12, 5]]) {
            const call = `real_one: *a=${x}, *b=${y}`, want = x > y ? 1 : 2, t = attempt(p, 'real_one', [[x], [y]]);
            if (t.e) { steps.push({ call, got: '—', good: false }); return done(false, steps, '', '', t.e); }
            const got = t.r.value; steps.push({ call, got: String(got), good: got === want });
            if (got !== want) {
                if (t.r.args[0][0] !== x || t.r.args[1][0] !== y) return done(false, steps, '你的函数改掉了音符数。这里只要比较，不要赋值。', 'Your function changed the note counts. Only compare them here; do not store anything.');
                return done(false, steps, `两个菲利克斯一起看着你。一个吹了 ${x} 个音，一个吹了 ${y} 个，答案应该是 ${want}，你的函数却说 ${got}。它比较的是地址，还是地址里的值？`, `Both Felixes turn to look at you. With ${x} and ${y} notes the answer is ${want}, but your function says ${got}. Is it comparing the addresses, or the values at the addresses?`);
            }
        }
        const m = attempt(p, 'main', []); if (m.e) { steps.push({ call: 'main()', got: '—', good: false }); return done(false, steps, '', '', m.e); }
        const said = last(m.r.output), good = said === '2'; steps.push({ call: 'main()', got: said || '—', good });
        return good ? done(true, steps, '2：门后的那一个吹完了整首歌。你身边的那一个，少了最后一个音。', '2: the one behind the door whistled the whole song. The one beside you is missing the last note.')
            : done(false, steps, 'real_one 对了，可是 main 打印的不是 2。main 里的 7 和 8 是你刚才听到的，把它们改回来。', 'real_one is right, but main does not print 2. The 7 and the 8 in main are what you heard: put them back.');
    },
};

/* ---------------------------------------------------------------- room 4: swap where the doors lead */
const doors = (d, body) => `#include <stdio.h>

/* 交换两扇门通向的地方 */
void swap(int *a, int *b)
{
${body}
}

int main(void)
{
    int you = ${d.you};       /* 你的门：死路 */
    int keeper = ${d.it};    /* 它的门：出口 */
    swap(&you, &keeper);
    printf("you %d, keeper %d\\n", you, keeper);
    return 0;
}`;
export const room4 = {
    id: 4, codeVersion: 1, stars: 3, label: { zh: '第 4 间', en: 'ROOM 4', short: '4' }, fn: 'swap',
    text: (d) => ({
        zh: { title: '换门', concept: '指针 · 通过地址交换两个值', story: '身后的门闩上了。前面有两扇门。它就在右边那扇后面，慢慢地敲着。', note: `你的门通向 ${d.you}（死路）· 它的门通向 ${d.it}（出口）`,
            task: 'swap 应该交换两扇门通向的地方，可是有一个数丢了。先把一个数存进 temp，再交换。', call: '你的门的地址 → a，它的门的地址 → b' },
        en: { title: 'The swapped doors', concept: 'pointers · swap two values through their addresses', story: 'The door behind you is bolted. There are two doors ahead. It is behind the right one, knocking slowly.', note: `your door leads to ${d.you} (a dead end) · its door leads to ${d.it} (the way out)`,
            task: 'swap should exchange where the two doors lead, but one of the numbers gets lost. Keep one number in temp first, then swap.', call: 'the address of your door’s number → a, of its door’s number → b' },
        calls: ['swap(&you, &keeper)', '…'],
    }),
    hints: () => [
        bi('第一行运行以后，*a 原来的数已经没有了。两个杯子换水，需要第三个空杯子。', 'After the first line the old value of *a is gone. To swap the water in two cups you need a third, empty cup.'),
        bi('三步：int temp = *a; 然后 *a = *b; 最后把 temp 放进 *b。', 'Three steps: int temp = *a; then *a = *b; and last, put temp into *b.'),
    ],
    starter: (d) => doors(d, '    *a = *b;\n    *b = *a;'), answer: (d) => doors(d, '    int temp = *a;\n    *a = *b;\n    *b = temp;'),
    check(p, d) {
        const steps = [];
        for (const [x, y] of [[d.you, d.it], [d.it, 3], [0, d.you]]) {
            const call = `swap: ${x}, ${y}`, t = attempt(p, 'swap', [[x], [y]]);
            if (t.e) { steps.push({ call, got: '—', good: false }); return done(false, steps, '', '', t.e); }
            const [g, h] = [t.r.args[0][0], t.r.args[1][0]], good = g === y && h === x; steps.push({ call, got: `${g}, ${h}`, good, plates: [g, h] });
            if (good) continue;
            if (g === x && h === y) return done(false, steps, '两块铜牌一动不动。swap 换的是 a 和 b 自己（地址），还是地址里的数？要写 *a 和 *b。', 'The brass plates do not move. Does swap exchange a and b themselves (the addresses), or the numbers stored there? Use *a and *b.');
            if (g === h) return done(false, steps, `两块铜牌都变成了 ${g}。另一个数 ${g === y ? x : y} 丢了。先把它存进 temp。`, `Both plates now say ${g}. The other number, ${g === y ? x : y}, is lost. Keep it in temp first.`);
            return done(false, steps, `应该得到 ${y} 和 ${x}，可是得到了 ${g} 和 ${h}。`, `It should give ${y} and ${x}, but it gives ${g} and ${h}.`);
        }
        const m = attempt(p, 'main', []); if (m.e) { steps.push({ call: 'main()', got: '—', good: false }); return done(false, steps, '', '', m.e); }
        const said = last(m.r.output), good = said === `you ${d.it}, keeper ${d.you}`; steps.push({ call: 'main()', got: said || '—', good });
        return good ? done(true, steps, `铜牌转了过来：你的门通向 ${d.it}，出口。它的门通向 ${d.you}，死路。敲门声停了。`, `The plates turn over: your door leads to ${d.it}, the way out. Its door leads to ${d.you}, a dead end. The knocking has stopped.`)
            : done(false, steps, `swap 对了，可是 main 没有打印 you ${d.it}, keeper ${d.you}。main 里要写 swap(&you, &keeper);`, `swap is right, but main does not print you ${d.it}, keeper ${d.you}. main needs swap(&you, &keeper);`);
    },
};

/* ---------------------------------------------------------------- room 5: walk along the train */
const trainCode = (d, step, call) => `#include <stdio.h>

/* 从 p 开始，把 n 节车厢的乘客加起来 */
int lit(int *p, int n)
{
    int sum = 0;
    for (int i = 0; i < n; i++)
    {
        sum = sum + *p;${step}
    }
    return sum;
}

int main(void)
{
    int cars[8] = {${d.cars.join(', ')}};    /* 8 节车厢的乘客 */
    printf("%d\\n", ${call});
    return 0;
}`;
export const room5 = {
    id: 5, codeVersion: 1, stars: 3, label: { zh: '第 5 间', en: 'ROOM 5', short: '5' }, fn: 'lit',
    text: () => ({
        zh: { title: '末班车', concept: '指针 · p++ 走到下一个', story: '没有路了。站台一盏灯一盏灯地黑下来。它不着急。它在等你写完。', note: '菲利克斯的旧车票上写着：从第几节开始，一共几节。点他手里的车票。',
            task: 'lit 一直在数同一节车厢。每次数完，让 p 走到下一节。再照着车票改 main：从哪一节开始，一共几节。', call: '开始那一节的地址 → p，节数 → n' },
        en: { title: 'The last train', concept: 'pointers · p++ moves to the next one', story: 'No way out. The platform goes dark, one lamp at a time. It is in no hurry. It is waiting for you to finish.', note: 'Felix’s old ticket says which carriage to start from, and how many. Click the ticket in his hand.',
            task: 'lit keeps counting the same carriage. After each one, move p to the next. Then change main to match the ticket: where to start, and how many carriages.', call: 'the address of the first one → p, how many → n' },
        calls: ['lit(&cars[…], …)', '…'],
    }),
    hints: () => [
        bi('p 一直停在同一节车厢门口。加完以后，要让它往前走一步：p++;', 'p never leaves the door of the same carriage. After adding, let it take one step: p++;'),
        bi('数组从 0 开始数：第 1 节是 cars[0]，第 2 节是 cars[1]。开始那一节的地址写成 &cars[下标]。', 'Arrays count from 0: the 1st carriage is cars[0], the 2nd is cars[1]. The address of the starting one is &cars[index].'),
    ],
    starter: (d) => trainCode(d, '', 'lit(&cars[0], 2)'), answer: (d) => trainCode(d, '\n        p++;', `lit(&cars[${d.from - 1}], ${d.many})`),
    check(p, d) {
        const steps = [];
        for (const [a, n] of [[[3, 5, 2], 3], [[7], 1], [[4, 0, 6, 1], 4]]) {
            const want = a.slice(0, n).reduce((x, y) => x + y, 0), t = attempt(p, 'lit', [a, n]), call = `lit({${a.join(', ')}}, ${n})`; if (t.e) { steps.push({ call, got: '—', good: false }); return done(false, steps, '', '', t.e); }
            const good = t.r.value === want; steps.push({ call, got: String(t.r.value), good }); if (good) continue;
            return done(false, steps, t.r.value === a[0] * n ? `只有第一节车厢在闪：${a[0]} 加了 ${n} 次。p 没有走到下一节。` : `${a.join(' + ')} 应该是 ${want}，可是得到了 ${t.r.value}。`, t.r.value === a[0] * n ? `Only the first carriage flickers: ${a[0]} was added ${n} times. p never moves to the next carriage.` : `${a.join(' + ')} should be ${want}, but you got ${t.r.value}.`);
        }
        const m = attempt(p, 'main', []); if (m.e) { steps.push({ call: 'main()', got: '—', good: false }); return done(false, steps, '', '', m.e); }
        const said = last(m.r.output), good = said === String(d.total), sum = (i, n) => d.cars.slice(i, i + n).reduce((x, y) => x + y, 0); steps.push({ call: 'main()', got: said || '—', good, light: good });
        if (good) return done(true, steps, `一节一节的车厢亮了起来。${d.total} 个乘客，每个窗口都有人在挥手。`, `Carriage after carriage lights up. ${d.total} passengers, and somebody is waving in every window.`);
        if (said === String(sum(d.from, d.many))) return done(false, steps, `差了一节。车票上说第 ${d.from} 节，可是第 1 节是 cars[0]。`, `One carriage off. The ticket says carriage ${d.from}, but the 1st carriage is cars[0].`);
        return done(false, steps, 'lit 对了，可是灯没有亮。再看看菲利克斯的车票：从第几节开始？一共几节？', 'lit is right, but the train stays dark. Look at Felix’s ticket again: which carriage does it start from, and how many?');
    },
};

/* ---------------------------------------------------------------- the finale: find its seat */
const seatCode = (d, body, end, key) => `#include <stdio.h>

/* 找到 key 的座位，返回它的地址；没有就返回 NULL */
int *find(int *seats, int n, int key)
{
    for (int i = 0; i < n; i++)
    {
${body}
    }
    return ${end};
}

int main(void)
{
    int seats[6] = {${d.seats.slice(0, 3).join(', ')},
                    ${d.seats.slice(3).join(', ')}};
    int key = ${key};    /* 讲台屏幕上的五位数 */
    int *p = find(seats, 6, key);
    if (p != NULL)
        printf("seat %d\\n", (int)(p - seats) + 1);
    else
        printf("nobody\\n");
    return 0;
}`;
export const room6 = {
    id: 6, codeVersion: 1, stars: 4, bonus: true, label: { zh: '最后一间', en: 'THE LAST ROOM', short: '★' }, fn: 'find',
    text: () => ({
        zh: { title: '教室', concept: '指针 · 返回地址，或者 NULL', story: '你回到了自己的教室。所有的电脑都关着。有人坐在最后一排。', note: '五台电脑亮着，五个数字从左到右写在讲台的屏幕上',
            task: 'find 应该返回那个座位的地址，没有人就返回 NULL。写出 if，改好最后的 return，再把钥匙写进 main。', call: '座位表的地址 → seats，6 → n，钥匙 → key' },
        en: { title: 'The classroom', concept: 'pointers · return an address, or NULL', story: 'You are back in your own classroom. Every computer is off. Somebody is sitting in the last row.', note: 'Five computers are on; their five digits are on the teacher’s screen, left to right',
            task: 'find should return the address of that seat, or NULL if nobody has the key. Write the if, fix the last return, and put the key in main.', call: 'the address of the seats → seats, 6 → n, the key → key' },
        calls: ['find(seats, 6, key)', '…'],
    }),
    hints: () => [
        bi('在循环里比较 seats[i] 和 key。相等就找到了：返回这个座位的地址。循环走完还没找到，就返回 NULL。', 'Inside the loop compare seats[i] with key. If they are equal you have found it: return the address of that seat. If the loop ends without finding it, return NULL.'),
        bi('循环里写：if (seats[i] == key) return &seats[i];  最后一行写：return NULL;', 'In the loop: if (seats[i] == key) return &seats[i];  The last line: return NULL;'),
    ],
    starter: (d) => seatCode(d, '        /* 在这里写 if */', 'seats', 0), answer: (d) => seatCode(d, '        if (seats[i] == key)\n            return &seats[i];', 'NULL', d.key),
    check(p, d) {
        const steps = [], a = [31, 52, 17, 44];
        for (const [key, want] of [[17, 2], [31, 0], [44, 3], [99, null]]) {
            const t = attempt(p, 'find', [a, 4, key]), call = `find({31, 52, 17, 44}, 4, ${key})`; if (t.e) { steps.push({ call, got: '—', good: false }); return done(false, steps, '', '', t.e); }
            const v = t.r.value, got = v === null ? 'NULL' : v && typeof v === 'object' ? `&seats[${v.index}]` : String(v), good = want === null ? v === null : !!v && v.index === want; steps.push({ call, got, good }); if (good) continue;
            if (want === null) return done(false, steps, '没有人有 99 这把钥匙，可是 find 还是指向了一个座位。找不到的时候要返回 NULL。', 'Nobody has the key 99, but find still points at a seat. When nothing is found, return NULL.');
            return done(false, steps, `钥匙 ${key} 在 seats[${want}]，应该返回 &seats[${want}]，可是得到了 ${got}。`, `The key ${key} is in seats[${want}], so find should return &seats[${want}], but it gave ${got}.`);
        }
        const m = attempt(p, 'main', []); if (m.e) { steps.push({ call: 'main()', got: '—', good: false }); return done(false, steps, '', '', m.e); }
        const said = last(m.r.output), good = said === `seat ${d.seat + 1}`; steps.push({ call: 'main()', got: said || '—', good });
        if (good) return done(true, steps, `第 ${d.seat + 1} 个座位。它慢慢地抬起头，看着你。`, `Seat ${d.seat + 1}. It slowly lifts its head and looks at you.`);
        return done(false, steps, said === 'nobody' ? 'find 对了，可是没有人有这把钥匙。main 里的 key 写对了吗？看看讲台的屏幕。' : 'find 对了，可是这是别人的座位。再看看讲台屏幕上的五位数。', said === 'nobody' ? 'find is right, but nobody has that key. Is key in main correct? Look at the teacher’s screen.' : 'find is right, but that is somebody else’s seat. Look at the five digits on the teacher’s screen again.');
    },
};
export const ROOMS = [room1, room2, room3, room4, room5, room6];

/* The Floor 6 interpreter against real gcc: same output for right programs, a clear message for wrong ones.
   node test/floor6/minic.check.mjs <empty folder for the compiled files> */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { compile } from '../../src/floors/floor6/minic.js';
const dir = process.argv[2]; let bad = 0;
const same = {
    read: 'int look(int *p) { return *p; } int main(void) { int a = 42; printf("%d\\n", look(&a)); return 0; }',
    through: 'void one(int *c) { *c = *c + 1; } int main(void) { int n = 5; one(&n); one(&n); printf("%d\\n", n); return 0; }',
    compare: 'int f(int *a, int *b) { if (*a > *b) return 1; return 2; } int main(void) { int x = 7, y = 8; printf("%d %d\\n", f(&x, &y), f(&y, &x)); return 0; }',
    swap: 'void swap(int *a, int *b) { int temp = *a; *a = *b; *b = temp; } int main(void) { int x = 13, y = 47; swap(&x, &y); printf("%d %d\\n", x, y); return 0; }',
    noTemp: 'void swap(int *a, int *b) { *a = *b; *b = *a; } int main(void) { int x = 13, y = 47; swap(&x, &y); printf("%d %d\\n", x, y); return 0; }',
    walk: 'int sum(int *p, int n) { int s = 0; for (int i = 0; i < n; i++) { s += *p; p++; } return s; } int main(void) { int a[5] = {3, 1, 4, 1, 5}; printf("%d %d\\n", sum(a, 5), sum(&a[2], 3)); return 0; }',
    postfix: 'int main(void) { int a[3] = {4, 5, 6}; int *p = a; int x = *p++; int y = (*p)++; *++p = 9; printf("%d %d %d %d %d\\n", x, y, a[0], a[1], a[2]); return 0; }',
    find: 'int *find(int *s, int n, int k) { for (int i = 0; i < n; i++) if (s[i] == k) return &s[i]; return NULL; } int main(void) { int a[4] = {7, 8, 9, 10}; int *p = find(a, 4, 9); if (p != NULL) printf("%d %d\\n", *p, (int)(p - a)); if (!find(a, 4, 1)) printf("none\\n"); *p = 0; printf("%d\\n", a[2]); return 0; }',
    maths: 'int main(void) { int a[4] = {1, 2, 3, 4}; int *p = a + 1, *q = &a[3]; printf("%d %d %d %d\\n", *(p + 1), p[2], p < q, p == a + 1); p += 2; printf("%d %d\\n", *p, p == q); return 0; }',
    doubles: 'void half(double *d) { *d /= 2; } int main(void) { double x = 5; char c = \'A\'; char *k = &c; half(&x); *k += 1; printf("%.2f %c\\n", x, c); return 0; }',
    star: 'int main(void) { int a = 6, b = 7; int *p = &a, *q = &b; printf("%d %d\\n", *p * *q, a & b); return 0; }',
    array: 'void set(int a[], int n) { for (int i = 0; i < n; i++) a[i] = i * i; } int main(void) { int a[4]; set(&a[0], 4); printf("%d %d\\n", a[3], (int)sizeof(a)); return 0; }',
    global: 'int g = 3; int *at(void) { return &g; } int main(void) { *at() = 11; printf("%d\\n", g); return 0; }',
    nested: 'void one(int *c) { *c += 1; } void two(int *c) { one(c); one(c); } int main(void) { int n = 0; { int m = 4; two(&m); n = m; } two(&n); printf("%d\\n", n); return 0; }',
};
for (const [name, body] of Object.entries(same)) {
    const src = `#include <stdio.h>\n${body}\n`; writeFileSync(`${dir}/${name}.c`, src);
    execFileSync('gcc', ['-std=c17', '-Wall', '-o', `${dir}/${name}`, `${dir}/${name}.c`]); const want = execFileSync(`${dir}/${name}`).toString();
    let got; try { got = compile(src).run('main', []).output; } catch (e) { got = `ERROR ${e.line}: ${e.en ?? e.stack}`; }
    if (got !== want) { bad++; console.log('DIFFERENT', name, JSON.stringify(want), JSON.stringify(got)); }
}
const wrong = {
    'needs an address': 'void f(int *p) { *p = 1; } int main(void) { int x = 2; f(x); return 0; }',
    'is an address, not a number': 'int f(int *p) { return p; } int main(void) { int x = 2; f(&x); return 0; }',
    'is NULL': 'int main(void) { int *p = NULL; printf("%d", *p); return 0; }',
    'is gone': 'int *f(void) { int x = 2; int *p = &x; return p; } int main(void) { printf("%d", *f()); return 0; }',
    'outside the array': 'int main(void) { int a[2] = {1, 2}; int *p = a; p += 2; printf("%d", *p); return 0; }',
    'has no address yet': 'int main(void) { int *p; *p = 3; return 0; }',
    'is not a pointer': 'int main(void) { int x = 3; printf("%d", *x); return 0; }',
    'pointer to a pointer': 'int main(void) { int x = 3; int **p; return 0; }',
    'uses two addresses': 'int f(int *a, int *b) { return a + b; } int main(void) { int x = 1; return f(&x, &x); }',
    'is an address and 5 is a number': 'int f(int *a) { if (a > 5) return 1; return 0; } int main(void) { int x = 1; return f(&x); }',
    'Missing ;': 'int main(void) { int x = 1; int *p = &x return 0; }',
};
for (const [want, body] of Object.entries(wrong)) {
    let got = 'no error'; try { compile(body).run('main', []); } catch (e) { got = e.en ?? e.stack; if (!e.zh) { bad++; console.log('NO CHINESE', got); } }
    if (!got.includes(want)) { bad++; console.log('WRONG MESSAGE', want, '|', got); }
}
console.log(bad ? `${bad} problems` : `${Object.keys(same).length} programs match gcc, ${Object.keys(wrong).length} mistakes explained`);
process.exit(bad ? 1 : 0);

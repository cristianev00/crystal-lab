import * as M from '../src/minic.js';
let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } }
function run(src, fn, args) { return M.compile(src).run(fn, args || []); }
function err(src, fn, args) { try { M.compile(src).run(fn, args || []); return null; } catch (e) { return e; } }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let r, e, w;

// cstr / jsstr
ok('cstr plain', same(M.cstr('HI'), [72, 73, 0]));
ok('cstr empty', same(M.cstr(''), [0]));
ok('cstr padded', same(M.cstr('HI', 5), [72, 73, 0, 0, 0]));
ok('cstr exact size has no 0', same(M.cstr('HELLO', 5), [72, 69, 76, 76, 79]));
ok('jsstr stops at 0', M.jsstr([72, 73, 0, 88]) === 'HI');
ok('jsstr without 0', M.jsstr([72, 73]) === 'HI');
ok('round trip', M.jsstr(M.cstr('crystal lab', 20)) === 'crystal lab');

// read-back of arrays
const LEN = "int len(char s[]) { int i = 0; while (s[i] != '\\0') { i++; } return i; }";
ok('length loop', run(LEN, 'len', [M.cstr('HELLO')]).value === 5);
ok('length loop, padded', run(LEN, 'len', [M.cstr('HI', 10)]).value === 2);
const COUNT = 'int count(char s[], char c) { int n = 0; for (int i = 0; s[i] != \'\\0\'; i++) { if (s[i] == c) n++; } return n; }';
ok('count a char', run(COUNT, 'count', [M.cstr('BANANA'), 65]).value === 3);
const UPPER = "void up(char s[]) { for (int i = 0; s[i] != '\\0'; i++) { if (s[i] >= 'a' && s[i] <= 'z') s[i] = s[i] - 32; } }";
const input = M.cstr('ab1c');
r = run(UPPER, 'up', [input]);
ok('change in place, read back', M.jsstr(r.args[0]) === 'AB1C', r.args);
ok('caller array untouched', M.jsstr(input) === 'ab1c');
ok('existing fields unchanged', r.value === 0 && r.output === '' && typeof r.steps === 'number');
r = run("void z(char s[], int n) { s[0] = 'Z'; }", 'z', [M.cstr('abc'), 7]);
ok('number args come back as they were', same(r.args, [[90, 98, 99, 0], 7]), r.args);
ok('no args gives empty list', same(run('int f(void){return 1;}', 'f').args, []));
const COPY = "void copy(char to[], char from[]) { int i = 0; while (from[i] != '\\0') { to[i] = from[i]; i++; } to[i] = '\\0'; }";
r = run(COPY, 'copy', [new Array(8).fill(9), M.cstr('HEY')]);
ok('copy puts the 0 at the end', same(r.args[0], [72, 69, 89, 0, 9, 9, 9, 9]), r.args[0]);
const COPY_BUG = "void copy(char to[], char from[]) { int i = 0; while (from[i] != '\\0') { to[i] = from[i]; i++; } }";
r = run(COPY_BUG, 'copy', [new Array(6).fill(9), M.cstr('HEY')]);
ok('copy without the 0 shows in read-back', M.jsstr(r.args[0]) !== 'HEY' && same(r.args[0].slice(0, 4), [72, 69, 89, 9]));
const SAME = "int same(char a[], char b[]) { int i = 0; while (a[i] != '\\0' && b[i] != '\\0') { if (a[i] != b[i]) return 0; i++; } return a[i] == b[i]; }";
ok('compare equal', run(SAME, 'same', [M.cstr('CAT'), M.cstr('CAT')]).value === 1);
ok('compare different', run(SAME, 'same', [M.cstr('CAT'), M.cstr('CAR')]).value === 0);
ok('compare prefix', run(SAME, 'same', [M.cstr('CAT'), M.cstr('CATS')]).value === 0);
ok('%s of a modified array', run("int main(void) { char s[] = \"cat\"; s[0] = 'b'; printf(\"%s!\", s); return 0; }", 'main').output === 'bat!');
ok('%s of a modified parameter', run("void f(char s[]) { s[1] = '\\0'; printf(\"[%s]\", s); }", 'f', [M.cstr('HELLO')]).output === '[H]');

// string literal as a char[] argument
ok('literal argument', run(LEN + ' int main(void) { return len("hi"); }', 'main').value === 2);
ok('literal argument to copy', run(COPY + ' int main(void) { char a[10]; copy(a, "hi"); printf("%s", a); return 0; }', 'main').output === 'hi');
ok('empty literal argument', run(LEN + ' int main(void) { return len(""); }', 'main').value === 0);
e = err("void up(char s[]) { s[0] = 'Z'; } int main(void) { up(\"hi\"); return 0; }", 'main');
ok('writing into a literal stops', e && /cannot be changed/.test(e.en) && /不能修改/.test(e.zh) && e.line === 1, e && e.en);
e = err("void up(char s[]) { s[0]++; } int main(void) { up(\"hi\"); return 0; }", 'main');
ok('++ on a literal stops', e && /string literal/.test(e.en), e && e.en);
e = err('int f(int a[]) { return a[0]; } int main(void) { return f("hi"); }', 'main');
ok('literal to an int[] parameter still refused', e && /expects an array/.test(e.en), e && e.en);

// %s on an array with no '\0' inside it
e = err('#include <stdio.h>\nint main(void)\n{\n    char password[5] = "TRAIN";\n    printf("%s\\n", password);\n}', 'main');
ok('%s without \\0 stops (TRAIN near-miss)', e && e.line === 5 && /password has no '\\0' at the end, so %s does not know where to stop/.test(e.en)
    && /password\[6\]/.test(e.en) && /没有 '\\0'/.test(e.zh) && /password\[6\]/.test(e.zh), e && [e.line, e.en]);
ok('%s with room for \\0 prints', run('int main(void) { char password[6] = "TRAIN"; printf("%s", password); return 0; }', 'main').output === 'TRAIN');
e = err("int main(void) { char s[3] = {'a','b','c'}; printf(\"%s\", s); return 0; }", 'main');
ok('%s on a { } list without 0 stops', e && /s\[4\]/.test(e.en), e && e.en);
e = err('void show(char s[]) { printf("%s", s); }', 'show', [[72, 73]]);
ok('%s on a parameter without 0 stops', e && /no '\\0'/.test(e.en), e && e.en);
ok('%s on a parameter with 0 prints', run('void show(char s[]) { printf("%s", s); }', 'show', [M.cstr('HI')]).output === 'HI');
ok('%s stops at the first 0 inside', run('void show(char s[]) { printf("%s", s); }', 'show', [[72, 0, 73]]).output === 'H');
ok('%s of a literal argument prints', run('void show(char s[]) { printf("%s", s); } int main(void) { show("ok"); return 0; }', 'main').output === 'ok');
ok('%s stops at a place with no value, as before', run("int main(void) { char s[5]; s[0] = 'A'; printf(\"%s\", s); return 0; }", 'main').output === 'A');

// mistakes
e = err(LEN, 'len', [[72, 73]]);
ok('no 0: loop runs off the end', e && /outside the array/.test(e.en) && /超出了数组范围/.test(e.zh), e && e.en);
e = err("int f(void) { char s[3] = {'a','b','c'}; int i = 0; while (s[i] != '\\0') i++; return i; }", 'f');
ok('local without 0 runs off the end', e && /s\[3\] is outside the array/.test(e.en), e && e.en);
r = run("void end(char s[], int n) { s[n] = '0'; }", 'end', [M.cstr('ABC'), 1]);
ok("s[n] = '0' compiles and stores the digit 0", same(r.args[0], [65, 48, 67, 0]));
r = run("void end(char s[], int n) { s[n] = '\\0'; }", 'end', [M.cstr('ABC'), 1]);
ok("s[n] = '\\0' stores 0", same(r.args[0], [65, 0, 67, 0]));
e = err('int f(char s[]) { if (s[0] == "A") return 1; return 0; }', 'f', [M.cstr('A')]);
ok('char == "A" is a compile error', e && /single quotes, like 'A'/.test(e.en) && /单引号/.test(e.zh) && e.line === 1, e && e.en);
e = err('int f(char s[]) {\n  int i = 0;\n  while (s[i] != "\\0") i++;\n  return i;\n}', 'f', [M.cstr('A')]);
ok('!= "\\0" points at the line', e && e.line === 3 && /'\\0'/.test(e.en), e && [e.line, e.en]);
e = null; try { M.compile('int f(char c) { return 0; } int g(char c) { if (c == "AB") return 1; return 0; }'); } catch (x) { e = x; }
ok('caught at compile time, even if never run', e && /double quotes/.test(e.en), e && e.en);
w = M.compile('int f(void) { char w[5] = "HELLO"; return w[0]; }').warnings;
ok("no room for '\\0' warns", w.length === 1 && w[0].kind === 'warning' && w[0].line === 1 && /no room for the '\\0'/.test(w[0].en) && /w\[6\]/.test(w[0].en) && w[0].zh, w.map((x) => x.en));
ok("no room for '\\0' still runs", run('int f(void) { char w[5] = "HELLO"; return w[4]; }', 'f').value === 79);
ok('enough room does not warn', M.compile('int f(void) { char w[6] = "HELLO"; char v[] = "HI"; return w[0]; }').warnings.length === 0);
w = M.compile('#define N 3\nint f(void) {\n  char w[N] = "CAT";\n  return 0;\n}').warnings;
ok('warns with a #define size too', w.length === 1 && w[0].line === 3, w.map((x) => [x.line, x.en]));
ok('#include <string.h> is ignored', run('#include <stdio.h>\n#include <string.h>\nint f(void){return 1;}', 'f').value === 1);
e = err('#include <string.h>\nint f(void){char s[]="hi"; return strlen(s);}', 'f');
ok('strlen is not provided', e && /"strlen" is not declared/.test(e.en) && e.line === 2, e && e.en);

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exitCode = 1;

import * as M from '../src/floors/floor5/minic.js';
/* Structs and the small pointer model of the Floor 5 copy of the interpreter (src/floors/floor5/minic.js).
   Plain node runner, same style as test/minic-strings.test.js: prints FAIL lines and "N passed, M failed". */
let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } }
function run(src, fn, args) { return M.compile(src).run(fn, args || []); }
function out(src) { return run(src, 'main').output; }
function err(src, fn, args) { try { M.compile(src).run(fn || 'main', args || []); return null; } catch (e) { return e; } }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/* an error: both languages present, on the expected line, with the English matching */
function bad(name, e, line, re, reZh) {
    ok(name, e && e.line === line && re.test(e.en) && e.zh && /[一-鿿]/.test(e.zh) && (!reZh || reZh.test(e.zh)), e && [e.line, e.en, e.zh]);
}
let r, e;

const STUDENT = 'struct Student { int id; char name[20]; int score; };\n';
const TSTUDENT = 'typedef struct { int id; char name[20]; double score; } Student;\n';

// ---------------------------------------------------------------- declarations and members
ok('struct with members, positional init', out(STUDENT + 'int main(void) { struct Student s = {1042, "Momo", 85}; printf("%d %s %d", s.id, s.name, s.score); return 0; }') === '1042 Momo 85');
ok('typedef struct { } Name', out(TSTUDENT + 'int main(void) { Student s = {7, "Ana", 88.5}; printf("%d %s %.1f", s.id, s.name, s.score); return 0; }') === '7 Ana 88.5');
ok('typedef struct Name { } Name, both spellings', out('typedef struct Point { int x; int y; } Point;\nint main(void) { Point a = {1, 2}; struct Point b = {3, 4}; printf("%d", a.x + b.y); return 0; }') === '5');
ok('typedef struct Name Name; before the struct', out('typedef struct Box Box;\nstruct Box { int w, h; };\nint main(void) { Box b = {2, 3}; printf("%d", b.w * b.h); return 0; }') === '6');
ok('several names on one member line', out('struct P { int x, y, z; double a, b; };\nint main(void) { struct P p = {1, 2, 3, 0.5, 1.5}; printf("%d %.1f", p.x + p.y + p.z, p.a + p.b); return 0; }') === '6 2.0');
ok('missing members are zero', out(STUDENT + 'int main(void) { struct Student s = {5}; printf("[%d][%s][%d]", s.id, s.name, s.score); return 0; }') === '[5][][0]');
ok('designated initialisers', out(TSTUDENT + 'int main(void) { Student s = { .name = "Ana", .id = 1 }; printf("%d %s %.1f", s.id, s.name, s.score); return 0; }') === '1 Ana 0.0');
ok('char member and int array member, nested braces', out('typedef struct { char grade; int scores[3]; } Card;\nint main(void) { Card c = {\'B\', {90, 80, 70}}; c.scores[1] += 5; printf("%c %d %d %d", c.grade, c.scores[0], c.scores[1], c.scores[2]); return 0; }') === 'B 90 85 70');
ok('double array member', out('typedef struct { double w[2]; } W;\nint main(void) { W a = {{1.5, 2.25}}; printf("%.2f", a.w[0] + a.w[1]); return 0; }') === '3.75');
ok('member write, += and ++', out(STUDENT + 'int main(void) { struct Student s = {1, "Bo", 70}; s.score = 80; s.score += 5; s.score++; ++s.id; printf("%d %d", s.id, s.score); return 0; }') === '2 86');
ok('char member array letters', out(STUDENT + 'int main(void) { struct Student s = {1, "felix", 0}; s.name[0] = \'F\'; printf("%s %c", s.name, s.name[4]); return 0; }') === 'Felix x');
ok('global struct and global array of structs', out(TSTUDENT + 'Student best = {9, "Chen", 93.5};\nStudent all[] = {{1, "A", 1.0}, {2, "B", 2.0}};\nint main(void) { printf("%s %d %s", best.name, all[1].id, all[0].name); return 0; }') === 'Chen 2 A');
ok('local struct without init, members set later', out('typedef struct { int count; int total; } Tally;\nint main(void) { Tally t; t.count = 2; t.total = 30; printf("%d", t.total / t.count); return 0; }') === '15');
ok('Lock key = {3, 7, 1, 5, 2}', out('typedef struct { int a, b, c, d, e; } Lock;\nint main(void) {\n    Lock key = {3, 7, 1, 5, 2};\n    printf("%d %d %d %d %d\\n", key.a, key.b, key.c, key.d, key.e);\n    return 0;\n}') === '3 7 1 5 2\n');
ok('typedef enum as named int constants', out('typedef enum { ACTIVE, ON_LEAVE, GONE = 7, BACK } Status;\nint main(void) { Status s = ON_LEAVE; printf("%d %d %d", s, GONE, BACK); return 0; }') === '1 7 8');
ok('sizeof a struct and of an array of structs', out(STUDENT + 'int main(void) { struct Student r[] = {{1, "a", 2}, {3, "b", 4}, {5, "c", 6}}; printf("%d %d %d", (int)sizeof(struct Student), (int)(sizeof r / sizeof r[0]), (int)sizeof r); return 0; }') === '28 3 84');

// ---------------------------------------------------------------- arrays of structs
const ROSTER = TSTUDENT + 'Student roster[] = { {1042, "Ana", 88.5}, {1057, "Bo", 76.0}, {1091, "Chen", 93.5} };\n';
ok('array size from the list, arr[i].member', out(ROSTER + 'int main(void) { double t = 0; for (int i = 0; i < 3; i++) t += roster[i].score; printf("%.2f %s", t / 3, roster[2].name); return 0; }') === '86.00 Chen');
ok('arr[i].name[j]', out(ROSTER + 'int main(void) { printf("%c%c", roster[1].name[0], roster[2].name[3]); return 0; }') === 'Bn');
ok('flat list fills structs one after another', out('typedef struct { int id; int qty; } E;\nint main(void) { E e[2] = {1, 10, 2, 20}; printf("%d %d", e[1].id, e[1].qty); return 0; }') === '2 20');
ok('array of structs with designated elements', out(TSTUDENT + 'int main(void) { Student s[2] = { {.id = 1, .name = "Ana"}, {.score = 2.5, .id = 2} }; printf("%d %s %d %.1f", s[0].id, s[0].name, s[1].id, s[1].score); return 0; }') === '1 Ana 2 2.5');

// ---------------------------------------------------------------- copies
ok('struct assignment copies', out(STUDENT + 'int main(void) { struct Student a = {1, "Ana", 9}; struct Student b = a; b.score = 1; b.name[0] = \'E\'; printf("%s %d %s %d", a.name, a.score, b.name, b.score); return 0; }') === 'Ana 9 Ena 1');
ok('a = b copies into an array element', out(STUDENT + 'int main(void) { struct Student a = {1, "Ana", 9}; struct Student r[2]; r[1] = a; a.id = 5; printf("%d %s", r[1].id, r[1].name); return 0; }') === '1 Ana');
ok('passed by value: the function changes its copy only', out(STUDENT + 'void up(struct Student s) { s.score = 100; }\nint main(void) { struct Student s = {1, "A", 5}; up(s); printf("%d", s.score); return 0; }') === '5');
ok('returned by value: a copy', out('typedef struct { int x, y; } P;\nP make(int a) { P p = {a, a * 2}; return p; }\nint main(void) { P q = make(4); P w; w = make(1); printf("%d %d %d", q.x, q.y, w.y); return 0; }') === '4 8 2');

// ---------------------------------------------------------------- pointers
ok('&s, p->member read, write, += and ++', out(TSTUDENT + 'int main(void) { Student s = {1, "Ana", 80.0}; Student *p = &s; p->score += 4.5; p->id++; p->name[0] = \'E\'; printf("%d %s %.1f", s.id, s.name, s.score); return 0; }') === '2 Ena 84.5');
ok('p = &arr[i], several pointers, == and !=', out(ROSTER + 'int main(void) { Student *p = &roster[0]; Student *q = &roster[0]; int a = p == q; p = &roster[2]; printf("%d %d %s", a, p != q, p->name); return 0; }') === '1 1 Chen');
ok('NULL, !p, if (p), p == NULL', out(TSTUDENT + '#include <stddef.h>\nint main(void) { Student *p = NULL; if (!p) printf("a"); if (p == NULL) printf("b"); Student s = {1, "x", 1.0}; p = &s; if (p) printf("c"); if (p != NULL) printf("d"); return 0; }') === 'abcd');
ok('T *p parameter changes the original (example 3 shape)', out(TSTUDENT + 'void bonus(Student *ps) { ps->score += 5; }\nint main(void) { Student s = {1, "Lumo", 72.0}; bonus(&s); printf("%.0f", s.score); return 0; }') === '77');
ok('const T *p parameter reads', out(TSTUDENT + 'void show(const Student *s) { printf("%d %-5s|", s->id, s->name); }\nint main(void) { Student s = {3, "Bo", 1.0}; show(&s); return 0; }') === '3 Bo   |');
ok('returning &list[i] into a pointer variable', out(ROSTER + 'Student *find(Student list[], int n, int id) { for (int i = 0; i < n; i++) { if (list[i].id == id) return &list[i]; } return NULL; }\nint main(void) { Student *p = find(roster, 3, 1057); p->score = 1.0; printf("%s %.1f %d", p->name, roster[1].score, find(roster, 3, 5) == NULL); return 0; }') === 'Bo 1.0 1');
ok('a pointer to a global struct returned', out('typedef struct { int n; } C;\nC counter = {0};\nC *get(void) { return &counter; }\nint main(void) { get()->n += 2; get()->n++; printf("%d", counter.n); return 0; }') === '3');

// ---------------------------------------------------------------- printf and member values
ok('printf %d %s %c %f %.1f on members', out('typedef struct { int i; char n[8]; char c; double d; } T;\nint main(void) { T t = {7, "ok", \'Z\', 2.5}; printf("%d|%s|%c|%f|%.1f|%5.2f", t.i, t.n, t.c, t.d, t.d, t.d); return 0; }') === '7|ok|Z|2.500000|2.5| 2.50');
e = err('typedef struct { int i; double d; } T;\nint main(void) {\n  T t = {1, 2.5};\n  printf("%d", t.d);\n  return 0;\n}');
bad('printf %d on a double member gives the usual message', e, 4, /Use %f/);

// ---------------------------------------------------------------- the mistakes Session 09 lists
e = err(TSTUDENT + 'int main(void) {\n  Student s = {1, "A", 2.0};\n  Student *p = &s;\n  printf("%.1f", p.score);\n  return 0;\n}');
bad('. on a pointer', e, 5, /p is a pointer to a Student\. Use p->score, not p\.score\./, /p->score/);
e = err(TSTUDENT + 'int main(void) {\n  Student s = {1, "A", 2.0};\n  printf("%.1f", s->score);\n  return 0;\n}');
bad('-> on an object', e, 4, /s is a Student \(the struct itself\), not a pointer\. Use s\.score, not s->score\./, /s\.score/);
e = err('struct Student {\n  int id;\n  int score;\n}\nint main(void) {\n  return 0;\n}');
bad('missing ; after the struct }', e, 4, /struct Student declaration needs a ; after its closing \}/, /分号/);
ok('missing ; after the struct } is a compile error', (() => { try { M.compile('struct S { int a; }\nint f(void) { return 1; }'); return false; } catch (x) { return x.line === 1 && x.gcc === "expected ';' after struct definition"; } })());
e = err('typedef struct {\n  int id;\n} Student\nint main(void) { return 0; }');
bad('missing ; after a typedef name', e, 3, /typedef needs a ; after the name Student/);
e = err(STUDENT + 'int main(void) {\n  Student s;\n  return 0;\n}');
bad('Name x; without struct and no typedef', e, 3, /write struct Student s; or add a typedef first: typedef struct Student Student;/, /typedef struct Student Student;/);
e = err(STUDENT + 'int total(Student list[], int n) { return 0; }');
bad('Name in a parameter without struct', e, 2, /write struct Student list; or add a typedef/);
e = err(TSTUDENT + 'int main(void) {\n  struct Student s;\n  return 0;\n}');
bad('struct Name x; when Name is only a typedef', e, 3, /made with typedef, so it is used without the word struct/);
e = err(STUDENT + 'int main(void) {\n  struct Student a = {1, "A", 1};\n  struct Student b = a;\n  if (a == b) return 1;\n  return 0;\n}');
bad('comparing two structs with ==', e, 5, /C cannot compare whole structs with ==\. Compare the members, like a\.id == b\.id\./, /a\.id == b\.id/);
e = err(STUDENT + 'int main(void) {\n  struct Student a = {1, "A", 1};\n  struct Student b = a;\n  return a != b;\n}');
bad('comparing two structs with !=', e, 5, /cannot compare whole structs with !=/);
e = err(STUDENT + 'int main(void) {\n  struct Student s = {1, "A", 1};\n  s.name = "Felix";\n  return 0;\n}');
bad('assigning a string literal to a char array member', e, 4, /s\.name is a char array, and an array cannot get new text with =.*loop/, /循环/);
ok('... and it does not suggest strcpy', e && !/strcpy/.test(e.en) && !/strcpy/.test(e.zh));
e = err('typedef struct { int left; } Servant;\nint main(void) {\n  Servant *p = NULL;\n  p->left = 1;\n  return 0;\n}');
bad('p->x when p is NULL', e, 4, /p is NULL \(it points to nothing\), so p->left cannot be used\. Check it first: if \(p != NULL\)/, /if \(p != NULL\)/);
e = err(STUDENT + 'int main(void) {\n  struct Student s = {1, "A", 1};\n  return s.scroe;\n}');
bad('unknown member with did you mean', e, 4, /struct Student has no member called "scroe"\. Did you mean "score"\?/, /是不是想写 "score"/);
e = err('typedef struct { int left; int hour; } Servant;\nvoid mark(Servant *s) { s->left = 1; }\nint main(void) {\n  Servant list[2] = {{0, 0}, {0, 0}};\n  mark(list[1]);\n  return 0;\n}');
bad('struct passed where a pointer is expected', e, 5, /mark\(\) expects a pointer to a Servant for "s", but list\[1\] is the Servant itself\. Write &list\[1\]/, /&list\[1\]/);
e = err('typedef struct { int left; int hour; } Servant;\nvoid mark(Servant s) { s.left = 1; }\nint main(void) {\n  Servant list[2] = {{0, 0}, {0, 0}};\n  mark(&list[1]);\n  return 0;\n}');
bad('pointer passed where a struct is expected', e, 5, /mark\(\) expects a Servant \(the struct itself\) for "s", but &list\[1\] is a pointer.*Remove the &/, /去掉 &/);
e = err(TSTUDENT + 'void show(const Student *s) {\n  s->score = 0;\n}\nint main(void) { Student a = {1, "A", 2.0}; show(&a); return 0; }');
bad('writing through a const T *', e, 3, /s is a pointer to a const Student, so s->score can only be read/, /只能读/);
e = err(TSTUDENT + 'void zap(const Student box[], int n) {\n  box[0].id = 0;\n}\nint main(void) { Student a[1] = {{1, "A", 2.0}}; zap(a, 1); return 0; }');
bad('writing into a const T arr[] parameter', e, 3, /box is a const array/);
e = err('typedef struct { int x; } P;\nP *make(void) {\n  P local = {5};\n  return &local;\n}\nint main(void) {\n  P *p = make();\n  printf("%d", p->x);\n  return 0;\n}');
bad('address of a local struct used after return', e, 8, /p points to local, but local was a local variable inside make\(\); it is gone once make\(\) returns/, /make\(\) 返回之后它就不存在了/);
e = err(STUDENT + 'int main(void) {\n  struct Student s = {1, "A", 1};\n  struct Student *p = s;\n  return 0;\n}');
bad('pointer = struct, hint about &', e, 4, /needs an address: write &s/);
e = err('typedef struct { int x; } P;\nP *first(P list[]) {\n  return list[0];\n}\nint main(void) { P a[1] = {{1}}; first(a); return 0; }');
bad('returning a struct from a T * function', e, 3, /first\(\) returns a pointer \(P \*\), so return an address, like return &list\[0\];/);

// ---------------------------------------------------------------- Class 5 (pointers) messages
const CLASS5 = /Class 5 \(the pointers class\)/;
const CLASS5_ZH = /第 5 课（指针课）/;
e = err('int main(void) {\n  int x = 1;\n  int *p = &x;\n  return 0;\n}');
bad('int * pointer', e, 3, CLASS5, CLASS5_ZH);
e = err('int main(void) {\n  int x = 1;\n  return *x;\n}');
bad('unary * (dereference)', e, 3, CLASS5, CLASS5_ZH);
e = err(TSTUDENT + 'int main(void) {\n  Student s = {1, "A", 1.0};\n  Student *p = &s;\n  printf("%d", (*p).id);\n  return 0;\n}');
bad('(*p).member', e, 5, CLASS5);
e = err(ROSTER + 'int main(void) {\n  Student *p = &roster[0];\n  p++;\n  return 0;\n}');
bad('pointer ++ (arithmetic)', e, 5, CLASS5);
e = err(ROSTER + 'int main(void) {\n  Student *p = &roster[0];\n  p = p + 1;\n  return 0;\n}');
bad('p + 1 (arithmetic)', e, 5, CLASS5);
e = err('int main(void) {\n  int x = 1;\n  int y = &x;\n  return 0;\n}');
bad('& on an int', e, 3, CLASS5);
e = err(TSTUDENT + 'int main(void) {\n  Student *p = malloc(10);\n  return 0;\n}');
bad('malloc', e, 3, CLASS5);
e = err('int f(char *s) {\n  return s[0];\n}\nint main(void) { char w[3] = "hi"; return f(w); }');
bad('char * pointing into a char array', e, 4, CLASS5);

// ---------------------------------------------------------------- the game's programs, checked from JS
const ENTRY = 'typedef struct { int day; char item[12]; int qty; int price; } Entry;\n';
r = run(ENTRY + 'int cost(Entry e) { return e.qty * e.price; }', 'cost', [{ day: 3, item: 'rice', qty: 4, price: 25 }]);
ok('cost(Entry e) from a plain object', r.value === 100, r);
ok('cost(Entry e): read-back is the same object, as a copy', same(r.args[0], { day: 3, item: 'rice', qty: 4, price: 25 }), r.args);
const BOOK = [{ day: 1, item: 'rice', qty: 2, price: 10 }, { day: 2, item: 'oil', qty: 1, price: 30 }, { day: 2, item: 'salt', qty: 3, price: 4 }];
const TOTAL = ENTRY + 'int total(Entry book[], int n) {\n    int sum = 0;\n    for (int i = 0; i < n; i++) {\n        sum += book[i].qty * book[i].price;\n    }\n    return sum;\n}';
ok('total over Entry book[] with i < n', run(TOTAL, 'total', [BOOK, 3]).value === 62);
e = err(TOTAL.replace('i < n', 'i <= n'), 'total', [BOOK, 3]);
bad('the <= n bug gives the out-of-bounds message', e, 5, /book\[3\] is outside the array\. book has 3 elements: book\[0\] to book\[2\]\./, /超出了数组范围/);

const PERSON = 'typedef struct { int id; char name[16]; } Person;\n';
const FIND = PERSON + 'Person *find(Person list[], int n, int id) {\n    for (int i = 0; i < n; i++) {\n        if (list[i].id == id) return &list[i];\n    }\n    return NULL;\n}\n';
const PEOPLE = [{ id: 11, name: 'Wang' }, { id: 12, name: 'Li' }, { id: 13, name: 'Zhao' }];
r = run(FIND, 'find', [PEOPLE, 3, 13]);
ok('find returns { pointer, arg, index }', same(r.value, { pointer: true, arg: 0, index: 2 }), r.value);
ok('find returns null for NULL', run(FIND, 'find', [PEOPLE, 3, 99]).value === null);
const FIND_BUG = FIND.replace('return &list[i];\n    }', 'return &list[i];\n        else return NULL;\n    }');
ok('the else return NULL bug: only the first is found', same(run(FIND_BUG, 'find', [PEOPLE, 3, 11]).value, { pointer: true, arg: 0, index: 0 }) && run(FIND_BUG, 'find', [PEOPLE, 3, 12]).value === null);
const MAIN_FIND = 'int main(void) {\n    Person people[3] = {{11, "Wang"}, {12, "Li"}, {13, "Zhao"}};\n    Person *p = find(people, 3, 12);\n    if (p != NULL) printf("%s\\n", p->name);\n    else printf("none\\n");\n    return 0;\n}';
ok('main checks NULL (found)', out(FIND + MAIN_FIND) === 'Li\n');
ok('main checks NULL (bug: not found)', out(FIND_BUG + MAIN_FIND) === 'none\n');
e = err(FIND_BUG + 'int main(void) {\n    Person people[2] = {{11, "Wang"}, {12, "Li"}};\n    Person *p = find(people, 2, 12);\n    printf("%s\\n", p->name);\n    return 0;\n}');
bad('main without the NULL check, with the bug', e, 12, /p is NULL.*if \(p != NULL\)/);

const SERVANT = 'typedef struct { char name[10]; int left; int hour; } Servant;\n';
const MARK = SERVANT + 'void mark_left(Servant *s, int hour) { s->left = 1; s->hour = hour; }';
const xu = { name: 'Xu', left: 0, hour: 0 };
r = run(MARK, 'mark_left', [M.ref(xu), 21]);
ok('mark_left(Servant *s) through ref(obj): read-back changed', same(r.args[0], { name: 'Xu', left: 1, hour: 21 }) && r.args[1] === 21, r.args);
ok('... the caller object is not mutated', same(xu, { name: 'Xu', left: 0, hour: 0 }));
const staff = [{ name: 'Xu', left: 0, hour: 0 }, { name: 'Ma', left: 0, hour: 0 }];
r = run(MARK, 'mark_left', [M.ref(staff, 1), 22]);
ok('mark_left through ref(array, 1): read-back is the array, element 1 changed', same(r.args[0], [{ name: 'Xu', left: 0, hour: 0 }, { name: 'Ma', left: 1, hour: 22 }]) && staff[1].left === 0, r.args);
const MARK_BUG = SERVANT + 'void mark_left(Servant s, int hour) { s.left = 1; s.hour = hour; }';
r = run(MARK_BUG, 'mark_left', [{ name: 'Xu', left: 0, hour: 0 }, 21]);
ok('the by-value bug leaves the caller unchanged in the read-back', same(r.args[0], { name: 'Xu', left: 0, hour: 0 }), r.args);
r = run(MARK_BUG, 'mark_left', [M.ref(staff, 0), 21]);
ok('the by-value bug given a ref: still unchanged', same(r.args[0], staff), r.args);

const GIFT = 'typedef struct { int side; int value; } Gift;\ntypedef struct { int count; int total; } Tally;\n';
const TALLY = GIFT + 'Tally tally(Gift g[], int n, int side) {\n    Tally t = {0, 0};\n    for (int i = 0; i < n; i++) {\n        if (g[i].side == side) { t.count++; t.total += g[i].value; }\n    }\n    return t;\n}';
const GIFTS = [{ side: 1, value: 5 }, { side: 2, value: 7 }, { side: 1, value: 9 }];
r = run(TALLY, 'tally', [GIFTS, 3, 1]);
ok('Tally tally(...) returns a struct as a plain object', same(r.value, { count: 2, total: 14 }), r.value);
ok('... and the array comes back unchanged', same(r.args[0], GIFTS));

const LETTER = 'typedef struct { int day; char from[12]; } Letter;\n';
const LATEST_BUG = LETTER + 'const Letter *latest(const Letter box[], int n) {\n    const Letter *best = NULL;\n    for (int i = 0; i < n; i++) {\n        if (box[i].day > best->day) best = &box[i];\n    }\n    return best;\n}';
const BOX = [{ day: 3, from: 'Ma' }, { day: 9, from: 'Xu' }, { day: 5, from: 'Li' }];
e = err(LATEST_BUG, 'latest', [BOX, 3]);
bad('latest with the NULL start: the NULL error', e, 5, /best is NULL \(it points to nothing\), so best->day cannot be used/, /if \(best != NULL\)/);
const LATEST = LATEST_BUG.replace('box[i].day > best->day', 'best == NULL || box[i].day > best->day');
ok('latest fixed: the right index', same(run(LATEST, 'latest', [BOX, 3]).value, { pointer: true, arg: 0, index: 1 }));
ok('latest of an empty box: null', run(LATEST, 'latest', [[], 0]).value === null);

// ---------------------------------------------------------------- the JS interface
r = run(TSTUDENT + 'Student make(int id) { Student s = { .id = id, .name = "Ana", .score = 1.5 }; return s; }', 'make', [4]);
ok('returned struct: char array as text, double as number', same(r.value, { id: 4, name: 'Ana', score: 1.5 }), r.value);
r = run('typedef struct { int a[3]; char c; } T;\nvoid f(T *t) { t->a[1] = 9; t->c = \'Q\'; }', 'f', [M.ref({ a: [1, 2, 3], c: 'A' })]);
ok('int array member and char member both ways', same(r.args[0], { a: [1, 9, 3], c: 81 }), r.args);
r = run(TSTUDENT + 'int f(Student s) { return s.name[3] + s.score; }', 'f', [{ id: 1, name: 'Bo' }]);
ok('missing members are 0; a short name is padded with 0', r.value === 0);
r = run(TSTUDENT + 'double f(Student s) { return s.score; }', 'f', [{ id: 1, score: 7 }]);
ok('a JS integer for a double member is a double', r.value === 7);
r = run('typedef struct { int n; } C;\nint f(C c) { return c.n; }', 'f', [{ n: 7.9 }]);
ok('a JS fraction for an int member is cut like C', r.value === 7);
r = run(PERSON + 'int f(Person p[], int n) { int s = 0; for (int i = 0; i < n; i++) s += p[i].id; return s; }', 'f', [PEOPLE, 3]);
ok('array of plain objects as T arr[]', r.value === 36 && same(r.args[0], PEOPLE) && r.args[0] !== PEOPLE);
ok('NULL from JS: null for a T *p', run(SERVANT + 'int f(Servant *s) { return s == NULL; }', 'f', [null]).value === 1);
ok('a plain object for T *p is taken as ref(obj)', same(run(MARK, 'mark_left', [{ name: 'A', left: 0, hour: 0 }, 5]).args[0], { name: 'A', left: 1, hour: 5 }));
ok('returned pointer to a single ref(obj)', same(run(SERVANT + 'Servant *same(Servant *s) { return s; }', 'same', [M.ref(xu)]).value, { pointer: true, arg: 0 }));
ok('returned pointer to a global', same(run(ROSTER + 'Student *top(void) { return &roster[2]; }', 'top').value, { pointer: true, global: 'roster', index: 2 }));
e = err('typedef struct { int x; } P;\nP *make(void) { P local = {5}; return &local; }', 'make');
bad('returned pointer to a local, from JS', e, 2, /local was a local variable inside make\(\); it is gone/);
ok('returned const char * is a JS string', run('const char *name(int s) { if (s) return "ACTIVE"; return "INACTIVE"; }', 'name', [0]).value === 'INACTIVE');
let thrown = null; try { run(ENTRY + 'int cost(Entry e) { return 0; }', 'cost', [{ qtty: 1 }]); } catch (x) { thrown = x; }
ok('a key the struct does not have is a TypeError', thrown instanceof TypeError && /no member "qtty"/.test(thrown.message));
thrown = null; try { M.ref([1, 2], 5); } catch (x) { thrown = x; }
ok('ref(array, i) outside the array is a RangeError', thrown instanceof RangeError);
ok('exact size name: stored like cstr(text, N)', run('typedef struct { char w[5]; } W;\nint f(W x) { return x.w[4]; }', 'f', [{ w: 'HELLO' }]).value === 79);
ok('old interface unchanged: ints, doubles, arrays', same(run('int f(int a[], int n, double d) { a[0] = n; return n; }', 'f', [[1, 2], 3, 0.5]).args, [[3, 2], 3, 0.5]));

const S09 = {
    "example1_student_card.c": [
        "#include <stdio.h>\n\nstruct Student {\n    int id;\n    char name[20];\n    int score;\n};\n\nint main(void)\n{\n    struct Student momo = {1042, \"Momo\", 85};\n\n    momo.score = 90;\n    printf(\"%d %s %d\\n\", momo.id, momo.name, momo.score);\n    return 0;\n}\n",
        "1042 Momo 90\n",
    ],
    "example2_roster.c": [
        "#include <stdio.h>\n\ntypedef struct {\n    char name[20];\n    int score;\n} Student;\n\nint main(void)\n{\n    Student roster[3] = {\n        {\"Momo\", 90},\n        {\"Lumo\", 72},\n        {\"Bobo\", 81}\n    };\n    int total = 0;\n    for (int i = 0; i < 3; i++) {\n        printf(\"%s %d\\n\", roster[i].name, roster[i].score);\n        total += roster[i].score;\n    }\n    printf(\"average %d\\n\", total / 3);\n    return 0;\n}\n",
        "Momo 90\nLumo 72\nBobo 81\naverage 81\n",
    ],
    "example3_bonus.c": [
        "#include <stdio.h>\n\ntypedef struct {\n    char name[20];\n    int score;\n} Student;\n\nvoid bonus(Student *ps)\n{\n    ps->score += 5;\n}\n\nint main(void)\n{\n    Student lumo = {\"Lumo\", 72};\n    bonus(&lumo);\n    printf(\"%s %d\\n\", lumo.name, lumo.score);\n    return 0;\n}\n",
        "Lumo 77\n",
    ],
    "example4_search_status.c": [
        "#include <stdio.h>\n\ntypedef enum { ACTIVE, ON_LEAVE } Status;\ntypedef struct { int id; char name[20]; Status status; } Student;\n\nStudent *find(Student list[], int count, int id)\n{\n    for (int i = 0; i < count; i++) {\n        if (list[i].id == id) return &list[i];\n    }\n    return NULL;\n}\n\nint main(void)\n{\n    Student roster[] = {{1042, \"Momo\", ACTIVE}, {1043, \"Lumo\", ON_LEAVE}};\n    Student *p = find(roster, 2, 1043);\n    if (p != NULL)\n        printf(\"%d,%s,%d\\n\", p->id, p->name, p->status);\n    if (find(roster, 2, 9999) == NULL)\n        printf(\"9999 not found\\n\");\n    return 0;\n}\n",
        "1043,Lumo,1\n9999 not found\n",
    ],
    "example4_status.c": [
        "#include <stdio.h>\n\ntypedef enum { ACTIVE, GRADUATED } Status;\n\ntypedef struct {\n    char name[20];\n    Status status;\n} Student;\n\nint main(void)\n{\n    Student lumo = {\"Lumo\", ACTIVE};\n    lumo.status = GRADUATED;\n    if (lumo.status == GRADUATED)\n        printf(\"%s graduated\\n\", lumo.name);\n    return 0;\n}\n",
        "Lumo graduated\n",
    ],
    "structured_text_preview.c": [
        "#include <stdio.h>\n\ntypedef enum {\n    STATUS_INACTIVE,\n    STATUS_ACTIVE,\n    STATUS_COMPLETE\n} StudentStatus;\n\ntypedef struct {\n    int id;\n    char name[32];\n    double score;\n    StudentStatus status;\n} Student;\n\nstatic const char *status_name(StudentStatus status)\n{\n    switch (status) {\n        case STATUS_INACTIVE:\n            return \"INACTIVE\";\n        case STATUS_ACTIVE:\n            return \"ACTIVE\";\n        case STATUS_COMPLETE:\n            return \"COMPLETE\";\n        default:\n            return \"UNKNOWN\";\n    }\n}\n\nint main(void)\n{\n    const Student learner = {\n        .id = 1042,\n        .name = \"Ana\",\n        .score = 88.5,\n        .status = STATUS_ACTIVE\n    };\n\n    puts(\"id|name|score|status\");\n    printf(\"%d|%s|%.2f|%s\\n\",\n           learner.id,\n           learner.name,\n           learner.score,\n           status_name(learner.status));\n\n    return 0;\n}\n",
        "id|name|score|status\n1042|Ana|88.50|ACTIVE\n",
    ],
    "student_array_summary.c": [
        "#include <stddef.h>\n#include <stdio.h>\n\ntypedef struct {\n    int id;\n    char name[32];\n    double score;\n} Student;\n\nstatic double average_score(const Student students[], size_t count)\n{\n    double total = 0.0;\n\n    if (count == 0U) {\n        return 0.0;\n    }\n\n    for (size_t index = 0U; index < count; ++index) {\n        total += students[index].score;\n    }\n\n    return total / (double)count;\n}\n\nint main(void)\n{\n    Student students[] = {\n        {.id = 1042, .name = \"Ana\", .score = 88.5},\n        {.id = 1057, .name = \"Bo\", .score = 76.0},\n        {.id = 1091, .name = \"Chen\", .score = 93.5}\n    };\n    const size_t count = sizeof students / sizeof students[0];\n\n    for (size_t index = 0U; index < count; ++index) {\n        printf(\"%d %-8s %.1f\\n\",\n               students[index].id,\n               students[index].name,\n               students[index].score);\n    }\n\n    printf(\"Average: %.2f\\n\", average_score(students, count));\n    return 0;\n}\n",
        "1042 Ana      88.5\n1057 Bo       76.0\n1091 Chen     93.5\nAverage: 86.00\n",
    ],
    "student_functions.c": [
        "#include <stdio.h>\n\ntypedef struct {\n    int id;\n    char name[32];\n    double score;\n} Student;\n\nstatic void print_student(const Student *student)\n{\n    printf(\"%d %-8s %.1f\\n\", student->id, student->name, student->score);\n}\n\nstatic void add_bonus(Student *student, double points)\n{\n    student->score += points;\n    if (student->score > 100.0) {\n        student->score = 100.0;\n    }\n}\n\nint main(void)\n{\n    Student learner = {.id = 1042, .name = \"Ana\", .score = 88.5};\n\n    print_student(&learner);\n    add_bonus(&learner, 4.0);\n    print_student(&learner);\n\n    return 0;\n}\n",
        "1042 Ana      88.5\n1042 Ana      92.5\n",
    ],
    "student_record.c": [
        "#include <stdio.h>\n\ntypedef enum {\n    STATUS_INACTIVE,\n    STATUS_ACTIVE,\n    STATUS_COMPLETE\n} StudentStatus;\n\ntypedef struct {\n    int id;\n    char name[32];\n    double score;\n    StudentStatus status;\n} Student;\n\nstatic const char *status_name(StudentStatus status)\n{\n    switch (status) {\n        case STATUS_INACTIVE:\n            return \"INACTIVE\";\n        case STATUS_ACTIVE:\n            return \"ACTIVE\";\n        case STATUS_COMPLETE:\n            return \"COMPLETE\";\n        default:\n            return \"UNKNOWN\";\n    }\n}\n\nint main(void)\n{\n    Student learner = {\n        .id = 1042,\n        .name = \"Ana\",\n        .score = 88.5,\n        .status = STATUS_ACTIVE\n    };\n\n    printf(\"ID: %d\\n\", learner.id);\n    printf(\"Name: %s\\n\", learner.name);\n    printf(\"Score: %.1f\\n\", learner.score);\n    printf(\"Status: %s\\n\", status_name(learner.status));\n\n    return 0;\n}\n",
        "ID: 1042\nName: Ana\nScore: 88.5\nStatus: ACTIVE\n",
    ],
    "student_roster_solution.c": [
        "#include <stddef.h>\n#include <stdio.h>\n\ntypedef enum {\n    STATUS_INACTIVE,\n    STATUS_ACTIVE,\n    STATUS_COMPLETE\n} StudentStatus;\n\ntypedef struct {\n    int id;\n    char name[32];\n    double score;\n    StudentStatus status;\n} Student;\n\nstatic const char *status_name(StudentStatus status)\n{\n    switch (status) {\n        case STATUS_INACTIVE:\n            return \"INACTIVE\";\n        case STATUS_ACTIVE:\n            return \"ACTIVE\";\n        case STATUS_COMPLETE:\n            return \"COMPLETE\";\n        default:\n            return \"UNKNOWN\";\n    }\n}\n\nstatic double average_score(const Student students[], size_t count)\n{\n    double total = 0.0;\n\n    if (count == 0U) {\n        return 0.0;\n    }\n\n    for (size_t index = 0U; index < count; ++index) {\n        total += students[index].score;\n    }\n\n    return total / (double)count;\n}\n\nstatic Student *find_student_by_id(Student students[], size_t count, int wanted_id)\n{\n    for (size_t index = 0U; index < count; ++index) {\n        if (students[index].id == wanted_id) {\n            return &students[index];\n        }\n    }\n\n    return NULL;\n}\n\nint main(void)\n{\n    Student students[] = {\n        {.id = 1042, .name = \"Ana\", .score = 88.5, .status = STATUS_ACTIVE},\n        {.id = 1057, .name = \"Bo\", .score = 76.0, .status = STATUS_INACTIVE},\n        {.id = 1091, .name = \"Chen\", .score = 93.5, .status = STATUS_COMPLETE}\n    };\n    const size_t count = sizeof students / sizeof students[0];\n    const int wanted_ids[] = {1057, 9999};\n    const size_t wanted_count = sizeof wanted_ids / sizeof wanted_ids[0];\n\n    for (size_t index = 0U; index < count; ++index) {\n        printf(\"Status %zu: %s\\n\",\n               index + 1U,\n               status_name(students[index].status));\n    }\n    printf(\"Invalid status: %s\\n\", status_name((StudentStatus)99));\n    printf(\"Average: %.2f\\n\", average_score(students, count));\n    printf(\"Empty average: %.2f\\n\", average_score(students, 0U));\n\n    for (size_t index = 0U; index < wanted_count; ++index) {\n        Student *match = find_student_by_id(students, count, wanted_ids[index]);\n\n        if (match == NULL) {\n            printf(\"ID %d was not found.\\n\", wanted_ids[index]);\n        } else {\n            printf(\"Found: %s\\n\", match->name);\n        }\n    }\n\n    return 0;\n}\n",
        "Status 1: ACTIVE\nStatus 2: INACTIVE\nStatus 3: COMPLETE\nInvalid status: UNKNOWN\nAverage: 86.00\nEmpty average: 0.00\nFound: Bo\nID 9999 was not found.\n",
    ],
    "student_roster_starter.c": [
        "#include <stddef.h>\n#include <stdio.h>\n\ntypedef enum {\n    STATUS_INACTIVE,\n    STATUS_ACTIVE,\n    STATUS_COMPLETE\n} StudentStatus;\n\ntypedef struct {\n    int id;\n    char name[32];\n    double score;\n    StudentStatus status;\n} Student;\n\nstatic const char *status_name(StudentStatus status)\n{\n    (void)status;\n    return \"TODO\";\n}\n\nstatic double average_score(const Student students[], size_t count)\n{\n    (void)students;\n    (void)count;\n    return 0.0;\n}\n\nstatic Student *find_student_by_id(Student students[], size_t count, int wanted_id)\n{\n    (void)students;\n    (void)count;\n    (void)wanted_id;\n    return NULL;\n}\n\nint main(void)\n{\n    Student students[] = {\n        {.id = 1042, .name = \"Ana\", .score = 88.5, .status = STATUS_ACTIVE},\n        {.id = 1057, .name = \"Bo\", .score = 76.0, .status = STATUS_INACTIVE},\n        {.id = 1091, .name = \"Chen\", .score = 93.5, .status = STATUS_COMPLETE}\n    };\n    const size_t count = sizeof students / sizeof students[0];\n    const int wanted_ids[] = {1057, 9999};\n    const size_t wanted_count = sizeof wanted_ids / sizeof wanted_ids[0];\n\n    for (size_t index = 0U; index < count; ++index) {\n        printf(\"Status %zu: %s\\n\",\n               index + 1U,\n               status_name(students[index].status));\n    }\n    printf(\"Invalid status: %s\\n\", status_name((StudentStatus)99));\n    printf(\"Average: %.2f\\n\", average_score(students, count));\n    printf(\"Empty average: %.2f\\n\", average_score(students, 0U));\n\n    for (size_t index = 0U; index < wanted_count; ++index) {\n        Student *match = find_student_by_id(students, count, wanted_ids[index]);\n\n        if (match == NULL) {\n            printf(\"ID %d was not found.\\n\", wanted_ids[index]);\n        } else {\n            printf(\"Found: %s\\n\", match->name);\n        }\n    }\n\n    return 0;\n}\n",
        "Status 1: TODO\nStatus 2: TODO\nStatus 3: TODO\nInvalid status: TODO\nAverage: 0.00\nEmpty average: 0.00\nID 1057 was not found.\nID 9999 was not found.\n",
    ],
    "student_search.c": [
        "#include <stddef.h>\n#include <stdio.h>\n\ntypedef struct {\n    int id;\n    char name[32];\n    double score;\n} Student;\n\nstatic Student *find_student_by_id(Student students[], size_t count, int wanted_id)\n{\n    for (size_t index = 0U; index < count; ++index) {\n        if (students[index].id == wanted_id) {\n            return &students[index];\n        }\n    }\n\n    return NULL;\n}\n\nint main(void)\n{\n    Student students[] = {\n        {.id = 1042, .name = \"Ana\", .score = 88.5},\n        {.id = 1057, .name = \"Bo\", .score = 76.0},\n        {.id = 1091, .name = \"Chen\", .score = 93.5}\n    };\n    const size_t count = sizeof students / sizeof students[0];\n    const int wanted_ids[] = {9999, 1057};\n    const size_t wanted_count = sizeof wanted_ids / sizeof wanted_ids[0];\n\n    for (size_t index = 0U; index < wanted_count; ++index) {\n        Student *match = find_student_by_id(students, count, wanted_ids[index]);\n\n        if (match == NULL) {\n            printf(\"ID %d was not found.\\n\", wanted_ids[index]);\n        } else {\n            printf(\"Found %s with score %.1f.\\n\", match->name, match->score);\n        }\n    }\n\n    return 0;\n}\n",
        "ID 9999 was not found.\nFound Bo with score 76.0.\n",
    ],
};

// ---------------------------------------------------------------- Session 09: every program in its code/ folder
// (sources copied verbatim; expected output is what clang printed for each)
for (const [file, [source, expected]] of Object.entries(S09)) {
    let got;
    try { got = M.compile(source).run('main', []).output; } catch (x) { got = `ERROR line ${x.line}: ${x.en}`; }
    ok(`Session 09 ${file}`, got === expected, [got, expected]);
}

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exitCode = 1;

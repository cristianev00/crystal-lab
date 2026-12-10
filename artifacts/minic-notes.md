## Strings for Floor 4 (wave1/minic-strings)

Additive changes in `src/minic.js`; tests in `test/minic-strings.test.js` (`node test/minic-strings.test.js`).

- `program.run(name, args)` also returns `args`: the arguments after the call. Arrays are copies that show what the
  function wrote (`s[0] = 'Z'`); numbers come back unchanged; the caller's JS arrays are never modified.
- `cstr(text, size?)` → char codes ending in 0. With `size` the array has exactly `size` places: padded with 0, or cut
  short (`cstr("HELLO", 5)` has no 0, like `char w[5] = "HELLO";`). ASCII only (codes are `& 255`).
- `jsstr(codes)` → text up to the first 0 (all of it if there is none), the same way `%s` prints.
- A string literal passed to a `char x[]` parameter (`copy(a, "hi")`) becomes a read-only array with its `'\0'`.
  Writing into it stops: "x is text written in " " (a string literal), and that text cannot be changed. …".
  A literal passed to an `int x[]` parameter is still refused ("expects an array").
- Comparing with a string literal (`s[i] == "A"`, also `!=`, `<`, `>`, `<=`, `>=`) is now a compile error:
  ""A" in double quotes is text (a string), not one character. To compare one character, use single quotes, like 'A'."
  Before it was a run-time error ("Text in " " cannot be used in a calculation."), only if that line ran.
- `char w[5] = "HELLO";` (size is a number or a `#define`, string fills it exactly) runs as before and adds a warning:
  ""HELLO" has 5 letters and w[5] has 5 places, so there is no room for the '\0' at the end. Make it w[6]."
- Unchanged on purpose: a loop that runs past the end ("s[2] is outside the array…"), `s[n] = '0'` (stores 48),
  `#include <string.h>` (ignored like every include), `strlen` ("\"strlen\" is not declared."), a too-long
  initialiser `char w[4] = "HELLO"` (silently cut to "HELL", no warning), `s[i] = "A"` (run-time "Text in " " cannot
  be stored in a number variable.").
- Arrays from JS keep element type `int` (as before), even for `char x[]` parameters.
- `printf("%s", a)` where `a` has no 0 inside its bounds now stops at that line (it used to print up to the end of
  the array): "password has no '\0' at the end, so %s does not know where to stop (real C would print junk after the
  word). Make the array one bigger, password[6], so there is room for the '\0'." A place that was never given a value
  still ends the text silently, as before (`char s[5]; s[0] = 'A';` prints "A").

## Structs for Floor 5 (wave22/floor5-minic)

A copy, not a change: `src/floors/floor5/minic.js` started as an exact copy of `src/minic.js` and adds structs on top.
`src/minic.js` is untouched, so Floors 1-4 are byte-identical. When `VITE_FLOOR=5`, a plugin in `vite.config.js`
sends every import of `src/minic.js` (today `src/engine/run.ts`) to the copy; for other floors the plugin is not added.
Tests: `node test/minic-structs.test.js` (`pnpm test:minic-structs`), and `test/floor5/minic-parity.test.ts`, which
runs the two old runners against both modules and requires the same result for every `compile()` and `run()` call.

- What C it reads: `struct Name { ... };` with members `int`, `double`, `char`, `char name[N]`, `int a[N]`,
  `double a[N]` (several per line: `int x, y;`); `typedef struct { ... } Name;`, `typedef struct Name { ... } Name;`,
  `typedef struct Name Name;`; `struct Name x;` or `Name x;`; globals, locals, arrays of structs; `{ 1, "Felix", 11 }`
  (missing members are 0, nested `{ }` for array members), `{ .id = 1, .name = "Ana" }`, `Student roster[] = { {..},
  {..} }` (size from the list); `s.m`, `s.m += 2`, `s.m++`, `arr[i].m`, `arr[i].name[j]`, `s.scores[k]`; `a = b` copies.
  Structs go into functions and come back out as copies.
- Also, because the Session 09 programs use them: `typedef enum { A, B = 5 } Status;` (named int constants, also in
  `case`), `static` before a global or a function, `size_t` (an int), `sizeof x` without ( ), `sizeof(struct S)`
  (C's layout: 4-byte int, 8-byte double, padding), `%zu`/`%u`, `puts`, `(void)x;`, and `const char *` used only for
  text in " " (`const char *status_name(...) { return "ACTIVE"; }`). All 12 programs in Session 09's `code/` folder run
  and print what clang prints.
- Pointers, only to a struct: `&s`, `&list[i]`, `T *p`, `const T *p`, `p->m` (read, write, `+=`, `++`), `p = &list[i]`,
  `T *p` / `const T *p` parameters, returning `T *` / `const T *`, `NULL` (no include needed), `p == NULL`,
  `p != NULL`, `!p`, `if (p)`, `p == q`. A pointer is `{ ref, index }` inside: the struct, or an array of structs and
  an index, so it can grow into real pointers later. Passing `list` to a `T *p` parameter points at `list[0]`.
- Everything else about pointers stops with "... That comes in Class 5 (the pointers class). In this room a pointer only
  points to a struct, like Student *p = &s; or p = &list[i];" / "……这要到第 5 课（指针课）才学。……": `int *`, `char *`
  into an array, `**`, `*p`, `(*p).m`, `&x` of an int, `&s.m`, `p++`, `p + 1`, `p < q`, a pointer member in a struct,
  arrays of pointers, `malloc`/`calloc`/`realloc`/`free`.
- Mistakes it explains (English and Chinese, each on its line):
  - `p.score` with a pointer: "p is a pointer to a Student. Use p->score, not p.score."
  - `s->score` with a struct: "s is a Student (the struct itself), not a pointer. Use s.score, not s->score."
  - no `;` after the struct's `}` (compile error, on the `}` line): "The struct Student declaration needs a ; after its
    closing }. Write }; on this line." A typedef without its `;`: "The typedef needs a ; after the name Student. …"
  - `Student x;` with no typedef: "Student is a struct name, so it needs the word struct in front: write struct Student
    x; or add a typedef first: typedef struct Student Student;". The reverse (`struct Student x;` when Student only
    exists through typedef) is explained too; a misspelt type name gets "Did you mean".
  - `a == b` / `a != b` on structs: "C cannot compare whole structs with ==. Compare the members, like a.id == b.id."
  - `s.name = "Felix";`: "s.name is a char array, and an array cannot get new text with =. Text in " " can only be put in
    when the struct is made, like { ..., "Felix" }. To change it later, copy the letters one by one with a loop
    (s.name[i] = ...;) and end with '\0'." (No strcpy: string.h is still not in the course.)
  - `p->x` when p is NULL: "p is NULL (it points to nothing), so p->x cannot be used. Check it first: if (p != NULL)
    { ... }". With a call on the left it names the call: `find(...)`.
  - an unknown member: "Student has no member called "scroe". Did you mean "score"? Its members are: id, name, score."
  - `mark(list[i])` for `Servant *s`: "mark() expects a pointer to a Servant for "s", but list[i] is the Servant itself.
    Write &list[i] to pass its address." `mark(&list[i])` for `Servant s`: "… is a pointer (an address). Remove the &:
    write mark(list[i])."
  - writing through `const T *p`: "p is a pointer to a const Student, so p->score can only be read, not changed. …";
    the same for a `const T arr[]` parameter and a `const` struct variable.
  - a pointer to a local struct used after its function returned (also when `run()` returns it): "p points to local, but
    local was a local variable inside make(); it is gone once make() returns. Return the struct itself (a copy), or a
    pointer into an array that was passed in." (A by-value parameter is "a parameter (a local copy)".)
  - also: `return list[i];` in a `T *` function, `p = s;` (needs `&s`), `s = 5;`, `if (s)`, `printf("%d", s)`, `+=`/`++`
    on a whole struct, too many values in `{ }`, a member read before it has a value.
- `program.run(name, args)` (the comment above `run` in the copy says the same):
  - `T s` parameter: a plain object `{ day: 3, item: "rice", qty: 4 }` becomes a struct (a copy). Numbers take the
    member's type (an int member cuts 7.9 to 7); a string for `char item[N]` is stored like `cstr(text, N)`; a JS array
    fills an `int`/`double` member array; a `char` member takes a number or a one-letter string. Missing members are 0;
    a key the struct does not have throws a `TypeError` (a typo in the game's data should not pass silently).
  - `T arr[]`: an array of plain objects.
  - `T *p`: `ref(obj)` (exported) points to that one struct, `ref(array, i)` to element i, `null` is NULL. A plain object
    is taken as `ref(obj)`. A `ref` given to a by-value `T s` parameter passes a copy of what it names, so the by-value
    bug (`void mark_left(Servant s, int hour)`) runs and simply changes nothing, as in C.
  - `const char *s`: a JS string, or `null`.
  - `result.args`: a struct comes back as a new plain object (char arrays as text, the jsstr rule; a char member as its
    code; a member never given a value as `undefined`); an array of structs (also when given as `ref(array, i)`) as a
    new array of plain objects. By-value arguments come back unchanged. The caller's objects are never mutated.
  - `result.value`: a returned struct is a plain object. A returned pointer is `{ pointer: true, arg: k, index: i }`
    (element i of argument k's array), `{ pointer: true, arg: k }` (argument k's single struct, given as `ref(obj)`),
    `{ pointer: true, global: "name" }` or `{ pointer: true, global: "name", index: i }` (a global), and `null` for
    NULL. A returned `const char *` is the JS string. A returned pointer to a local of the function throws the "it is
    gone" error.
  - ints, doubles, char arrays and int arrays behave exactly as before (the parity test checks this call by call).
- Not there (on purpose or not yet): a struct inside a struct (refused with a message), arrays of pointers, `->` chains
  through pointer members, `[2] = {...}` designators for array elements, `static` inside a function (refused), `union`.
  The struct checks run when the line runs (like the rest of the interpreter), except the missing `;`, a misspelt type
  names and the Class 5 syntax (`*p`, `int *`), which stop at compile time. A `const T *` stored into a plain `T *`
  stays read-only (C would only warn).

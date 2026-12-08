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

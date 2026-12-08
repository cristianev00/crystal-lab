/* Simulate typing in the editor (CodeMirror state only, no browser) and check indentation. */
import { EditorState, EditorSelection } from '@codemirror/state';
import { insertNewlineAndIndent, indentMore, indentLess } from '@codemirror/commands';
import { indentUnit, indentOnInput, ensureSyntaxTree } from '@codemirror/language';
import { closeBrackets, insertBracket } from '@codemirror/autocomplete';
import { cpp } from '@codemirror/lang-cpp';
import { deleteCharBackward } from '@codemirror/commands';
import { beginnerIndent, reindentWhenTyped } from '../src/editor.js';

const EXT = [cpp(), beginnerIndent, reindentWhenTyped, indentUnit.of('    '), EditorState.tabSize.of(4), indentOnInput(), closeBrackets()];

/* A doc with | marking the cursor. */
function make(text) {
    const at = text.indexOf('|');
    return EditorState.create({ doc: text.replace('|', ''), selection: EditorSelection.cursor(at), extensions: EXT });
}
function run(state, cmd) {
    let out = state;
    cmd({ state, dispatch: (tr) => { out = tr.state; } });
    return out;
}
const enter = (s) => run(s, insertNewlineAndIndent);
function type(state, text) {
    for (const ch of text) {
        const tr = '{([\'"'.includes(ch) || '})]'.includes(ch) ? insertBracket(state, ch) : null;
        state = tr ? tr.state : state.update({ changes: { from: state.selection.main.head, insert: ch }, selection: { anchor: state.selection.main.head + 1 }, userEvent: 'input.type', scrollIntoView: true }).state;
    }
    return state;
}
/* the whole text arrives at once, like a paste or a Chinese input method committing a word */
const chunk = (state, text) => state.update({ changes: { from: state.selection.main.head, insert: text }, selection: { anchor: state.selection.main.head + text.length }, userEvent: 'input.type' }).state;
const show = (s) => { const t = s.doc.toString(); const h = s.selection.main.head; return t.slice(0, h) + '|' + t.slice(h); };

const cases = [
    ['Enter after "{" at end of if line', () => enter(make('int f(int h)\n{\n    if (h >= 19) {|\n        return 1;\n    }\n    return 0;\n}')),
        'int f(int h)\n{\n    if (h >= 19) {\n        |\n        return 1;\n    }\n    return 0;\n}'],
    ['Type "{" then Enter (auto close)', () => enter(type(make('int f(int h)\n{\n    if (h > 1) |\n}'), '{')),
        'int f(int h)\n{\n    if (h > 1) {\n        |\n    }\n}'],
    ['Enter after "return 1;"', () => enter(make('int f(int h)\n{\n    if (h) {\n        return 1;|\n    }\n}')),
        'int f(int h)\n{\n    if (h) {\n        return 1;\n        |\n    }\n}'],
    ['Enter after closing "}"', () => enter(make('int f(int h)\n{\n    if (h) {\n        return 1;\n    }|\n    return 0;\n}')),
        'int f(int h)\n{\n    if (h) {\n        return 1;\n    }\n    |\n    return 0;\n}'],
    ['Enter after "if (h > 7)" without brace', () => enter(make('int f(int h)\n{\n    if (h > 7)|\n}')),
        'int f(int h)\n{\n    if (h > 7)\n        |\n}'],
    ['Enter after single statement of brace-less if', () => enter(make('int f(int h)\n{\n    if (h > 7)\n        return 1;|\n}')),
        'int f(int h)\n{\n    if (h > 7)\n        return 1;\n    |\n}'],
    ['Enter after "else"', () => enter(make('int f(int h)\n{\n    if (h) {\n        return 1;\n    } else|\n}')),
        'int f(int h)\n{\n    if (h) {\n        return 1;\n    } else\n        |\n}'],
    ['Type "}" on an indented empty line', () => type(make('int f(int h)\n{\n    if (h) {\n        return 1;\n        |\n}'), '}'),
        'int f(int h)\n{\n    if (h) {\n        return 1;\n    }|\n}'],
    ['Enter after "case 0:"', () => enter(make('char g(int b)\n{\n    switch (b) {\n    case 0:|\n    }\n}')),
        'char g(int b)\n{\n    switch (b) {\n    case 0:\n        |\n    }\n}'],
    ['Enter after "return \'G\';" inside a case', () => enter(make("char g(int b)\n{\n    switch (b) {\n    case 0:\n        return 'G';|\n    }\n}")),
        "char g(int b)\n{\n    switch (b) {\n    case 0:\n        return 'G';\n        |\n    }\n}"],
    ['Type "case 2:" on new line in switch', () => type(make("char g(int b)\n{\n    switch (b) {\n    case 0:\n        return 'G';\n        |\n    }\n}"), 'case 2:'),
        "char g(int b)\n{\n    switch (b) {\n    case 0:\n        return 'G';\n    case 2:|\n    }\n}"],
    ['Enter at the start of a line', () => enter(make('int f(int h)\n{\n    |return 0;\n}')),
        'int f(int h)\n{\n    \n    |return 0;\n}'],
    ['Enter in the middle of a line', () => enter(make('int f(int h)\n{\n    return clocks |* 2 + 7;\n}')),
        'int f(int h)\n{\n    return clocks \n    |* 2 + 7;\n}'],
    ['Enter after a // comment', () => enter(make('int f(int h)\n{\n    return 0;   // TODO|\n}')),
        'int f(int h)\n{\n    return 0;   // TODO\n    |\n}'],
    ['Enter on an empty line inside main', () => enter(make('int main(void)\n{\n    |\n    return 0;\n}')),
        'int main(void)\n{\n\n    |\n    return 0;\n}'],
    ['Enter after "int main(void)"', () => enter(make('int main(void)|\n')),
        'int main(void)\n|\n'],
    ['Enter after "#include <stdio.h>"', () => enter(make('#include <stdio.h>|\n')),
        '#include <stdio.h>\n|\n'],
    ['Enter after a line ending without ; (unfinished)', () => enter(make('int f(int h)\n{\n    int x = 3|\n}')),
        'int f(int h)\n{\n    int x = 3\n    |\n}'],
    ['Enter between "{}" typed in one go', () => enter(make('int f(int h)\n{|}')),
        'int f(int h)\n{\n    |\n}'],
    ['Type "else {" after "}" then Enter', () => enter(type(make('int f(int h)\n{\n    if (h) {\n        return 1;\n    } |\n}'), 'else {')),
        'int f(int h)\n{\n    if (h) {\n        return 1;\n    } else {\n        |\n    }\n}'],
    ['Tab on an empty line inside block', () => run(make('int f(int h)\n{\n|\n}'), indentMore),
        'int f(int h)\n{\n    |\n}'],
    ['Shift-Tab on an indented line', () => run(make('int f(int h)\n{\n        |return 0;\n}'), indentLess),
        'int f(int h)\n{\n    |return 0;\n}'],
    ['Enter at end of "if (...) {   // TODO"', () => enter(make('int f(int hour)\n{\n    if (hour >= 19) {   // TODO|\n        return 1;\n    }\n    return 0;\n}')),
        'int f(int hour)\n{\n    if (hour >= 19) {   // TODO\n        |\n        return 1;\n    }\n    return 0;\n}'],
    ['Enter between "{" and "// TODO"', () => enter(make('int f(int hour)\n{\n    if (hour >= 19) {|   // TODO\n        return 1;\n    }\n}')),
        'int f(int hour)\n{\n    if (hour >= 19) {\n        |// TODO\n        return 1;\n    }\n}'],
    ['Enter at end of "return clocks + 7;   // TODO"', () => enter(make('int door_code(int clocks)\n{\n    return clocks + 7;   // TODO|\n}')),
        'int door_code(int clocks)\n{\n    return clocks + 7;   // TODO\n    |\n}'],
    ['Enter at end of "return 0;   // TODO" (room 4)', () => enter(make('int heater(int temp)\n{\n    if (temp < 18) {\n        return 1;\n    }\n    return 0;   // TODO|\n}')),
        'int heater(int temp)\n{\n    if (temp < 18) {\n        return 1;\n    }\n    return 0;   // TODO\n    |\n}'],
    ['Enter after "}" then type "else if (temp > 26) {" + Enter', () => enter(type(make('int heater(int temp)\n{\n    if (temp < 18) {\n        return 1;\n    }|\n    return 0;\n}'), ' else if (temp > 26) {')),
        'int heater(int temp)\n{\n    if (temp < 18) {\n        return 1;\n    } else if (temp > 26) {\n        |\n    }\n    return 0;\n}'],
    ['Enter after "default:            // TODO" (lift)', () => enter(make("char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';\n    default:            // TODO|\n        return '?';\n    }\n}")),
        "char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';\n    default:            // TODO\n        |\n        return '?';\n    }\n}"],
    ['Enter after "return \'1\';" then type "case 2:"', () => type(enter(make("char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';|\n    default:\n        return '?';\n    }\n}")), 'case 2:'),
        "char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';\n    case 2:|\n    default:\n        return '?';\n    }\n}"],
    ['Type "default:" in switch', () => type(make("char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';\n        |\n    }\n}"), 'default:'),
        "char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';\n    default:|\n    }\n}"],
    ['Enter inside printf("...|")', () => enter(make('int main(void)\n{\n    printf("HE|LP\\n");\n}')),
        'int main(void)\n{\n    printf("HE\n        |LP\\n");\n}'],
    ['Enter after "{" of main (own line)', () => enter(make('int main(void)\n{|\n    return 0;\n}')),
        'int main(void)\n{\n    |\n    return 0;\n}'],
    ['Type "(" auto-closes, type ")" skips', () => type(make('int f(int h)\n{\n    if |\n}'), '(h > 1)'),
        'int f(int h)\n{\n    if (h > 1)|\n}'],
    ['Type "\'" in a char', () => type(make('char g(void)\n{\n    return |;\n}'), "'B'"),
        "char g(void)\n{\n    return 'B'|;\n}"],
    ['Type a double quote in printf', () => type(make('int main(void)\n{\n    printf(|);\n}'), '"HELP"'),
        'int main(void)\n{\n    printf("HELP"|);\n}'],
    ['Backspace in indentation removes one level', () => run(make('int f(int h)\n{\n        |return 0;\n}'), deleteCharBackward),
        'int f(int h)\n{\n    |return 0;\n}'],
    ['Enter inside "if (" condition', () => enter(make('int f(int h)\n{\n    if (h > 7 &&| h < 19) {\n    }\n}')),
        'int f(int h)\n{\n    if (h > 7 &&\n        |h < 19) {\n    }\n}'],
    ['Lift: Enter, "case 2:", Enter, "return \'2\';", Enter, "case -1:", Enter', () => enter(type(enter(type(enter(type(enter(make("char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';|\n    default:\n        return '?';\n    }\n}")), 'case 2:')), "return '2';")), 'case -1:')),
        "char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';\n    case 2:\n        return '2';\n    case -1:\n        |\n    default:\n        return '?';\n    }\n}"],
    ['Brace-less if / else, typed', () => type(enter(type(enter(type(enter(make('int f(int h)\n{\n    if (h > 7)|\n}')), 'return 1;')), 'else')), 'return 0;'),
        'int f(int h)\n{\n    if (h > 7)\n        return 1;\n    else\n        return 0;|\n}'],
    ['"{" typed on its own line under if', () => type(enter(make('int f(int h)\n{\n    if (h > 7)|\n}')), '{'),
        'int f(int h)\n{\n    if (h > 7)\n    {|}\n}'],
    ['Enter after "int main(void)" then "{" ', () => enter(type(enter(make('int main(void)|')), '{')),
        'int main(void)\n{\n    |\n}'],
    ['"case 2:" arriving in one piece', () => chunk(make("char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';\n        |\n    }\n}"), 'case 2:'),
        "char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';\n    case 2:|\n    }\n}"],
    ['"default:" arriving in one piece', () => chunk(make("char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';\n        |\n    }\n}"), 'default:'),
        "char g(int b)\n{\n    switch (b) {\n    case 1:\n        return '1';\n    default:|\n    }\n}"],
    ['"else" after a brace-less if statement, in one piece', () => chunk(make('int f(int h)\n{\n    if (h > 7)\n        return 1;\n        |\n}'), 'else'),
        'int f(int h)\n{\n    if (h > 7)\n        return 1;\n    else|\n}'],
    ['"}" arriving in one piece', () => chunk(make('int f(int h)\n{\n    if (h) {\n        return 1;\n        |\n}'), '}'),
        'int f(int h)\n{\n    if (h) {\n        return 1;\n    }|\n}'],
];
let bad = 0;
for (const [name, fn, want] of cases) {
    const got = show(fn());
    const ok = got === want;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'BAD '} ${name}`);
    if (!ok) console.log('     got:  ' + JSON.stringify(got) + '\n     want: ' + JSON.stringify(want));
}
console.log(`${cases.length - bad}/${cases.length} as expected`);

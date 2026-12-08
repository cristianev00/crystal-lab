/* editor.js  -  CodeMirror 6, set up quietly: black and white, line numbers, brackets, undo. */
import { EditorState, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers, drawSelection } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, HighlightStyle, indentOnInput, indentService, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { cpp } from '@codemirror/lang-cpp';
import { tags as t } from '@lezer/highlight';

const mono = HighlightStyle.define([
    { tag: [t.keyword, t.controlKeyword], fontWeight: '600', color: '#151515' },
    { tag: [t.typeName, t.standard(t.typeName)], fontWeight: '600', color: '#151515' },
    { tag: [t.comment, t.lineComment, t.blockComment], color: '#9a9994', fontStyle: 'italic' },
    { tag: [t.string, t.character], color: '#5c5c5c' },
    { tag: [t.number], color: '#151515' },
    { tag: [t.processingInstruction, t.meta], color: '#8d8d8a' },
    { tag: [t.function(t.variableName), t.function(t.definition(t.variableName))], color: '#151515', fontWeight: '500' },
    { tag: [t.operator, t.punctuation, t.bracket], color: '#5c5c5c' },
    { tag: [t.variableName], color: '#151515' },
]);

/* Indentation rules for beginners. They only read the lines above, so they never depend on the
   background parser being up to date (typing fast and pressing Enter used to indent wrongly). */
const UNIT = 4;
const clean = (text) => text
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""')
    .replace(/\/\*.*?\*\//g, '')
    .replace(/\/\/.*$/, '')
    .trim();
const indentOf = (text) => /^[ \t]*/.exec(text)[0].replace(/\t/g, '    ').length;
const count = (text, ch) => text.split(ch).length - 1;
const isHeader = (c) => /^(if|while|for)\s*\(.*\)$/.test(c) || /^(\}\s*)?else(\s+if\s*\(.*\))?$/.test(c);
const isLabel = (c) => /^(case\b.*|default\s*):$/.test(c);

export const beginnerIndent = indentService.of((context, pos) => {
    const here = context.lineAt(pos, 1);                           /* { text, from }: the line being indented */
    const rest = clean(here.text.slice(pos - here.from));

    /* the lines above, nearest first, skipping blank ones */
    const above = [];
    let line = context.simulatedBreak === pos ? context.lineAt(pos, -1) : (pos > 0 ? context.lineAt(pos - 1, -1) : null);
    while (line && above.length < 200) {
        if (clean(line.text) !== '' || /\/\/|\/\*/.test(line.text)) above.push(line);
        line = line.from > 0 ? context.lineAt(line.from - 1, -1) : null;
    }
    if (!above.length) return 0;

    if (rest.startsWith('}')) {                                    /* line up with the matching { */
        let depth = 1;
        for (const l of above) {
            const c = clean(l.text);
            for (let k = c.length - 1; k >= 0; k--) {
                if (c[k] === '}') depth++;
                if (c[k] === '{' && --depth === 0) return indentOf(l.text);
            }
        }
        return 0;
    }
    if (/^(case\b|default\s*:)/.test(rest)) {                       /* line up with the switch */
        for (const l of above) {
            if (/\bswitch\s*\(/.test(l.text)) return indentOf(l.text);
            if (/^\S/.test(l.text)) break;
        }
    }

    const p1 = above[0];
    const c1 = clean(p1.text);
    const i1 = indentOf(p1.text);
    if (rest.startsWith('{') && (isHeader(c1) || /\)$/.test(c1))) return i1;   /* { on its own line */
    if (c1.endsWith('{') || isLabel(c1)) return i1 + UNIT;
    if (isHeader(c1)) return i1 + UNIT;                             /* if (...) without { : one statement */
    if (count(c1, '(') > count(c1, ')')) return i1 + UNIT;          /* an unfinished ( ... */
    const p2 = above[1];
    if (p2 && isHeader(clean(p2.text)) && i1 > indentOf(p2.text)) return indentOf(p2.text);  /* after that one statement */
    return i1;
});

/* Re-indent the line when it becomes a case/default label, an else, or a lone brace, even when the
   text arrives in one piece (paste, Chinese input method), not only key by key. */
export const reindentWhenTyped = EditorState.languageData.of(() => [{ indentOnInput: /^\s*(?:case\b[^:]*:|default\s*:|else|\{|\})$/ }]);

/* Marks for the line with a problem (or something to be careful about). */
const setMarks = StateEffect.define();
const marks = StateField.define({
    create: () => Decoration.none,
    update(value, tr) {
        if (tr.docChanged) return Decoration.none;
        for (const e of tr.effects) if (e.is(setMarks)) return e.value;
        return value;
    },
    provide: (f) => EditorView.decorations.from(f),
});

export function createEditor(parent, { onChange, onRun }) {
    const view = new EditorView({
        parent,
        state: EditorState.create({
            doc: '',
            extensions: [
                lineNumbers(),
                history(),
                drawSelection(),
                indentOnInput(),
                indentUnit.of('    '),
                EditorState.tabSize.of(4),
                bracketMatching(),
                closeBrackets(),
                cpp(),
                beginnerIndent,
                reindentWhenTyped,
                syntaxHighlighting(mono),
                marks,
                keymap.of([
                    { key: 'Mod-Enter', run: () => { onRun(); return true; } },
                    ...closeBracketsKeymap,
                    ...defaultKeymap,
                    ...historyKeymap,
                    indentWithTab,
                ]),
                EditorView.updateListener.of((u) => { if (u.docChanged) onChange(u.state.doc.toString()); }),
                EditorView.contentAttributes.of({ spellcheck: 'false', autocapitalize: 'off', 'aria-label': 'Your C code' }),
            ],
        }),
    });

    return {
        view,
        get value() { return view.state.doc.toString(); },
        set value(text) {
            view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, selection: { anchor: 0 } });
            view.scrollDOM.scrollTop = 0;
        },
        clearMarks() { view.dispatch({ effects: setMarks.of(Decoration.none) }); },
        mark(lineNo, kind) {
            const doc = view.state.doc;
            if (!lineNo || lineNo > doc.lines) return;
            const line = doc.line(lineNo);
            const ranges = [Decoration.line({ class: kind === 'careful' ? 'cm-careful-line' : 'cm-problem-line' }).range(line.from)];
            const start = line.from + (line.text.length - line.text.trimStart().length);
            if (kind !== 'careful' && line.to > start) {
                ranges.push(Decoration.mark({ class: 'cm-problem-text' }).range(start, line.to));
            }
            view.dispatch({ effects: [setMarks.of(Decoration.set(ranges, true)), EditorView.scrollIntoView(line.from, { y: 'center' })] });
        },
        focus() { view.focus(); },
    };
}

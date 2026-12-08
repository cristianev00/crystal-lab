/* editor.ts  -  CodeMirror 6, set up quietly: black and white, line numbers, brackets, undo. */

import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { cpp } from '@codemirror/lang-cpp';
import {
    bracketMatching,
    HighlightStyle,
    indentOnInput,
    indentService,
    indentUnit,
    syntaxHighlighting,
} from '@codemirror/language';
import { Compartment, EditorState, type Range, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, drawSelection, EditorView, keymap, lineNumbers } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';

const mono = HighlightStyle.define([
    { tag: [t.keyword, t.controlKeyword], fontWeight: '600', color: '#151515' },
    { tag: [t.typeName, t.standard(t.typeName)], fontWeight: '600', color: '#151515' },
    { tag: [t.comment, t.lineComment, t.blockComment], color: '#9a9994', fontStyle: 'italic' },
    { tag: [t.string, t.character], color: '#5c5c5c' },
    { tag: [t.number], color: '#151515' },
    { tag: [t.processingInstruction, t.meta], color: '#8d8d8a' },
    {
        tag: [t.function(t.variableName), t.function(t.definition(t.variableName))],
        color: '#151515',
        fontWeight: '500',
    },
    { tag: [t.operator, t.punctuation, t.bracket], color: '#5c5c5c' },
    { tag: [t.variableName], color: '#151515' },
]);

/* Indentation rules for beginners. They only read the lines above, so they never depend on the
   background parser being up to date (typing fast and pressing Enter used to indent wrongly). */
const UNIT = 4;
const clean = (text: string): string =>
    text
        .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""')
        .replace(/\/\*.*?\*\//g, '')
        .replace(/\/\/.*$/, '')
        .trim();
const indentOf = (text: string): number => (/^[ \t]*/.exec(text) as RegExpExecArray)[0].replace(/\t/g, '    ').length;
const count = (text: string, ch: string): number => text.split(ch).length - 1;
const isHeader = (c: string): boolean =>
    /^(if|while|for)\s*\(.*\)$/.test(c) || /^(\}\s*)?else(\s+if\s*\(.*\))?$/.test(c);
const isLabel = (c: string): boolean => /^(case\b.*|default\s*):$/.test(c);

export const beginnerIndent = indentService.of((context, pos) => {
    const here = context.lineAt(pos, 1); /* { text, from }: the line being indented */
    const rest = clean(here.text.slice(pos - here.from));

    /* the lines above, nearest first, skipping blank ones */
    const above: { text: string; from: number }[] = [];
    let line = context.simulatedBreak === pos ? context.lineAt(pos, -1) : pos > 0 ? context.lineAt(pos - 1, -1) : null;
    while (line && above.length < 200) {
        if (clean(line.text) !== '' || /\/\/|\/\*/.test(line.text)) above.push(line);
        line = line.from > 0 ? context.lineAt(line.from - 1, -1) : null;
    }
    if (!above.length) return 0;

    if (rest.startsWith('}')) {
        /* line up with the matching { */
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
    if (/^(case\b|default\s*:)/.test(rest)) {
        /* line up with the switch */
        for (const l of above) {
            if (/\bswitch\s*\(/.test(l.text)) return indentOf(l.text);
            if (/^\S/.test(l.text)) break;
        }
    }

    const p1 = above[0];
    const c1 = clean(p1.text);
    const i1 = indentOf(p1.text);
    if (rest.startsWith('{') && (isHeader(c1) || /\)$/.test(c1))) return i1; /* { on its own line */
    if (c1.endsWith('{') || isLabel(c1)) return i1 + UNIT;
    if (isHeader(c1)) return i1 + UNIT; /* if (...) without { : one statement */
    if (count(c1, '(') > count(c1, ')')) return i1 + UNIT; /* an unfinished ( ... */
    const p2 = above[1];
    if (p2 && isHeader(clean(p2.text)) && i1 > indentOf(p2.text))
        return indentOf(p2.text); /* after that one statement */
    return i1;
});

/* Re-indent the line when it becomes a case/default label, an else, or a lone brace, even when the
   text arrives in one piece (paste, Chinese input method), not only key by key. */
export const reindentWhenTyped = EditorState.languageData.of(() => [
    { indentOnInput: /^\s*(?:case\b[^:]*:|default\s*:|else|\{|\})$/ },
]);

/* Marks for the line with a problem (or something to be careful about). */
const setMarks = StateEffect.define<DecorationSet>();
const marks = StateField.define<DecorationSet>({
    create: () => Decoration.none,
    update(value, tr) {
        if (tr.docChanged) return Decoration.none;
        for (const e of tr.effects) if (e.is(setMarks)) return e.value;
        return value;
    },
    provide: (f) => EditorView.decorations.from(f),
});

/* Screens up to 800 px tall (the 1366x768 lab screens, the 1280x720 projector) get a narrower editor, so long lines wrap
   there instead of being cut at the right edge. The same query as the short-screen block in src/style.css. */
export const SHORT_SCREEN = '(max-height: 800px) and (min-height: 641px) and (min-width: 1101px)';
const wrapping = new Compartment();
const shortScreen = (): MediaQueryList | null =>
    typeof matchMedia === 'function' ? matchMedia(SHORT_SCREEN) : null; /* (no matchMedia in the Node tests) */
const wrapFor = (short: boolean) => (short ? EditorView.lineWrapping : []);

export interface Editor {
    view: EditorView;
    value: string;
    clearMarks(): void;
    mark(lineNo: number | undefined, kind: 'careful' | 'problem'): void;
    focus(): void;
}

export function createEditor(
    parent: HTMLElement,
    { onChange, onRun }: { onChange(text: string): void; onRun(): void },
): Editor {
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
                wrapping.of(wrapFor(!!shortScreen()?.matches)),
                keymap.of([
                    {
                        key: 'Mod-Enter',
                        run: () => {
                            onRun();
                            return true;
                        },
                    },
                    ...closeBracketsKeymap,
                    ...defaultKeymap,
                    ...historyKeymap,
                    indentWithTab,
                ]),
                EditorView.updateListener.of((u) => {
                    if (u.docChanged) onChange(u.state.doc.toString());
                }),
                EditorView.contentAttributes.of({
                    spellcheck: 'false',
                    autocapitalize: 'off',
                    'aria-label': 'Your C code',
                }),
            ],
        }),
    });

    shortScreen()?.addEventListener('change', (e) =>
        view.dispatch({ effects: wrapping.reconfigure(wrapFor(e.matches)) }),
    );

    return {
        view,
        get value() {
            return view.state.doc.toString();
        },
        set value(text: string) {
            view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, selection: { anchor: 0 } });
            view.scrollDOM.scrollTop = 0;
        },
        clearMarks() {
            view.dispatch({ effects: setMarks.of(Decoration.none) });
        },
        mark(lineNo, kind) {
            const doc = view.state.doc;
            if (!lineNo || lineNo > doc.lines) return;
            const line = doc.line(lineNo);
            const ranges: Range<Decoration>[] = [
                Decoration.line({ class: kind === 'careful' ? 'cm-careful-line' : 'cm-problem-line' }).range(line.from),
            ];
            const start = line.from + (line.text.length - line.text.trimStart().length);
            if (kind !== 'careful' && line.to > start) {
                ranges.push(Decoration.mark({ class: 'cm-problem-text' }).range(start, line.to));
            }
            view.dispatch({
                effects: [
                    setMarks.of(Decoration.set(ranges, true)),
                    EditorView.scrollIntoView(line.from, { y: 'center' }),
                ],
            });
        },
        focus() {
            view.focus();
        },
    };
}

/* minic.js  -  a small C interpreter for the classroom.
   It runs the part of C the course uses (int, char, double, if, loops, arrays, functions,
   printf) and explains mistakes in plain English and Chinese. */

class CError extends Error {
    constructor(line, en, zh, kind, gcc) {
        super(en);
        this.line = line;
        this.en = en;
        this.zh = zh || '';
        this.kind = kind || 'error';
        this.gcc = gcc || '';                   /* roughly what GCC / Dev-C++ would print */
    }
}

/* Words students often type with a capital letter by mistake. */
const CASE_SENSITIVE = new Set(['int', 'char', 'double', 'float', 'void', 'if', 'else', 'while', 'for', 'do',
    'return', 'break', 'continue', 'switch', 'case', 'default', 'printf', 'main', 'include']);

const KEYWORDS = new Set(['int', 'char', 'double', 'float', 'void', 'long', 'short', 'unsigned',
    'signed', 'const', 'bool', 'if', 'else', 'while', 'for', 'do', 'return', 'break', 'continue',
    'struct', 'typedef', 'sizeof', 'switch', 'case', 'default']);
const TYPE_WORDS = new Set(['int', 'char', 'double', 'float', 'void', 'long', 'short', 'unsigned',
    'signed', 'const', 'bool']);

const CHINESE_PUNCT = {
    '；': ';', '，': ',', '（': '(', '）': ')', '“': '"', '”': '"', '‘': "'", '’': "'",
    '：': ':', '【': '[', '】': ']', '｛': '{', '｝': '}', '＝': '=', '＋': '+', '－': '-',
    '＜': '<', '＞': '>', '！': '!', '。': '.',
};

/* ------------------------------------------------------------------ tokens */

function tokenize(src, macros = new Map()) {
    const toks = [];
    let i = 0;
    let line = 1;
    const OPS3 = ['<<=', '>>='];
    const OPS2 = ['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=',
        '->', '<<', '>>'];
    const OPS1 = '+-*/%=<>!&|^~?:;,.(){}[]';

    function escape(ch) {
        const map = { n: 10, t: 9, r: 13, '0': 0, '\\': 92, "'": 39, '"': 34, a: 7, b: 8 };
        if (!(ch in map)) {
            throw new CError(line, `"\\${ch}" is not an escape that C knows. Did you mean "\\n"?`,
                `C 里没有 "\\${ch}" 这种写法。是不是想写 "\\n"？`);
        }
        return map[ch];
    }

    while (i < src.length) {
        const c = src[i];
        if (c === '\n') { line++; i++; continue; }
        if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v' || c === ' ') { i++; continue; }
        if (c === '\u3000') {
            throw new CError(line, 'There is an invisible Chinese space here. Delete it, or switch the keyboard to English.',
                '这里有一个看不见的中文空格。删掉它，或者切换到英文输入法。', 'error', "stray '\\343' in program");
        }
        if (c === '/' && src[i + 1] === '/') {
            while (i < src.length && src[i] !== '\n') i++;
            continue;
        }
        if (c === '/' && src[i + 1] === '*') {
            const start = line;
            i += 2;
            while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
                if (src[i] === '\n') line++;
                i++;
            }
            if (i >= src.length) {
                throw new CError(start, 'This comment starts with /* but never ends with */.',
                    '这个注释用 /* 开始，但没有用 */ 结束。');
            }
            i += 2;
            continue;
        }
        if (c === '#') {                                    /* #include is ignored; #define NAME value works */
            let j = i;
            while (j < src.length && src[j] !== '\n') j++;
            const directive = src.slice(i, j);
            const def = /^#\s*define\s+([A-Za-z_]\w*)(\(?)\s*(.*)$/.exec(directive);
            if (def) {
                if (def[2]) {
                    throw new CError(line, '#define with ( ) is not supported here. Write a normal function instead.',
                        '这里不支持带括号的 #define，请写一个普通函数。');
                }
                const body = def[3].replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '').trim();
                macros.set(def[1], tokenize(body, macros).map((t) => ({ ...t, line: 0 })));
            } else if (/^#\s*inc/i.test(directive) && !/^#include\b/.test(directive)) {
                throw new CError(line, 'Check the spelling: it is #include, all small letters.', '检查拼写：是 #include，全部小写。',
                    'error', 'invalid preprocessing directive');
            }
            i = j;
            continue;
        }
        if (/[A-Za-z_]/.test(c)) {
            let j = i;
            while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
            const word = src.slice(i, j);
            if (macros.has(word)) {
                for (const t of macros.get(word)) toks.push({ ...t, line });
                i = j;
                continue;
            }
            const lower = word.toLowerCase();
            if (word !== lower && CASE_SENSITIVE.has(lower)) {
                throw new CError(line, `C cares about capital letters: write "${lower}", not "${word}".`,
                    `C 区分大小写：要写 "${lower}"，不是 "${word}"。`, 'error', `'${word}' undeclared (first use in this function)`);
            }
            toks.push({ t: KEYWORDS.has(word) ? 'kw' : 'id', v: word, line });
            i = j;
            continue;
        }
        if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
            const m = /^(0[xX][0-9a-fA-F]+|[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?|[0-9]+\.)([uUlLfF]*)/.exec(src.slice(i));
            const text = m[1];
            const isFloat = !/^0[xX]/.test(text) && /[.eE]/.test(text);
            toks.push({ t: 'num', v: isFloat ? parseFloat(text) : parseInt(text, /^0[xX]/.test(text) ? 16 : 10),
                float: isFloat, line, text: m[0] });
            i += m[0].length;
            if (/[A-Za-z_]/.test(src[i] || '')) {
                throw new CError(line, `"${m[0]}${src[i]}..." mixes a number and letters. A name cannot start with a digit.`,
                    '数字和字母连在一起了。变量名不能以数字开头。');
            }
            continue;
        }
        if (c === "'") {
            let j = i + 1;
            let value;
            if (src[j] === '\\') { value = escape(src[j + 1]); j += 2; } else { value = src.charCodeAt(j); j += 1; }
            if (src[j] !== "'") {
                throw new CError(line, "A char needs exactly one letter between ' and ', like 'A'. For words use \" \".",
                    "单引号里只能放一个字符，比如 'A'。一串文字要用双引号。");
            }
            toks.push({ t: 'char', v: value, line });
            i = j + 1;
            continue;
        }
        if (c === '"') {
            let j = i + 1;
            let s = '';
            while (j < src.length && src[j] !== '"') {
                if (src[j] === '\n') {
                    throw new CError(line, 'This text in " " is not closed before the end of the line.',
                        '双引号里的文字在行末之前没有结束。', 'error', 'missing terminating " character');
                }
                if (src[j] === '\\') { s += String.fromCharCode(escape(src[j + 1])); j += 2; } else { s += src[j]; j++; }
            }
            if (j >= src.length) {
                throw new CError(line, 'This text in " " is never closed.', '双引号没有配对。');
            }
            toks.push({ t: 'str', v: s, line });
            i = j + 1;
            continue;
        }
        const three = src.substr(i, 3);
        const two = src.substr(i, 2);
        if (two === '=<' || two === '=>') {
            const right = two === '=<' ? '<=' : '>=';
            throw new CError(line, `Write "${right}", not "${two}": the = comes second.`, `要写 "${right}"，不是 "${two}"：等号放在后面。`,
                'error', `expected expression before '${two[1]}' token`);
        }
        if (OPS3.includes(three)) { toks.push({ t: 'op', v: three, line }); i += 3; continue; }
        if (OPS2.includes(two)) { toks.push({ t: 'op', v: two, line }); i += 2; continue; }
        if (OPS1.includes(c)) { toks.push({ t: 'op', v: c, line }); i++; continue; }
        if (c in CHINESE_PUNCT) {
            throw new CError(line, `"${c}" is Chinese punctuation. Switch the keyboard to English and type "${CHINESE_PUNCT[c]}".`,
                `"${c}" 是中文标点。请切换到英文输入法，输入 "${CHINESE_PUNCT[c]}"。`, 'error', "stray '\\357' in program");
        }
        throw new CError(line, `The character "${c}" cannot be used here in C.`, `C 代码里不能出现 "${c}"。`);
    }
    return toks;
}

/* ------------------------------------------------------------------ parser */

class Parser {
    constructor(toks) {
        this.toks = toks;
        this.p = 0;
        this.warnings = [];
    }

    peek(k = 0) {
        const last = this.toks.length ? this.toks[this.toks.length - 1].line : 1;
        return this.toks[this.p + k] || { t: 'eof', v: '', line: last };
    }
    next() { const t = this.peek(); this.p++; return t; }
    is(v, k = 0) { const t = this.peek(k); return (t.t === 'op' || t.t === 'kw') && t.v === v; }
    accept(v) { if (this.is(v)) { this.p++; return true; } return false; }

    expect(v, context) {
        if (this.accept(v)) return;
        const prev = this.toks[this.p - 1];
        const t = this.peek();
        if (v === ';') {
            throw new CError(prev ? prev.line : t.line, 'Missing ; at the end of this line.', '这一行末尾缺少分号 ;', 'error',
                `expected ';' before '${t.t === 'eof' ? 'end of input' : t.v}' token`);
        }
        if (v === ')' || v === ']' || v === '}') {
            throw new CError(t.line, `A "${v}" is missing${context ? ' ' + context : ''}. Every opening bracket needs its closing one.`,
                `缺少 "${v}"。每个左括号都要有对应的右括号。`);
        }
        const found = t.t === 'eof' ? 'the end of the code' : `"${t.v}"`;
        throw new CError(t.line, `Expected "${v}"${context ? ' ' + context : ''}, but found ${found}.`,
            `这里应该是 "${v}"。`);
    }

    isTypeStart() {
        const t = this.peek();
        return t.t === 'kw' && TYPE_WORDS.has(t.v);
    }

    parseType() {
        let base = null;
        let sawLong = false;
        while (this.isTypeStart()) {
            const w = this.next().v;
            if (w === 'const' || w === 'unsigned' || w === 'signed' || w === 'short') continue;
            if (w === 'long') { sawLong = true; continue; }
            if (base) {
                throw new CError(this.peek().line, `Two types in a row ("${base}" and "${w}").`, '连续写了两个类型。');
            }
            base = w;
        }
        if (!base) base = sawLong ? 'int' : null;
        if (!base) {
            throw new CError(this.peek().line, `Expected a type such as int, but found "${this.peek().v}".`, '这里应该写类型，比如 int。');
        }
        if (base === 'float') base = 'double';
        if (base === 'bool') base = 'int';
        return base;
    }

    name(what) {
        const t = this.peek();
        if (t.t === 'id') { this.p++; return t.v; }
        if (t.t === 'kw') {
            throw new CError(t.line, `"${t.v}" is a C keyword, so it cannot be used as a ${what} name.`,
                `"${t.v}" 是 C 的关键字，不能当作名字。`);
        }
        throw new CError(t.line, `Expected a ${what} name, but found "${t.v || 'the end of the code'}".`, '这里应该写一个名字。');
    }

    parseProgram() {
        const functions = new Map();
        const globals = [];
        while (this.peek().t !== 'eof') {
            if (this.accept(';')) continue;
            if (this.is('{')) {
                const prev = this.toks[this.p - 1];
                throw new CError(prev ? prev.line : this.peek().line, 'This line ends with ; so the { below belongs to nothing. Remove the ; after the ( ).',
                    '这一行末尾有分号，下面的 { 就不属于任何函数了。删掉 ( ) 后面的分号。', 'error', "expected identifier or '(' before '{' token");
            }
            const line = this.peek().line;
            const type = this.parseType();
            const name = this.name('function');
            if (this.is('(')) {
                const fn = this.parseFunction(type, name, line);
                if (functions.has(name) && functions.get(name).body && fn.body) {
                    throw new CError(line, `The function ${name}() is written twice.`, `函数 ${name}() 写了两次。`);
                }
                if (fn.body || !functions.has(name)) functions.set(name, fn);
            } else {
                globals.push(...this.parseDeclarators(type, name, line));
                this.expect(';');
            }
        }
        return { functions, globals };
    }

    parseFunction(type, name, line) {
        this.expect('(');
        const params = [];
        if (this.is('void') && this.is(')', 1)) { this.p++; }
        if (!this.is(')')) {
            do {
                const ptype = this.parseType();
                const pname = this.name('parameter');
                let isArray = false;
                if (this.accept('[')) {
                    if (!this.is(']')) this.parseExpr();
                    this.expect(']');
                    isArray = true;
                }
                params.push({ type: ptype, name: pname, isArray });
            } while (this.accept(','));
        }
        this.expect(')', 'after the parameters');
        if (this.accept(';')) return { name, type, params, body: null, line };
        if (!this.is('{')) {
            throw new CError(this.peek().line, `The body of ${name}() must start with "{".`, `函数 ${name}() 的内容要用 { 开始。`);
        }
        const body = this.parseBlock();
        return { name, type, params, body, line, endLine: this.toks[this.p - 1].line };
    }

    parseBlock() {
        const line = this.peek().line;
        this.expect('{');
        const body = [];
        while (!this.is('}')) {
            if (this.peek().t === 'eof') {
                throw new CError(line, 'This { is never closed with }.', '这个 { 没有对应的 }。', 'error', 'expected declaration or statement at end of input');
            }
            body.push(this.parseStatement());
        }
        this.p++;
        return { k: 'block', body, line };
    }

    parseDeclarators(type, firstName, line) {
        const decls = [];
        let name = firstName;
        for (;;) {
            const d = { k: 'decl', type, name, line, size: null, init: null };
            if (this.accept('[')) {
                d.size = this.is(']') ? null : this.parseExpr();
                this.expect(']');
                d.isArray = true;
            }
            if (this.accept('=')) {
                if (this.is('{')) {
                    this.p++;
                    d.list = [];
                    if (!this.is('}')) {
                        do { if (this.is('}')) break; d.list.push(this.parseAssign()); } while (this.accept(','));
                    }
                    this.expect('}');
                } else {
                    d.init = this.parseAssign();
                }
            }
            if (d.isArray && !d.size && !d.list && !(d.init && d.init.k === 'str')) {
                throw new CError(line, `The array ${name} needs a size, like ${name}[10].`, `数组 ${name} 需要写大小，比如 ${name}[10]。`);
            }
            if (d.isArray && type === 'char' && d.size && d.size.k === 'num' && d.init && d.init.k === 'str'
                && d.init.v.length === d.size.v) {     /* legal C, but the string has no end mark */
                const n = d.size.v;
                this.warnings.push(new CError(line, `"${d.init.v}" has ${n} letters and ${name}[${n}] has ${n} places, so there is no room for the '\\0' at the end. Make it ${name}[${n + 1}].`,
                    `"${d.init.v}" 有 ${n} 个字母，${name}[${n}] 只有 ${n} 个位置，放不下结尾的 '\\0'。请写成 ${name}[${n + 1}]。`, 'warning'));
            }
            decls.push(d);
            if (!this.accept(',')) break;
            name = this.name('variable');
        }
        return decls;
    }

    parseStatement() {
        const t = this.peek();
        const line = t.line;
        if (this.is('{')) return this.parseBlock();
        if (this.isTypeStart()) {
            const type = this.parseType();
            const name = this.name('variable');
            const decls = this.parseDeclarators(type, name, line);
            this.expect(';');
            return { k: 'decls', decls, line };
        }
        if (this.accept(';')) return { k: 'empty', line };
        if (this.accept('if')) {
            this.expect('(', 'after if');
            const cond = this.parseExpr();
            this.checkCondition(cond);
            this.expect(')', 'after the if condition');
            this.warnEmptyBody('if');
            const then = this.parseStatement();
            const other = this.accept('else') ? this.parseStatement() : null;
            return { k: 'if', cond, then, other, line };
        }
        if (this.accept('while')) {
            this.expect('(', 'after while');
            const cond = this.parseExpr();
            this.checkCondition(cond);
            this.expect(')', 'after the while condition');
            this.warnEmptyBody('while');
            return { k: 'while', cond, body: this.parseStatement(), line };
        }
        if (this.accept('do')) {
            const body = this.parseStatement();
            this.expect('while');
            this.expect('(');
            const cond = this.parseExpr();
            this.expect(')');
            this.expect(';');
            return { k: 'dowhile', cond, body, line };
        }
        if (this.accept('for')) {
            this.expect('(', 'after for');
            const start = this.p;
            let init = null;
            if (this.isTypeStart()) {
                const type = this.parseType();
                const name = this.name('variable');
                init = { k: 'decls', decls: this.parseDeclarators(type, name, line), line };
            } else if (!this.is(';')) {
                init = { k: 'expr', e: this.parseExpr(), line };
            }
            const sawComma = this.toks.slice(start, this.p + 1).some((k) => k.t === 'op' && k.v === ',');
            if (!this.is(';') && (sawComma || this.is(')'))) {
                throw new CError(line, 'The three parts of for (...) are separated by ; not ,', 'for 括号里的三部分要用分号 ; 隔开，不是逗号。');
            }
            this.expect(';');
            const cond = this.is(';') ? null : this.parseExpr();
            if (cond) this.checkCondition(cond);
            this.expect(';');
            const step = this.is(')') ? null : this.parseExpr();
            this.expect(')', 'after the for (...) parts');
            this.warnEmptyBody('for');
            return { k: 'for', init, cond, step, body: this.parseStatement(), line };
        }
        if (this.accept('return')) {
            const e = this.is(';') ? null : this.parseExpr();
            this.expect(';');
            return { k: 'return', e, line };
        }
        if (this.accept('switch')) {
            this.expect('(', 'after switch');
            const value = this.parseExpr();
            this.expect(')', 'after the switch value');
            this.expect('{', 'to start the switch body');
            const body = [];
            const cases = [];
            let def = -1;
            while (!this.is('}')) {
                if (this.peek().t === 'eof') throw new CError(line, 'This switch { is never closed with }.', '这个 switch 的 { 没有对应的 }。');
                if (this.accept('case')) {
                    const neg = this.accept('-');
                    const t = this.next();
                    if (t.t !== 'num' && t.t !== 'char') {
                        throw new CError(t.line, 'After case write a fixed value, like case 1: or case \'A\':', 'case 后面要写固定的值，比如 case 1: 或 case \'A\':');
                    }
                    this.expect(':', 'after the case value');
                    cases.push({ v: neg ? -t.v : t.v, at: body.length, line: t.line });
                } else if (this.accept('default')) {
                    this.expect(':', 'after default');
                    def = body.length;
                } else {
                    body.push(this.parseStatement());
                }
            }
            this.p++;
            return { k: 'switch', value, cases, def, body, line };
        }
        if (this.accept('break')) { this.expect(';'); return { k: 'break', line }; }
        if (this.accept('continue')) { this.expect(';'); return { k: 'continue', line }; }
        if (this.is('else')) {
            throw new CError(line, 'This else has no if before it. Check the { } around the if.', '这个 else 前面没有 if。检查一下 if 的大括号。');
        }
        const e = this.parseExpr();
        this.expect(';');
        return { k: 'expr', e, line };
    }

    warnEmptyBody(word) {
        if (this.is(';')) {
            this.warnings.push(new CError(this.peek().line, `There is a ; right after ${word} (...). That ; is the whole body, so the next line is not part of it.`,
                `${word} (...) 后面紧跟着分号，下一行就不属于它了。`, 'warning'));
        }
    }

    checkCondition(cond) {
        if (cond.k === 'assign' && cond.op === '=') {
            this.warnings.push(new CError(cond.line, '"=" in a condition puts a value into the variable. To compare, use "==".',
                '条件里的 "=" 是赋值。要比较是否相等，请用 "=="。', 'warning'));
        }
    }

    parseExpr() {
        let e = this.parseAssign();
        while (this.is(',')) {
            const line = this.next().line;
            e = { k: 'comma', a: e, b: this.parseAssign(), line };
        }
        return e;
    }

    parseAssign() {
        const left = this.parseTernary();
        const t = this.peek();
        if (t.t === 'op' && ['=', '+=', '-=', '*=', '/=', '%='].includes(t.v)) {
            this.p++;
            if (left.k !== 'id' && left.k !== 'index') {
                throw new CError(t.line, `The left side of "${t.v}" must be a variable.`, `"${t.v}" 左边必须是一个变量。`);
            }
            return { k: 'assign', op: t.v, target: left, value: this.parseAssign(), line: t.line };
        }
        return left;
    }

    parseTernary() {
        const cond = this.parseBinary(0);
        if (this.is('?')) {
            const line = this.next().line;
            const a = this.parseAssign();
            this.expect(':');
            const b = this.parseTernary();
            return { k: 'ternary', cond, a, b, line };
        }
        return cond;
    }

    parseBinary(level) {
        const LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='],
            ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
        if (level >= LEVELS.length) return this.parseUnary();
        let left = this.parseBinary(level + 1);
        for (;;) {
            const t = this.peek();
            if (t.t !== 'op' || !LEVELS[level].includes(t.v)) return left;
            this.p++;
            const right = this.parseBinary(level + 1);
            if (['==', '!=', '<', '>', '<=', '>='].includes(t.v) && (left.k === 'str' || right.k === 'str')) {
                const text = (left.k === 'str' ? left : right).v;
                const ESC = { '\0': '\\0', '\n': '\\n', '\t': '\\t', "'": "\\'", '\\': '\\\\' };
                const one = text.length === 1 ? `'${ESC[text] || text}'` : "'A'";
                const shown = `"${[...text].map((ch) => (ch === '"' ? '\\"' : ESC[ch] && ch !== "'" ? ESC[ch] : ch)).join('')}"`;
                throw new CError(t.line, `${shown} in double quotes is text (a string), not one character. To compare one character, use single quotes, like ${one}.`,
                    `双引号 ${shown} 是一串文字（字符串），不是一个字符。比较一个字符要用单引号，比如 ${one}。`,
                    'error', 'comparison between pointer and integer');
            }
            if (['<', '>', '<=', '>='].includes(t.v) && left.k === 'binary' && ['<', '>', '<=', '>='].includes(left.op)) {
                this.warnings.push(new CError(t.line, 'C does not understand 0 < x < 10 like maths does. Write 0 < x && x < 10.',
                    'C 不能像数学那样写 0 < x < 10，要写成 0 < x && x < 10。', 'warning'));
            }
            left = { k: 'binary', op: t.v, a: left, b: right, line: t.line };
        }
    }

    parseUnary() {
        const t = this.peek();
        if (t.t === 'op' && ['!', '-', '+', '~'].includes(t.v)) {
            this.p++;
            return { k: 'unary', op: t.v, a: this.parseUnary(), line: t.line };
        }
        if (t.t === 'op' && (t.v === '++' || t.v === '--')) {
            this.p++;
            const a = this.parseUnary();
            if (a.k !== 'id' && a.k !== 'index') {
                throw new CError(t.line, `${t.v} only works on a variable.`, `${t.v} 只能用在变量上。`);
            }
            return { k: 'incdec', op: t.v, prefix: true, a, line: t.line };
        }
        if (this.is('(') && this.peek(1).t === 'kw' && TYPE_WORDS.has(this.peek(1).v)) {
            this.p++;
            const type = this.parseType();
            this.expect(')');
            return { k: 'cast', type, a: this.parseUnary(), line: t.line };
        }
        if (this.accept('sizeof')) {
            this.expect('(');
            if (this.isTypeStart()) {
                const type = this.parseType();
                this.expect(')');
                return { k: 'num', v: type === 'char' ? 1 : type === 'double' ? 8 : 4, float: false, line: t.line };
            }
            const a = this.parseExpr();
            this.expect(')');
            return { k: 'sizeof', a, line: t.line };
        }
        return this.parsePostfix();
    }

    parsePostfix() {
        let e = this.parsePrimary();
        for (;;) {
            const t = this.peek();
            if (this.is('(')) {
                if (e.k !== 'id') throw new CError(t.line, 'Only a function name can be called with ( ).', '只有函数名后面才能加 ( )。');
                this.p++;
                const args = [];
                if (!this.is(')')) {
                    do { args.push(this.parseAssign()); } while (this.accept(','));
                }
                this.expect(')', `to close the call to ${e.name}(`);
                e = { k: 'call', name: e.name, args, line: t.line };
            } else if (this.is('[')) {
                this.p++;
                const index = this.parseExpr();
                this.expect(']');
                e = { k: 'index', arr: e, index, line: t.line };
            } else if (this.is('++') || this.is('--')) {
                this.p++;
                if (e.k !== 'id' && e.k !== 'index') throw new CError(t.line, `${t.v} only works on a variable.`, `${t.v} 只能用在变量上。`);
                e = { k: 'incdec', op: t.v, prefix: false, a: e, line: t.line };
            } else {
                return e;
            }
        }
    }

    parsePrimary() {
        const t = this.next();
        if (t.t === 'num') return { k: 'num', v: t.v, float: t.float, line: t.line };
        if (t.t === 'char') return { k: 'num', v: t.v, float: false, isChar: true, line: t.line };
        if (t.t === 'str') {
            let s = t.v;
            while (this.peek().t === 'str') s += this.next().v;
            return { k: 'str', v: s, line: t.line };
        }
        if (t.t === 'id') return { k: 'id', name: t.v, line: t.line };
        if (t.t === 'op' && t.v === '(') {
            const e = this.parseExpr();
            this.expect(')');
            return e;
        }
        if (t.t === 'eof') throw new CError(t.line, 'The code ends in the middle of a line.', '代码在一行的中间就结束了。');
        if (t.t === 'op' && (t.v === ';' || t.v === ')')) {
            throw new CError(t.line, `Something is missing before "${t.v}".`, `"${t.v}" 前面少了东西。`);
        }
        throw new CError(t.line, `"${t.v}" cannot be used here.`, `这里不能用 "${t.v}"。`);
    }
}

/* ------------------------------------------------------------------ running */

class ReturnSignal { constructor(value) { this.value = value; } }
class BreakSignal {}
class ContinueSignal {}

const STEP_LIMIT = 2000000;

function distance(a, b) {
    const d = [];
    for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (let j = 0; j <= b.length; j++) { d[0][j] = j; }
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
    }
    return d[a.length][b.length];
}

function toType(value, type) {
    if (type === 'double') return value;
    const whole = Number.isFinite(value) ? Math.trunc(value) : 0;
    if (type === 'char') return (whole << 24) >> 24;
    return whole | 0;
}

class Scope {
    constructor(parent) { this.parent = parent; this.vars = new Map(); }
    find(name) {
        for (let s = this; s; s = s.parent) {
            if (s.vars.has(name)) return s.vars.get(name);
        }
        return null;
    }
    names() {
        const out = [];
        for (let s = this; s; s = s.parent) out.push(...s.vars.keys());
        return out;
    }
}

class Machine {
    constructor(program) {
        this.functions = program.functions;
        this.globals = new Scope(null);
        this.output = '';
        this.steps = 0;
        for (const d of program.globals) this.declare(this.globals, d);
    }

    step(line) {
        if (++this.steps > STEP_LIMIT) {
            throw new CError(line, 'The code is still running after 2 million steps. Is there a loop that never ends?',
                '代码运行了两百万步还没结束。是不是有一个永远不会停的循环？');
        }
    }

    unknown(name, line, scope) {
        const options = [...scope.names(), ...this.functions.keys(), 'printf'];
        let best = null;
        let bestScore = 3;
        for (const n of options) {
            const score = distance(n.toLowerCase(), name.toLowerCase());
            if (score < bestScore) { best = n; bestScore = score; }
        }
        const hint = best ? ` Did you mean "${best}"?` : '';
        const hintZh = best ? `是不是想写 "${best}"？` : '';
        return new CError(line, `"${name}" is not declared.${hint}`, `"${name}" 没有声明。${hintZh}`, 'error', `'${name}' undeclared (first use in this function)`);
    }

    declare(scope, d) {
        if (scope.vars.has(d.name)) {
            throw new CError(d.line, `"${d.name}" is declared twice here.`, `"${d.name}" 在这里声明了两次。`);
        }
        if (d.type === 'void') throw new CError(d.line, 'A variable cannot be void.', '变量不能是 void 类型。');
        if (d.isArray) {
            let size = 0;
            if (d.size) size = this.eval(d.size, scope).v;
            else if (d.list) size = d.list.length;
            else if (d.init && d.init.k === 'str') size = d.init.v.length + 1;
            size = Math.trunc(size);
            if (!(size > 0) || size > 100000) {
                throw new CError(d.line, `The size of ${d.name} must be a positive number.`, `${d.name} 的大小必须是正数。`);
            }
            const data = new Array(size).fill(undefined);
            if (d.list) {
                if (d.list.length > size) throw new CError(d.line, `Too many values for ${d.name}[${size}].`, `${d.name}[${size}] 放不下这么多值。`);
                for (let i = 0; i < size; i++) data[i] = i < d.list.length ? toType(this.eval(d.list[i], scope).v, d.type) : 0;
            }
            if (d.init && d.init.k === 'str') {
                for (let i = 0; i < size; i++) data[i] = i < d.init.v.length ? d.init.v.charCodeAt(i) : 0;
            }
            scope.vars.set(d.name, { type: d.type, arr: { type: d.type, data, name: d.name } });
            return;
        }
        const cell = { type: d.type, v: undefined, name: d.name };
        if (d.list) throw new CError(d.line, `{ } is for arrays. ${d.name} is a single variable.`, `{ } 是给数组用的，${d.name} 只是一个变量。`);
        if (d.init) cell.v = this.convert(this.eval(d.init, scope), d.type, d.line);
        scope.vars.set(d.name, cell);
    }

    convert(val, type, line) {
        if (val.arr) throw new CError(line, `${val.arr.name} is a whole array. Use one element, like ${val.arr.name}[0].`, `${val.arr.name} 是整个数组，要写成 ${val.arr.name}[0] 这样。`);
        if (val.str !== undefined) throw new CError(line, 'Text in " " cannot be stored in a number variable.', '双引号里的文字不能存进数字变量。');
        return toType(val.v, type);
    }

    call(name, args, line, scope) {
        const fn = this.functions.get(name);
        if (!fn) throw this.unknown(name, line, scope || this.globals);
        if (!fn.body) throw new CError(line, `${name}() is declared but its body { } is not written.`, `${name}() 只有声明，没有写函数体 { }。`);
        if (args.length !== fn.params.length) {
            throw new CError(line, `${name}() needs ${fn.params.length} value(s) but got ${args.length}.`,
                `${name}() 需要 ${fn.params.length} 个参数，但给了 ${args.length} 个。`);
        }
        const local = new Scope(this.globals);
        fn.params.forEach((p, i) => {
            const a = args[i];
            if (p.isArray) {
                if (a.str !== undefined && p.type === 'char') {      /* "hi" passed to char s[]: a read-only array with its '\0' */
                    const data = [...a.str].map((ch) => ch.charCodeAt(0));
                    data.push(0);
                    local.vars.set(p.name, { type: p.type, arr: { type: 'char', data, name: p.name, readOnly: true } });
                    return;
                }
                if (!a.arr) throw new CError(line, `${name}() expects an array for "${p.name}".`, `${name}() 的参数 "${p.name}" 应该是数组。`);
                local.vars.set(p.name, { type: p.type, arr: a.arr });
            } else {
                local.vars.set(p.name, { type: p.type, v: this.convert(a, p.type, line), name: p.name });
            }
        });
        try {
            this.exec(fn.body, local, true);
        } catch (signal) {
            if (signal instanceof ReturnSignal) {
                if (fn.type === 'void') return { v: 0, type: 'int', isVoid: true };
                if (!signal.value) {
                    throw new CError(fn.line, `${name}() must return a value: write return and a value.`, `${name}() 需要返回一个值：return 后面要写值。`);
                }
                return { v: this.convert(signal.value, fn.type, line), type: fn.type };
            }
            throw signal;
        }
        if (fn.type !== 'void' && name !== 'main') {
            throw new CError(fn.endLine, `${name}() reached its end without a return. Add a return line.`,
                `${name}() 运行到了最后，但没有 return。请加上 return。`);
        }
        return { v: 0, type: 'int', isVoid: true };
    }

    exec(node, scope, sameScope) {
        this.step(node.line);
        switch (node.k) {
        case 'block': {
            const inner = sameScope ? scope : new Scope(scope);
            for (const s of node.body) this.exec(s, inner, false);
            return;
        }
        case 'decls':
            for (const d of node.decls) this.declare(scope, d);
            return;
        case 'empty':
            return;
        case 'expr':
            this.eval(node.e, scope);
            return;
        case 'if':
            if (this.truth(node.cond, scope)) this.exec(node.then, scope, false);
            else if (node.other) this.exec(node.other, scope, false);
            return;
        case 'while':
            while (this.truth(node.cond, scope)) {
                if (this.loopBody(node.body, scope)) break;
            }
            return;
        case 'dowhile':
            do {
                if (this.loopBody(node.body, scope)) break;
            } while (this.truth(node.cond, scope));
            return;
        case 'for': {
            const inner = new Scope(scope);
            if (node.init) this.exec(node.init, inner, true);
            while (!node.cond || this.truth(node.cond, inner)) {
                if (this.loopBody(node.body, inner)) break;
                if (node.step) this.eval(node.step, inner);
                this.step(node.line);
            }
            return;
        }
        case 'switch': {
            const v = this.eval(node.value, scope).v;
            const hit = node.cases.find((c) => c.v === v);
            const start = hit ? hit.at : node.def;
            if (start < 0) return;
            const inner = new Scope(scope);
            try {
                for (let i = start; i < node.body.length; i++) this.exec(node.body[i], inner, false);
            } catch (signal) {
                if (!(signal instanceof BreakSignal)) throw signal;
            }
            return;
        }
        case 'return':
            throw new ReturnSignal(node.e ? this.eval(node.e, scope) : null);
        case 'break':
            throw new BreakSignal();
        case 'continue':
            throw new ContinueSignal();
        default:
            throw new CError(node.line, 'This line could not be understood.', '这一行看不懂。');
        }
    }

    loopBody(body, scope) {
        try {
            this.exec(body, scope, false);
        } catch (signal) {
            if (signal instanceof BreakSignal) return true;
            if (signal instanceof ContinueSignal) return false;
            throw signal;
        }
        return false;
    }

    truth(e, scope) {
        const v = this.eval(e, scope);
        if (v.arr || v.str !== undefined) throw new CError(e.line, 'This condition is not a number.', '这个条件不是一个数。');
        return v.v !== 0;
    }

    ref(e, scope) {
        if (e.k === 'id') {
            const cell = scope.find(e.name);
            if (!cell) throw this.unknown(e.name, e.line, scope);
            if (cell.arr) throw new CError(e.line, `${e.name} is an array. Change one element, like ${e.name}[0] = ...`, `${e.name} 是数组，要改其中一个元素，比如 ${e.name}[0] = ...`);
            return {
                type: cell.type,
                get: () => {
                    if (cell.v === undefined) {
                        throw new CError(e.line, `"${e.name}" is used before it has a value. Give it one first, e.g. ${cell.type} ${e.name} = 0;`,
                            `"${e.name}" 还没有值就被使用了。先给它一个值，比如 ${cell.type} ${e.name} = 0;`);
                    }
                    return cell.v;
                },
                set: (v) => { cell.v = toType(v, cell.type); return cell.v; },
            };
        }
        if (e.k === 'index') {
            const base = this.eval(e.arr, scope);
            if (!base.arr) {
                const nm = e.arr.k === 'id' ? e.arr.name : 'this';
                throw new CError(e.line, `${nm} is not an array, so [ ] cannot be used on it.`, `${nm} 不是数组，不能用 [ ]。`);
            }
            const i = this.eval(e.index, scope).v;
            const arr = base.arr;
            if (!Number.isInteger(i) || i < 0 || i >= arr.data.length) {
                throw new CError(e.line, `${arr.name}[${i}] is outside the array. ${arr.name} has ${arr.data.length} elements: ${arr.name}[0] to ${arr.name}[${arr.data.length - 1}].`,
                    `${arr.name}[${i}] 超出了数组范围。${arr.name} 只有 ${arr.data.length} 个元素：${arr.name}[0] 到 ${arr.name}[${arr.data.length - 1}]。`);
            }
            return {
                type: arr.type,
                get: () => {
                    if (arr.data[i] === undefined) {
                        throw new CError(e.line, `${arr.name}[${i}] is used before it has a value.`, `${arr.name}[${i}] 还没有值就被使用了。`);
                    }
                    return arr.data[i];
                },
                set: (v) => {
                    if (arr.readOnly) {
                        throw new CError(e.line, `${arr.name} is text written in " " (a string literal), and that text cannot be changed. Copy it into your own char array first, like char t[20] = "...";`,
                            `${arr.name} 是双引号里的文字（字符串常量），不能修改。请先把它复制到你自己的 char 数组里，比如 char t[20] = "...";`,
                            'error', 'Segmentation fault (writing to a string literal)');
                    }
                    arr.data[i] = toType(v, arr.type);
                    return arr.data[i];
                },
            };
        }
        throw new CError(e.line, 'This must be a variable.', '这里必须是变量。');
    }

    eval(e, scope) {
        switch (e.k) {
        case 'num':
            return { v: e.v, type: e.float ? 'double' : 'int' };
        case 'str':
            return { str: e.v, type: 'str', v: 0 };
        case 'id': {
            const cell = scope.find(e.name);
            if (!cell) {
                if (e.name === 'true') return { v: 1, type: 'int' };
                if (e.name === 'false') return { v: 0, type: 'int' };
                if (this.functions.has(e.name)) {
                    throw new CError(e.line, `${e.name} is a function. Call it with ( ), like ${e.name}(...).`, `${e.name} 是函数，调用时要加 ( )。`);
                }
                throw this.unknown(e.name, e.line, scope);
            }
            if (cell.arr) return { arr: cell.arr, type: 'array', v: 0 };
            return { v: this.ref(e, scope).get(), type: cell.type === 'char' ? 'int' : cell.type };
        }
        case 'index': {
            const r = this.ref(e, scope);
            return { v: r.get(), type: r.type === 'char' ? 'int' : r.type };
        }
        case 'assign': {
            const r = this.ref(e.target, scope);
            const val = this.eval(e.value, scope);
            if (val.isVoid) throw new CError(e.line, 'That function returns nothing (void), so its result cannot be stored.', '这个函数是 void，没有返回值，不能赋给变量。');
            const right = this.convert(val, 'double', e.line);
            if (e.op === '=') return { v: r.set(right), type: r.type };
            const op = e.op[0];
            const result = this.arith(op, { v: r.get(), type: r.type }, { v: right, type: val.type }, e.line);
            return { v: r.set(result.v), type: r.type };
        }
        case 'incdec': {
            const r = this.ref(e.a, scope);
            const old = r.get();
            const now = r.set(old + (e.op === '++' ? 1 : -1));
            return { v: e.prefix ? now : old, type: r.type };
        }
        case 'unary': {
            const a = this.num(e.a, scope);
            if (e.op === '!') return { v: a.v === 0 ? 1 : 0, type: 'int' };
            if (e.op === '-') return { v: a.type === 'double' ? -a.v : (-a.v) | 0, type: a.type };
            if (e.op === '~') return { v: ~a.v, type: 'int' };
            return a;
        }
        case 'cast': {
            const a = this.num(e.a, scope);
            return { v: toType(a.v, e.type), type: e.type === 'char' ? 'int' : e.type };
        }
        case 'sizeof': {
            const a = this.eval(e.a, scope);
            if (a.arr) return { v: a.arr.data.length * (a.arr.type === 'char' ? 1 : a.arr.type === 'double' ? 8 : 4), type: 'int' };
            return { v: a.type === 'double' ? 8 : 4, type: 'int' };
        }
        case 'ternary':
            return this.truth(e.cond, scope) ? this.eval(e.a, scope) : this.eval(e.b, scope);
        case 'comma':
            this.eval(e.a, scope);
            return this.eval(e.b, scope);
        case 'binary': {
            if (e.op === '&&') return { v: this.truth(e.a, scope) && this.truth(e.b, scope) ? 1 : 0, type: 'int' };
            if (e.op === '||') return { v: this.truth(e.a, scope) || this.truth(e.b, scope) ? 1 : 0, type: 'int' };
            return this.arith(e.op, this.num(e.a, scope), this.num(e.b, scope), e.line);
        }
        case 'call':
            return this.callExpr(e, scope);
        default:
            throw new CError(e.line, 'This could not be understood.', '看不懂这一部分。');
        }
    }

    num(e, scope) {
        const v = this.eval(e, scope);
        if (v.isVoid) throw new CError(e.line, 'That function returns nothing (void), so it has no value here.', '这个函数是 void，没有值。');
        if (v.arr) throw new CError(e.line, `${v.arr.name} is a whole array. Use one element, like ${v.arr.name}[0].`, `${v.arr.name} 是整个数组，要写成 ${v.arr.name}[0] 这样。`);
        if (v.str !== undefined) throw new CError(e.line, 'Text in " " cannot be used in a calculation.', '双引号里的文字不能参与计算。');
        return v;
    }

    arith(op, a, b, line) {
        const isFloat = a.type === 'double' || b.type === 'double';
        const x = a.v;
        const y = b.v;
        switch (op) {
        case '+': return isFloat ? { v: x + y, type: 'double' } : { v: (x + y) | 0, type: 'int' };
        case '-': return isFloat ? { v: x - y, type: 'double' } : { v: (x - y) | 0, type: 'int' };
        case '*': return isFloat ? { v: x * y, type: 'double' } : { v: Math.imul(x, y), type: 'int' };
        case '/':
            if (isFloat) return { v: x / y, type: 'double' };
            if (y === 0) throw new CError(line, 'Division by zero. A whole number cannot be divided by 0.', '除数是 0。整数不能除以 0。');
            return { v: Math.trunc(x / y) | 0, type: 'int' };
        case '%':
            if (isFloat) throw new CError(line, '% only works with whole numbers (int), not double.', '% 只能用于整数，不能用于 double。');
            if (y === 0) throw new CError(line, '% by zero. The number after % cannot be 0.', '% 后面的数不能是 0。');
            return { v: (x % y) | 0, type: 'int' };
        case '<': return { v: x < y ? 1 : 0, type: 'int' };
        case '>': return { v: x > y ? 1 : 0, type: 'int' };
        case '<=': return { v: x <= y ? 1 : 0, type: 'int' };
        case '>=': return { v: x >= y ? 1 : 0, type: 'int' };
        case '==': return { v: x === y ? 1 : 0, type: 'int' };
        case '!=': return { v: x !== y ? 1 : 0, type: 'int' };
        case '&': return { v: x & y, type: 'int' };
        case '|': return { v: x | y, type: 'int' };
        case '^': return { v: x ^ y, type: 'int' };
        case '<<': return { v: x << y, type: 'int' };
        case '>>': return { v: x >> y, type: 'int' };
        default: throw new CError(line, `Unknown operator ${op}.`, `不认识的运算符 ${op}。`);
        }
    }

    callExpr(e, scope) {
        if (e.name === 'printf') return this.printf(e, scope);
        if (e.name === 'putchar') {
            const c = this.num(e.args[0], scope).v;
            this.output += String.fromCharCode(c & 255);
            return { v: c, type: 'int' };
        }
        if (e.name === 'abs' && !this.functions.has('abs')) {
            return { v: Math.abs(this.num(e.args[0], scope).v) | 0, type: 'int' };
        }
        if (e.name === 'scanf') {
            throw new CError(e.line, 'scanf is not needed here: the game gives your function its values.', '这里不需要 scanf，游戏会把数值传给你的函数。');
        }
        const args = e.args.map((a) => this.eval(a, scope));
        return this.call(e.name, args, e.line, scope);
    }

    printf(e, scope) {
        if (!e.args.length) throw new CError(e.line, 'printf needs text in " ".', 'printf 需要一段双引号文字。');
        const fmt = this.eval(e.args[0], scope);
        if (fmt.str === undefined) throw new CError(e.line, 'The first thing in printf must be text in " ".', 'printf 的第一个参数必须是双引号文字。');
        let out = '';
        let n = 1;
        const f = fmt.str;
        for (let i = 0; i < f.length; i++) {
            if (f[i] !== '%') { out += f[i]; continue; }
            const m = /^%([-0+ ]*)(\d*)(?:\.(\d+))?(l?)([dicfsx%])/.exec(f.slice(i));
            if (!m) throw new CError(e.line, `"${f.slice(i, i + 2)}" is not a printf code. Use %d, %c, %f or %s.`, `"${f.slice(i, i + 2)}" 不是 printf 的格式。可以用 %d、%c、%f、%s。`);
            i += m[0].length - 1;
            if (m[5] === '%') { out += '%'; continue; }
            if (n >= e.args.length) {
                throw new CError(e.line, `printf has ${m[0]} but no value for it after the text.`, `printf 里有 ${m[0]}，但后面没有对应的值。`);
            }
            const arg = this.eval(e.args[n++], scope);
            let s;
            if (m[5] === 's') {
                if (arg.str !== undefined) s = arg.str;
                else if (arg.arr) {
                    const a = arg.arr;
                    let end = 0;        /* stops at 0, or (as before) at a place never given a value */
                    while (end < a.data.length && a.data[end] !== 0 && a.data[end] !== undefined) end++;
                    if (end === a.data.length) {      /* real C would print junk after the word: say why instead */
                        const n = a.data.length;
                        throw new CError(e.line, `${a.name} has no '\\0' at the end, so %s does not know where to stop (real C would print junk after the word). Make the array one bigger, ${a.name}[${n + 1}], so there is room for the '\\0'.`,
                            `${a.name} 的结尾没有 '\\0'，所以 %s 不知道在哪里停下（真正的 C 会在后面打印出乱码）。把数组加大一格，写成 ${a.name}[${n + 1}]，留出放 '\\0' 的位置。`,
                            'error', 'printf %s reads past the end of the array');
                    }
                    s = '';
                    for (let k = 0; k < end; k++) s += String.fromCharCode(a.data[k] & 255);
                }
                else throw new CError(e.line, '%s needs text, but this value is a number.', '%s 需要文字，但这个值是数字。');
            } else {
                const v = this.convert(arg, 'double', e.line);
                if (m[5] === 'f') {
                    if (arg.type !== 'double') {
                        throw new CError(e.line, '%f is for double, but this value is an int. Use %d.', '%f 用于 double，这个值是 int，请用 %d。');
                    }
                    s = v.toFixed(m[3] !== undefined ? Number(m[3]) : 6);
                } else if (m[5] === 'c') {
                    s = String.fromCharCode(toType(v, 'char') & 255);
                } else {
                    if (arg.type === 'double') {
                        throw new CError(e.line, '%d is for int, but this value is a double. Use %f.', '%d 用于 int，这个值是 double，请用 %f。');
                    }
                    s = m[5] === 'x' ? (v >>> 0).toString(16) : String(v);
                }
            }
            const width = Number(m[2] || 0);
            if (s.length < width) s = m[1].includes('-') ? s.padEnd(width) : s.padStart(width, m[1].includes('0') ? '0' : ' ');
            out += s;
        }
        this.output += out;
        return { v: out.length, type: 'int' };
    }
}

/* ------------------------------------------------------------------ public */

function compile(source) {
    const parser = new Parser(tokenize(source));
    const program = parser.parseProgram();
    return {
        program,
        warnings: parser.warnings,
        has(name) { return program.functions.has(name) && !!program.functions.get(name).body; },
        signature(name) { return program.functions.get(name); },
        /* call a function with plain numbers (or arrays of numbers) */
        run(name, args) {
            const m = new Machine(program);
            const fn = program.functions.get(name);
            const values = args.map((a, i) => (Array.isArray(a)
                ? { arr: { type: 'int', data: a.slice(), name: fn?.params?.[i]?.name || `arg${i}` }, type: 'array' }   /* errors name it as the student wrote it */
                : { v: a, type: Number.isInteger(a) ? 'int' : 'double' }));
            const result = m.call(name, values, program.functions.has(name) ? program.functions.get(name).line : 1, null);
            /* args after the call: arrays show what the function wrote into them (copies, the caller's arrays are untouched) */
            const after = args.map((a, i) => (Array.isArray(a) ? values[i].arr.data.slice() : a));
            return { value: result.v, output: m.output, steps: m.steps, args: after };
        },
    };
}

/* "HI" -> [72, 73, 0]. With a size the array has exactly that many places: padded with 0,
   or cut short (cstr("HELLO", 5) has no '\0', like char w[5] = "HELLO"). */
function cstr(text, size) {
    const codes = [...String(text)].map((ch) => ch.charCodeAt(0) & 255);
    codes.push(0);
    if (size === undefined) return codes;
    const out = codes.slice(0, size);
    while (out.length < size) out.push(0);
    return out;
}

/* [72, 73, 0, 88] -> "HI": the text up to the first 0 (all of it if there is no 0), like %s */
function jsstr(codes) {
    let s = '';
    for (const c of codes) {
        if (c === 0) break;
        s += String.fromCharCode(c & 255);
    }
    return s;
}

export { compile, CError, cstr, jsstr };

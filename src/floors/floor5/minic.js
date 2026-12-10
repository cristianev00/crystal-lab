/* minic.js  -  a small C interpreter for the classroom.
   It runs the part of C the course uses (int, char, double, if, loops, arrays, functions,
   printf) and explains mistakes in plain English and Chinese.

   FLOOR 5 COPY. This file started as an exact copy of src/minic.js (which Floors 1-4 bundle, unchanged) and adds,
   on top of it, structs (struct / typedef struct, members, initialisers, arrays of structs, copies by value),
   typedef enum as named int constants, and a small pointer model: pointers to a struct variable or to one element
   of an array of structs only (&s, &list[i], T *p, const T *p, p->member, NULL). Everything else about pointers
   is refused with a message that says it comes in Class 5. A Vite plugin (vite.config.js) makes the Floor 5 build
   import this file wherever the game imports src/minic.js. */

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
    'struct', 'typedef', 'sizeof', 'switch', 'case', 'default', 'enum', 'static']);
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

/* ------------------------------------------------------------------ structs and pointers (Floor 5) */

/* The pointer room is Class 5: everything about pointers that is not "a pointer to a struct" says so. */
function class5(line, en, zh, gcc) {
    return new CError(line, `${en} That comes in Class 5 (the pointers class). In this room a pointer only points to a struct, like Student *p = &s; or p = &list[i];`,
        `${zh}这要到第 5 课（指针课）才学。这个房间里指针只能指向结构体，比如 Student *p = &s; 或 p = &list[i];`, 'error', gcc || '');
}

/* "a Student", "an Entry" */
const art = (word) => (/^[AEIOUaeiou]/.test(String(word)) ? 'an' : 'a');

const isStructType = (type) => typeof type === 'string' && type.startsWith('struct:');

/* how an expression looks in a message: list[i].name, p->score, find(...) */
function show(e) {
    if (!e) return 'this';
    switch (e.k) {
    case 'id': return e.name;
    case 'num': return e.isChar ? `'${String.fromCharCode(e.v)}'` : String(e.v);
    case 'str': return `"${e.v}"`;
    case 'index': return `${show(e.arr)}[${show(e.index)}]`;
    case 'member': return `${show(e.obj)}${e.arrow ? '->' : '.'}${e.name}`;
    case 'addr': return `&${show(e.a)}`;
    case 'call': return `${e.name}(...)`;
    case 'binary': return `${show(e.a)} ${e.op} ${show(e.b)}`;
    case 'unary': return `${e.op}${show(e.a)}`;
    case 'incdec': return e.prefix ? `${e.op}${show(e.a)}` : `${show(e.a)}${e.op}`;
    default: return 'this';
    }
}

/* the value of a member's size, [20] or [N + 1]: it must be known before the program runs */
function constValue(e) {
    if (e.k === 'num' && !e.float) return e.v;
    if (e.k === 'unary' && e.op === '-') { const v = constValue(e.a); return v === null ? null : -v; }
    if (e.k === 'binary' && ['+', '-', '*', '/'].includes(e.op)) {
        const a = constValue(e.a);
        const b = constValue(e.b);
        if (a === null || b === null || (e.op === '/' && b === 0)) return null;
        return e.op === '+' ? a + b : e.op === '-' ? a - b : e.op === '*' ? a * b : Math.trunc(a / b);
    }
    return null;
}

const SCALAR_SIZE = { char: 1, int: 4, double: 8 };

function structSize(def) {
    let size = 0;
    let align = 1;
    for (const m of def.members) {
        const one = SCALAR_SIZE[m.type] || 4;
        size = Math.ceil(size / one) * one + one * (m.isArray ? m.size : 1);
        align = Math.max(align, one);
    }
    return Math.ceil(size / align) * align;
}

/* ------------------------------------------------------------------ parser */

class Parser {
    constructor(toks) {
        this.toks = toks;
        this.p = 0;
        this.warnings = [];
        /* Floor 5: what the program has declared so far, in order, as C reads it */
        this.structs = new Map();                     /* key ('Student' or '$1' for an unnamed one) -> definition */
        this.typedefs = new Map([['size_t', { type: 'int' }]]);
        this.enumConsts = new Map();
        this.typeConst = false;                       /* the last parseType() saw const */
        this.definedBody = null;                      /* the last parseType() read a { ... } body (struct or enum) */
        this.anon = 0;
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
        return this.isTypeAt(0);
    }

    isTypeAt(k) {
        const t = this.peek(k);
        if (t.t === 'kw' && (TYPE_WORDS.has(t.v) || t.v === 'struct' || t.v === 'enum' || t.v === 'static')) return true;
        return t.t === 'id' && this.typedefs.has(t.v);
    }

    displayOf(type) {
        if (!isStructType(type)) return type;
        const def = this.structs.get(type.slice(7));
        return def ? def.display : type.slice(7);
    }

    /* "Student x;" where Student is only a struct tag (no typedef) */
    checkMissingStruct() {
        const t = this.peek();
        if (t.t !== 'id' || this.typedefs.has(t.v) || !this.structs.has(t.v)) return;
        const n = this.peek(1);
        if (n.t !== 'id' && !this.is('*', 1)) return;
        const x = n.t === 'id' ? n.v : 'x';
        throw new CError(t.line, `${t.v} is a struct name, so it needs the word struct in front: write struct ${t.v} ${x}; or add a typedef first: typedef struct ${t.v} ${t.v};`,
            `${t.v} 是结构体的名字，前面要加 struct：写成 struct ${t.v} ${x}; 或者先加一个 typedef：typedef struct ${t.v} ${t.v};`,
            'error', `unknown type name '${t.v}'`);
    }

    /* "Studnet x;": two names in a row, and the first one looks like a type the program declared */
    checkTypeTypo() {
        const t = this.peek();
        const n = this.peek(1);
        const after = this.peek(2);
        if (t.t !== 'id' || n.t !== 'id' || !(after.t === 'op' && [';', '=', ',', '['].includes(after.v))) return;
        if (this.typedefs.has(t.v) || this.structs.has(t.v)) return;
        let best = null;
        let bestScore = 3;
        for (const name of [...this.typedefs.keys(), ...[...this.structs.values()].filter((d) => d.tag).map((d) => d.tag)]) {
            const score = distance(name.toLowerCase(), t.v.toLowerCase());
            if (score < bestScore) { best = name; bestScore = score; }
        }
        if (!best) return;
        throw new CError(t.line, `"${t.v}" is not a type. Did you mean "${best}"?`, `"${t.v}" 不是一个类型。是不是想写 "${best}"？`,
            'error', `unknown type name '${t.v}'`);
    }

    /* after the type: * makes a pointer. Only struct pointers (and const char * for text in " ") are in this room. */
    pointerStars(type, line) {
        let n = 0;
        while (this.accept('*')) n++;
        if (!n) return false;
        const shown = this.displayOf(type);
        if (n > 1) {
            throw class5(line, `${shown} ${'*'.repeat(n)} is a pointer to a pointer.`, `${shown} ${'*'.repeat(n)} 是指向指针的指针。`);
        }
        if (isStructType(type)) return true;
        if (type === 'char') return 'text';
        throw class5(line, `${shown} * is a pointer to ${type === 'void' ? 'anything (void)' : `an ${shown}`}.`, `${shown} * 是指向 ${shown} 的指针。`);
    }

    /* struct Name, struct Name { ... }, struct { ... } */
    structRef(line) {
        let tag = null;
        if (this.peek().t === 'id') tag = this.next().v;
        if (!tag && !this.is('{')) {
            throw new CError(this.peek().line, 'After struct write the name of the struct, like struct Student.', 'struct 后面要写结构体的名字，比如 struct Student。');
        }
        if (tag && !this.is('{') && !this.structs.has(tag) && this.typedefs.has(tag) && isStructType(this.typedefs.get(tag).type)) {
            throw new CError(line, `${tag} was made with typedef, so it is used without the word struct: write ${tag} x;, not struct ${tag} x;.`,
                `${tag} 是用 typedef 定义的，使用时不要加 struct：写 ${tag} x;，不是 struct ${tag} x;。`, 'error', `storage size isn't known`);
        }
        const key = tag || `$${++this.anon}`;
        if (!this.structs.has(key)) {
            this.structs.set(key, { key, tag, display: tag ? `struct ${tag}` : 'struct', members: [], defined: false, line });
        }
        const def = this.structs.get(key);
        if (this.is('{')) this.parseStructBody(def);
        return `struct:${key}`;
    }

    parseStructBody(def) {
        const open = this.peek().line;
        if (def.defined) {
            throw new CError(open, `${def.display} is declared twice.`, `${def.display} 声明了两次。`, 'error', `redefinition of '${def.display}'`);
        }
        this.p++;
        const members = [];
        while (!this.is('}')) {
            const t = this.peek();
            if (t.t === 'eof') {
                throw new CError(open, `This ${def.display} { is never closed with }.`, `这个 ${def.display} 的 { 没有对应的 }。`, 'error', 'expected declaration or statement at end of input');
            }
            if (!this.isTypeStart()) {
                throw new CError(t.line, 'Inside a struct, each line is a member with its type, like int id; or char name[20];',
                    '结构体里面每一行是一个带类型的成员，比如 int id; 或 char name[20];');
            }
            const mline = t.line;
            const mtype = this.parseType();
            if (this.definedBody || isStructType(mtype)) {
                throw new CError(mline, 'A struct inside a struct is not used in this room. Put its members directly into this struct.',
                    '这个房间里不在结构体里面再放结构体。请把成员直接写在这个结构体里。');
            }
            if (mtype === 'void') throw new CError(mline, 'A member cannot be void.', '成员不能是 void 类型。');
            for (;;) {
                if (this.is('*')) {
                    throw class5(mline, 'A pointer inside a struct (a member with *) is used for linked lists.', '结构体里的指针成员（带 * 的成员）是链表用的。');
                }
                const mname = this.name('member');
                if (members.some((m) => m.name === mname)) {
                    throw new CError(mline, `The member ${mname} is written twice in ${def.display}.`, `成员 ${mname} 在 ${def.display} 里写了两次。`, 'error', `duplicate member '${mname}'`);
                }
                const m = { name: mname, type: mtype, isArray: false, size: 1, line: mline };
                if (this.accept('[')) {
                    if (this.is(']')) {
                        throw new CError(mline, `The array member ${mname} needs a size, like ${mname}[20].`, `数组成员 ${mname} 需要写大小，比如 ${mname}[20]。`);
                    }
                    const size = constValue(this.parseExpr());
                    this.expect(']');
                    if (size === null || size <= 0) {
                        throw new CError(mline, `The size of ${mname} must be a positive number, like ${mname}[20].`, `${mname} 的大小必须是正数，比如 ${mname}[20]。`);
                    }
                    m.isArray = true;
                    m.size = size;
                }
                if (this.is('=')) {
                    throw new CError(mline, `A member cannot get a value inside the struct declaration. Give the values when you make a variable, like ${def.display} s = { ... };`,
                        `结构体声明里的成员不能赋值。请在创建变量时给值，比如 ${def.display} s = { ... };`);
                }
                members.push(m);
                if (!this.accept(',')) break;
            }
            this.expect(';');
        }
        const close = this.next();
        if (!members.length) {
            throw new CError(close.line, `${def.display} has no members. Write at least one, like int id;`, `${def.display} 没有成员。至少写一个，比如 int id;`);
        }
        def.members = members;
        def.defined = true;
        def.closeLine = close.line;
        this.definedBody = def;
    }

    /* enum Name, enum { A, B = 5, C }: the names become int constants */
    enumRef() {
        if (this.peek().t === 'id') this.p++;
        if (!this.is('{')) return;
        const open = this.next().line;
        let value = 0;
        while (!this.is('}')) {
            const t = this.peek();
            if (t.t === 'eof') throw new CError(open, 'This enum { is never closed with }.', '这个 enum 的 { 没有对应的 }。');
            const name = this.name('constant');
            if (this.accept('=')) {
                const v = constValue(this.parseTernary());
                if (v === null) throw new CError(t.line, `After ${name} = write a whole number.`, `${name} = 后面要写一个整数。`);
                value = v;
            }
            this.enumConsts.set(name, value++);
            if (!this.accept(',')) break;
        }
        const close = this.peek();
        this.expect('}', 'to close the enum');
        this.definedBody = { display: 'enum', closeLine: close.line };
    }

    /* after struct Name { ... }: a ; ends it, or variable names follow (struct P { int x; } a, b;) */
    endsDefinition() {
        const def = this.definedBody;
        if (!def) return false;
        if (this.accept(';')) return true;
        const t = this.peek();
        const n = this.peek(1);
        if (this.is('*') || (t.t === 'id' && n.t === 'op' && [';', ',', '=', '[', '('].includes(n.v))) return false;
        const what = def.display === 'enum' ? 'enum' : def.display;
        throw new CError(def.closeLine, `The ${what} declaration needs a ; after its closing }. Write }; on this line.`,
            `${what} 的声明在右大括号 } 后面要有分号。请在这一行写成 };`, 'error', `expected ';' after ${what === 'enum' ? 'enum' : 'struct'} definition`);
    }

    /* typedef struct { ... } Name;   typedef struct Name Name;   typedef enum { ... } Name;   typedef int Score; */
    parseTypedef(line) {
        const type = this.parseType();
        const body = this.definedBody;
        if (this.is('*')) {
            throw class5(line, 'A typedef for a pointer type hides the *.', '给指针类型起 typedef 名字会把 * 藏起来。');
        }
        const t = this.peek();
        if (t.t !== 'id') {
            if (t.t === 'kw' && this.typedefs.has(t.v) === false && TYPE_WORDS.has(t.v) === false && t.v !== 'struct') this.name('type');
            const at = body ? body.closeLine : t.line;
            throw new CError(at, 'After the } of a typedef write the new type name and a ;, like } Student;',
                'typedef 的 } 后面要写新类型的名字和分号，比如 } Student;');
        }
        this.p++;
        const name = t.v;
        const old = this.typedefs.get(name);
        if (old && old.type !== type) {
            throw new CError(t.line, `The type name ${name} is declared twice with typedef.`, `类型名 ${name} 用 typedef 声明了两次。`, 'error', `conflicting types for '${name}'`);
        }
        this.typedefs.set(name, { type });
        if (isStructType(type)) {
            const def = this.structs.get(type.slice(7));
            if (def && !def.typedefName) { def.typedefName = name; def.display = name; }
        }
        if (!this.accept(';')) {
            throw new CError(t.line, `The typedef needs a ; after the name ${name}. Write ${body ? '} ' : ''}${name};`,
                `typedef 在名字 ${name} 后面要有分号。写成 ${body ? '} ' : ''}${name};`, 'error', `expected ';' after '${name}'`);
        }
    }

    parseType() {
        let base = null;
        let sawLong = false;
        this.typeConst = false;
        this.definedBody = null;
        for (;;) {
            const t = this.peek();
            if (t.t === 'kw' && t.v === 'static') { this.p++; continue; }
            if (t.t === 'kw' && t.v === 'const') { this.p++; this.typeConst = true; continue; }
            if (this.definedBody) break;           /* struct S { ... } ends the type: what follows is checked by endsDefinition() */
            if (!base && !sawLong && t.t === 'kw' && t.v === 'struct') { this.p++; base = this.structRef(t.line); continue; }
            if (!base && !sawLong && t.t === 'kw' && t.v === 'enum') { this.p++; this.enumRef(); base = 'int'; continue; }
            if (!base && !sawLong && t.t === 'id' && this.typedefs.has(t.v)) { this.p++; base = this.typedefs.get(t.v).type; continue; }
            if (!base && !sawLong) this.checkMissingStruct();
            if (!(t.t === 'kw' && TYPE_WORDS.has(t.v))) break;
            const w = this.next().v;
            if (w === 'unsigned' || w === 'signed' || w === 'short') continue;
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
            if (this.accept('typedef')) { this.parseTypedef(line); continue; }
            this.checkMissingStruct();
            this.checkTypeTypo();
            const type = this.parseType();
            if (this.endsDefinition()) continue;
            const isConst = this.typeConst;
            const ptr = this.pointerStars(type, line);
            const name = this.name('function');
            if (this.is('(')) {
                const fn = this.parseFunction(type, name, line);
                fn.ptr = ptr;
                fn.isConst = isConst;
                if (functions.has(name) && functions.get(name).body && fn.body) {
                    throw new CError(line, `The function ${name}() is written twice.`, `函数 ${name}() 写了两次。`);
                }
                if (fn.body || !functions.has(name)) functions.set(name, fn);
            } else {
                globals.push(...this.parseDeclarators(type, name, line, ptr, isConst));
                this.expect(';');
            }
        }
        return { functions, globals, structs: this.structs };
    }

    parseFunction(type, name, line) {
        this.expect('(');
        const params = [];
        if (this.is('void') && this.is(')', 1)) { this.p++; }
        if (!this.is(')')) {
            do {
                const pline = this.peek().line;
                this.checkMissingStruct();
                const ptype = this.parseType();
                const isConst = this.typeConst;
                const ptr = this.pointerStars(ptype, pline);
                const pname = this.name('parameter');
                let isArray = false;
                if (this.accept('[')) {
                    if (!this.is(']')) this.parseExpr();
                    this.expect(']');
                    isArray = true;
                }
                if (ptr && isArray) throw class5(pline, `${pname} is an array of pointers.`, `${pname} 是一个指针数组。`);
                params.push({ type: ptype, name: pname, isArray, ptr, isConst });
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

    /* { 1, "Felix", { 90, 80 }, .score = 7 }: values, nested { } lists and .member = value */
    parseInitList() {
        this.p++;
        const list = [];
        if (!this.is('}')) {
            do {
                if (this.is('}')) break;
                const t = this.peek();
                if (this.is('.') && this.peek(1).t === 'id') {
                    this.p++;
                    const name = this.next().v;
                    this.expect('=', `after .${name}`);
                    const value = this.is('{') ? this.parseInitList() : this.parseAssign();
                    list.push({ k: 'desig', name, value, line: t.line });
                } else if (this.is('{')) {
                    list.push(this.parseInitList());
                } else {
                    list.push(this.parseAssign());
                }
            } while (this.accept(','));
        }
        this.expect('}');
        return { k: 'initlist', items: list, line: this.toks[this.p - 1].line };
    }

    parseDeclarators(type, firstName, line, firstPtr, isConst) {
        const decls = [];
        let name = firstName;
        let ptr = firstPtr || false;
        for (;;) {
            const d = { k: 'decl', type, name, line, size: null, init: null };
            if (ptr) d.ptr = ptr;
            if (isConst) d.isConst = true;
            if (this.accept('[')) {
                d.size = this.is(']') ? null : this.parseExpr();
                this.expect(']');
                d.isArray = true;
                if (ptr) throw class5(line, `${name} is an array of pointers.`, `${name} 是一个指针数组。`);
            }
            if (this.accept('=')) {
                if (this.is('{')) {
                    d.list = this.parseInitList().items;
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
            ptr = this.pointerStars(type, line);
            name = this.name('variable');
        }
        return decls;
    }

    parseStatement() {
        const t = this.peek();
        const line = t.line;
        if (this.is('{')) return this.parseBlock();
        if (this.accept('typedef')) { this.parseTypedef(line); return { k: 'empty', line }; }
        if (this.is('static')) {
            throw new CError(line, 'static inside a function is not used in this room. Declare the variable without static.',
                '这个房间里函数内部不用 static。声明变量时去掉 static。');
        }
        this.checkMissingStruct();
        this.checkTypeTypo();
        if (this.isTypeStart()) {
            const type = this.parseType();
            if (this.endsDefinition()) return { k: 'empty', line };
            const isConst = this.typeConst;
            const ptr = this.pointerStars(type, line);
            const name = this.name('variable');
            const decls = this.parseDeclarators(type, name, line, ptr, isConst);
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
                const isConst = this.typeConst;
                const ptr = this.pointerStars(type, line);
                const name = this.name('variable');
                init = { k: 'decls', decls: this.parseDeclarators(type, name, line, ptr, isConst), line };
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
                    let t = this.next();
                    if (t.t === 'id' && this.enumConsts.has(t.v)) t = { t: 'num', v: this.enumConsts.get(t.v), line: t.line };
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
            if (left.k !== 'id' && left.k !== 'index' && left.k !== 'member') {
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
        if (t.t === 'op' && t.v === '&') {
            this.p++;
            return { k: 'addr', a: this.parseUnary(), line: t.line };
        }
        if (t.t === 'op' && t.v === '*') {
            const a = this.peek(1);
            const name = a.t === 'id' ? a.v : 'p';
            throw class5(t.line, `*${name} (going to the place a pointer points to) is not used here: for a struct pointer write ${name}->member.`,
                `*${name}（取指针指向的东西）这里不用：结构体指针要写 ${name}->成员。`, 'invalid type argument of unary \'*\'');
        }
        if (t.t === 'op' && (t.v === '++' || t.v === '--')) {
            this.p++;
            const a = this.parseUnary();
            if (a.k !== 'id' && a.k !== 'index' && a.k !== 'member') {
                throw new CError(t.line, `${t.v} only works on a variable.`, `${t.v} 只能用在变量上。`);
            }
            return { k: 'incdec', op: t.v, prefix: true, a, line: t.line };
        }
        if (this.is('(') && this.isTypeAt(1)) {
            this.p++;
            const type = this.parseType();
            if (this.is('*')) throw class5(t.line, 'A cast to a pointer type, like (Student *), is not used here.', '这里不用转换成指针类型，比如 (Student *)。');
            if (isStructType(type)) {
                throw new CError(t.line, `A value cannot be turned into a whole struct with (${this.displayOf(type)}). Make a variable and fill its members.`,
                    `不能用 (${this.displayOf(type)}) 把一个值变成整个结构体。请定义一个变量，再给成员赋值。`);
            }
            this.expect(')');
            return { k: 'cast', type, a: this.parseUnary(), line: t.line };
        }
        if (this.accept('sizeof')) {
            if (!this.is('(')) return { k: 'sizeof', a: this.parseUnary(), line: t.line };   /* sizeof students */
            this.expect('(');
            if (this.isTypeStart()) {
                const type = this.parseType();
                const ptr = this.pointerStars(type, t.line);
                this.expect(')');
                if (ptr) return { k: 'num', v: 8, float: false, line: t.line };
                if (isStructType(type)) return { k: 'sizeoftype', type, line: t.line };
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
            } else if (this.is('.') || this.is('->')) {
                const arrow = this.next().v === '->';
                const m = this.peek();
                if (m.t !== 'id') {
                    throw new CError(t.line, `After ${t.v} write the name of a member, like ${show(e)}${t.v}id.`, `${t.v} 后面要写成员的名字，比如 ${show(e)}${t.v}id。`);
                }
                this.p++;
                e = { k: 'member', obj: e, name: m.v, arrow, line: t.line };
            } else if (this.is('++') || this.is('--')) {
                this.p++;
                if (e.k !== 'id' && e.k !== 'index' && e.k !== 'member') throw new CError(t.line, `${t.v} only works on a variable.`, `${t.v} 只能用在变量上。`);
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
        if (t.t === 'id' && this.enumConsts.has(t.v)) return { k: 'num', v: this.enumConsts.get(t.v), float: false, line: t.line };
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

class ReturnSignal { constructor(value, node) { this.value = value; this.node = node; } }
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
        this.structs = program.structs || new Map();
        this.frame = null;                 /* the running call: { fn, alive }. Struct objects remember the one they were made in. */
        this.globals = new Scope(null);
        this.output = '';
        this.steps = 0;
        for (const d of program.globals) this.declare(this.globals, d);
    }

    /* ---------- structs (Floor 5) ---------- */

    structDef(type, line) {
        const key = type.slice(7);
        const def = this.structs.get(key);
        if (!def || !def.defined) {
            const shown = def ? def.display : `struct ${key}`;
            throw new CError(line, `${shown} is not declared. Write ${shown} { ... }; above the place where you use it.`,
                `${shown} 没有声明。请在使用它之前写 ${shown} { ... };`, 'error', `storage size of '${shown}' isn't known`);
        }
        return def;
    }

    display(type) {
        if (!isStructType(type)) return type;
        const def = this.structs.get(type.slice(7));
        return def ? def.display : `struct ${type.slice(7)}`;
    }

    newStruct(def, name, frame) {
        const obj = { st: def, name, m: {}, frame };
        for (const mem of def.members) {
            obj.m[mem.name] = mem.isArray
                ? { arr: { type: mem.type, data: new Array(mem.size).fill(undefined), name: `${name}.${mem.name}` } }
                : { type: mem.type, v: undefined, name: `${name}.${mem.name}` };
        }
        return obj;
    }

    zeroStruct(obj) {
        for (const mem of obj.st.members) {
            const slot = obj.m[mem.name];
            if (mem.isArray) slot.arr.data.fill(0);
            else slot.v = 0;
        }
    }

    copyStruct(to, from) {
        for (const mem of to.st.members) {
            if (mem.isArray) {
                const src = from.m[mem.name].arr.data;
                const dst = to.m[mem.name].arr.data;
                for (let i = 0; i < dst.length; i++) dst[i] = src[i];
            } else {
                to.m[mem.name].v = from.m[mem.name].v;
            }
        }
    }

    cloneStruct(from, name, frame) {
        const obj = this.newStruct(from.st, name, frame);
        this.copyStruct(obj, from);
        return obj;
    }

    noMember(def, name, line) {
        let best = null;
        let bestScore = 3;
        for (const m of def.members) {
            const score = distance(m.name.toLowerCase(), name.toLowerCase());
            if (score < bestScore) { best = m.name; bestScore = score; }
        }
        const list = def.members.map((m) => m.name).join(', ');
        return new CError(line, `${def.display} has no member called "${name}".${best ? ` Did you mean "${best}"?` : ''} Its members are: ${list}.`,
            `${def.display} 没有叫 "${name}" 的成员。${best ? `是不是想写 "${best}"？` : ''}它的成员有：${list}。`,
            'error', `'${def.display}' has no member named '${name}'`);
    }

    /* fill a struct from an initialiser list. `it` walks the items; a whole { } belongs to this struct alone,
       otherwise (brace elision: Student r[2] = { 1, "Ana", 2, "Bo" }) it takes as many items as it has members. */
    fillStruct(obj, it, scope, line, whole) {
        const members = obj.st.members;
        let mi = 0;
        while (it.i < it.items.length) {
            let item = it.items[it.i];
            if (item.k === 'desig') {
                if (!whole) break;
                mi = members.findIndex((m) => m.name === item.name);
                if (mi < 0) throw this.noMember(obj.st, item.name, item.line);
                item = item.value;
            } else if (mi >= members.length) {
                if (!whole) break;
                throw new CError(item.line || line, `Too many values for ${obj.name}: ${obj.st.display} has ${members.length} member(s) (${members.map((m) => m.name).join(', ')}).`,
                    `${obj.name} 的值太多了：${obj.st.display} 只有 ${members.length} 个成员（${members.map((m) => m.name).join(', ')}）。`, 'error', 'excess elements in struct initializer');
            }
            it.i++;
            const mem = members[mi];
            const slot = obj.m[mem.name];
            const where = `${obj.name}.${mem.name}`;
            if (mem.isArray) {
                const data = slot.arr.data;
                if (item.k === 'initlist') {
                    if (item.items.length > data.length) {
                        throw new CError(item.line || line, `Too many values for ${where}[${data.length}].`, `${where}[${data.length}] 放不下这么多值。`);
                    }
                    item.items.forEach((x, k) => {
                        if (x.k === 'initlist' || x.k === 'desig') throw new CError(x.line || line, `${where} is a simple array: write its values like { 1, 2, 3 }.`, `${where} 是普通数组：值要写成 { 1, 2, 3 }。`);
                        data[k] = this.convert(this.eval(x, scope), mem.type, x.line || line);
                    });
                } else if (item.k === 'str' && mem.type === 'char') {
                    for (let k = 0; k < data.length; k++) data[k] = k < item.v.length ? item.v.charCodeAt(k) & 255 : 0;
                } else {                                        /* { 1, 2, 3, 4 } for struct { int a[3]; int b; } */
                    data[0] = this.convert(this.eval(item, scope), mem.type, item.line || line);
                    for (let k = 1; k < data.length && it.i < it.items.length; k++) {
                        const next = it.items[it.i];
                        if (next.k === 'initlist' || next.k === 'desig') break;
                        data[k] = this.convert(this.eval(next, scope), mem.type, next.line || line);
                        it.i++;
                    }
                }
            } else {
                if (item.k === 'initlist') {
                    throw new CError(item.line || line, `{ } is for arrays and structs. ${where} is one value, so write just the value.`,
                        `{ } 是给数组和结构体用的。${where} 只是一个值，直接写这个值。`);
                }
                slot.v = this.convert(this.eval(item, scope), mem.type, item.line || line);
            }
            mi++;
            if (!whole && mi >= members.length) break;
        }
    }

    declareStruct(scope, d) {
        if (d.ptr) {
            if (d.list) {
                throw new CError(d.line, `${d.name} is a pointer, so it gets an address, like ${d.name} = &s;, not a { } list.`,
                    `${d.name} 是指针，要给它一个地址，比如 ${d.name} = &s;，不是 { } 列表。`);
            }
            const cell = { type: d.type, ptr: d.ptr, isConst: !!d.isConst, v: undefined, name: d.name };
            if (d.init) cell.v = this.toPointer(this.eval(d.init, scope), cell, d.line, d.init);
            scope.vars.set(d.name, cell);
            return;
        }
        const def = this.structDef(d.type, d.line);
        if (d.isArray) {
            if (d.init) {
                throw new CError(d.line, `An array of structs is filled with a list of { }, like ${d.name}[] = { {...}, {...} };`,
                    `结构体数组要用 { } 列表来填，比如 ${d.name}[] = { {...}, {...} };`);
            }
            let size = 0;
            if (d.size) size = this.eval(d.size, scope).v;
            else if (d.list) {
                const leaves = def.members.reduce((n, m) => n + (m.isArray ? m.size : 1), 0);
                size = d.list.every((x) => x.k === 'initlist') ? d.list.length : Math.ceil(d.list.length / leaves);
            }
            size = Math.trunc(size);
            if (!(size > 0) || size > 100000) {
                throw new CError(d.line, `The size of ${d.name} must be a positive number.`, `${d.name} 的大小必须是正数。`);
            }
            const data = [];
            for (let i = 0; i < size; i++) data.push(this.newStruct(def, `${d.name}[${i}]`, this.frame));
            if (d.list) {
                const it = { items: d.list, i: 0 };
                for (const el of data) {
                    this.zeroStruct(el);
                    if (it.i >= it.items.length) continue;
                    const item = it.items[it.i];
                    if (item.k === 'initlist') {
                        it.i++;
                        this.fillStruct(el, { items: item.items, i: 0 }, scope, item.line || d.line, true);
                    } else if (item.k === 'desig') {
                        throw new CError(item.line, `.${item.name} = goes inside the { } of one element, like { .${item.name} = ... }.`,
                            `.${item.name} = 要写在某一个元素的 { } 里面，比如 { .${item.name} = ... }。`);
                    } else {
                        this.fillStruct(el, it, scope, d.line, false);
                    }
                }
                if (it.i < it.items.length) {
                    throw new CError(d.line, `Too many values for ${d.name}[${size}].`, `${d.name}[${size}] 放不下这么多值。`, 'error', 'excess elements in array initializer');
                }
            }
            scope.vars.set(d.name, { type: d.type, arr: { type: d.type, data, name: d.name, st: def, frame: this.frame }, isConst: !!d.isConst });
            return;
        }
        const obj = this.newStruct(def, d.name, this.frame);
        if (d.list) {
            this.zeroStruct(obj);
            this.fillStruct(obj, { items: d.list, i: 0 }, scope, d.line, true);
        } else if (d.init) {
            const v = this.eval(d.init, scope);
            this.needStruct(v, def, d.line, show(d.init), d.name);
            this.copyStruct(obj, v.sobj);
        }
        if (d.isConst) obj.readOnly = true;
        scope.vars.set(d.name, { type: d.type, sobj: obj });
    }

    /* the value must be a whole struct of this type (for struct x = value, a = b, return, an argument) */
    needStruct(v, def, line, shown, target) {
        if (v.sobj && v.sobj.st === def) return;
        if (v.sobj) {
            throw new CError(line, `${target} is ${art(def.display)} ${def.display} but ${shown} is ${art(v.sobj.st.display)} ${v.sobj.st.display}: they are different struct types.`,
                `${target} 是 ${def.display}，但 ${shown} 是 ${v.sobj.st.display}：它们是不同的结构体类型。`, 'error', 'incompatible types');
        }
        if (v.type === 'pointer') {
            throw new CError(line, `${target} is ${art(def.display)} ${def.display} (the struct itself), but ${shown} is a pointer (an address).${shown.startsWith('&') ? ` Remove the &: write ${shown.slice(1)}.` : ''}`,
                `${target} 是 ${def.display}（结构体本身），但 ${shown} 是指针（一个地址）。${shown.startsWith('&') ? `去掉 &：写成 ${shown.slice(1)}。` : ''}`, 'error', 'incompatible types');
        }
        throw new CError(line, `${target} is a whole ${def.display}, so it can only get another ${def.display}. To change one member write ${target}.${def.members[0].name} = ...;`,
            `${target} 是整个 ${def.display}，只能用另一个 ${def.display} 给它赋值。要改一个成员，请写 ${target}.${def.members[0].name} = ...;`, 'error', 'incompatible types');
    }

    pointerValue(target, st, isConst) {
        return { type: 'pointer', ptr: target, st, isConst: !!isConst, v: 0 };
    }

    /* store a value in a pointer (a variable, a parameter, or what a function returns) */
    toPointer(val, cell, line, node) {
        const shown = show(node);
        if (cell.ptr === 'text') {
            if (val.str !== undefined) return { str: val.str, type: 'str', v: 0 };
            if (val.type === 'pointer' && val.ptr === null) return val;
            if (val.arr && val.arr.type === 'char') {
                throw class5(line, `${cell.name} would point into the char array ${shown}.`, `${cell.name} 会指向 char 数组 ${shown}。`);
            }
            throw new CError(line, `${cell.name} is a char * here only for text in " ", like "ACTIVE".`, `${cell.name} 在这里只能存双引号文字，比如 "ACTIVE"。`);
        }
        const def = this.structs.get(cell.type.slice(7));
        const shownType = this.display(cell.type);
        if (val.type === 'pointer') {
            if (val.ptr && def && val.st && val.st !== def) {
                throw new CError(line, `${cell.name} points to ${art(shownType)} ${shownType}, but ${shown} points to ${art(val.st.display)} ${val.st.display}.`,
                    `${cell.name} 指向 ${shownType}，但 ${shown} 指向 ${val.st.display}。`, 'error', 'incompatible pointer types');
            }
            return this.pointerValue(val.ptr, def || val.st, cell.isConst || val.isConst);
        }
        if (val.arr && val.arr.st) return this.pointerValue({ ref: val.arr, index: 0 }, val.arr.st, cell.isConst || !!val.constVia);
        if (val.sobj) {
            throw new CError(line, `${cell.name} is a pointer to ${art(shownType)} ${shownType}, so it needs an address: write &${shown} (with &).`,
                `${cell.name} 是指向 ${shownType} 的指针，需要一个地址：请写 &${shown}（加上 &）。`, 'error', 'incompatible types when assigning to a pointer');
        }
        if (node && node.k === 'num' && val.v === 0) return this.pointerValue(null, def, cell.isConst);
        throw new CError(line, `${cell.name} is a pointer, so it can only hold an address (like &list[i]) or NULL.`,
            `${cell.name} 是指针，只能存一个地址（比如 &list[i]）或 NULL。`, 'error', 'makes pointer from integer without a cast');
    }

    /* where a struct pointer points: the struct itself, after the NULL and "gone" checks */
    deref(val, node, line, member) {
        const left = show(node);
        if (val.ptr === null) {
            throw new CError(line, `${left} is NULL (it points to nothing), so ${left}->${member} cannot be used. Check it first: if (${left} != NULL) { ... }`,
                `${left} 是 NULL（不指向任何东西），所以不能使用 ${left}->${member}。先检查：if (${left} != NULL) { ... }`,
                'error', 'Segmentation fault (NULL pointer dereference)');
        }
        const { ref, index } = val.ptr;
        if (ref.frame && !ref.frame.alive) {
            const target = index === null ? ref.name : `${ref.name}[${index}]`;
            const what = ref.isParam ? 'a parameter (a local copy)' : 'a local variable';
            const whatZh = ref.isParam ? '参数（局部副本）' : '局部变量';
            const fn = ref.frame.fn;
            throw new CError(line, `${left} points to ${target}, but ${ref.name} was ${what} inside ${fn}(); it is gone once ${fn}() returns. Return the struct itself (a copy), or a pointer into an array that was passed in.`,
                `${left} 指向 ${target}，但 ${ref.name} 是 ${fn}() 里面的${whatZh}；${fn}() 返回之后它就不存在了。请返回结构体本身（一个副本），或者返回指向传进来的数组元素的指针。`,
                'error', 'function returns address of local variable');
        }
        return index === null ? ref : ref.data[index];
    }

    /* obj.member and p->member */
    member(e, scope) {
        const base = this.eval(e.obj, scope);
        const left = show(e.obj);
        let obj;
        let constVia = null;
        if (e.arrow) {
            if (base.sobj) {
                throw new CError(e.line, `${left} is ${art(base.sobj.st.display)} ${base.sobj.st.display} (the struct itself), not a pointer. Use ${left}.${e.name}, not ${left}->${e.name}.`,
                    `${left} 是 ${base.sobj.st.display}（结构体本身），不是指针。要写 ${left}.${e.name}，不是 ${left}->${e.name}。`,
                    'error', `invalid type argument of '->' (have '${base.sobj.st.display}')`);
            }
            if (base.type !== 'pointer') {
                throw new CError(e.line, `-> needs a pointer to a struct on its left, but ${left} is not one.`, `-> 左边必须是指向结构体的指针，但 ${left} 不是。`,
                    'error', "invalid type argument of '->'");
            }
            obj = this.deref(base, e.obj, e.line, e.name);
            if (base.isConst) constVia = { kind: 'pointer', name: left, disp: obj.st.display };
        } else {
            if (base.type === 'pointer') {
                const disp = base.st ? base.st.display : 'struct';
                throw new CError(e.line, `${left} is a pointer to ${art(disp)} ${disp}. Use ${left}->${e.name}, not ${left}.${e.name}.`,
                    `${left} 是指向 ${disp} 的指针。要写 ${left}->${e.name}，不是 ${left}.${e.name}。`,
                    'error', `'${left}' is a pointer; did you mean to use '->'?`);
            }
            if (!base.sobj) {
                throw new CError(e.line, `${left} is not a struct, so .${e.name} cannot be used on it.`, `${left} 不是结构体，不能用 .${e.name}。`,
                    'error', `request for member '${e.name}' in something not a structure`);
            }
            obj = base.sobj;
            constVia = base.constVia || null;
        }
        const mem = obj.st.members.find((m) => m.name === e.name);
        if (!mem) throw this.noMember(obj.st, e.name, e.line);
        if (!constVia && obj.readOnly) constVia = { kind: 'object', name: obj.name, disp: obj.st.display };
        return { obj, mem, slot: obj.m[mem.name], constVia };
    }

    constError(via, target, line) {
        if (via.kind === 'pointer') {
            return new CError(line, `${via.name} is a pointer to a const ${via.disp}, so ${target} can only be read, not changed. If this function should change it, write ${via.disp} * without const.`,
                `${via.name} 是指向 const ${via.disp} 的指针，所以 ${target} 只能读，不能改。如果这个函数要修改它，请写 ${via.disp} *，不要 const。`,
                'error', `assignment of member in read-only object`);
        }
        if (via.kind === 'array') {
            return new CError(line, `${via.name} is a const array (const ${via.disp} ${via.name}[]), so ${target} can only be read, not changed.`,
                `${via.name} 是 const 数组（const ${via.disp} ${via.name}[]），所以 ${target} 只能读，不能改。`, 'error', 'assignment of member in read-only object');
        }
        return new CError(line, `${via.name} is const, so ${target} cannot be changed.`, `${via.name} 是 const，所以 ${target} 不能修改。`,
            'error', 'assignment of member in read-only object');
    }

    /* &s and &list[i] */
    addressOf(e, scope) {
        const a = e.a;
        if (a.k === 'id') {
            const cell = scope.find(a.name);
            if (!cell) throw this.unknown(a.name, a.line, scope);
            if (cell.sobj) return this.pointerValue({ ref: cell.sobj, index: null }, cell.sobj.st, cell.sobj.readOnly);
            if (cell.arr && cell.arr.st) {
                throw new CError(e.line, `&${a.name} would be the address of the whole array. To point at one ${cell.arr.st.display}, write &${a.name}[i], like &${a.name}[0].`,
                    `&${a.name} 是整个数组的地址。要指向其中一个 ${cell.arr.st.display}，请写 &${a.name}[i]，比如 &${a.name}[0]。`);
            }
            const kind = cell.ptr ? 'pointer' : cell.arr ? `${cell.type} array` : cell.type;
            throw class5(e.line, `&${a.name} is the address of ${/^[aeiou]/.test(kind) ? 'an' : 'a'} ${kind}. Here & is only used with structs, like &s or &list[i].`,
                `&${a.name} 是一个 ${kind} 的地址。这里 & 只用于结构体，比如 &s 或 &list[i]。`);
        }
        if (a.k === 'index') {
            const r = this.ref(a, scope);
            if (r.kind === 'struct') return this.pointerValue({ ref: r.arr, index: r.index }, r.arr.st, !!r.constVia);
            throw class5(e.line, `&${show(a)} is the address of one ${r.type}. Here & is only used with structs, like &list[i].`,
                `&${show(a)} 是一个 ${r.type} 的地址。这里 & 只用于结构体，比如 &list[i]。`);
        }
        if (a.k === 'member') {
            throw class5(e.line, `&${show(a)} is the address of one member.`, `&${show(a)} 是一个成员的地址。`);
        }
        throw new CError(e.line, '& can only be used on a variable, like &s or &list[i].', '& 只能用在变量上，比如 &s 或 &list[i]。');
    }

    /* == != (and the rest) when a struct or a pointer is on one side */
    specialBinary(e, a, b) {
        const s = a.sobj ? a : b.sobj ? b : null;
        if (s) {
            const m = s.sobj.st.members[0].name;
            if (e.op === '==' || e.op === '!=') {
                const A = show(e.a);
                const B = show(e.b);
                throw new CError(e.line, `C cannot compare whole structs with ${e.op}. Compare the members, like ${A}.${m} ${e.op} ${B}.${m}.`,
                    `C 不能用 ${e.op} 比较两个完整的结构体。请比较成员，比如 ${A}.${m} ${e.op} ${B}.${m}。`,
                    'error', `invalid operands to binary ${e.op} (have '${s.sobj.st.display}')`);
            }
            const name = show(s === a ? e.a : e.b);
            throw new CError(e.line, `${name} is a whole struct, so ${e.op} cannot be used on it. Use one member, like ${name}.${m}.`,
                `${name} 是整个结构体，不能用 ${e.op}。请用一个成员，比如 ${name}.${m}。`, 'error', `invalid operands to binary ${e.op}`);
        }
        const isP = (v) => v.type === 'pointer';
        const nullish = (v, node) => isP(v) || (node.k === 'num' && v.v === 0);
        if ((e.op === '==' || e.op === '!=') && nullish(a, e.a) && nullish(b, e.b)) {
            const pa = isP(a) ? a.ptr : null;
            const pb = isP(b) ? b.ptr : null;
            const same = pa === pb || (pa !== null && pb !== null && pa.ref === pb.ref && pa.index === pb.index);
            return { v: (e.op === '==') === same ? 1 : 0, type: 'int' };
        }
        if (['+', '-'].includes(e.op)) {
            throw class5(e.line, `${show(e)} moves a pointer (pointer arithmetic). Use an index instead, like &list[i + 1].`,
                `${show(e)} 是移动指针（指针运算）。请改用下标，比如 &list[i + 1]。`);
        }
        if (['<', '>', '<=', '>='].includes(e.op) && isP(a) && isP(b)) {
            throw class5(e.line, `Comparing pointers with ${e.op} is not used here. Compare them with == or !=.`, `这里不用 ${e.op} 比较指针。请用 == 或 !=。`);
        }
        const p = isP(a) ? e.a : e.b;
        throw new CError(e.line, `${show(p)} is a pointer (an address). It can only be compared with == or != to NULL or to another pointer.`,
            `${show(p)} 是指针（一个地址），只能用 == 或 != 和 NULL 或另一个指针比较。`, 'error', 'comparison between pointer and integer');
    }

    /* an argument for a struct parameter: T s (a copy), T *p, const T *p, T a[], const char *s */
    bindStructParam(local, p, a, fname, line, shown, frame) {
        if (p.ptr === 'text') {
            if (a.str !== undefined || (a.type === 'pointer' && a.ptr === null)) {
                local.vars.set(p.name, { type: 'char', ptr: 'text', v: a, name: p.name });
                return;
            }
            if (a.arr && a.arr.type === 'char') {
                throw class5(line, `${p.name} is a char *, and here it would point into the char array ${shown}. Write char ${p.name}[] for an array parameter.`,
                    `${p.name} 是 char *，这里它会指向 char 数组 ${shown}。数组参数请写 char ${p.name}[]。`);
            }
            throw new CError(line, `${fname}() expects text in " " for "${p.name}".`, `${fname}() 的参数 "${p.name}" 应该是双引号文字。`);
        }
        const def = this.structDef(p.type, line);
        const disp = def.display;
        if (p.isArray) {
            if (a.arr && a.arr.st === def) {
                local.vars.set(p.name, { type: p.type, arr: a.arr, isConst: !!p.isConst || !!a.constVia, constName: p.name });
                return;
            }
            if (a.sobj) {
                throw new CError(line, `${fname}() expects an array of ${disp} for "${p.name}", but ${shown} is one ${disp}. Pass the whole array: write just its name, without [i].`,
                    `${fname}() 的参数 "${p.name}" 应该是 ${disp} 数组，但 ${shown} 只是一个 ${disp}。请传整个数组：只写数组名，不要 [i]。`, 'error', `incompatible type for argument of '${fname}'`);
            }
            throw new CError(line, `${fname}() expects an array of ${disp} for "${p.name}".`, `${fname}() 的参数 "${p.name}" 应该是 ${disp} 数组。`,
                'error', `incompatible type for argument of '${fname}'`);
        }
        if (p.ptr) {
            if (a.type === 'pointer') {
                if (a.ptr && a.st && a.st !== def) {
                    throw new CError(line, `${fname}() expects a pointer to ${art(disp)} ${disp} for "${p.name}", but ${shown} points to ${art(a.st.display)} ${a.st.display}.`,
                        `${fname}() 的参数 "${p.name}" 应该指向 ${disp}，但 ${shown} 指向 ${a.st.display}。`, 'error', 'incompatible pointer type');
                }
                local.vars.set(p.name, { type: p.type, ptr: true, isConst: !!p.isConst, name: p.name, v: this.pointerValue(a.ptr, def, p.isConst || a.isConst) });
                return;
            }
            if (a.sobj) {
                throw new CError(line, `${fname}() expects a pointer to ${art(disp)} ${disp} for "${p.name}", but ${shown} is the ${disp} itself. Write &${shown} to pass its address.`,
                    `${fname}() 的参数 "${p.name}" 需要一个指向 ${disp} 的指针，但 ${shown} 是 ${disp} 本身。要传它的地址，请写 &${shown}。`,
                    'error', `incompatible type for argument of '${fname}'`);
            }
            if (a.arr && a.arr.st === def) {
                local.vars.set(p.name, { type: p.type, ptr: true, isConst: !!p.isConst, name: p.name, v: this.pointerValue({ ref: a.arr, index: 0 }, def, p.isConst || a.constVia) });
                return;
            }
            throw new CError(line, `${fname}() expects a pointer to ${art(disp)} ${disp} for "${p.name}", like &list[i].`, `${fname}() 的参数 "${p.name}" 需要一个指向 ${disp} 的指针，比如 &list[i]。`,
                'error', `incompatible type for argument of '${fname}'`);
        }
        if (a.type === 'pointer') {
            const fix = shown.startsWith('&') ? `Remove the &: write ${fname}(${shown.slice(1)}).` : `Pass the struct itself, or change the parameter to ${disp} *${p.name}.`;
            const fixZh = shown.startsWith('&') ? `去掉 &：写成 ${fname}(${shown.slice(1)})。` : `请传结构体本身，或者把参数改成 ${disp} *${p.name}。`;
            throw new CError(line, `${fname}() expects ${art(disp)} ${disp} (the struct itself) for "${p.name}", but ${shown} is a pointer (an address). ${fix}`,
                `${fname}() 的参数 "${p.name}" 需要一个 ${disp}（结构体本身），但 ${shown} 是指针（一个地址）。${fixZh}`, 'error', `incompatible type for argument of '${fname}'`);
        }
        if (a.arr && a.arr.st) {
            throw new CError(line, `${fname}() expects one ${disp} for "${p.name}", but ${shown} is a whole array. Pass one element, like ${shown}[i].`,
                `${fname}() 的参数 "${p.name}" 需要一个 ${disp}，但 ${shown} 是整个数组。请传一个元素，比如 ${shown}[i]。`, 'error', `incompatible type for argument of '${fname}'`);
        }
        this.needStruct(a, def, line, shown, p.name);
        const copy = this.cloneStruct(a.sobj, p.name, frame);
        copy.isParam = true;
        if (p.isConst) copy.readOnly = true;
        local.vars.set(p.name, { type: p.type, sobj: copy });
    }

    /* what a function returns, when it returns a struct, a pointer or text */
    returnSpecial(fn, value, line, node) {
        const name = fn.name;
        if (fn.ptr) {
            if (value.sobj && fn.ptr !== 'text') {
                const disp = this.display(fn.type);
                throw new CError(node ? node.line : line, `${name}() returns a pointer (${disp} *), so return an address, like return &${show(node)}; not the ${disp} itself.`,
                    `${name}() 返回的是指针（${disp} *），所以要返回一个地址，比如 return &${show(node)};，不是 ${disp} 本身。`, 'error', 'incompatible types when returning');
            }
            return this.toPointer(value, { type: fn.type, ptr: fn.ptr, isConst: !!fn.isConst, name: `${name}()` }, node ? node.line : line, node);
        }
        const def = this.structDef(fn.type, line);
        this.needStruct(value, def, node ? node.line : line, show(node), `${name}()'s result`);
        return { sobj: this.cloneStruct(value.sobj, `${name}()`, null), type: 'struct', v: 0 };
    }

    numVal(v, e) {
        if (v.sobj) {
            const n = show(e);
            throw new CError(e.line, `${n} is a whole struct (${v.sobj.st.display}). Use one member, like ${n}.${v.sobj.st.members[0].name}.`,
                `${n} 是整个结构体（${v.sobj.st.display}）。请用一个成员，比如 ${n}.${v.sobj.st.members[0].name}。`);
        }
        if (v.type === 'pointer') {
            throw new CError(e.line, `${show(e)} is a pointer (an address), not a number.`, `${show(e)} 是指针（一个地址），不是数。`);
        }
        return v;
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
        if (isStructType(d.type) || d.ptr) { this.declareStruct(scope, d); return; }
        if (d.list && d.list.some((x) => x.k === 'initlist' || x.k === 'desig')) {
            throw new CError(d.line, `{ } inside { } and .name = are for structs. ${d.name} is not a struct.`, `{ } 里面再写 { } 和 .name = 是给结构体用的。${d.name} 不是结构体。`);
        }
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
        if (val.sobj) {
            throw new CError(line, `${val.sobj.name} is a whole struct (${val.sobj.st.display}). Use one member, like ${val.sobj.name}.${val.sobj.st.members[0].name}.`,
                `${val.sobj.name} 是整个结构体（${val.sobj.st.display}）。请用一个成员，比如 ${val.sobj.name}.${val.sobj.st.members[0].name}。`);
        }
        if (val.type === 'pointer') throw new CError(line, 'This is a pointer (an address), not a number.', '这是一个指针（地址），不是数。');
        if (val.arr) throw new CError(line, `${val.arr.name} is a whole array. Use one element, like ${val.arr.name}[0].`, `${val.arr.name} 是整个数组，要写成 ${val.arr.name}[0] 这样。`);
        if (val.str !== undefined) throw new CError(line, 'Text in " " cannot be stored in a number variable.', '双引号里的文字不能存进数字变量。');
        return toType(val.v, type);
    }

    call(name, args, line, scope, argNodes) {
        const fn = this.functions.get(name);
        if (!fn) throw this.unknown(name, line, scope || this.globals);
        if (!fn.body) throw new CError(line, `${name}() is declared but its body { } is not written.`, `${name}() 只有声明，没有写函数体 { }。`);
        if (args.length !== fn.params.length) {
            throw new CError(line, `${name}() needs ${fn.params.length} value(s) but got ${args.length}.`,
                `${name}() 需要 ${fn.params.length} 个参数，但给了 ${args.length} 个。`);
        }
        const local = new Scope(this.globals);
        const frame = { fn: name, alive: true };
        fn.params.forEach((p, i) => {
            const a = args[i];
            if (isStructType(p.type) || p.ptr) {
                this.bindStructParam(local, p, a, name, line, argNodes && argNodes[i] ? show(argNodes[i]) : p.name, frame);
                return;
            }
            if (p.isArray) {
                if (a.arr && a.arr.st) {
                    throw new CError(line, `${name}() expects an array of ${p.type} for "${p.name}", but this is an array of ${a.arr.st.display}.`,
                        `${name}() 的参数 "${p.name}" 应该是 ${p.type} 数组，但这是 ${a.arr.st.display} 数组。`);
                }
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
        const outer = this.frame;
        this.frame = frame;
        try {
            this.exec(fn.body, local, true);
        } catch (signal) {
            if (signal instanceof ReturnSignal) {
                if (fn.type === 'void' && !fn.ptr) return { v: 0, type: 'int', isVoid: true };
                if (!signal.value) {
                    throw new CError(fn.line, `${name}() must return a value: write return and a value.`, `${name}() 需要返回一个值：return 后面要写值。`);
                }
                if (fn.ptr || isStructType(fn.type)) return this.returnSpecial(fn, signal.value, line, signal.node);
                return { v: this.convert(signal.value, fn.type, line), type: fn.type };
            }
            throw signal;
        } finally {
            this.frame = outer;
            frame.alive = false;               /* its local structs are gone: a pointer to one now says so */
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
            throw new ReturnSignal(node.e ? this.eval(node.e, scope) : null, node.e);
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
        if (v.type === 'pointer') return v.ptr !== null;
        if (v.sobj) {
            throw new CError(e.line, `${show(e)} is a whole struct, not a yes/no value. Test one member, like if (${show(e)}.${v.sobj.st.members[0].name} == 1).`,
                `${show(e)} 是整个结构体，不是真/假的值。请测试一个成员，比如 if (${show(e)}.${v.sobj.st.members[0].name} == 1)。`);
        }
        if (v.arr || v.str !== undefined) throw new CError(e.line, 'This condition is not a number.', '这个条件不是一个数。');
        return v.v !== 0;
    }

    ref(e, scope, assign) {
        if (e.k === 'member') {
            const { mem, slot, constVia } = this.member(e, scope);
            const target = show(e);
            if (mem.isArray) {
                if (assign && assign.value.k === 'str' && mem.type === 'char') {
                    throw new CError(e.line, `${target} is a char array, and an array cannot get new text with =. Text in " " can only be put in when the struct is made, like { ..., "${assign.value.v}" }. To change it later, copy the letters one by one with a loop (${target}[i] = ...;) and end with '\\0'.`,
                        `${target} 是 char 数组，数组不能用 = 赋给新的文字。双引号文字只能在创建结构体时放进去，比如 { ..., "${assign.value.v}" }。之后要修改，请用循环一个字母一个字母地复制（${target}[i] = ...;），最后放上 '\\0'。`,
                        'error', 'assignment to expression with array type');
                }
                throw new CError(e.line, `${target} is an array. Change one element, like ${target}[0] = ...`, `${target} 是数组，要改其中一个元素，比如 ${target}[0] = ...`,
                    'error', 'assignment to expression with array type');
            }
            return {
                type: mem.type,
                get: () => {
                    if (slot.v === undefined) {
                        throw new CError(e.line, `"${target}" is used before it has a value. Give it one first, e.g. ${target} = 0;`,
                            `"${target}" 还没有值就被使用了。先给它一个值，比如 ${target} = 0;`);
                    }
                    return slot.v;
                },
                set: (v) => {
                    if (constVia) throw this.constError(constVia, target, e.line);
                    slot.v = toType(v, mem.type);
                    return slot.v;
                },
            };
        }
        if (e.k === 'id') {
            const cell = scope.find(e.name);
            if (!cell) throw this.unknown(e.name, e.line, scope);
            if (cell.sobj) return { kind: 'struct', sobj: cell.sobj, type: cell.type };
            if (cell.ptr) return { kind: 'pointer', cell, type: cell.type };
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
            if (arr.st) return { kind: 'struct', sobj: arr.data[i], arr, index: i, type: arr.type, constVia: base.constVia };
            const constVia = base.constVia;
            return {
                type: arr.type,
                get: () => {
                    if (arr.data[i] === undefined) {
                        throw new CError(e.line, `${arr.name}[${i}] is used before it has a value.`, `${arr.name}[${i}] 还没有值就被使用了。`);
                    }
                    return arr.data[i];
                },
                set: (v) => {
                    if (constVia) throw this.constError(constVia, `${show(e.arr)}[${i}]`, e.line);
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
                if (e.name === 'NULL') return this.pointerValue(null, null, false);
                if (this.functions.has(e.name)) {
                    throw new CError(e.line, `${e.name} is a function. Call it with ( ), like ${e.name}(...).`, `${e.name} 是函数，调用时要加 ( )。`);
                }
                throw this.unknown(e.name, e.line, scope);
            }
            if (cell.arr && cell.arr.st) {
                return { arr: cell.arr, type: 'array', v: 0, constVia: cell.isConst ? { kind: 'array', name: e.name, disp: cell.arr.st.display } : null };
            }
            if (cell.arr) return { arr: cell.arr, type: 'array', v: 0 };
            if (cell.sobj) return { sobj: cell.sobj, type: 'struct', v: 0 };
            if (cell.ptr) {
                if (cell.v === undefined) {
                    throw new CError(e.line, `"${e.name}" is used before it has a value. Point it somewhere first, e.g. ${e.name} = &list[0]; or ${e.name} = NULL;`,
                        `"${e.name}" 还没有值就被使用了。先让它指向某个地方，比如 ${e.name} = &list[0]; 或 ${e.name} = NULL;`);
                }
                return cell.v;
            }
            return { v: this.ref(e, scope).get(), type: cell.type === 'char' ? 'int' : cell.type };
        }
        case 'index': {
            const r = this.ref(e, scope);
            if (r.kind === 'struct') return { sobj: r.sobj, type: 'struct', v: 0, constVia: r.constVia };
            return { v: r.get(), type: r.type === 'char' ? 'int' : r.type };
        }
        case 'member': {
            const { mem, slot, constVia } = this.member(e, scope);
            if (mem.isArray) return { arr: slot.arr, type: 'array', v: 0, constVia };
            if (slot.v === undefined) {
                throw new CError(e.line, `"${show(e)}" is used before it has a value. Give it one first, e.g. ${show(e)} = 0;`,
                    `"${show(e)}" 还没有值就被使用了。先给它一个值，比如 ${show(e)} = 0;`);
            }
            return { v: slot.v, type: mem.type === 'char' ? 'int' : mem.type };
        }
        case 'addr':
            return this.addressOf(e, scope);
        case 'sizeoftype':
            return { v: structSize(this.structDef(e.type, e.line)), type: 'int' };
        case 'assign': {
            const r = this.ref(e.target, scope, e);
            if (r.kind === 'struct') {
                const left = show(e.target);
                const def = r.sobj.st;
                if (e.op !== '=') {
                    throw new CError(e.line, `${e.op} does not work on a whole struct. Change one member, like ${left}.${def.members[0].name} ${e.op} ...;`,
                        `${e.op} 不能用在整个结构体上。请改一个成员，比如 ${left}.${def.members[0].name} ${e.op} ...;`);
                }
                const val = this.eval(e.value, scope);
                this.needStruct(val, def, e.line, show(e.value), left);
                const via = r.constVia || (r.sobj.readOnly ? { kind: 'object', name: r.sobj.name, disp: def.display } : null);
                if (via) throw this.constError(via, left, e.line);
                if (val.sobj !== r.sobj) this.copyStruct(r.sobj, val.sobj);
                return { sobj: r.sobj, type: 'struct', v: 0 };
            }
            if (r.kind === 'pointer') {
                if (e.op !== '=') {
                    throw class5(e.line, `${show(e)} moves a pointer (pointer arithmetic). Use an index instead, like p = &list[i + 1];`,
                        `${show(e)} 是移动指针（指针运算）。请改用下标，比如 p = &list[i + 1];`);
                }
                r.cell.v = this.toPointer(this.eval(e.value, scope), r.cell, e.line, e.value);
                return r.cell.v;
            }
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
            if (r.kind === 'pointer') {
                throw class5(e.line, `${show(e)} moves a pointer (pointer arithmetic). Use an index instead, like &list[i + 1].`,
                    `${show(e)} 是移动指针（指针运算）。请改用下标，比如 &list[i + 1]。`);
            }
            if (r.kind === 'struct') {
                throw new CError(e.line, `${e.op} does not work on a whole struct. Use it on one member, like ${show(e.a)}.${r.sobj.st.members[0].name}${e.op}`,
                    `${e.op} 不能用在整个结构体上。请用在一个成员上，比如 ${show(e.a)}.${r.sobj.st.members[0].name}${e.op}`);
            }
            const old = r.get();
            const now = r.set(old + (e.op === '++' ? 1 : -1));
            return { v: e.prefix ? now : old, type: r.type };
        }
        case 'unary': {
            const raw = this.eval(e.a, scope);
            if (e.op === '!' && raw.type === 'pointer') return { v: raw.ptr === null ? 1 : 0, type: 'int' };
            const a = this.numChecks(this.numVal(raw, e.a), e.a);
            if (e.op === '!') return { v: a.v === 0 ? 1 : 0, type: 'int' };
            if (e.op === '-') return { v: a.type === 'double' ? -a.v : (-a.v) | 0, type: a.type };
            if (e.op === '~') return { v: ~a.v, type: 'int' };
            return a;
        }
        case 'cast': {
            if (e.type === 'void') { this.eval(e.a, scope); return { v: 0, type: 'int', isVoid: true }; }   /* (void)x; */
            const a = this.num(e.a, scope);
            return { v: toType(a.v, e.type), type: e.type === 'char' ? 'int' : e.type };
        }
        case 'sizeof': {
            const a = this.eval(e.a, scope);
            if (a.arr && a.arr.st) return { v: a.arr.data.length * structSize(a.arr.st), type: 'int' };
            if (a.arr) return { v: a.arr.data.length * (a.arr.type === 'char' ? 1 : a.arr.type === 'double' ? 8 : 4), type: 'int' };
            if (a.sobj) return { v: structSize(a.sobj.st), type: 'int' };
            if (a.type === 'pointer') return { v: 8, type: 'int' };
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
            /* same order as before: the left side is evaluated and checked, then the right side */
            const a = this.eval(e.a, scope);
            if (a.sobj || a.type === 'pointer') return this.specialBinary(e, a, this.eval(e.b, scope));
            this.numChecks(a, e.a);
            const b = this.eval(e.b, scope);
            if (b.sobj || b.type === 'pointer') return this.specialBinary(e, a, b);
            this.numChecks(b, e.b);
            return this.arith(e.op, a, b, e.line);
        }
        case 'call':
            return this.callExpr(e, scope);
        default:
            throw new CError(e.line, 'This could not be understood.', '看不懂这一部分。');
        }
    }

    num(e, scope) {
        return this.numChecks(this.numVal(this.eval(e, scope), e), e);
    }

    /* the checks num() always made, on a value already worked out */
    numChecks(v, e) {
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
        if (e.name === 'puts' && !this.functions.has('puts')) {
            const a = e.args.length ? this.eval(e.args[0], scope) : {};
            if (a.str !== undefined) this.output += `${a.str}\n`;
            else if (a.arr) this.output += `${jsstr(a.arr.data.map((c) => (c === undefined ? 0 : c)))}\n`;
            else throw new CError(e.line, 'puts needs text, like puts("hello");', 'puts 需要文字，比如 puts("hello");');
            return { v: 1, type: 'int' };
        }
        if (['malloc', 'calloc', 'realloc', 'free'].includes(e.name) && !this.functions.has(e.name)) {
            throw class5(e.line, `${e.name}() asks for (or gives back) memory while the program runs.`, `${e.name}() 是在程序运行时申请（或归还）内存。`);
        }
        const args = e.args.map((a) => this.eval(a, scope));
        return this.call(e.name, args, e.line, scope, e.args);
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
            const m = /^%([-0+ ]*)(\d*)(?:\.(\d+))?(l?|z)([dicfsxu%])/.exec(f.slice(i));
            if (!m) throw new CError(e.line, `"${f.slice(i, i + 2)}" is not a printf code. Use %d, %c, %f or %s.`, `"${f.slice(i, i + 2)}" 不是 printf 的格式。可以用 %d、%c、%f、%s。`);
            i += m[0].length - 1;
            if (m[5] === '%') { out += '%'; continue; }
            if (n >= e.args.length) {
                throw new CError(e.line, `printf has ${m[0]} but no value for it after the text.`, `printf 里有 ${m[0]}，但后面没有对应的值。`);
            }
            const argNode = e.args[n];
            const arg = this.eval(e.args[n++], scope);
            if (arg.sobj || arg.type === 'pointer') {
                if (m[5] === 's' && arg.type === 'pointer' && arg.ptr === null) {
                    throw new CError(e.line, `${show(argNode)} is NULL, so %s has no text to print.`, `${show(argNode)} 是 NULL，%s 没有文字可以打印。`);
                }
                this.numVal(arg, argNode);
            }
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

/* ref(obj) / ref(array, i): a pointer argument for program.run (see the comment above run). */
class CRef {
    constructor(target, index) {
        this.target = target;
        this.index = index;
        Object.freeze(this);
    }
}

function ref(target, index) {
    if (index === undefined) {
        if (!target || typeof target !== 'object' || Array.isArray(target)) {
            throw new TypeError('ref(obj) needs one plain object (one struct). For an element of an array write ref(array, i).');
        }
        return new CRef(target, null);
    }
    if (!Array.isArray(target)) throw new TypeError('ref(array, i): the first value must be an array of plain objects.');
    if (!Number.isInteger(index) || index < 0 || index >= target.length) {
        throw new RangeError(`ref(array, ${index}): the array has ${target.length} element(s), 0 to ${target.length - 1}.`);
    }
    return new CRef(target, index);
}

/* a plain JS object -> a C struct of this type (missing members are 0; a member the struct does not have is a mistake) */
function structFromJS(m, def, obj, name) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
        throw new TypeError(`run(): ${name} must be a plain object for ${def.display}.`);
    }
    const names = def.members.map((x) => x.name);
    for (const k of Object.keys(obj)) {
        if (!names.includes(k)) throw new TypeError(`run(): ${def.display} has no member "${k}" (its members: ${names.join(', ')}).`);
    }
    const s = m.newStruct(def, name, null);
    m.zeroStruct(s);
    for (const mem of def.members) {
        if (!(mem.name in obj)) continue;
        const v = obj[mem.name];
        const slot = s.m[mem.name];
        if (mem.isArray) {
            const data = slot.arr.data;
            if (typeof v === 'string' && mem.type === 'char') {
                cstr(v, data.length).forEach((c, k) => { data[k] = c; });
            } else if (Array.isArray(v) && v.length <= data.length) {
                v.forEach((x, k) => { data[k] = toType(Number(x), mem.type); });
            } else {
                throw new TypeError(`run(): ${name}.${mem.name} is ${mem.type} ${mem.name}[${data.length}]: give ${mem.type === 'char' ? 'a string or ' : ''}an array of at most ${data.length} numbers.`);
            }
        } else if (typeof v === 'number') {
            slot.v = toType(v, mem.type);
        } else if (typeof v === 'boolean') {
            slot.v = v ? 1 : 0;
        } else if (typeof v === 'string' && mem.type === 'char' && v.length === 1) {
            slot.v = toType(v.charCodeAt(0), 'char');
        } else {
            throw new TypeError(`run(): ${name}.${mem.name} is a ${mem.type}: give a number.`);
        }
    }
    return s;
}

function structArrayFromJS(m, def, list, name) {
    if (!Array.isArray(list)) throw new TypeError(`run(): ${name} must be an array of plain objects (${def.display} ${name}[]).`);
    const data = list.map((o, i) => structFromJS(m, def, o, `${name}[${i}]`));
    return { type: `struct:${def.key}`, data, name, st: def, frame: null };
}

/* a C struct -> a new plain object: numbers, char arrays as text (up to the first 0, like %s), other arrays as arrays */
function structToJS(s) {
    const out = {};
    for (const mem of s.st.members) {
        const slot = s.m[mem.name];
        if (!mem.isArray) out[mem.name] = slot.v;
        else if (mem.type === 'char') out[mem.name] = jsstr(slot.arr.data.map((c) => (c === undefined ? 0 : c)));
        else out[mem.name] = slot.arr.data.slice();
    }
    return out;
}

function compile(source) {
    const parser = new Parser(tokenize(source));
    const program = parser.parseProgram();
    return {
        program,
        warnings: parser.warnings,
        has(name) { return program.functions.has(name) && !!program.functions.get(name).body; },
        signature(name) { return program.functions.get(name); },
        /* call a function with plain numbers (or arrays of numbers).
           Floor 5 adds structs. What an argument becomes depends on the C parameter it goes to:
             T s            a plain object {id: 1, name: "Ana"} -> a struct (a copy, as in C). Numbers become the
                            member's type (int or double); a string for a char member[N] is stored like cstr(text, N);
                            a JS array fills an int/double member[N]; a one-letter string or a number for a char member.
                            Missing members are 0; a key the struct does not have throws a TypeError.
             T arr[]        an array of plain objects -> an array of structs.
             T *p           ref(obj) -> a pointer to that one struct; ref(arrayOfObjs, i) -> a pointer to element i;
                            null -> NULL. A plain object is taken as ref(obj).
             const char *s  a JS string (text in " "), or null.
           A ref given to a by-value T parameter passes a copy of the struct it names (so nothing changes, as in C).
           Read-back (result.args, never the caller's own objects): a struct argument (by value, or given as
           ref(obj)) comes back as a new plain object (char arrays as text, like jsstr), an array of structs (also
           ref(array, i)) as a new array of plain objects. A by-value argument comes back unchanged.
           result.value: a returned struct is a plain object; a returned pointer is { pointer: true, arg: k, index: i }
           (element i of argument k's array), { pointer: true, arg: k } (argument k's single struct), or
           { pointer: true, global: 'name' } / { pointer: true, global: 'name', index: i } (a global), and null for
           NULL; a returned const char * is the JS string. A pointer to a local variable of the function stops with
           the "it is gone once f() returns" error. Everything else is exactly as before. */
        run(name, args) {
            const m = new Machine(program);
            const fn = program.functions.get(name);
            const holders = [];
            const values = args.map((a, i) => {
                const p = fn?.params?.[i];
                if (p && (isStructType(p.type) || p.ptr)) return argFromJS(m, p, a, i, holders, fn.line);
                return Array.isArray(a)
                    ? { arr: { type: 'int', data: a.slice(), name: fn?.params?.[i]?.name || `arg${i}` }, type: 'array' }   /* errors name it as the student wrote it */
                    : { v: a, type: Number.isInteger(a) ? 'int' : 'double' };
            });
            const result = m.call(name, values, program.functions.has(name) ? program.functions.get(name).line : 1, null);
            /* args after the call: arrays show what the function wrote into them (copies, the caller's arrays are untouched) */
            const after = args.map((a, i) => {
                const h = holders[i];
                if (h && h.kind === 'object') return structToJS(h.holder);
                if (h && h.kind === 'array') return h.holder.data.map(structToJS);
                return Array.isArray(a) ? values[i].arr.data.slice() : a;
            });
            let value = result.v;
            if (result.sobj) value = structToJS(result.sobj);
            else if (result.type === 'pointer') value = pointerToJS(m, result, holders, name, fn.line);
            else if (result.str !== undefined) value = result.str;
            return { value, output: m.output, steps: m.steps, args: after };
        },
    };
}

function argFromJS(m, p, a, i, holders, line) {
    if (p.ptr === 'text') {
        if (typeof a === 'string') return { str: a, type: 'str', v: 0 };
        if (a === null) return m.pointerValue(null, null, false);
        throw new TypeError(`run(): ${p.name} is const char *: give a string or null.`);
    }
    const def = m.structDef(p.type, line);
    if (a instanceof CRef) {
        if (a.index === null) {
            if (p.isArray) throw new TypeError(`run(): ${p.name} is ${def.display} ${p.name}[]: give an array of objects, not ref(obj).`);
            const s = structFromJS(m, def, a.target, p.name);
            holders[i] = { kind: 'object', holder: s };
            return p.ptr ? m.pointerValue({ ref: s, index: null }, def, false) : { sobj: s, type: 'struct', v: 0 };
        }
        const arr = structArrayFromJS(m, def, a.target, p.name);
        holders[i] = { kind: 'array', holder: arr };
        if (p.ptr) return m.pointerValue({ ref: arr, index: a.index }, def, false);
        if (p.isArray) return { arr, type: 'array', v: 0 };
        return { sobj: arr.data[a.index], type: 'struct', v: 0 };
    }
    if (p.ptr) {
        if (a === null) return m.pointerValue(null, def, false);
        if (a && typeof a === 'object' && !Array.isArray(a)) return argFromJS(m, p, new CRef(a, null), i, holders, line);
        throw new TypeError(`run(): ${p.name} is ${def.display} *${p.name}: give ref(obj), ref(array, i) or null.`);
    }
    if (p.isArray) {
        const arr = structArrayFromJS(m, def, a, p.name);
        holders[i] = { kind: 'array', holder: arr };
        return { arr, type: 'array', v: 0 };
    }
    const s = structFromJS(m, def, a, p.name);
    holders[i] = { kind: 'object', holder: s };
    return { sobj: s, type: 'struct', v: 0 };
}

function pointerToJS(m, result, holders, name, line) {
    if (result.ptr === null) return null;
    const { ref: target, index } = result.ptr;
    const at = (o) => (index === null ? o : { ...o, index });
    const k = holders.findIndex((h) => h && h.holder === target);
    if (k >= 0) return at({ pointer: true, arg: k });
    for (const [g, cell] of m.globals.vars) {
        if (cell.arr === target || cell.sobj === target) return at({ pointer: true, global: g });
    }
    m.deref(result, { k: 'call', name }, line, 'x');   /* a local of the function: says it is gone */
    return at({ pointer: true });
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

export { compile, CError, cstr, jsstr, ref };

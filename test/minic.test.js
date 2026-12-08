import * as M from '../src/minic.js';
let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } }
function val(src, fn, args) { return M.compile(src).run(fn, args); }
function err(src, fn, args) { try { M.compile(src).run(fn, args || []); return null; } catch (e) { return e; } }

// arithmetic like C
ok('precedence', val('int f(int w,int n){return w*2+n;}', 'f', [3,7]).value === 13);
ok('int div', val('int f(void){return 7/2;}', 'f', []).value === 3);
ok('neg div', val('int f(void){return -7/2;}', 'f', []).value === -3);
ok('mod', val('int f(void){return -7%3;}', 'f', []).value === -1);
ok('double', val('double f(void){return 7/2.0;}', 'f', []).value === 3.5);
ok('int from double', val('int f(void){double d=3.9; int x=d; return x;}', 'f', []).value === 3);
ok('overflow', val('int f(void){int x=2147483647; x=x+1; return x;}', 'f', []).value === -2147483648);
ok('char arith', val("char f(char c){return c-1;}", 'f', [66]).value === 65);
ok('char wrap', val("char f(void){char c=127; c++; return c;}", 'f', []).value === -128);
ok('or', val('int f(int h){if(h<7||h>=19){return 1;}return 0;}', 'f', [3]).value === 1);
ok('or2', val('int f(int h){if(h<7||h>=19){return 1;}return 0;}', 'f', [12]).value === 0);
ok('and never', val('int f(int h){if(h<7&&h>=19){return 1;}return 0;}', 'f', [3]).value === 0);
ok('for', val('int f(int n){int s=0; for(int i=1;i<=n;i++){s+=i;} return s;}', 'f', [10]).value === 55);
ok('while break', val('int f(void){int i=0; while(1){i++; if(i==5)break;} return i;}', 'f', []).value === 5);
ok('continue', val('int f(void){int s=0; for(int i=0;i<10;i++){if(i%2)continue; s+=i;} return s;}', 'f', []).value === 20);
ok('array param', val('int f(int h[], int n){int b=h[0]; for(int i=1;i<n;i++) if(h[i]>b) b=h[i]; return b;}', 'f', [[150,182,171],3]).value === 182);
ok('array local', val('int f(void){int a[3]={1,2,3}; a[1]=10; return a[0]+a[1]+a[2];}', 'f', []).value === 14);
ok('char string', val('int f(void){char s[]="abc"; return s[1];}', 'f', []).value === 98);
ok('recursion', val('int fact(int n){if(n<=1)return 1; return n*fact(n-1);}', 'fact', [5]).value === 120);
ok('helper', val('int sq(int x){return x*x;} int f(int a){return sq(a)+1;}', 'f', [4]).value === 17);
ok('ternary', val('int f(int a){return a>3?1:2;}', 'f', [5]).value === 1);
ok('printf', val('int f(void){printf("x=%d c=%c f=%.2f s=%s %%\\n", 5, 65, 2.5, "hi"); return 0;}', 'f', []).output === 'x=5 c=A f=2.50 s=hi %\n');
ok('printf width', val('int f(void){printf("[%3d][%-3d][%03d]", 5, 5, 5); return 0;}', 'f', []).output === '[  5][5  ][005]');
ok('compound', val('int f(void){int x=10; x-=3; x*=2; x/=4; x%=3; return x;}', 'f', []).value === 0);
ok('include ignored', val('#include <stdio.h>\n#include "student.h"\nint f(void){return 1;}', 'f', []).value === 1);
ok('globals', val('const int K = 4; int f(void){return K*2;}', 'f', []).value === 8);
ok('bool', val('bool f(int x){return x>2 ? true : false;}', 'f', [3]).value === 1);
ok('prototype then body', val('int g(int x); int f(void){return g(2);} int g(int x){return x+1;}', 'f', []).value === 3);

// friendly errors
let e;
e = err('int f(int w){return w*2\n}', 'f', [1]); ok('missing semi', e && /Missing ;/.test(e.en) && e.line === 1, e && [e.line, e.en]);
e = err('int f(int windows){return windws*2;}', 'f', [1]); ok('typo', e && /Did you mean "windows"/.test(e.en), e && e.en);
e = err('int f(int x){return x；}', 'f', [1]); ok('chinese punct', e && /Chinese punctuation/.test(e.en), e && e.en);
e = err('int f(int x){if(x>1){return 1;}}', 'f', [0]); ok('no return', e && /without a return/.test(e.en), e && e.en);
e = err('int f(void){int x; return x+1;}', 'f', []); ok('uninit', e && /before it has a value/.test(e.en), e && e.en);
e = err('int f(void){while(1){} return 0;}', 'f', []); ok('infinite', e && /never ends/.test(e.en), e && e.en);
e = err('int f(void){int a[3]; a[3]=1; return 0;}', 'f', []); ok('bounds', e && /outside the array/.test(e.en), e && e.en);
e = err('int f(int x){return x/0;}', 'f', [1]); ok('div0', e && /Division by zero/.test(e.en), e && e.en);
e = err('int f(int x){return (x+1;}', 'f', [1]); ok('paren', e && /"\)" is missing/.test(e.en), e && e.en);
e = err('int f(int x){return x;', 'f', [1]); ok('brace', e && /never closed/.test(e.en), e && e.en);
e = err('int f(int x){return g(x);}', 'f', [1]); ok('unknown fn', e && /not declared/.test(e.en), e && e.en);
e = err('int f(int x){return x;}', 'f', [1, 2]); ok('arg count', e && /needs 1 value/.test(e.en), e && e.en);
e = err('int f(int x){for(int i=0,i<3,i++){} return 0;}', 'f', [1]); ok('for commas', e && /separated by ;/.test(e.en), e && e.en);
e = err("int f(void){char c='ab'; return c;}", 'f', []); ok('char lit', e && /exactly one letter/.test(e.en), e && e.en);
e = err('int f(void){printf("%d", 2.5); return 0;}', 'f', []); ok('printf %d double', e && /Use %f/.test(e.en), e && e.en);
const w = M.compile('int f(int x){if(x=5){return 1;} return 0;}').warnings; ok('= in if warns', w.length === 1 && /use "=="/.test(w[0].en));
const w2 = M.compile('int f(int x){if(0<x<10){return 1;} return 0;}').warnings; ok('chain warns', w2.length === 1);
const w3 = M.compile('int f(int x){if(x>1);{return 1;} return 0;}').warnings; ok('if; warns', w3.length === 1);
ok('switch', val('int f(int c){int r=0; switch(c){case 1: r=10; break; case 2: case 3: r=20; break; default: r=-1;} return r;}', 'f', [3]).value === 20);
ok('switch default', val('int f(int c){switch(c){case 1: return 5; default: return 9;}}', 'f', [7]).value === 9);
ok('switch fallthrough', val("int f(char c){int n=0; switch(c){case 'a': n++; case 'b': n++; break;} return n;}", 'f', [97]).value === 2);
ok('leap', val('int f(int y){return (y%4==0 && y%100!=0) || y%400==0;}', 'f', [1900]).value === 0 && val('int f(int y){return (y%4==0 && y%100!=0) || y%400==0;}', 'f', [2000]).value === 1);
// common student mistakes (added after the classroom review)
ok('main may end without return', val('#include <stdio.h>\nint main(void)\n{\n    printf("HELP\\n");\n}', 'main', []).output === 'HELP\n');
ok('#define constant', val('#define SEVEN 7\nint f(int c){return c*2+SEVEN;}', 'f', [3]).value === 13);
e = err('#define SQ(x) x*x\nint f(int c){return 0;}', 'f', [1]); ok('#define with ( ) explained', e && /not supported/.test(e.en), e && e.en);
e = err('#inculde <stdio.h>\nint f(int c){return 0;}', 'f', [1]); ok('#include misspelt', e && /#include/.test(e.en), e && e.en);
e = err('int f(int h){ if (h =< 7) return 1; return 0; }', 'f', [1]); ok('=< explained', e && /Write "<="/.test(e.en), e && e.en);
e = err('int f(int h){ if (h => 7) return 1; return 0; }', 'f', [1]); ok('=> explained', e && /Write ">="/.test(e.en), e && e.en);
e = err('int f(int h){\n\u3000return 1;\n}', 'f', [1]); ok('full-width space', e && /invisible Chinese space/.test(e.en) && e.line === 2, e && e.en);
e = err('int f(int h);\n{\n    return 1;\n}', 'f', [1]); ok('; after function header', e && /Remove the ;/.test(e.en) && e.line === 1, e && [e.line, e.en]);
e = err('int f(int h){\n    Return 1;\n}', 'f', [1]); ok('capital Return', e && /capital letters/.test(e.en), e && e.en);
e = err('int main(void){\n    Printf("HELP");\n}', 'main', []); ok('capital Printf', e && /write "printf"/.test(e.en), e && e.en);
ok('gcc text on missing ;', (err('int f(int w){return w*2\n}', 'f', [1]) || {}).gcc === "expected ';' before '}' token");
console.log(`${pass} passed, ${fail} failed`);

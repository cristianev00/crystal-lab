/* output.ts  -  the OUTPUT window: what the student's program printed, the call lines and the verdicts. */
import type { Bilingual } from '../engine/contract.ts';
import { $ } from './page.ts';

export const esc = (s: unknown): string => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const both = (t: Bilingual): string => `${esc(t.zh)}<span class="en">${esc(t.en)}</span>`;

const log = (): HTMLElement => $('log');

export function idle(): void {
    log().innerHTML = '<div class="idle">运行结果会出现在这里。<span class="en">Results appear here.</span></div>';
}

export function clear(): void {
    log().innerHTML = '';
}

export function add(cls: string, html: string): HTMLDivElement {
    const el = log();
    el.querySelector('.idle')?.remove();
    const div = document.createElement('div');
    div.className = cls;
    div.innerHTML = html;
    el.appendChild(div);
    el.scrollTop = el.scrollHeight;
    return div;
}

export function verdict(kind: string, head: Bilingual, message: Bilingual, line?: number): HTMLDivElement {
    const where = line ? `<span class="where">第 ${line} 行 · Line ${line}</span>` : '';
    return add(
        `verdict ${kind}`,
        `<div class="head">${esc(head.zh)}<span class="en">${esc(head.en)}</span></div><div class="msg">${where}${both(message)}</div>`,
    );
}

/* what the program printed (or the "nothing printed" note) */
export const printed = (text: string): HTMLDivElement =>
    add('printed', esc(text || '（什么也没打印 · nothing printed）'));

/* the student's own main, run like in Dev-C++ */
export const mainPrinted = (out: string): HTMLDivElement =>
    add('printed', `<span class="lbl">你的 main 打印了 · your main printed</span>${esc(out || '（什么也没打印）')}`);

export function callLine(call: string, value: unknown, good: unknown, note?: Bilingual | null): HTMLDivElement {
    const extra = note ? `  <span class="note2">${esc(note.zh)} · ${esc(note.en)}</span>` : '';
    return add('call', `${esc(call.padEnd(18))}→ <b>${esc(String(value).padEnd(6))}</b> ${good ? '✓' : '✗'}${extra}`);
}

export function scrollToEnd(): void {
    const el = log();
    el.scrollTop = el.scrollHeight;
}

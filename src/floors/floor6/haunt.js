/* haunt.js - the Keeper at the student's own computer: it edits the code, steals the mouse pointer, steals the keyboard.
   THE RULE: the student's code is never touched. While it is in the editor the student sees a copy drawn over it, the
   keyboard and mouse go to this file instead of the page, and free() always gives everything back exactly as it was. */
const $ = (id) => document.getElementById(id);
export function createHaunt({ wait, A, editor }) {
    const code = $('code'); let on = false, copy = null, onKey = null, focusBack = false; const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
    const eat = (e) => {
        if (e.type.startsWith('pointermove') || e.type === 'mousemove') { mouse.x = e.clientX; mouse.y = e.clientY; }
        if (!on) return;
        if (['keydown', 'pointerdown'].includes(e.type) && !e.repeat && !['Control', 'Alt', 'Meta'].includes(e.key)) onKey?.();
        if (e.type === 'pointermove') return; /* looking around still works */
        e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault();
    };
    for (const t of ['keydown', 'keypress', 'keyup', 'beforeinput', 'paste', 'pointermove', 'pointerdown', 'mousedown', 'pointerup', 'click', 'dblclick', 'contextmenu']) addEventListener(t, eat, { capture: true });
    const arrow = document.createElement('div'); arrow.id = 'thief'; arrow.hidden = true;
    arrow.innerHTML = '<svg width="20" height="28" viewBox="0 0 20 28"><path d="M1 1v21l5-4.6 3.4 7.8 3.6-1.6-3.4-7.6H17z" fill="#fff" stroke="#000" stroke-width="1.3" stroke-linejoin="round"/></svg>'; document.body.append(arrow);

    function take() { on = true; focusBack = code.contains(document.activeElement); document.activeElement?.blur?.(); document.body.classList.add('haunted'); }
    function cover() {
        const real = code.querySelector('.cm-editor'), top = real.querySelector('.cm-scroller').scrollTop; copy = real.cloneNode(true); copy.id = 'ghost-code'; copy.setAttribute('aria-hidden', 'true'); copy.querySelector('.cm-content').removeAttribute('contenteditable');
        copy.querySelector('.cm-cursorLayer')?.remove(); copy.querySelector('.cm-selectionLayer')?.remove(); code.append(copy); copy.querySelector('.cm-scroller').scrollTop = top; return [...copy.querySelectorAll('.cm-line')];
    }
    function free() { if (!on) return; on = false; onKey = null; copy?.remove(); copy = null; arrow.hidden = true; $('fight')?.remove(); document.body.classList.remove('haunted', 'stolen', 'struck'); if (focusBack) editor.focus(); }
    const key = () => A.tick(0.28 + Math.random() * 0.15, 0.3, Math.random() < 0.3);

    return {
        get on() { return on; }, free,
        /* one line appears under your code and fades. Nothing is taken from you: you can go on typing */
        async whisper(text) {
            const p = document.createElement('div'); p.id = 'murmur'; p.setAttribute('aria-hidden', 'true'); code.append(p); try { for (const ch of text) { p.textContent += ch; key(); await wait(0.09); } await wait(2.6); p.classList.add('gone'); await wait(1.2); } catch { /* another part of the story began */ } finally { p.remove(); }
        },
        /* the code window turns into a dark screen, and something is reflected in it, behind you */
        async reflect(img) {
            take(); const m = document.createElement('div'); m.id = 'mirror'; m.innerHTML = '<div></div>'; const f = document.createElement('canvas'); f.width = f.height = 512; f.getContext('2d').drawImage(img, 0, 0); m.firstChild.append(f); document.querySelector('.code-win').append(m);
            try { A.tick(0.8, 0, true); A.hush(0.08, 0.05); await wait(0.9); m.classList.add('see'); await wait(2.3); A.breath(0.5); m.classList.add('near'); await wait(1.5); } finally { m.remove(); A.hush(1, 0.2); A.tick(0.6, 0); free(); }
        },
        /* it changes a line in front of you. edit(text) -> { keep, add }: what stays, what it types instead. note: if no such line */
        async rewrite(find, add, hold) {
            take();
            try {
                const lines = cover(), line = lines.find((l) => find.test(l.textContent)) ?? lines.filter((l) => l.textContent.trim()).at(-1); let text = line.textContent; const keep = (find.exec(text)?.[1] ?? `${text}  `).length;
                const draw = (s, mine) => { line.replaceChildren(document.createTextNode(s.slice(0, keep))); const b = document.createElement('span'); b.className = mine ? 'ghost-ink' : ''; b.textContent = s.slice(keep); const c = document.createElement('span'); c.className = 'ghost-caret'; line.append(b, c); };
                draw(text, false); line.scrollIntoView({ block: 'nearest' }); A.hush(0.15, 0.1); await wait(1.1);
                while (text.length > keep) { text = text.slice(0, -1); draw(text, false); key(); await wait(text.length - keep > 8 ? 0.035 : 0.12); } await wait(0.5);
                for (const ch of add) { text += ch; draw(text, true); key(); await wait(0.07 + Math.random() * 0.12); }
                await hold();
            } finally { A.hush(1, 0.2); free(); }
        },
        /* the pointer is pulled away from RUN. to() -> where it is dragged; meanwhile(): what happens when it arrives */
        async pointer(to, meanwhile) {
            take(); document.body.classList.add('stolen'); arrow.hidden = false;
            try {
                const a = { ...mouse }, b = to(); let x = a.x, y = a.y; const put = () => { arrow.style.transform = `translate(${x}px,${y}px)`; }; put();
                for (let i = 0; i < 16; i++) { x = a.x + (Math.random() - 0.5) * i * 0.7; y = a.y + (Math.random() - 0.5) * i * 0.7; put(); await wait(0.03); } A.scrape(1.6, 0.5, -0.5);
                /* you can pull against it. It is stronger */
                for (let k = 0; k < 1; k += 0.012) { const e = k * k * (3 - 2 * k), pull = 0.22 * (1 - k); x = a.x + (b.x - a.x) * e + (mouse.x - a.x) * pull; y = a.y + (b.y - a.y) * e + (mouse.y - a.y) * pull + Math.sin(k * 40) * 3; put(); await wait(0.028); }
                await meanwhile();
            } finally { free(); }
        },
        /* it types over everything; only hitting keys pushes it back. true = you won */
        async fight(words, label) {
            take(); document.body.classList.add('struck');
            try {
                const lines = cover(), was = lines.map((l) => l.textContent), html = lines.map((l) => l.innerHTML), room = was.map((s) => Math.max(s.length, 54)), total = room.reduce((a, b) => a + b, 0);
                const box = document.createElement('div'); box.id = 'fight'; box.innerHTML = `<b>${label[0]}</b><span class="en">${label[1]}</span><div><i></i></div>`; code.append(box); box.hidden = true;
                let p = 0, hits = 0, shown = -1, clack = 0; onKey = () => { if (box.hidden) return; p = Math.max(0, p - 0.042); hits++; A.knock(0.2, 0.12); box.classList.toggle('hit'); };
                const draw = () => {
                    const n = Math.round(p * total); if (n === shown) return; shown = n; let left = n;
                    for (let i = lines.length - 1; i >= 0; i--) { const m = Math.min(room[i], left); left -= m; if (!m) { if (lines[i].dataset.mine) { lines[i].innerHTML = html[i]; delete lines[i].dataset.mine; } continue; } lines[i].dataset.mine = 1; const keep = was[i].slice(0, Math.max(0, room[i] - m)); const g = document.createElement('span'); g.className = 'ghost-ink'; g.textContent = Array.from({ length: Math.ceil(m / 2) }, (_, q) => words[(i * 3 + q) % words.length]).join(''); lines[i].replaceChildren(document.createTextNode(keep), g); }
                    box.querySelector('i').style.width = `${p * 100}%`;
                };
                A.hush(0.2, 0.05); await wait(0.9); A.hush(1, 0.1);
                /* it is in before you know it */
                for (let t = 0; t < 1.5; t += 0.05) { p = 0.5 * (t / 1.5); draw(); key(); await wait(0.05); } box.hidden = false;
                for (let t = 0; p > 0 && p < 1; t += 0.05) { p = Math.min(1, p + 0.05 * (0.11 + t * 0.004)); draw(); if (++clack % 2) key(); await wait(0.05); }
                draw(); onKey = null; await wait(p >= 1 ? 0.5 : 0.25); return p < 1;
            } finally { free(); }
        },
    };
}

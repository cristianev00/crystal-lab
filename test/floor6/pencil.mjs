/* Turns room screenshots into pencil drawings (colour dodge + edges + hatching), 480x270 WebP. node pencil.mjs <out> name=file.png ... */
import { chromium } from '@playwright/test'; import { readFileSync, writeFileSync } from 'node:fs';
const [, , out, ...list] = process.argv; const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage();
for (const item of list) { const [name, file] = item.split('=');
    const url = await p.evaluate(async (src) => {
        const im = new Image(); im.src = src; await im.decode(); const W = 480, H = 270, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.filter = 'grayscale(1) brightness(2.4) contrast(1.05)'; g.drawImage(im, 0, 0, W, H); const d = g.getImageData(0, 0, W, H), L = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L[i] = d.data[i * 4];
        g.filter = 'blur(7px)'; g.drawImage(c, 0, 0); const bl = g.getImageData(0, 0, W, H).data; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, at = (a, e) => L[Math.min(H - 1, Math.max(0, y + e)) * W + Math.min(W - 1, Math.max(0, x + a))]; const ed = Math.hypot(at(1, 0) - at(-1, 0), at(0, 1) - at(0, -1)); const local = L[i] / (bl[i * 4] + 12); let v = 236 - Math.min(170, ed * 3.2) - Math.max(0, 1 - local) * 110; const t = Math.min(1, bl[i * 4] / 150), h = ((x + y * 0.8) % 5) / 5; if (t < 0.75) v -= (0.75 - t) * 85 * (h < 0.45 ? 1 : 0.25); if (t < 0.35 && ((x - y * 0.9 + 4000) % 6) < 2) v -= 26; v += (r() - 0.5) * 30; const e = Math.min(x, y, W - 1 - x, H - 1 - y) + (r() - 0.5) * 9; if (e < 16) v += (235 - v) * (1 - Math.max(0, e) / 16); v = Math.max(22, Math.min(240, v)); d.data[i * 4] = v; d.data[i * 4 + 1] = v * 0.965; d.data[i * 4 + 2] = v * 0.89; }
        g.filter = 'none'; g.putImageData(d, 0, 0); return c.toDataURL('image/webp', 0.72);
    }, `data:image/png;base64,${readFileSync(file, 'base64')}`);
    const buf = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`${out}/drawing-${name}.webp`, buf); console.log(name, buf.length); }
await b.close();

/* node sheet.mjs <dir> <prefix> <out.png> [from] [to]: the pictures of a run on one page */
import { chromium } from '@playwright/test'; import { readdirSync, readFileSync } from 'node:fs';
const [, , dir, pre, out, a = 0, z = 999] = process.argv; const f = readdirSync(dir).filter((x) => x.startsWith(pre)).sort().slice(Number(a), Number(z));
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: 1600, height: 400 } });
await p.setContent(`<body style="margin:0;background:#444;display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:3px;color:#fff;font:12px sans-serif">${f.map((x) => `<div>${x}<img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(`${dir}/${x}`, 'base64')}"></div>`).join('')}`); await p.waitForTimeout(500); await p.screenshot({ path: out, fullPage: true }); await b.close();

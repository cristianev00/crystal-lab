import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comparePng } from '../../scripts/golden/png-compare';
import { type StaticServer, serveStatic } from '../../scripts/golden/static-server';

/* The two small tools behind `pnpm golden:shots`: the static server (127.0.0.1 only, never outside its folder) and the
   pixel compare. The browser part itself is not tested here; `pnpm golden:shots:check` is that test. */

function get(origin: string, rawPath: string): Promise<{ status: number; type: string | undefined; body: string }> {
    return new Promise((resolve, reject) => {
        const { port } = new URL(origin);
        /* http.request keeps the path as written, so "%2e%2e" reaches the server as a real ".." after decoding */
        http.get({ host: '127.0.0.1', port, path: rawPath }, (res) => {
            let body = '';
            res.setEncoding('utf8');
            res.on('data', (chunk) => {
                body += chunk;
            });
            res.on('end', () => resolve({ status: res.statusCode ?? 0, type: res.headers['content-type'], body }));
        }).on('error', reject);
    });
}

describe('static server', () => {
    let dir: string;
    let server: StaticServer;
    beforeAll(async () => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'static-server-test-'));
        fs.mkdirSync(path.join(dir, 'site'));
        fs.writeFileSync(path.join(dir, 'site', 'index.html'), '<h1>hello</h1>');
        fs.writeFileSync(path.join(dir, 'secret.txt'), 'not for the browser');
        server = await serveStatic(path.join(dir, 'site'));
    });
    afterAll(async () => {
        await server.close();
        fs.rmSync(dir, { recursive: true, force: true });
    });

    it('listens on 127.0.0.1', () => {
        expect(server.origin).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    });

    it('serves index.html at / with the right type', async () => {
        const res = await get(server.origin, '/');
        expect(res.status).toBe(200);
        expect(res.type).toContain('text/html');
        expect(res.body).toBe('<h1>hello</h1>');
    });

    it('answers 404 for a file that is not there', async () => {
        expect((await get(server.origin, '/nope.js')).status).toBe(404);
    });

    it('does not leave its folder', async () => {
        /* an encoded slash is not a path separator to the URL parser, so only the server's own check can stop it: 403 */
        const encodedSlash = await get(server.origin, '/..%2fsecret.txt');
        expect(encodedSlash.status).toBe(403);
        expect(encodedSlash.body).not.toContain('not for the browser');
        /* an encoded dot is folded into the path by the URL parser; either way the secret must not come out */
        for (const raw of ['/%2e%2e/secret.txt', '/..%2f..%2fsecret.txt']) {
            const res = await get(server.origin, raw);
            expect([403, 404]).toContain(res.status);
            expect(res.body).not.toContain('not for the browser');
        }
    });
});

function solid(
    width: number,
    height: number,
    rgb: [number, number, number],
    patch?: { n: number; rgb: [number, number, number] },
): Buffer {
    const png = new PNG({ width, height });
    for (let i = 0; i < width * height; i++) {
        const [r, g, b] = patch && i < patch.n ? patch.rgb : rgb;
        png.data.set([r, g, b, 255], i * 4);
    }
    return PNG.sync.write(png);
}

describe('png compare', () => {
    const base = solid(40, 25, [100, 100, 100]);

    it('finds nothing in two equal pictures', () => {
        const d = comparePng(base, solid(40, 25, [100, 100, 100]));
        expect(d).toMatchObject({ sameSize: true, differing: 0, ratio: 0, maxChannelChange: 0 });
    });

    it('ignores a change inside the channel tolerance', () => {
        const d = comparePng(base, solid(40, 25, [120, 100, 100]));
        expect(d.differing).toBe(0);
        expect(d.maxChannelChange).toBe(20);
    });

    it('counts the pixels that moved further than the tolerance', () => {
        const d = comparePng(base, solid(40, 25, [100, 100, 100], { n: 100, rgb: [200, 100, 100] }));
        expect(d.differing).toBe(100);
        expect(d.ratio).toBeCloseTo(0.1, 10);
        expect(d.maxChannelChange).toBe(100);
        expect(d.diffImage).not.toBeNull();
    });

    it('reports the average shift of a picture that got lighter everywhere, though no pixel moved far', () => {
        const d = comparePng(base, solid(40, 25, [110, 110, 110]));
        expect(d.differing).toBe(0);
        expect(d.meanShift).toBeCloseTo(10, 10);
        expect(comparePng(base, solid(40, 25, [90, 90, 90])).meanShift).toBeCloseTo(-10, 10);
    });

    it('lets changes that go up and down cancel in the average shift', () => {
        const png = new PNG({ width: 40, height: 25 });
        for (let i = 0; i < 40 * 25; i++) png.data.set(i % 2 === 0 ? [120, 120, 120, 255] : [80, 80, 80, 255], i * 4);
        const d = comparePng(base, PNG.sync.write(png));
        expect(d.differing).toBe(0);
        expect(d.meanShift).toBeCloseTo(0, 10);
    });

    it('reports a different size as a complete difference', () => {
        const d = comparePng(base, solid(41, 25, [100, 100, 100]));
        expect(d).toMatchObject({ sameSize: false, ratio: 1, diffImage: null });
    });
});

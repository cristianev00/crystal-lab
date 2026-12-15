/* Floor 6, the last one: one offline HTML file. It has its own page (index.html) and build, so Floors 1-5 build exactly as before.
   pnpm build:floor6 */
import path from 'node:path';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
const here = import.meta.dirname;
export default defineConfig({
    root: here,
    base: './',
    plugins: [
        {
            /* Felix's body code asks for Floor 5's art (pictures, films); Floor 6 only needs his model */
            name: 'only-felix',
            enforce: 'pre',
            resolveId: (s, from) => (s === './art.ts' && from?.includes('floor5/kit/felixModel') ? path.join(here, 'art.js') : null),
        },
        {
            /* as vite.config.js does for Floor 5: src/engine/run.ts gets this floor's interpreter (int pointers) */
            name: 'floor6-minic',
            enforce: 'pre',
            resolveId: (s, from) => (s === '../minic.js' && from?.includes('src/engine/run') ? path.join(here, 'minic.js') : null),
        },
        viteSingleFile(),
    ],
    build: { outDir: path.resolve(here, '../../../dist-floor6'), emptyOutDir: true, assetsInlineLimit: 100000000, chunkSizeWarningLimit: 9000 },
});

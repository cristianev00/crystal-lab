import path from 'node:path';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/* One self-contained index.html per floor: it opens by double-click, offline, from a USB stick.
   VITE_FLOOR picks the floor (unset = Floor 1). Each floor has its own entry, src/entries/floorN.ts, so a build only
   carries that floor's rooms, models and sounds: index.html names Floor 1's entry and this plugin swaps it. */
const FLOORS = ['1', '2', '3', '4', '5'];

function floorEntry() {
    const floor = process.env.VITE_FLOOR || '1';
    if (!FLOORS.includes(floor)) throw new Error(`VITE_FLOOR=${floor}: there is no src/entries/floor${floor}.ts`);
    return {
        name: 'floor-entry',
        transformIndexHtml: {
            order: 'pre',
            handler: (html) => {
                if (!html.includes('/src/entries/floor1.ts')) throw new Error('index.html must load /src/entries/floor1.ts');
                return html.replace('/src/entries/floor1.ts', `/src/entries/floor${floor}.ts`);
            },
        },
    };
}

/* Floor 5 runs a copy of the interpreter that adds structs (src/floors/floor5/minic.js). Only when VITE_FLOOR=5, every
   import of src/minic.js (src/engine/run.ts imports '../minic.js') is sent to that copy. For any other floor this
   plugin is not added at all, so Floors 1-4 build exactly as before and src/minic.js stays theirs. */
function floor5Minic() {
    const original = path.resolve(import.meta.dirname, 'src/minic.js');
    const copy = path.resolve(import.meta.dirname, 'src/floors/floor5/minic.js');
    return {
        name: 'floor5-minic',
        enforce: 'pre',
        resolveId(source, importer) {
            if (!importer || !/(^|\/)minic(\.js)?$/.test(source)) return null;
            const target = path.resolve(path.dirname(importer.split('?')[0]), source);
            return target === original || `${target}.js` === original ? copy : null;
        },
    };
}

export default defineConfig({
    base: './',
    plugins: [floorEntry(), ...(process.env.VITE_FLOOR === '5' ? [floor5Minic()] : []), viteSingleFile()],
    build: { outDir: 'dist', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 4000 },
});

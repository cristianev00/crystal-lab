import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/* One self-contained index.html per floor: it opens by double-click, offline, from a USB stick.
   VITE_FLOOR picks the floor (unset = Floor 1). Each floor has its own entry, src/entries/floorN.ts, so a build only
   carries that floor's rooms, models and sounds: index.html names Floor 1's entry and this plugin swaps it. */
const FLOORS = ['1', '2', '3', '4'];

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

export default defineConfig({
    base: './',
    plugins: [floorEntry(), viteSingleFile()],
    build: { outDir: 'dist', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 4000 },
});

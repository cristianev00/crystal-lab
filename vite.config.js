import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/* One self-contained index.html: it opens by double-click, offline, from a USB stick. */
export default defineConfig({
    base: './',
    plugins: [viteSingleFile()],
    build: { outDir: 'dist', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 4000 },
});

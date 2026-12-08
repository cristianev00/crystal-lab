/* env.d.ts  -  ambient types for the engine.
   - vite/client: import.meta.glob, import.meta.env, `?url` and `?raw` imports.
   - three.js 0.187 ships no type declarations and @types/three is not installed (the lockfile is frozen), so the
     engine sees three and its examples as `any`. The few shapes the engine relies on are written out where they
     are used (render/stage.ts). Replace these two lines with @types/three when it is added. */
/// <reference types="vite/client" />

declare module 'three';
declare module 'three/examples/jsm/*';

interface ImportMetaEnv {
    readonly VITE_FLOOR?: string;
}

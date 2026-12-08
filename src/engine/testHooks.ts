/* testHooks.ts  -  window.__THREE_GAME_TEST_HOOKS__, for the QA inspector, the golden screenshots and the e2e
   playthroughs: jump to a room without playing through, take a picture, reach the stage. Same names as before. */

import type { Stage } from './render/stage.ts';
import type { PlayableRoom } from './rooms.ts';

export interface TestHooks {
    setState(name: string): Promise<{ state: string }>;
    snapshot(): string | null;
    stage(): Stage;
    lowQuality(): void;
    camera(): { rest: { x: number; y: number; z: number }; look: number[]; home: boolean };
}

export function installTestHooks(
    stage: Stage,
    rooms: readonly PlayableRoom[],
    goTo: (room: PlayableRoom) => Promise<void>,
): TestHooks {
    const hooks: TestHooks = {
        async setState(name) {
            const m = /^level(\d+)$/.exec(name);
            const target = m && rooms.find((l) => l.id === Number(m[1]));
            if (!target) throw new Error(`unknown state ${name}`);
            await goTo(target);
            return { state: name };
        },
        snapshot: () => stage.snapshot(),
        stage: () => stage,
        lowQuality: () => stage.setLowQuality(),
        camera: () => ({
            rest: { ...stage.rest },
            look: stage.look.toArray().map((v: number) => +v.toFixed(2)),
            home: !!stage.home,
        }),
    };
    (window as unknown as { __THREE_GAME_TEST_HOOKS__: TestHooks }).__THREE_GAME_TEST_HOOKS__ = hooks;
    return hooks;
}

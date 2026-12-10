/* scares.ts  -  Floor 5's frights follow the header's 惊吓 开/关 switch (engine/game.ts writes the key the manifest
   names) and #calm in the URL; never while code runs. Floor 4's kit/scares.ts reads escape4.scares, so Floor 5 has
   its own key. */
import { isCalm } from '../../../engine/flags.ts';

export const SCARES_KEY = 'escape5.scares';

export function scaresOn(): boolean {
    if (isCalm()) return false;
    try {
        return localStorage.getItem(SCARES_KEY) !== 'off';
    } catch {
        return true;
    }
}

/* the Run button is disabled while the student's code runs and the room plays it */
export const codeRunning = (): boolean => !!(document.getElementById('run') as HTMLButtonElement | null)?.disabled;

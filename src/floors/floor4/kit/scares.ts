/* scares.ts  -  Floor 4's frights follow the header's 惊吓 开/关 switch (engine/game.ts writes the key named in the
   manifest) and #calm in the URL. A fright never comes while code runs. */
import { isCalm } from '../../../engine/flags.ts';

export const SCARES_KEY = 'escape4.scares';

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

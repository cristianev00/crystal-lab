/* notebook.ts  -  the clue notebook. A room fires window event 'clue-found' (detail: { zh, en }) when the student
   finds its clue; the clue is saved per room under 'clues' (cleared with the progress) and stays in the task box. */
import type { Bilingual } from './contract.ts';
import type { Store } from './store.ts';

export interface Notebook {
    /* the clue found in this room, if any */
    clue(roomId: number): Bilingual | undefined;
}

export function createNotebook(
    store: Store,
    currentRoom: () => { id: number } | null,
    onFound: (clue: Bilingual) => void,
): Notebook {
    window.addEventListener('clue-found', (e) => {
        const all = store.get<Record<number, Bilingual>>('clues', {});
        all[(currentRoom() as { id: number }).id] = (e as CustomEvent<Bilingual>).detail;
        store.set('clues', all);
        onFound((e as CustomEvent<Bilingual>).detail);
    });
    return {
        clue: (roomId) => store.get<Record<number, Bilingual>>('clues', {})[roomId],
    };
}

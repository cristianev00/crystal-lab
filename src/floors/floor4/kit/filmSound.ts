/* filmSound.ts  -  who plays the films' sound beds for kit/reel.ts. kit/samples.ts registers itself here when it loads
   (it always has by the time a film plays: the stations and the arrivals use it), so reel.ts needs no audio import
   and stays importable where there is no window (the unit tests import kit/ending.ts in plain Node). Pure. */

export interface FilmBed {
    stop(fade?: number): void;
}
export interface FilmSoundPlayer {
    prefetch(...names: string[]): void;
    /* null: cannot play now (not decoded yet, sound off, #calm) */
    play(name: string, o: { offset?: number }): FilmBed | null;
}

let player: FilmSoundPlayer | null = null;
export function useFilmSound(p: FilmSoundPlayer | null): void {
    player = p;
}
export const filmSound = (): FilmSoundPlayer | null => player;

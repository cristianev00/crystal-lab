/* sampleNames.ts  -  every recorded sound Floor 5 asks for by name (files in src/floors/floor5/media/, without .mp3),
   and how loud each one plays. Pure (no audio, no DOM), so a unit test can check that every name here has its file
   and every file is used.

   Sources (artifacts/media-requests-floor5.md; media-in/floor5 holds the raw files): ElevenLabs for the voices,
   effects and ambience; the music was made locally with Google Magenta RealTime 2 small (CC-BY 4.0: credited on the
   ending card). The files are loudness-normalised per category by scripts/assets/floor5-audio.ts (voice -16 LUFS,
   effects -18, ambience -30, music -24); LEVEL is the gain each plays at on top of that. */

export const SAMPLE = {
    /* the night watchman, far off, now and then in every room: the 梆子 knocks in groups (the watch of the night), then
       the call 「天干物燥，小心火烛」 (recorded once, without the hour: the knocks give the hour) */
    bangziA: 'sfx-bangzi-a',
    bangziB: 'sfx-bangzi-b',
    watchman: 'voice-watchman',
    /* room 1 */
    lanternLight: 'sfx-lantern-light',
    /* room 2 */
    abacus: 'sfx-abacus-run',
    brush: 'sfx-brush',
    /* room 3 */
    incense: 'sfx-incense-light',
    /* room 4 */
    bell: 'sfx-bell-ting',
    curtain: 'sfx-curtain',
    /* room 5 */
    stageCurtain: 'sfx-stage-curtain',
    /* the 后堂 and its finale */
    lockClick: 'sfx-lock-click',
    boxOpen: 'sfx-box-open',
    letter: 'sfx-letter',
    fatherLine1: 'voice-father-1',
    fatherLine2: 'voice-father-2',
    musicFinale: 'music-finale',
    /* under the rooms */
    ambCourtyard: 'amb-courtyard',
    ambCave: 'amb-cave',
    ambAncestral: 'amb-ancestral',
    musicRooms: 'music-rooms',
} as const;

export type SampleName = (typeof SAMPLE)[keyof typeof SAMPLE];

export const allSampleNames = (): string[] => [...Object.values(SAMPLE)].sort();

/* the key each music file is in (Clara's eight notes are played over music-finale in its key) */
export const MUSIC_KEY = { 'music-rooms': 'C', 'music-finale': 'G' } as const;

/* the gain each plays at (starting values; scripts/assets/floor5-audio.ts prints the measured loudness) */
export const LEVEL: Record<string, number> = {
    'sfx-bangzi-a': 0.35,
    'sfx-bangzi-b': 0.35,
    'voice-watchman': 0.3,
    'sfx-lantern-light': 0.55,
    'sfx-abacus-run': 0.6,
    'sfx-brush': 0.5,
    'sfx-incense-light': 0.5,
    'sfx-bell-ting': 0.5,
    'sfx-curtain': 0.55,
    'sfx-stage-curtain': 0.6,
    'sfx-lock-click': 0.6,
    'sfx-box-open': 0.65,
    'sfx-letter': 0.55,
    'voice-father-1': 0.75,
    'voice-father-2': 0.75,
    'music-finale': 0.7,
    'amb-courtyard': 0.35,
    'amb-cave': 0.35,
    'amb-ancestral': 0.35,
    'music-rooms': 0.35,
};

export const levelOf = (name: string): number => LEVEL[name] ?? 0.6;

/* sampleNames.ts  -  every recorded sound Floor 5 asks for by name (files in src/floors/floor5/media/, without .mp3),
   and how loud each one plays. Pure (no audio, no DOM), so a unit test can check that every name here has its file
   and every file is used (test/floor5/media.test.ts).

   Sources (artifacts/media-requests-floor5.md; media-in/floor5 holds the raw files): ElevenLabs for the voices,
   effects and ambience; the music was made locally with Google Magenta RealTime 2 small (CC-BY 4.0: media/LICENSE.txt
   has the credit line the ending card must show).

   The files are loudness-normalised per category by scripts/assets/floor5-audio.ts (voice -16 LUFS, effects -18,
   ambience -30, music -24; it prints what it measured); LEVEL is the gain each plays at on top of that, so the
   categories sit under each other as Floor 4's do (file loudness + gain, before the speaker filters):
     the father's lines ≈ -18.6 (Floor 4's Felix -18.5), the watchman far off ≈ -27 (Floor 4's far horn -29),
     the 梆子 knocks ≈ -33 (short and far: their peaks, -11 and -12.5 dBFS, sit 2-4 dB over the watchman's voice, which
     is how they are heard first), effects ≈ -22.6…-31 (stage curtain -22.6, bell -24.4, brush -25.2, abacus and lantern
     -25.3, box -26.3, curtain -27.6, letter -29.4, the lock's click -31), the finale's music ≈ -27.5 and the rooms'
     music ≈ -32.6 (Floor 4: -27.5 and -32), the ambience beds ≈ -39.4 (Floor 4: -39.5).
   Nine effects came out of the converter more than 2.5 dB under -18: their peaks stand 18 to 37 dB over their
   loudness (a strike, a click, crackles), so at -18 they would have passed -1.5 dBTP by more than the 3 dB the
   converter will limit, and it limited and cut the gain instead: the incense -36.9 (four crackles, 37 dB), the lock's
   click -29.1, the letter -25.0, the knocks -24.4 and -22.3, the curtain -24.5, the box -22.6, the lantern -22.2, the
   abacus -20.9. LEVEL makes up part of that where the player needs to hear the sound (the curtain, lantern, lock and
   letter are louder than the starting values of this file were); the incense stays soft (-39.4: a flame catching; its
   peaks are as high as the other effects', 14 dB under them by LUFS).
   The engine's main volume has no limiter, so every one-shot's peak (the file's plus LEVEL) is kept at or under
   -3 dBFS: a sound over the music and a bed cannot clip. */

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
    /* a quiet narrator as the clock appears: 「送钟……送终。舅舅是外国人，他不知道。」 */
    clockLine: 'voice-clock-line',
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

/* the gain each plays at (see the top of this file) */
export const LEVEL: Record<string, number> = {
    /* the watchman, far off: the knocks short and dry (b, the two quick ones, a little softer than a), the call */
    'sfx-bangzi-a': 0.35,
    'sfx-bangzi-b': 0.3,
    'voice-watchman': 0.3,
    'sfx-lantern-light': 0.7,
    'sfx-abacus-run': 0.6,
    'sfx-brush': 0.5,
    'sfx-incense-light': 0.75,
    'sfx-bell-ting': 0.5,
    'sfx-curtain': 0.7,
    'sfx-stage-curtain': 0.6,
    /* the narrator: close, a little under the father's lines */
    'voice-clock-line': 0.7,
    'sfx-lock-click': 0.8,
    'sfx-box-open': 0.65,
    'sfx-letter': 0.6,
    /* the father close: clear over the finale's music */
    'voice-father-1': 0.8,
    'voice-father-2': 0.8,
    'music-finale': 0.7,
    'amb-courtyard': 0.35,
    'amb-cave': 0.35,
    'amb-ancestral': 0.35,
    'music-rooms': 0.4,
};

export const levelOf = (name: string): number => LEVEL[name] ?? 0.6;

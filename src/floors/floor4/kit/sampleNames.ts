/* sampleNames.ts  -  every recorded sound Floor 4 asks for by name (files in src/floors/floor4/media/, without .mp3),
   and how loud each one plays. Pure (no audio, no DOM), so a unit test can check that every name here has its file
   and every file is used (test/floor4/media.test.ts).

   The files are loudness-normalised per category by scripts/assets/floor4-audio.ts (voice -16 LUFS, sound effects
   -18, ambience -30, music -24); LEVEL is the gain each plays at on top of that, so the categories sit under each
   other (file loudness + gain, before the speaker filters): announcements ≈ -21 LUFS, station names ≈ -22, the far
   announcement in room 5 ≈ -30, effects ≈ -21…-26 (the footsteps -33, soft), the finale's music ≈ -27.5, the rooms'
   music ≈ -32 (-40 while ducked; Floor 2's music plays at ≈ -29.5), the ambience bed ≈ -39.5; Felix ≈ -18.5 (his hum ≈ -26, his sigh ≈ -24), the far horn ≈ -29, the films' beds
   ≈ -24.5 (the scare's -26). Three effects came out
   of the converter quieter than -18 because their peaks were limited (flapboard -24.4, footsteps -27.4, gate -20.1). */
import { recordedStations } from './stations.ts';

export const SAMPLE = {
    /* room 1 */
    flapboard: 'sfx-flapboard',
    /* room 2 */
    printer: 'sfx-printer',
    /* room 5 */
    arriving: 'announcer-arriving',
    broken: 'announcer-broken',
    doors: 'sfx-train-doors',
    hornFar: 'sfx-horn-far',
    /* Felix: his thanks in the finale, a hum when his silhouette is seen (now and then), a sigh as he stands up from
       room 5's bench */
    felixThanks: 'felix-thanks',
    felixHum: 'felix-hum',
    felixSigh: 'felix-sigh',
    /* room 6 and its finale */
    shutter: 'sfx-shutter',
    clockbell: 'sfx-clockbell',
    midnight: 'announcer-midnight',
    gate: 'sfx-gate',
    trainArrive: 'sfx-train-arrive',
    boarding: 'announcer-boarding',
    footsteps: 'sfx-footsteps',
    departing: 'announcer-departing',
    trainLeave: 'sfx-train-leave',
    musicFinale: 'music-finale',
    /* under the rooms */
    ambHall: 'amb-hall',
    ambPlatform: 'amb-platform',
    musicRooms: 'music-rooms',
    /* the four films' sound beds (kit/reel.ts FILM_SOUND) */
    filmOpening: 'film-opening',
    filmFlashback: 'film-flashback',
    filmHome: 'film-home',
    filmScare: 'film-scare',
} as const;

/* Felix's hum when you see his silhouette (kit/station.ts): now and then, not every time (k: a random number 0..1) */
export const HUM_CHANCE = 0.35;
export const humsNow = (k: number): boolean => k < HUM_CHANCE;

/* the sound bed each film (kit/art.ts FilmName) plays in step with its picture (kit/reel.ts) */
export const FILM_SOUND: Record<string, string> = {
    'opening-station': SAMPLE.filmOpening,
    'flashback-1936': SAMPLE.filmFlashback,
    'ending-home': SAMPLE.filmHome,
    'scare-window': SAMPLE.filmScare,
};

export type SampleName = (typeof SAMPLE)[keyof typeof SAMPLE] | `station-${string}`;

/* the voice saying a station name on room 1's board, e.g. station-YANAN */
export const stationSample = (pinyin: string): `station-${string}` => `station-${pinyin.toUpperCase()}`;

/* every name the floor can ask for (the station voices: only the recorded names, kit/stations.ts RECORDED) */
export const allSampleNames = (): string[] =>
    [...Object.values(SAMPLE), ...recordedStations().map(stationSample)].sort();

/* the gain each plays at (see the top of this file) */
export const LEVEL: Record<string, number> = {
    'sfx-flapboard': 0.8,
    'sfx-printer': 0.6,
    'announcer-arriving': 0.22,
    'announcer-broken': 0.5,
    'sfx-train-doors': 0.6,
    'sfx-shutter': 0.7,
    'sfx-clockbell': 0.6,
    'announcer-midnight': 0.6,
    'sfx-gate': 0.7,
    'sfx-train-arrive': 0.55 /* its far horn opens it, the loudest part */,
    'announcer-boarding': 0.6,
    'sfx-footsteps': 0.55,
    'announcer-departing': 0.6,
    'sfx-train-leave': 0.75,
    'music-finale': 0.7,
    'amb-hall': 0.35,
    'amb-platform': 0.35,
    'music-rooms': 0.4,
    /* far off across the yard, now and then */
    'sfx-horn-far': 0.3,
    /* Felix close: his thanks clear over the finale's music; the hum and the sigh soft, at a distance */
    'felix-thanks': 0.75,
    'felix-hum': 0.32,
    'felix-sigh': 0.4,
    /* the films' beds (file -20 LUFS): about -24.5, the scare's -26 (quiet dread, no jump) */
    'film-opening': 0.6,
    'film-flashback': 0.6,
    'film-home': 0.6,
    'film-scare': 0.5,
};
/* every station name */
export const STATION_LEVEL = 0.55;

export const levelOf = (name: string): number => LEVEL[name] ?? (name.startsWith('station-') ? STATION_LEVEL : 0.6);

/* floor4-audio.ts  -  converts Floor 4's generated audio (ElevenLabs, made for this project) into the small mono MP3s
   that src/floors/floor4/media/ commits and the Floor 4 build inlines.

     pnpm tsx scripts/assets/floor4-audio.ts [source folder]      (default: media-in/floor4)

   It converts every .mp3 in the folder it is given. The main checkout's media-in/floor4 also keeps the raw files of
   names the floor no longer uses (the 29 old station names), so to add new files, give it a folder holding only those.

   Per category (artifacts/media-requests-floor4.md names the files):
     voice   announcer-*, station-*,  trim silence (station names -40 dB, the rest -50 dB), -16 LUFS, 32 kHz, 48 kb/s
             felix-*
             The 12 Henan station names (wave 21) are made by ElevenLabs eleven_v3, voice "Matilda" (XrExE9yKIg1WjnnlVkGX),
             language_code zh, from the sentence "下一站，<characters>。" (e.g. 下一站，邯郸。): a bare name was misread
             (安阳 as 潘阳, 邯郸 as 韩登). The name is cut out of the sentence at its first character (from the word
             timestamps of ElevenLabs speech-to-text scribe_v1, 0.1 s early) and saved as media-in/floor4/station-<NAME>.mp3
             (mono, 44.1 kHz, 128 kb/s); this script then trims and normalises it. Each was checked by transcribing
             it back (scribe_v1, zh) to characters that read the same in pinyin.
     sfx     sfx-*                    trim silence (long tails kept), -18 LUFS, 32 kHz, 48 kb/s
     film    film-*                   a sound bed for one of the four films (kit/reel.ts): kept at the film's exact length
                                      (padded or cut to the next 0.5 s, never trimmed, so it stays in sync), a 0.03 s
                                      fade in and a 0.3 s fade out, -20 LUFS, 32 kHz, 48 kb/s
     amb     amb-*                    30 s loops: the last 2 s crossfaded into the first 2 s (no click), -30 LUFS, 48 kb/s
     music   music-rooms              cut on its 4 s piano cycle (first strike at 4.12 s, 19 cycles) with a 0.5 s
                                      crossfade into the bar before the first strike, -24 LUFS, 64 kb/s
             music-finale             leading and trailing silence trimmed, natural ending kept, -24 LUFS, 64 kb/s
   Loudness is measured with ffmpeg's loudnorm (EBU R128) and set with a plain gain; a one-shot sound that would then
   peak above -1 dBTP goes through a limiter (never a loop: the limiter's delay would break the loop point).
   Needs ffmpeg on PATH. Prints what it measured. */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const SRC = path.resolve(process.argv[2] ?? path.join(ROOT, 'media-in/floor4'));
const OUT = path.join(ROOT, 'src/floors/floor4/media');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'floor4-audio-'));

interface Plan {
    target: number;
    rate: number;
    kbps: number;
    /* the filter that trims or loops, before the gain */
    shape: (file: string) => string;
    loop: boolean;
}

const trimBoth = (db: number) =>
    `silenceremove=start_periods=1:start_threshold=${db}dB:start_silence=0.03,areverse,` +
    `silenceremove=start_periods=1:start_threshold=${db}dB:start_silence=0.05,afade=t=in:d=0.03,areverse,` +
    'afade=t=in:d=0.005';
const trimEnd = (db: number) =>
    `areverse,silenceremove=start_periods=1:start_threshold=${db}dB:start_silence=0.05,afade=t=in:d=0.3,areverse`;

/* out = a[T0 .. T0+L-C] then a[T0+L-C .. T0+L] fading out mixed with a[T0-C .. T0] fading in: the loop's end runs into
   what comes just before its start, so the jump back to the start is seamless */
function loopCut(t0: number, len: number, cross: number): string {
    const end = t0 + len;
    return (
        `asplit=3[a][b][p];` +
        `[a]atrim=${t0}:${end - cross},asetpts=PTS-STARTPTS[body];` +
        `[b]atrim=${end - cross}:${end},asetpts=PTS-STARTPTS,afade=t=out:d=${cross}:curve=qsin[tail];` +
        `[p]atrim=${t0 - cross}:${t0},asetpts=PTS-STARTPTS,afade=t=in:d=${cross}:curve=qsin[pre];` +
        `[tail][pre]amix=inputs=2:normalize=0[x];[body][x]concat=n=2:v=0:a=1`
    );
}

const duration = (file: string): number =>
    Number(
        execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])
            .toString()
            .trim(),
    );

function planFor(name: string): Plan | null {
    /* a station name is cut from the end of a v3 sentence ("下一站，邯郸。") and keeps a faint low-level tail, so its
       trim threshold is -40 dB instead of -50 */
    if (/^station-/.test(name)) return { target: -16, rate: 32000, kbps: 48, shape: () => trimBoth(-40), loop: false };
    if (/^(announcer|felix)-/.test(name))
        return { target: -16, rate: 32000, kbps: 48, shape: () => trimBoth(-50), loop: false };
    if (/^film-/.test(name))
        return {
            target: -20,
            rate: 32000,
            kbps: 48,
            shape: (file) => {
                const len = Math.round(duration(file) * 2) / 2;
                return `apad,atrim=0:${len},afade=t=in:d=0.03,afade=t=out:st=${len - 0.3}:d=0.3`;
            },
            loop: false,
        };
    if (/^sfx-/.test(name)) return { target: -18, rate: 32000, kbps: 48, shape: () => trimBoth(-60), loop: false };
    if (/^amb-/.test(name))
        return {
            target: -30,
            rate: 32000,
            kbps: 48,
            shape: (file) => loopCut(2, duration(file) - 2, 2),
            loop: true,
        };
    if (name === 'music-rooms')
        return { target: -24, rate: 32000, kbps: 64, shape: () => loopCut(4.08, 76, 0.5), loop: true };
    if (name === 'music-finale')
        return {
            target: -24,
            rate: 32000,
            kbps: 64,
            shape: () => `silenceremove=start_periods=1:start_threshold=-60dB:start_silence=0.02,${trimEnd(-60)}`,
            loop: false,
        };
    return null;
}

/* ffmpeg prints loudnorm's JSON on stderr */
function measure(file: string): { i: number; tp: number } {
    const log = spawnSync(
        'ffmpeg',
        ['-hide_banner', '-nostats', '-i', file, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
        { encoding: 'utf8' },
    ).stderr;
    const j = JSON.parse(log.slice(log.lastIndexOf('{'), log.lastIndexOf('}') + 1)) as {
        input_i: string;
        input_tp: string;
    };
    return { i: Number(j.input_i), tp: Number(j.input_tp) };
}

function ffmpeg(args: string[]): void {
    execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { stdio: 'inherit' });
}

fs.mkdirSync(OUT, { recursive: true });
const rows: string[] = [];
for (const file of fs.readdirSync(SRC).sort()) {
    if (!file.endsWith('.mp3')) continue;
    const name = file.replace(/\.mp3$/, '');
    const plan = planFor(name);
    if (!plan) {
        console.warn(`skipped ${file}: no plan for it`);
        continue;
    }
    const src = path.join(SRC, file);
    const shaped = path.join(TMP, `${name}.wav`);
    /* 1. mono at the target rate, trimmed or looped */
    ffmpeg([
        '-i',
        src,
        '-filter_complex',
        `aformat=channel_layouts=mono,${plan.shape(src)}`,
        '-ar',
        `${plan.rate}`,
        '-c:a',
        'pcm_f32le',
        shaped,
    ]);
    /* 2. a plain gain to the category's loudness; a limiter only on one-shots that would peak above -1 dBTP */
    const m = measure(shaped);
    const gain = plan.target - m.i;
    const filters = [`volume=${gain.toFixed(2)}dB`];
    if (!plan.loop && m.tp + gain > -1) filters.push('alimiter=limit=0.89:level=false:latency=true');
    const out = path.join(OUT, file);
    ffmpeg([
        '-i',
        shaped,
        '-af',
        filters.join(','),
        '-ar',
        `${plan.rate}`,
        '-ac',
        '1',
        '-c:a',
        'libmp3lame',
        '-b:a',
        `${plan.kbps}k`,
        out,
    ]);
    const after = measure(out);
    rows.push(
        `${name.padEnd(22)} in ${m.i.toFixed(1).padStart(6)} LUFS -> ${after.i.toFixed(1).padStart(6)} LUFS ` +
            `TP ${after.tp.toFixed(1).padStart(5)}  ${duration(out).toFixed(2).padStart(6)} s  ` +
            `${(fs.statSync(out).size / 1024).toFixed(1).padStart(6)} KB${filters.length > 1 ? '  (limited)' : ''}`,
    );
}
console.log(rows.join('\n'));
fs.rmSync(TMP, { recursive: true, force: true });

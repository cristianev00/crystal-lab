/* media-in/floor6/feel/*.wav (raw takes) -> src/floors/floor6/voice/*.mp3: trimmed, with each speaker's effect, a shout louder than a whisper, mono, 48 kb/s.
     node scripts/assets/floor6-voices-mix.mjs      Needs ffmpeg, and the Python of floor6-voices.py. */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..'), SRC = path.join(ROOT, 'media-in/floor6/feel'), MADE = path.join(ROOT, 'media-in/floor6/monster'), OUT = path.join(ROOT, 'src/floors/floor6/voice');
const PY = path.join(os.homedir(), '.cache/qwen3-tts/venv/bin/python');
const lines = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/floors/floor6/voices.json'), 'utf8'));
const trim = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.08,afade=t=in:d=0.06,areverse,afade=t=in:d=0.01';
/* how loud (LUFS): a shout stays a shout, a whisper a whisper */
const level = ({ by, how = '' }) => (by === 'keeper' ? -15 : how.includes('喊') ? -14.5 : how.includes('耳语') ? -19.5 : /低声|轻声|小声|压低/.test(how) ? -17.5 : -16);
const FX = {
    fake: 'highpass=f=80', boy: 'highpass=f=80',
    clara: 'highpass=f=80,apad=pad_dur=0.8,aecho=0.9:0.5:70|150:0.2|0.12', father: 'highpass=f=60,apad=pad_dur=0.6,aecho=0.9:0.5:60|130:0.16|0.1',
    /* through a thick door */
    door: 'highpass=f=140,lowpass=f=1900,lowpass=f=2600,apad=pad_dur=0.3,aecho=0.9:0.6:38:0.2',
    /* not human: made by floor6-monster.py first */
    cold: 'anull', keeper: 'anull',
};
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(MADE, { recursive: true }); const lengths = {};
for (const [name, l] of Object.entries(lines)) {
    let src = path.join(SRC, `${name}.wav`);
    if (FX[l.by] === 'anull') { const made = path.join(MADE, `${name}.wav`); execFileSync(PY, [path.join(ROOT, 'scripts/assets/floor6-monster.py'), l.by, src, made]); src = made; }
    const chain = `[0:a]aformat=channel_layouts=mono:sample_rates=44100,${trim},${FX[l.by]}`;
    const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', src, '-filter_complex', `${chain},loudnorm=print_format=json[o]`, '-map', '[o]', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const i = Number(JSON.parse(log.slice(log.lastIndexOf('{'), log.lastIndexOf('}') + 1)).input_i), gain = Math.max(-20, Math.min(24, level(l) - i));
    if (!Number.isFinite(i)) throw new Error(`${name}: no loudness`);
    execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-i', src, '-filter_complex', `${chain},volume=${gain}dB,alimiter=limit=0.84:level=false[o]`, '-map', '[o]', '-ar', '32000', '-ac', '1', '-b:a', '48k', path.join(OUT, `${name}.mp3`)]);
    lengths[name] = Number(Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(OUT, `${name}.mp3`)])).toFixed(2));
}
fs.writeFileSync(path.join(OUT, 'lengths.json'), `${JSON.stringify(lengths)}\n`);
const old = fs.readdirSync(OUT).filter((f) => f.endsWith('.mp3') && !lines[f.slice(0, -4)]); if (old.length) console.log('not used any more:', old.join(' '));

/* A new voice for Floor 6, designed by ElevenLabs from a description: three previews in media-in/floor6/design/.
     node scripts/assets/floor6-voice-design.mjs boy|keeper          makes previews (uses credits)
     node scripts/assets/floor6-voice-design.mjs keep boy 2          keeps preview 2 in the account: media-in/floor6/design/voices.json
   The key is read from ~/.config/elevenlabs/key. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..'), DIR = path.join(ROOT, 'media-in/floor6/design'), key = fs.readFileSync(path.join(os.homedir(), '.config/elevenlabs/key'), 'utf8').trim();
const call = async (p, body) => { const r = await fetch(`https://api.elevenlabs.io${p}`, { method: body ? 'POST' : 'GET', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }), d = await r.json(); if (!r.ok) throw new Error(`${r.status} ${JSON.stringify(d).slice(0, 400)}`); return d; };
const used = async () => (await call('/v1/user/subscription')).character_count;
const WANTED = {
    boy: { name: 'Felix (Floor 6)', about: 'A native Mandarin Chinese speaker from Beijing with perfect standard Putonghua pronunciation. A teenage boy, his voice just starting to break: medium-low for his age, a little husky, natural and serious. Not cute, not childish, not a cartoon. An expressive film actor in a scary story: tense, frightened, breathing hard, brave. Studio quality audio.', text: '[nervous] 门闩上了。它进不来。……等等。它在右边那扇门后面。[whispers] 别看它。看代码。滴答声一停，就别动。[scared] 没有路了……站台的尽头是一堵墙。[shouting] 它发现了！跑！跟着我的灯！别回头！[relieved] 是我。真的是我。你没有跟它走。' },
    keeper: { name: 'The Keeper (Floor 6)', about: 'A native Mandarin Chinese speaker with perfect standard Putonghua pronunciation. An ancient, inhuman male creature from a horror film. Extremely deep, hoarse, dry and raspy, almost a whisper, like gravel and old wood. Very slow, cold and patient, with long breaths. Terrifying and menacing. Studio quality audio.', text: '[menacing, very slow] 把碎片给我。[whispers] 你每次都跑到结尾。我一次都没有到过。把碎片给我，这一分钟就永远是你的。没有考试。没有明天。[afraid] ……别把它唱完。[exhales slowly] ……原来后面是这样的。我在这里等了六十年。把碎片给我。' },
};
const [what, who, n] = process.argv.slice(2);
if (what === 'keep') {
    const p = JSON.parse(fs.readFileSync(path.join(DIR, `${who}.json`), 'utf8'))[n - 1], v = await call('/v1/text-to-voice', { voice_name: WANTED[who].name, voice_description: WANTED[who].about, generated_voice_id: p }), file = path.join(DIR, 'voices.json');
    const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}; all[who] = v.voice_id; fs.writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`); console.log('kept', who, v.voice_id);
} else {
    const w = WANTED[what], a = await used(), d = await call('/v1/text-to-voice/design', { model_id: 'eleven_ttv_v3', voice_description: w.about, text: w.text });
    d.previews.forEach((p, i) => { fs.writeFileSync(path.join(DIR, `${what}-${i + 1}.mp3`), Buffer.from(p.audio_base_64, 'base64')); console.log(what, i + 1, p.duration_secs); }); fs.writeFileSync(path.join(DIR, `${what}.json`), JSON.stringify(d.previews.map((p) => p.generated_voice_id))); console.log('credits used:', (await used()) - a);
}

/* Floor 6's effects, made by ElevenLabs from a description: two raw takes of each in media-in/floor6/sfx/<name>-1.mp3 and -2.
     node scripts/assets/floor6-sfx.mjs <most credits to use> [knock-1 ...]      no names: every one that has no take yet
   It looks at the account before and after each sound and stops before it passes the limit (the account's number comes some seconds late). The key is read from ~/.config/elevenlabs/key.
   Then: bash scripts/assets/floor6-sfx-mix.sh */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DIR = path.resolve(import.meta.dirname, '../../media-in/floor6/sfx'), key = fs.readFileSync(path.join(os.homedir(), '.config/elevenlabs/key'), 'utf8').trim(), headers = { 'xi-api-key': key, 'content-type': 'application/json' };
const WANTED = {
    knock: [2, 'One person knocks three times, slowly and heavily, with a fist on a thick old wooden door, heard from inside a quiet room. Close, realistic recording, no music'],
    slam: [2.5, 'A heavy old wooden door slams shut once, hard, with a deep boom, an iron latch rattle and a short echo in a stone hallway. Realistic recording, no music'],
    snow: [4, 'Slow footsteps of one person in boots walking on deep fresh snow, crunching, each step clearly separate, close microphone, quiet winter night, no wind, no music'],
    heart: [4, 'A real human heartbeat heard through a stethoscope, deep, slow and steady, clean, no music'],
    breath: [4, 'A frightened person breathing close to the microphone, one slow shaky breath in and one slow breath out, cold night, realistic, no voice, no music'],
    scrape: [3, 'Long metal blades slowly dragged across a glass window, thin screeching scrape, horrible, close, realistic recording, no music'],
    sting: [3, 'Horror film jump scare hit: sudden very loud distorted inhuman scream with a huge orchestral impact, starts instantly at full volume, then a short dark echo'],
};
const used = async () => { const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers }); if (!r.ok) throw new Error(`account ${r.status}`); return (await r.json()).character_count; };
const [limit, ...names] = process.argv.slice(2), cap = Number(limit); if (!(cap > 0)) throw new Error('say how many credits may be used');
fs.mkdirSync(DIR, { recursive: true }); const start = await used(); let per = 60; /* credits a second: a careful guess, then measured */
const all = Object.keys(WANTED).flatMap((n) => [`${n}-1`, `${n}-2`]);
for (const name of names.length ? names : all.filter((n) => !fs.existsSync(path.join(DIR, `${n}.mp3`)))) {
    const [seconds, text] = WANTED[name.split('-')[0]], before = await used(); if (before - start + per * seconds > cap) { console.log('limit reached before', name); break; }
    const r = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', { method: 'POST', headers, body: JSON.stringify({ text, duration_seconds: seconds, prompt_influence: 0.5 }) });
    if (!r.ok) { console.log(name, r.status, (await r.text()).slice(0, 300)); break; }
    fs.writeFileSync(path.join(DIR, `${name}.mp3`), Buffer.from(await r.arrayBuffer())); await new Promise((ok) => setTimeout(ok, 15000)); const now = await used(); per = Math.max(per, (now - before) / seconds); console.log(name, `${seconds} s`, now - before, 'credits; total', now - start);
}

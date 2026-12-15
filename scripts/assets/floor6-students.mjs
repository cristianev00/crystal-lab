/* The classmates with clock faces (classroom.js): pictures made with fal.ai, the start of their 3D models.
     node scripts/assets/floor6-students.mjs <most pictures> [names ...]      $0.15 a picture; raw files go to media-in/floor6/students/
     node scripts/assets/floor6-students.mjs <most models> 3d boy-short-1 ...  $0.60 a model, from the picture of that name
   The key is read from ~/.config/fal/key and never shown. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [most, ...names] = process.argv.slice(2), dir = path.join(os.homedir(), '.config/fal');
const KEY = fs.readFileSync(fs.statSync(dir).isDirectory() ? path.join(dir, 'key') : dir, 'utf8').trim(), OUT = 'media-in/floor6/students';
const WHO = {
    'boy-short': 'a 19-year-old Chinese male university student with short black natural hair, slim, wearing an open dark navy zip-up jacket over a plain grey t-shirt, dark grey trousers and worn white sneakers',
    'girl-ponytail': 'a 19-year-old Chinese female university student with black hair tied in a ponytail and a few loose strands, wearing a loose cream knitted sweater, straight dark blue jeans and plain canvas shoes',
    'girl-long': 'a 19-year-old Chinese female university student with long straight black hair falling over both shoulders, wearing a dark green corduroy shirt-jacket over a white t-shirt, black loose trousers and black sneakers',
    'boy-hoodie': 'a 19-year-old Chinese male university student with slightly messy medium-length black hair, wearing a heavy washed-grey hoodie with the hood down, black cargo trousers and grey sneakers',
};
const prompt = (who) => `Full-body studio reference photograph for a 3D character scan: ${who}. The person sits upright and completely still, as if on a chair, but there is NO chair and no furniture: the seated pose simply stands alone, feet flat and side by side, knees bent at a right angle, back straight, both hands resting open and flat on the thighs with five clearly separated fingers, exactly two legs and two feet, arms not touching the body. The head is a natural human head with real hair, two ears and a neck, but there is no face at all: in place of the face, from hairline to chin, a round antique clock is set deep into the head, filling the face completely, with a thin dark brass rim, an aged ivory enamel dial with simple black hour marks and two thin black hands close to twelve. The hairline frames the clock naturally. Photorealistic, real fabric with folds, seams and wear, realistic proportions. Seen from the front and turned about 20 degrees, camera at chest height, whole figure in the frame with a margin, long lens, soft even shadowless light, plain light grey background, no text, no logos or brand marks on clothes or shoes, no props.`;
const solid = names[0] === '3d' && names.shift(), todo = names.length || solid ? names : Object.keys(WHO); if (!(todo.length <= Number(most))) throw new Error(`${todo.length} are more than ${most}`);
fs.mkdirSync(OUT, { recursive: true });
const H = { Authorization: `Key ${KEY}`, 'Content-Type': 'application/json' }, wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
/* asking again for something already made is free, so a lost connection costs nothing */
const get = async (url, headers) => { for (let i = 0; ; i++) try { const r = await fetch(url, { headers }); if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (i > 8) throw e; await wait(4); } };
/* one paid job: send it once, then ask until it is done */
const job = async (n, model, input) => {
    const r = await fetch(`https://queue.fal.run/${model}`, { method: 'POST', headers: H, body: JSON.stringify(input) }); if (!r.ok) throw new Error(`${n} ${r.status} ${(await r.text()).slice(0, 300)}`);
    const q = await r.json(); console.log(n, q.request_id); while (JSON.parse(await get(q.status_url, H)).status !== 'COMPLETED') await wait(4); return JSON.parse(await get(q.response_url, H));
};
const done = await Promise.allSettled(todo.map(async (n) => {
    if (solid) {
        const a = await job(n, 'tripo3d/h3.1/image-to-3d', { image_url: `data:image/png;base64,${fs.readFileSync(`${OUT}/${n}.png`).toString('base64')}`, texture: true, pbr: true, texture_quality: 'detailed', geometry_quality: 'detailed', face_limit: 300000 });
        fs.writeFileSync(`${OUT}/${n}.glb`, await get(a.model_mesh.url)); return console.log(`${OUT}/${n}.glb`);
    }
    const a = await job(n, 'fal-ai/nano-banana-pro', { prompt: prompt(WHO[n]), num_images: 1, aspect_ratio: '3:4', output_format: 'png', resolution: '2K' });
    let i = 1; while (fs.existsSync(`${OUT}/${n}-${i}.png`)) i++; fs.writeFileSync(`${OUT}/${n}-${i}.png`, await get(a.images[0].url)); console.log(`${OUT}/${n}-${i}.png`);
}));
for (const d of done) if (d.status === 'rejected') console.log('FAILED', d.reason.message);

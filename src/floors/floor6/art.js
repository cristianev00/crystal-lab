/* art.js - everything Floor 6 loads: Felix, the old rooms and models it borrows from Floors 3-5, the pencil drawings. */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGLBs } from '../../engine/assets/gltf.ts';
import felixUrl from './models/felix.glb?url';
import father from '../floor5/models/props/father.glb?url';
import maid from './models/household-maid.glb?url';
import servant from './models/household-servant.glb?url';
import classroomRoom from './models/classroom.glb?url';
import station from './models/station.glb?url';
import storeRoom from './models/store.glb?url';
import workshop from './models/shop.glb?url';
import entrance from './models/lobby.glb?url';
import studio from './models/gallery.glb?url';
import corridor from './models/hall.glb?url';
import window6 from './models/booth.glb?url';
import court from './models/yard.glb?url';
import street from './models/lane.glb?url';
import stationScale from './models/station/scale.json';
import feastYard from './models/feast.glb?url';
import oldClockUrl from './models/clock.glb?url';
import morningClock from './models/clock-morning.webp?url';
import morningRoom from './models/classroom-morning.webp?url';
import morningDetail from './models/classroom-detail-morning.webp?url';
import students from './models/students.glb?url';
import claraBody from './models/clara-body.glb?url';
import keeper from './models/keeper.glb?url';
const pics = import.meta.glob('./art/drawing-*.webp', { eager: true, query: '?url', import: 'default' });
const lights = import.meta.glob('./models/station/st-*.webp', { eager: true, query: '?url', import: 'default' });
/* the platform's light: one grey picture per lamp, and how strong each is */
export const glow = new Map(), strength = stationScale;
let got = new Map(); const suns = new Map(); export const drawings = [];
export async function loadArt() {
    const bad = (n, e) => console.error(n, e);
    const [g] = await Promise.all([
        loadGLBs({ 'felix.glb': felixUrl, 'father.glb': father, 'paper-maid.glb': maid, 'paper-servant.glb': servant, 'clara-body.glb': claraBody, 'keeper.glb': keeper, 'classroom.glb': classroomRoom, 'clock.glb': oldClockUrl, 'students.glb': students, 'feast.glb': feastYard, 'station.glb': station, 'store.glb': storeRoom, 'shop.glb': workshop, 'lobby.glb': entrance, 'gallery.glb': studio, 'hall.glb': corridor, 'booth.glb': window6, 'yard.glb': court, 'lane.glb': street }, bad),
        ...Object.keys(lights).map(async (k) => { const t = await new THREE.TextureLoader().loadAsync(lights[k]); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; glow.set(k.match(/st-(.+)\.webp/)[1], t); }),
        ...[['classroom_lightmap', morningRoom], ['classroom_detail_lightmap', morningDetail], ['clock_lightmap', morningClock]].map(async ([n, url]) => { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.channel = 1; suns.set(n, t); }),
        ...Object.keys(pics).sort().map(async (k, i) => { const t = await new THREE.TextureLoader().loadAsync(pics[k]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; drawings[i] = t; }),
    ]); got = g;
}
/* Felix's body code asks for his model by this name */
export const model = (name) => (name === 'felix' ? (got.get('felix')?.scene ?? null) : null);
/* Clara has a skeleton: a plain copy would stay at the middle of the room */
export const prop = (name) => { const s = got.get(name)?.scene; return s ? cloneSkinned(s) : null; };
/* the classroom as Blender made it, and its light map for the morning in place of the one for the night */
export const model3d = (name) => got.get(name)?.scene ?? null;
export const sunlight = (night) => suns.get(night?.userData.lightmap) ?? null;

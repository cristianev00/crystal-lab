/* scare.js  -  Floor 3's eerie moments (no screamers): the singer is trapped in her broken song.
   - scaresOn() / setScares(): the 惊吓 开/关 switch in the header (saved per PC; #calm in the URL turns them off)
   - blackout(flames, roomMats): every candle and the room light go out, then come back
   - startle(fn, { after }): a frame that runs fn once, `after` seconds into the room, never while code is running */
import { gsap } from 'gsap';

const KEY = 'escape3.scares';
export function scaresOn() {
    if (/calm/.test(location.hash)) return false;
    try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
export function setScares(on) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* private window */ } }

const running = () => !!document.getElementById('run')?.disabled;   /* the Run button is disabled while code runs */

/* every candle out and the room dark for `dark` seconds, then back. roomMats: baked materials (their lightMapIntensity) */
export async function blackout(flames, roomMats = [], { dark = 1.6 } = {}) {
    const fl = flames?.flames || [];
    const base = roomMats.map((m) => m.lightMapIntensity);
    fl.forEach((f) => { f.outer.visible = false; f.core.visible = false; });
    roomMats.forEach((m) => { m.lightMapIntensity *= 0.06; });
    await new Promise((r) => setTimeout(r, dark * 1000));
    fl.forEach((f, k) => setTimeout(() => { f.outer.visible = true; f.core.visible = true; }, k * 60));
    roomMats.forEach((m, k) => gsap.to(m, { lightMapIntensity: base[k], duration: 0.8 }));
}

/* the baked room materials of a bakedRoom (for blackout) */
export function roomMaterials(baked) {
    const mats = [];
    for (const node of ['room_static', 'room_detail']) baked.nodes[node]?.traverse((m) => { if (m.isMesh && m.material.lightMap) mats.push(m.material); });
    return mats;
}

/* a one-shot startle: runs fn once, `after` seconds into the room, waiting while code runs. A frame function. */
export function startle(fn, { after = 25, always = false } = {}) {
    let t = 0;
    let done = false;
    const frame = (dt) => {
        if (done) return;
        t += dt;
        if (t < after || running()) return;
        done = true;
        if (always || scaresOn()) fn();
    };
    frame.reset = () => { t = 0; done = false; };
    return frame;
}

/* station.ts  -  what every Floor 4 room from 2 on shares, so a room scene is only its device, its clue and its
   moments: the baked room (engine/assets/bakedRoom.ts) with its rest view and lens, the humming tubes (lights.ts),
   the clock stopped at 23:59, the door to the next room (shut until the room is solved, rattles when clicked, opens
   in the door shot), the far announcement chime, the air (dust in the tubes' beams, mist on the platform: atmos.ts),
   light that can move over the baked walls (field.ts), the camera in the hand and the picture's own finish (fx.ts),
   and the room's frights (dread.ts: the 惊吓 switch and #calm, never while code runs, in a close-up or right after a
   run): Felix where you are not looking (apparition.ts), the clock, steps behind you, a horn in the tunnel, and the
   room's own fright (fright.set), growing from room to room (tier). Under it the recorded
   ambience (the hall for rooms 2-4, the platform for 5 and the bonus room) and the quiet music (not in the bonus
   room: its finale has its own), from kit/samples.ts.

   station(ctx, options) gives the pieces; the room adds its own frames and pickables to them and returns
   station.built(extra) as its BuiltRoom. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import {
    type BakedClock,
    type BakedDoor,
    type BakedLamp,
    type BakedRoom,
    bakedRoom,
    type Shot,
} from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { clearSubtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { apparition, pickSpot, type Spot, spotsOf } from './apparition.ts';
import { warmUp } from './art.ts';
import { type Atmos, type AtmosOptions, atmos } from './atmos.ts';
import { type Film, film } from './cinema.ts';
import { doorShot, type Wide } from './doorShot.ts';
import { type Ctl, type Dread, dread, type Fright, typedAgo } from './dread.ts';
import { dress } from './dress.ts';
import { type Felix, felix } from './felix.ts';
import { type Field, field } from './field.ts';
import { type Fx, fx } from './fx.ts';
import { stationGlints } from './glint.ts';
import { type Lens, lens } from './lens.ts';
import { type StationLights, stationLights } from './lights.ts';
import { platformClock } from './platformClock.ts';
import { reach } from './reach.ts';
import { humsNow, SAMPLE } from './sampleNames.ts';
import * as samples from './samples.ts';
import { codeRunning } from './scares.ts';
import * as sfx from './sound.ts';
import * as spook from './spook.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export interface StationLook {
    exposure: number;
    background: string;
    fog: readonly [string, number];
    /* the tubes' brightest channel (the stage blooms above 1.35) */
    glow: number;
    /* the corridor bulb behind the door (and other self-lit bulbs), brightest channel */
    bulb?: number;
}

export interface StationOptions {
    name: string;
    markers: readonly string[];
    look: StationLook;
    /* the focus marker of the device the code drives (Run moves the camera there) */
    device: string;
    /* the device close-up when the focus marker's own does not frame it well */
    deviceShot?: Shot;
    /* the door marker to the next room (none in the bonus room) */
    door?: string;
    /* the clock marker */
    clock: string;
    /* on the platform side: the cast-iron platform clock over the baked one (kit/platformClock.ts) */
    platformClock?: boolean;
    /* where Felix stands: a character marker, or [x, z, facing (rad, 0 = towards +z)] where the room has none */
    felix: string | readonly [number, number, number];
    /* seconds in the room (not in a close-up, no code running) before the room's own fright may come */
    frightAfter: number;
    /* how far the dread has grown: 1 (the hall: small wrong things) … 5 (the platform: the strong ones) */
    tier: number;
    /* where Felix may appear when you are not looking: [x, z] or [x, z, facing] on the floor (plus M.scare.* markers) */
    spots?: readonly (readonly [number, number] | readonly [number, number, number])[];
    /* the air: the box the dust fills, the platform's mist (kit/atmos.ts) */
    air?: Partial<Pick<AtmosOptions, 'box' | 'mist' | 'beams' | 'tint'>>;
    /* the wide view for the door shot */
    wide?: Wide;
    /* on the platform: the recorded platform ambience instead of the hall's */
    platform?: boolean;
    /* the rooms' music under it (default true; the bonus room has its finale's own) */
    music?: boolean;
    /* a recorded announcement heard far off after the chime now and then (a sample name) */
    announce?: string;
    /* recorded sounds the room will play: decoded from the first click on */
    prefetch?: readonly string[];
    /* a far train horn across the yard now and then (a sample name): only when no code runs, no fright plays and
       the student has not typed for a moment; ambience, not a fright, so it plays with the 惊吓 switch off too */
    farHorn?: string;
}

export type FrightState = 'waiting' | 'playing' | 'done' | 'cancelled';

export interface Station {
    stage: Stage;
    room: BakedRoom;
    /* the room's clock (the platform clock where there is one) */
    clock: BakedClock;
    rest: Shot;
    device: Shot;
    lens: Lens;
    lights: StationLights;
    /* the fluorescent tubes, and the room's other lamps (kind bulb, window, windows) */
    tubes: BakedLamp[];
    others: BakedLamp[];
    felix: Felix;
    /* light that moves over the baked room (kit/field.ts), the air (kit/atmos.ts), the picture and the hand (kit/fx.ts) */
    field: Field;
    atmos: Atmos;
    fx: Fx;
    /* the room's frights (kit/dread.ts): add more before the first frame */
    frights: Fright[];
    readonly dread: Dread | null;
    spots: Spot[];
    door: BakedDoor | null;
    hum: ReturnType<typeof sfx.hum>;
    /* the room as a shot of the film (kit/cinema.ts): its arrival, the drift and lean, and the door shot's hand-off */
    film: Film;
    frames: ((dt: number, t: number) => void)[];
    pickables: { object: Three; react(): unknown; busy?: boolean }[];
    /* nothing may happen by itself now: a close-up, a door shot, or code running */
    quiet(): boolean;
    /* the room's own fright: set it, read its state, and whether it is still on (check this inside it); it runs as the
       fright 'room' of the director, when the director picks it */
    fright: {
        set(fn: (ctl: Ctl) => Promise<void>, o?: Partial<Pick<Fright, 'after' | 'weight' | 'watching' | 'when'>>): void;
        readonly state: FrightState;
        live(): boolean;
        run(): Promise<void>;
    };
    /* QA: start a fright by id now (the screenshots) */
    scare(id: string): Promise<void>;
    /* stop the fright if it plays; a fright still waiting starts its count again (not right after a run) */
    settle(): Promise<void>;
    openDoor(): Promise<void>;
    onStop(fn: () => void): void;
    built(extra: Record<string, unknown>): BuiltRoom;
}

const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

export { wait };

/* The engine's door swings its leaf to absolute angles (0 shut, `open` open), which is right for a door in the back
   wall. A door in a side wall (room 5's, to the ticket gate) has its hinge turned a quarter with the wall, so 0 left the
   leaf sticking straight out and "open" laid it flat against the wall, as if shut. Here every angle is measured from
   the wall's own turn: the hinge as baked (shut + ajar_rest), less the ajar, snapped to a quarter turn. Floor 4 only,
   so floors 1–3 build unchanged. */
export function wallDoor(d: BakedDoor): BakedDoor {
    const q = d.leaf.quaternion;
    const baked = 2 * Math.atan2(q.y, q.w);
    const rest = Number(d.leaf.userData.ajar_rest ?? d.marker.props.rest ?? 0);
    const base = Math.round((baked - rest) / (Math.PI / 2)) * (Math.PI / 2);
    const open = Number(d.marker.props.open) || 1.5;
    const leaf = d.leaf;
    return {
        marker: d.marker,
        leaf,
        at: d.at,
        get angle() {
            return leaf.rotation.y - base;
        },
        set: (a) => {
            leaf.rotation.set(0, base + a, 0);
        },
        open: async (duration = 1.6) => {
            await gsap.to(leaf.rotation, { y: base + open, duration, ease: 'power2.inOut' });
        },
        close: async (duration = 0.8) => {
            await gsap.to(leaf.rotation, { y: base, duration, ease: 'power2.in' });
        },
        rattle: () => d.rattle(),
    };
}

/* is the student looking (almost) straight at this point? (Felix is gone when you turn to look at him) */
const toward = new THREE.Vector3();
const forward = new THREE.Vector3();
export function lookingAt(stage: Stage, at: Three, within = 0.2): boolean {
    if (!stage.camera) return false;
    stage.camera.getWorldDirection(forward);
    toward.set(at.x, 1.1, at.z).sub(stage.camera.position).normalize();
    return forward.angleTo(toward) < within;
}

/* Make every self-lit bulb of the room (the corridor bulb, a desk lamp) `peak` bright in its brightest channel */
function bulbs(room: BakedRoom, peak: number): void {
    room.group.traverse((o: Three) => {
        const m = o.isMesh ? o.material : null;
        if (m?.userData.selfLit && /bulb/.test(o.name))
            m.color.multiplyScalar(peak / Math.max(0.001, ...m.color.toArray()));
    });
}

export function station(ctx: SceneContext, o: StationOptions): Station {
    const stage = ctx.stage as Stage;
    const room = bakedRoom(o.name, o.markers);
    const rest = room.shot('camera', 'rest');
    const device = o.deviceShot ?? room.shot('focus', o.device);
    const clockOf: BakedClock = (o.platformClock ? platformClock(room, o.clock) : null) ?? room.clock(o.clock);
    clockOf.set(23, 59);
    bulbs(room, o.look.bulb ?? 2.6);

    samples.setBed(o.platform ? SAMPLE.ambPlatform : SAMPLE.ambHall);
    samples.setMusic(o.music === false ? null : SAMPLE.musicRooms);
    samples.prefetch(
        ...(o.prefetch ?? []),
        ...(o.announce ? [o.announce] : []),
        ...(o.farHorn ? [o.farHorn] : []),
        SAMPLE.felixHum,
    );
    const hum = sfx.hum(1);
    sfx.primeVoices();
    /* the tubes flicker and falter; the other lamps (a desk lamp's bulb, carriage windows: marker prop `kind`) are the
       room's own */
    const allLamps = room.lamps();
    const tubes = allLamps.filter((l) => !l.marker.props.kind);
    const others = allLamps.filter((l) => !!l.marker.props.kind);
    const lights = stationLights(room, tubes, {
        glow: o.look.glow,
        onFalter: (k) => {
            hum.level(1 - k * 0.8);
            setTimeout(() => hum.level(1), 260);
            if (k >= 1) sfx.buzz({ volume: 0.9 });
        },
        onTick: (k) => sfx.tink({ volume: k }),
    });
    /* the dynamic light over the baked materials: before anything else joins the room's group */
    dress(room, o.name);
    const fieldOf = field(room);
    fieldOf.adopt(room.group);
    const fxOf = fx(stage);

    const door = o.door ? wallDoor(room.door(o.door)) : null;
    door?.set(0);

    const marker = typeof o.felix === 'string' ? (room.markers.get('character', o.felix) ?? null) : null;
    const boy = felix(marker, { visits: false, low: !!stage.lowQuality, eye: () => stage.camera?.position ?? null });
    if (typeof o.felix !== 'string') {
        boy.group.position.set(o.felix[0], 0, o.felix[1]);
        boy.group.rotation.y = o.felix[2];
    }
    room.group.add(boy.group);
    warmUp(stage, boy.group);
    const spots = spotsOf(room, o.spots ?? []);

    /* the air: dust over the lit part of the room (the lamps' extent and the camera), beams under the tubes */
    const xs = tubes.map((l) => l.marker.position.x);
    const zs = tubes.map((l) => l.marker.position.z);
    const air = atmos(stage, {
        lamps: tubes,
        level: (l) => lights.level(l),
        box: o.air?.box ?? {
            x: [Math.min(...xs, rest.camera.x) - 1.6, Math.max(...xs, rest.camera.x) + 1.6],
            y: [0.15, 3.4],
            z: [Math.min(...zs) - 1.2, Math.max(...zs, rest.camera.z - 0.6)],
        },
        mist: o.air?.mist,
        beams: o.air?.beams,
        tint: o.air?.tint,
    });
    room.group.add(air.group);

    const lensOf = lens(stage, rest, device);
    const quiet = () => !!stage.home || stage.sway < 0.9 || codeRunning();

    /* the room's frights: the room's own ('room', set by the room), Felix where you are not looking, and as the dread
       grows the clock, footsteps behind you, the horn of a train that is not there */
    let roomCtl: Ctl | null = null;
    let roomState: FrightState = 'waiting';
    const frights: Fright[] = [];
    let lastSpot: Spot | null = null;
    frights.push({
        id: 'felix',
        tier: 1,
        after: 14,
        weight: o.tier >= 3 ? 2.2 : 1.6,
        once: false,
        watching: true,
        when: () => spots.length > 0,
        async run(ctl) {
            const spot = pickSpot(stage, spots, lastSpot);
            if (!spot) return;
            lastSpot = spot;
            await apparition(ctl, stage, boy, spot, {
                hold: 7 + o.tier,
                onSeen: () => {
                    /* the moment you see him: the hum drops for a breath; now and then he hums a few notes, soft
                       and far off (the recording only: nothing made in code stands in for it) */
                    hum.level(0.4);
                    setTimeout(() => hum.level(1), 700);
                    if (humsNow(Math.random())) samples.play(SAMPLE.felixHum, { delay: 0.3, speaker: 'soft' });
                },
            });
        },
    });
    frights.push({
        id: 'clock',
        tier: 1,
        after: 30,
        weight: 0.8,
        async run(ctl) {
            /* the minute hand jerks to midnight, and back */
            ctl.undo(() => clockOf.set(23, 59));
            sound('tickReal', { volume: 0.55, rate: 0.9 });
            clockOf.set(0, 0);
            if (!(await ctl.wait(0.45))) return;
            sound('tockReal', { volume: 0.4, rate: 0.85 });
            clockOf.set(23, 59);
            await ctl.wait(0.3);
        },
    });
    if (o.tier >= 3)
        frights.push({
            id: 'steps',
            tier: 3,
            after: 40,
            weight: 1.2,
            async run(ctl) {
                /* a child's steps come up behind you and stop; the room's sound falls away while they come */
                const side = Math.random() < 0.5 ? -1 : 1;
                if (!spook.steps({ side: side * 0.6 })) {
                    for (let k = 0; k < 5; k++)
                        sound(`step${1 + (k % 3)}`, { volume: 0.1 + k * 0.05, rate: 1.25, delay: k * 0.55 });
                }
                samples.hush(0.35, 1.2);
                hum.level(0.5);
                ctl.undo(() => {
                    samples.hush(1, 1.5);
                    hum.level(1);
                });
                if (!(await ctl.wait(3.4))) return;
                await ctl.wait(1.6);
            },
        });
    if (o.platform)
        frights.push({
            id: 'horn',
            tier: 4,
            after: 55,
            weight: 1,
            async run(ctl) {
                /* far down the tunnel, a horn; a light sweeps the far wall; no train comes */
                spook.horn();
                const L = fieldOf.lights[1];
                const far = Math.min(...zs) - 4;
                L.color(0.9, 0.85, 0.7).radius(4.5).at(4.5, 1.6, far).power(0);
                ctl.undo(() => L.power(0));
                const sweep = { z: far, k: 0 };
                const g = gsap.timeline();
                g.to(sweep, { k: 0.9, duration: 1.2, ease: 'sine.in' })
                    .to(sweep, { z: far + 9, duration: 3.2, ease: 'sine.inOut' }, 0)
                    .to(sweep, { k: 0, duration: 1.6, ease: 'sine.out' }, 2.2);
                g.eventCallback('onUpdate', () => L.at(4.5, 1.6, sweep.z).power(sweep.k));
                ctl.undo(() => g.kill());
                await ctl.wait(4.6);
            },
        });

    let director: Dread | null = null;
    /* the arrival and the life of the room (kit/cinema.ts); it drives the camera before the director's first frame */
    const filmOf = film({
        stage,
        room: Number(o.name.replace(/\D/g, '')) || 0,
        rest: { camera: rest.camera, look: rest.look, fov: rest.fov },
        fx: fxOf,
        lights,
        hum,
        tier: o.tier,
        frightPlaying: () => !!director?.playing,
    });
    let nextChime = 40 + Math.random() * 25;
    let nextHorn = 25 + Math.random() * 30;
    let t = 0;
    const stops: (() => void)[] = [];

    const frames: ((dt: number, t: number) => void)[] = [
        (dt) => filmOf.frame(dt),
        (dt) => lights.frame(dt),
        (dt) => air.frame(dt),
        (dt) => boy.frame(dt, { away: !lookingAt(stage, boy.group.position), quiet: true }),
        (dt) => {
            t += dt;
            if (!director)
                director = dread({
                    stage,
                    room: Number(o.name.replace(/\D/g, '')) || 0,
                    quiet,
                    frights,
                    first: Math.max(12, 30 - o.tier * 4),
                    gap: [Math.max(16, 44 - o.tier * 6), Math.max(26, 64 - o.tier * 7)],
                });
            director.frame(dt);
            /* the hand on the camera: steadier in a close-up */
            fxOf.hand(stage.home ? 0.4 : 1);
            if (t > nextChime) {
                nextChime = t + 70 + Math.random() * 40;
                if (!codeRunning() && !director.playing && typedAgo() > 2) {
                    sfx.chime({ volume: 0.4 });
                    /* then, half heard through the old speaker, the announcement (no subtitle: it is only the
                       station's background, like the chime) */
                    if (o.announce) samples.play(o.announce, { delay: 2.2, speaker: 'radio', duck: true });
                }
            }
            if (o.farHorn && t > nextHorn) {
                nextHorn = t + 55 + Math.random() * 50;
                /* (not on top of the chime) */
                if (!codeRunning() && !director.playing && typedAgo() > 2 && Math.abs(nextChime - t) > 8)
                    samples.play(o.farHorn, { volume: 0.7 + Math.random() * 0.3, rate: 0.96 + Math.random() * 0.08 });
            }
        },
    ];

    const pickables: Station['pickables'] = [];
    if (door)
        pickables.push({
            object: door.leaf,
            react: async () => {
                sound('latch', { volume: 0.5 });
                await door.rattle();
            },
        });

    /* every pickable gets a generous reach on the screen (kit/reach.ts): the room's own now, any added later each frame */
    const reaches = reach(stage, pickables);
    frames.push(() => reaches.adopt());
    stops.push(() => reaches.stop());

    /* what you can click catches the light now and then (kit/glint.ts) */
    const shine = stationGlints({
        stage,
        group: room.group,
        pickables,
        door: door ? { object: door.leaf, open: () => door.angle > 0.2 } : null,
        arrival: () => filmOf.playing,
        fright: () => !!director?.playing,
    });
    frames.push((dt) => shine.frame(dt));
    stops.push(() => shine.stop());

    const self: Station = {
        stage,
        room,
        clock: clockOf,
        rest,
        device,
        lens: lensOf,
        lights,
        tubes,
        others,
        felix: boy,
        field: fieldOf,
        atmos: air,
        fx: fxOf,
        frights,
        get dread() {
            return director;
        },
        spots,
        door,
        hum,
        film: filmOf,
        frames,
        pickables,
        quiet,
        fright: {
            set(fn, opts = {}) {
                const i = frights.findIndex((f) => f.id === 'room');
                if (i >= 0) frights.splice(i, 1);
                frights.push({
                    id: 'room',
                    tier: o.tier,
                    after: o.frightAfter,
                    weight: 3,
                    ...opts,
                    async run(ctl) {
                        roomCtl = ctl;
                        roomState = 'playing';
                        try {
                            await fn(ctl);
                        } finally {
                            roomState = ctl.alive() ? 'done' : 'cancelled';
                            roomCtl = null;
                        }
                    },
                });
            },
            get state() {
                return roomState;
            },
            live: () => !!roomCtl?.alive(),
            run: () => self.scare('room'),
        },
        scare: (id) => {
            if (!director) director = dread({ stage, room: 0, quiet, frights, first: 1e9, gap: [1e9, 1e9] });
            return director.fire(id);
        },
        async settle() {
            director?.cancel();
            fxOf.reset();
            boy.hide(true);
        },
        async openDoor() {
            if (!door) return;
            lensOf.manual();
            const wide = o.wide ?? {
                camera: { x: rest.camera.x, y: rest.camera.y + 0.2, z: rest.camera.z + 0.4 },
                fov: 52,
            };
            await doorShot(stage, door, wide);
            filmOf.exited();
        },
        onStop(fn) {
            stops.push(fn);
        },
        built(extra) {
            reaches.adopt();
            return {
                group: room.group,
                camera: rest.camera,
                look: new THREE.Vector3(rest.look.x, rest.look.y, rest.look.z),
                focus: { camera: device.camera, look: device.look, fov: device.fov },
                fov: rest.fov,
                exposureAtOnce: true,
                background: o.look.background,
                exposure: o.look.exposure,
                fog: new THREE.FogExp2(o.look.fog[0], o.look.fog[1]),
                dust: true,
                frames,
                pickables,
                stop() {
                    filmOf.stop();
                    hum.stop();
                    clearSubtitle();
                    director?.stop();
                    fxOf.reset();
                    samples.hush(1, 0.5);
                    for (const fn of stops) fn();
                },
                ...extra,
            };
        },
    };
    return self;
}

/* the room without its model (a failed load): an empty dark room, so the code checks still work */
export function emptyRoom(background = '#050606'): BuiltRoom {
    return {
        group: new THREE.Group(),
        camera: { x: 0, y: 1.6, z: 1.4 },
        look: new THREE.Vector3(0, 1.6, -5),
        background,
        station: null,
    };
}

/* station.ts  -  what every Floor 4 room from 2 on shares, so a room scene is only its device, its clue and its
   moments: the baked room (engine/assets/bakedRoom.ts) with its rest view and lens, the humming tubes (lights.ts),
   the clock stopped at 23:59, the door to the next room (shut until the room is solved, rattles when clicked, opens
   in the door shot), Felix at the edge of the light now and then, the far announcement chime, and the room's one
   fright (惊吓 switch and #calm, never while code runs or in a close-up, once per visit). Under it the recorded
   ambience (the hall for rooms 2-4, the platform for 5 and the bonus room) and the quiet music (not in the bonus
   room: its finale has its own), from kit/samples.ts.

   station(ctx, options) gives the pieces; the room adds its own frames and pickables to them and returns
   station.built(extra) as its BuiltRoom. */
import * as THREE from 'three';
import {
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
import { doorShot, type Wide } from './doorShot.ts';
import { type Felix, felix } from './felix.ts';
import { type Lens, lens } from './lens.ts';
import { type StationLights, stationLights } from './lights.ts';
import { SAMPLE } from './sampleNames.ts';
import * as samples from './samples.ts';
import { codeRunning, scaresOn } from './scares.ts';
import * as sfx from './sound.ts';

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
    /* where Felix stands: a character marker, or [x, z, facing (rad, 0 = towards +z)] where the room has none */
    felix: string | readonly [number, number, number];
    /* seconds in the room (not in a close-up, no code running) before the fright */
    frightAfter: number;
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
}

export type FrightState = 'waiting' | 'playing' | 'done' | 'cancelled';

export interface Station {
    stage: Stage;
    room: BakedRoom;
    rest: Shot;
    device: Shot;
    lens: Lens;
    lights: StationLights;
    /* the fluorescent tubes, and the room's other lamps (kind bulb, window, windows) */
    tubes: BakedLamp[];
    others: BakedLamp[];
    felix: Felix;
    door: BakedDoor | null;
    hum: ReturnType<typeof sfx.hum>;
    frames: ((dt: number, t: number) => void)[];
    pickables: { object: Three; react(): unknown; busy?: boolean }[];
    /* nothing may happen by itself now: a close-up, a door shot, or code running */
    quiet(): boolean;
    /* the room's fright: set it, read its state, and whether it is still on (check this inside it) */
    fright: {
        set(fn: () => Promise<void>): void;
        readonly state: FrightState;
        live(): boolean;
        run(): Promise<void>;
    };
    /* stop the fright if it plays; a fright still waiting starts its count again (not right after a run) */
    settle(): Promise<void>;
    openDoor(): Promise<void>;
    onStop(fn: () => void): void;
    built(extra: Record<string, unknown>): BuiltRoom;
}

const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

export { wait };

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
    room.clock(o.clock).set(23, 59);
    bulbs(room, o.look.bulb ?? 2.6);

    samples.setBed(o.platform ? SAMPLE.ambPlatform : SAMPLE.ambHall);
    samples.setMusic(o.music === false ? null : SAMPLE.musicRooms);
    samples.prefetch(...(o.prefetch ?? []), ...(o.announce ? [o.announce] : []));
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
    });

    const door = o.door ? room.door(o.door) : null;
    door?.set(0);

    const marker = typeof o.felix === 'string' ? (room.markers.get('character', o.felix) ?? null) : null;
    const boy = felix(marker);
    if (typeof o.felix !== 'string') {
        boy.group.position.set(o.felix[0], 0, o.felix[1]);
        boy.group.rotation.y = o.felix[2];
    }
    room.group.add(boy.group);

    const lensOf = lens(stage, rest, device);
    const quiet = () => !!stage.home || stage.sway < 0.9 || codeRunning();

    let frightFn: (() => Promise<void>) | null = null;
    let frightState: FrightState = 'waiting';
    let frightT = 0;
    const runFright = async () => {
        if (!frightFn) return;
        frightState = 'playing';
        try {
            await frightFn();
        } finally {
            if (frightState === 'playing') frightState = 'done';
        }
    };

    let nextChime = 40 + Math.random() * 25;
    let t = 0;
    const stops: (() => void)[] = [];

    const frames: ((dt: number, t: number) => void)[] = [
        (dt) => lights.frame(dt),
        (dt) => boy.frame(dt, { away: !lookingAt(stage, boy.group.position), quiet: quiet() && boy.shown === 0 }),
        (dt) => {
            t += dt;
            if (frightState === 'waiting' && frightFn) {
                if (!quiet()) frightT += dt;
                if (frightT > o.frightAfter && !quiet()) {
                    if (scaresOn()) runFright();
                    else frightState = 'done';
                }
            }
            if (t > nextChime) {
                nextChime = t + 70 + Math.random() * 40;
                if (!codeRunning() && frightState !== 'playing') {
                    sfx.chime({ volume: 0.4 });
                    /* then, half heard through the old speaker, the announcement (no subtitle: it is only the
                       station's background, like the chime) */
                    if (o.announce) samples.play(o.announce, { delay: 2.2, speaker: 'radio', duck: true });
                }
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

    const self: Station = {
        stage,
        room,
        rest,
        device,
        lens: lensOf,
        lights,
        tubes,
        others,
        felix: boy,
        door,
        hum,
        frames,
        pickables,
        quiet,
        fright: {
            set(fn) {
                frightFn = fn;
            },
            get state() {
                return frightState;
            },
            live: () => frightState === 'playing',
            run: runFright,
        },
        async settle() {
            if (frightState === 'playing') frightState = 'cancelled';
            else if (frightState === 'waiting') frightT = 0;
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
        },
        onStop(fn) {
            stops.push(fn);
        },
        built(extra) {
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
                    hum.stop();
                    clearSubtitle();
                    if (frightState === 'playing' || frightState === 'waiting') frightState = 'cancelled';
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

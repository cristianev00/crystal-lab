/* apparition.ts  -  Felix, seen where you are not looking. A spot is picked that is outside the view right now (or, if
   every spot is in view, the one furthest to the side); he fades in there, facing away or to the side, never towards
   you. Turn and he is there, at the edge of the light. Look straight at him and he is gone (felix.ts: hide on look,
   the station's frame decides "looking"). Not looked at for a while: he fades by himself.

   Spots: the room's own list (kit/station.ts LOOK.spots) plus any marker M.scare.<id> the Blender rooms carry (role
   'scare'; a missing one is no error). Every spot is on the floor: { x, z, yaw? } (yaw: the way he faces; default:
   away from the camera, a little turned). */
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { angleTo, type Ctl, inView } from './dread.ts';
import type { Felix } from './felix.ts';

export interface Spot {
    x: number;
    z: number;
    yaw?: number;
}

/* the room's spots and the markers' */
export function spotsOf(
    room: BakedRoom,
    own: readonly (readonly [number, number] | readonly [number, number, number])[],
): Spot[] {
    const list: Spot[] = own.map((s) => ({ x: s[0], z: s[1], yaw: s[2] }));
    for (const m of room.markers.list('scare')) {
        const look = Array.isArray(m.props.look_at) ? (m.props.look_at as number[]) : null;
        list.push({
            x: m.position.x,
            z: m.position.z,
            yaw: look ? Math.atan2((look[0] as number) - m.position.x, (look[2] as number) - m.position.z) : undefined,
        });
    }
    return list;
}

const head = (s: Spot) => ({ x: s.x, y: 1.25, z: s.z });

/* the spot to use now: out of view if there is one (nearest to the view's edge first: it shows when you turn), else
   the one furthest to the side */
export function pickSpot(stage: Stage, spots: Spot[], avoid?: Spot | null): Spot | null {
    const usable = spots.filter((s) => s !== avoid);
    if (!usable.length) return null;
    const out = usable.filter((s) => !inView(stage, head(s), -0.04));
    const pool = out.length ? out : usable;
    const scored = pool.map((s) => ({ s, a: angleTo(stage, head(s)) }));
    if (out.length) {
        /* not straight behind: one you will see when you turn your head */
        scored.sort((p, q) => Math.abs(p.a - 1.1) - Math.abs(q.a - 1.1));
        return (scored[Math.floor(Math.random() * Math.min(2, scored.length))] as { s: Spot }).s;
    }
    scored.sort((p, q) => q.a - p.a);
    return (scored[0] as { s: Spot }).s;
}

export interface Seen {
    /* did he come into view at all, and was he looked at straight */
    inView: boolean;
    lookedAt: boolean;
}

/* Felix appears at a spot out of view and stays up to `hold` seconds; resolves when he is gone. */
export async function apparition(
    ctl: Ctl,
    stage: Stage,
    boy: Felix,
    spot: Spot,
    { hold = 9, onSeen }: { hold?: number; onSeen?: () => void } = {},
): Promise<Seen> {
    const cam = stage.camera;
    const g = boy.group;
    g.position.set(spot.x, 0, spot.z);
    if (spot.yaw !== undefined) g.rotation.y = spot.yaw;
    else {
        /* away from the camera, turned a little: you see his back and shoulder */
        const away = cam ? Math.atan2(spot.x - cam.position.x, spot.z - cam.position.z) : 0;
        g.rotation.y = away + (Math.random() < 0.5 ? -0.5 : 0.5);
    }
    ctl.undo(() => boy.hide(true));
    boy.show(hold);
    const seen: Seen = { inView: false, lookedAt: false };
    const p = head(spot);
    let gone = false;
    let wasShown = false;
    for (let k = 0; k < (hold + 2) / 0.1; k++) {
        if (!(await ctl.wait(0.1))) break;
        if (!seen.inView && boy.shown > 0.4 && inView(stage, p, 0.02)) {
            seen.inView = true;
            onSeen?.();
        }
        if (angleTo(stage, p) < 0.2 && wasShown) seen.lookedAt = true;
        if (boy.shown > 0.3) wasShown = true;
        if (wasShown && boy.shown < 0.01) {
            gone = true;
            break;
        }
    }
    if (!gone) boy.hide();
    return seen;
}

/* doorShot.ts  -  the door shot of a solved Floor 4 room, for any door marker (room 1 has its own, framed for the hall).
   Like Stage.doorShot, in three beats: 1. step back to a wide view of the room with the door in it, 2. the door
   opens, 3. walk up to it and through, into the corridor, fading out. The door marker's look_at says which way the
   corridor goes, so a door in a side wall (room 5) works the same as one in the back wall. */
import { gsap } from 'gsap';
import type { BakedDoor } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import type { Stage } from '../../../engine/render/stage.ts';

const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

export interface Wide {
    camera: { x: number; y: number; z: number };
    fov: number;
}

/* the way through the door (unit, on the floor plane) */
export function doorWay(door: BakedDoor): { x: number; z: number } {
    const p = door.marker.props.look_at;
    const look = Array.isArray(p) ? { x: Number(p[0]), z: Number(p[2]) } : { x: door.at.x, z: door.at.z - 1 };
    const dx = look.x - door.at.x;
    const dz = look.z - door.at.z;
    const n = Math.hypot(dx, dz) || 1;
    return { x: dx / n, z: dz / n };
}

/* `stay`: the shot ends on the threshold, looking through the open door, instead of walking on into the dark (for a
   door with something to see behind it) */
export async function doorShot(
    s: Stage,
    door: BakedDoor,
    wide: Wide,
    { stay = false }: { stay?: boolean } = {},
): Promise<void> {
    s.pendingRelease?.kill();
    s.home = null;
    s.sway = 0;
    s.walking = 0;
    gsap.killTweensOf(s.rest);
    gsap.killTweensOf(s.look);
    const cam = s.camera;
    const fov = (v: number, duration: number, ease: string) =>
        gsap.to(cam, { fov: v, duration, ease, onUpdate: () => cam.updateProjectionMatrix() });
    const { x, z } = door.at;
    const way = doorWay(door);
    /* 1. the wide view */
    await Promise.all([
        gsap.to(s.rest, { ...wide.camera, duration: 1.4, ease: 'power2.inOut' }),
        gsap.to(s.look, { x: x + way.x * 0.6, y: 1.35, z: z + way.z * 0.6, duration: 1.4, ease: 'power2.inOut' }),
        fov(wide.fov, 1.4, 'power2.inOut'),
    ]);
    /* 2. the door opens; the camera drifts so the shot is not frozen */
    gsap.to(s.rest, { y: '+=0.08', duration: 3, ease: 'sine.inOut' });
    sound('doorOpen', { volume: 0.8 });
    await door.open(1.9);
    await wait(0.5);
    gsap.killTweensOf(s.rest);
    gsap.killTweensOf(s.look);
    /* 3. up to the doorway, then through it into the dark */
    await Promise.all([
        gsap.to(s.rest, { x: x - way.x * 2.4, y: 1.6, z: z - way.z * 2.4, duration: 1.5, ease: 'power2.inOut' }),
        gsap.to(s.look, { x: x + way.x * 2, y: 1.45, z: z + way.z * 2, duration: 1.5, ease: 'power2.inOut' }),
        fov(46, 1.5, 'power2.inOut'),
    ]);
    if (stay) {
        s.walking = 1;
        await gsap.to(s.rest, { x: x - way.x * 0.9, y: 1.55, z: z - way.z * 0.9, duration: 1.6, ease: 'power1.out' });
        s.walking = 0;
        return;
    }
    if (s.renderer) gsap.to(s.renderer, { toneMappingExposure: 0.02, duration: 0.9, delay: 0.7, ease: 'power1.in' });
    s.walking = 1;
    await gsap.to(s.rest, { x: x + way.x * 0.6, y: 1.55, z: z + way.z * 0.6, duration: 1.6, ease: 'power1.in' });
    s.walking = 0;
}

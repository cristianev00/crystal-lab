/* lens.ts  -  the close-ups of a Floor 4 room with their own field of view (the markers' focus_fov). The stage does
   the work now (engine/render/stage.ts StageRoom: the room's `fov` and `exposureAtOnce`, and a focus shot's `fov`,
   which release() undoes); this only keeps the rooms' calls in one place. manual() / auto() remain for the door shot
   and the finale, which move the camera by hand. */
import type { Stage } from '../../../engine/render/stage.ts';

export interface LensShot {
    camera: { x: number; y: number; z: number };
    look: { x: number; y: number; z: number };
    fov: number;
}

export interface Lens {
    frame(dt: number): void;
    /* move to a close-up with its own lens; release after `hold` seconds (none: stay) */
    focus(shot: LensShot, hold?: number, duration?: number): Promise<void>;
    manual(): void;
    auto(): void;
}

export function lens(stage: Stage, _rest: LensShot, _device: LensShot): Lens {
    return {
        frame() {},
        async focus(shot, hold, duration = 0.9) {
            await stage.focus({ camera: shot.camera, look: shot.look, fov: shot.fov }, duration);
            if (hold !== undefined) stage.release(hold);
        },
        manual() {},
        auto() {},
    };
}

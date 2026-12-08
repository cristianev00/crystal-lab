/* lens.ts  -  the field of view of a Floor 4 room: the rest view, the device close-up and each clue close-up have
   their own (the markers' fov and focus_fov). The engine's Stage keeps one fixed lens (42°) and puts the house
   exposure back after a room is shown, so the room sets both itself, every frame, as room 1 does.

   lens.frame(dt) eases the camera's fov towards what the current shot wants: while the stage is in a close-up
   (stage.home) the fov of the last shot asked for with lens.focus() (the device's when the engine itself focused,
   on Run), else the rest view's. lens.manual() hands the camera over to a door shot or a finale. */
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

export function lens(stage: Stage, rest: LensShot, device: LensShot): Lens {
    let mode: 'auto' | 'manual' = 'auto';
    let want: number | null = null;
    let first = true;
    return {
        frame(dt) {
            if (mode !== 'auto' || !stage.camera) return;
            if (!stage.home) want = null;
            const target = stage.home ? (want ?? device.fov) : rest.fov;
            const cam = stage.camera;
            if (first) {
                cam.fov = target;
                /* Stage.show() puts the house exposure back after reading the room's: use the room's */
                if (stage.renderer) stage.renderer.toneMappingExposure = stage.exposure;
            } else cam.fov += (target - cam.fov) * (1 - Math.exp(-dt * 3.2));
            first = false;
            cam.updateProjectionMatrix();
        },
        async focus(shot, hold, duration = 0.9) {
            want = shot.fov;
            await stage.focus({ camera: shot.camera, look: shot.look }, duration);
            want = shot.fov; /* (a release in between cleared it) */
            if (hold !== undefined) stage.release(hold);
        },
        manual() {
            mode = 'manual';
        },
        auto() {
            mode = 'auto';
        },
    };
}

/* contract.ts  -  what a floor hands to the engine (artifacts/architecture.md §4 and §5).

   Two kinds of room are accepted:
   - LegacyRoom: today's room objects in src/levels/** (id, stars, zh/en, calls, fn, starter, answer, hints,
     build(stage), run(api, room) ...). The engine takes them exactly as they are.
   - ContractRoom: the new two-part room (pure RoomLogic + three.js RoomScene) from §4, for the ported floors.
   run.ts dispatches on the shape (isLegacyRoom). Type-only, apart from the two small guards at the end. */

export interface Bilingual {
    zh: string;
    en: string;
}

/* ------------------------------------------------------------------ the new room contract (§4) */

/* one language's task box */
export interface RoomTextBlock {
    title: string;
    concept: string;
    story: string;
    note: string;
    task: string;
    call: string;
}

export interface RoomText {
    zh: RoomTextBlock;
    en: RoomTextBlock;
    calls: string[]; // the 'calls' line under the task box
}

export type Arg = number | number[];

/* what minic's compile(src) gives back, as far as a check needs it */
export interface RunResult {
    value: number;
    output: string;
    args: Arg[]; // argument values after the call: arrays carry the function's writes
}

export interface Program {
    run(name: string, args: Arg[]): RunResult;
}

/* One test the program was run on. The engine prints a step in the OUTPUT window when the scene reveals it (see
   PlayContext.reveal): first what the function printed, then the call line `call → got ✓/✗`. */
export interface CheckStep {
    call: string;
    got: string;
    want?: string;
    good: boolean;
    /* What the function printed. Leave the key out and nothing is printed; an empty string is printed as the "nothing
       printed" note (a room that always shows what its function printed sets it for every step). */
    output?: string;
    note?: Bilingual;
}

export interface CheckResult {
    ok: boolean;
    steps: CheckStep[];
    message: Bilingual; // the exact NOT YET / SOLVED text
    /* The program stopped with a C runtime error (an index off the end, a loop that never ends, a missing function)
       after the steps above. The scene plays those steps; then the engine prints any it did not reveal and throws this
       error, so the page shows PROBLEM IN YOUR CODE and marks the line. `message` is not shown in that case. */
    error?: unknown;
}

export interface NearMiss<D> {
    what: string;
    find: (d: D) => string;
    replace: (d: D) => string;
}

export interface RoomLogic<D> {
    id: number;
    codeVersion?: number;
    stars: 1 | 2 | 3 | 4;
    label?: { zh: string; en: string; short: string };
    bonus?: boolean;
    text(d: D, teacher: boolean): RoomText;
    hints(d: D): Bilingual[];
    fn: string | string[];
    starter(d: D): string;
    answer(d: D): string;
    check(program: Program, d: D): CheckResult;
    nearMisses?: NearMiss<D>[];
    hidden?: (d: D) => string;
}

/* What a scene gets to build and play with. The engine's Stage is passed as `stage`; it is typed loosely here so the
   contract does not pull three.js into the pure logic files that import these types. */
export interface SceneContext {
    stage: unknown;
    teacher: boolean;
}

export interface PlayContext extends SceneContext {
    sound(name: string, options?: SoundOptions): void;
    /* Put step i in the OUTPUT window now: what its function printed (if the step has `output` and it is not out yet),
       then its call line. A scene calls this at the moment its room would show the result of that test, so the window
       fills line by line while the room animates. Each step is printed once; the steps a scene never reveals are
       printed in order when play() has ended. */
    reveal(i: number): void;
    /* Only what step i's function printed, now: for a room whose function printed before the test was animated.
       reveal(i) then prints just the call line. */
    revealOutput(i: number): void;
}

/* what a scene's build() returns: today's built room object (group, camera, look, focus, pickables, frames ...) */
export type BuiltRoom = LegacyBuiltRoom;

export interface RoomScene<D> {
    markers: readonly string[];
    build(ctx: SceneContext, d: D): BuiltRoom;
    /* animate the steps, revealing each one's lines where the room shows its result; the engine shows the verdict */
    play(result: CheckResult, room: BuiltRoom, ctx: PlayContext): Promise<void>;
    /* Optional. The text of the verdict, asked for once play() has ended (and the error, if any, is thrown): return
       undefined to show result.message. For the one room whose message depends on the state of its scene (the bonus
       room: is the riddle solved yet?). Pure: it must not change the result. */
    verdictMessage?(result: CheckResult, room: BuiltRoom): Bilingual | undefined;
}

/* a ported room: its logic and its scene, plus the room-level fields the page shows */
export interface ContractRoom<D = unknown> {
    kind: 'contract';
    logic: RoomLogic<D>;
    scene: RoomScene<D>;
    ambience?: string;
}

/* ------------------------------------------------------------------ today's rooms (src/levels/**) */

export interface SoundOptions {
    volume?: number;
    rate?: number;
    delay?: number;
}

/* the object today's src/main.js handed to a room's run(api, room); kept name for name */
export interface LegacyApi {
    callMain(): string;
    call(name: string, args: unknown[]): unknown;
    capture(name: string, args: unknown[]): string;
    printed(text: string): void;
    line(call: string, value: unknown, good: unknown, note?: Bilingual | null): void;
    sound(name: string, options?: SoundOptions): void;
    solved(message: Bilingual): void;
    notYet(message: Bilingual): void;
}

/* a camera shot: where the camera stands and what it looks at */
export interface Shot {
    camera: { x: number; y: number; z: number };
    look: { x: number; y: number; z: number };
}

/* what a room's build(stage) returns. Only the fields the engine reads are named; rooms keep their own extras. */
export interface LegacyBuiltRoom {
    group: unknown; // a THREE.Group
    camera: { x: number; y: number; z: number };
    look: unknown; // a THREE.Vector3
    focus?: Shot;
    pickables?: { object: unknown; react(): unknown; busy?: boolean }[];
    frames?: ((dt: number, t: number) => void)[];
    background?: unknown;
    exposure?: number;
    envIntensity?: number;
    dust?: boolean;
    fog?: unknown;
    stop?(): void;
    opened?: boolean;
    [extra: string]: unknown;
}

/* today's room object, as exported by every src/levels/** room file */
export interface LegacyRoom {
    id: number;
    codeVersion?: number;
    stars: number;
    bonus?: boolean;
    label?: { zh: string; en: string; short: string };
    ambience?: string;
    zh: RoomTextBlock;
    en: RoomTextBlock;
    calls: string[];
    fn: string | string[];
    starter: string;
    answer: string;
    hints: Bilingual[];
    build(stage: unknown): LegacyBuiltRoom;
    run(api: LegacyApi, room: LegacyBuiltRoom): Promise<unknown>;
}

export type AnyRoom = LegacyRoom | ContractRoom;

export const isContractRoom = (room: AnyRoom): room is ContractRoom => (room as ContractRoom).kind === 'contract';
export const isLegacyRoom = (room: AnyRoom): room is LegacyRoom => !isContractRoom(room);

/* ------------------------------------------------------------------ the floor manifest (§5) */

export type Loader = () => Promise<unknown>;

export interface FloorManifest<D = unknown> {
    number: number;
    /* the localStorage prefix of this floor's saves: 'escape.', 'escape2b.', 'escape3.' (never change one) */
    slot: string;
    title: Bilingual;
    /* the text of the last room's button */
    done: Bilingual;
    /* first person: look around (drag, arrow keys), footsteps, walk in through the door (Floor 2 on) */
    look: boolean;
    /* the second hint of a room costs a star (Floor 3 on) */
    hintCost: boolean;
    /* the 惊吓 switch in the header, saved under this whole key (Floor 3) */
    scares?: { key: string };
    /* names under the slot that survive the 6-hour fresh start (store.ts always keeps 'sound' and 'seed') */
    keepAcrossReset: readonly string[];
    /* loaders awaited in order before the first room; a failing one only leaves the rooms without its models */
    prepare: readonly Loader[];
    /* per-PC data for contract rooms; legacy rooms read their own */
    data?: (seed: number) => D;
    /* rooms in play order */
    rooms: readonly AnyRoom[];
}

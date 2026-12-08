/* contract.ts  -  the room contract now lives in src/engine/contract.ts (architecture §4). This re-export keeps the
   Floor 4 room files' imports working until they are pointed at the engine directly. Type-only file. */

export type {
    Arg,
    Bilingual,
    CheckResult,
    CheckStep,
    NearMiss,
    Program,
    RoomLogic,
    RoomText,
    RoomTextBlock,
    RunResult,
} from '../../engine/contract.ts';

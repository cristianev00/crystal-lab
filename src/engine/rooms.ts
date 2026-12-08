/* rooms.ts  -  the adapter between a floor's rooms and the engine. The engine works on PlayableRoom, which is today's
   room object (LegacyRoom) plus, for a ported room, the contract room it was made from:
   - a LegacyRoom is taken as it is (the very same object, so its run(api, room) and build(stage) are unchanged);
   - a ContractRoom gets its text, hints, starter and answer from its logic for this PC's data, its build() from its
     scene; run.ts sees `contract` and runs logic.check + scene.play instead of run(). */
import {
    type AnyRoom,
    type ContractRoom,
    isContractRoom,
    type LegacyApi,
    type LegacyBuiltRoom,
    type LegacyRoom,
} from './contract.ts';

export interface PlayableRoom extends LegacyRoom {
    contract?: { room: ContractRoom; data: unknown; teacher: boolean };
}

export function playable(room: AnyRoom, data: unknown, teacher: boolean): PlayableRoom {
    if (!isContractRoom(room)) return room;
    const { logic, scene } = room;
    const text = logic.text(data, teacher);
    return {
        id: logic.id,
        codeVersion: logic.codeVersion,
        stars: logic.stars,
        bonus: logic.bonus,
        label: logic.label,
        ambience: room.ambience,
        zh: text.zh,
        en: text.en,
        calls: text.calls,
        fn: logic.fn,
        starter: logic.starter(data),
        answer: logic.answer(data),
        hints: logic.hints(data),
        build: (stage: unknown): LegacyBuiltRoom => scene.build({ stage, teacher }, data),
        run: (_api: LegacyApi, _built: LegacyBuiltRoom): Promise<unknown> =>
            Promise.reject(new Error('a contract room is run by engine/run.ts, not by run()')),
        contract: { room, data, teacher },
    };
}

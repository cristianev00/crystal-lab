import fs from 'node:fs';
import path from 'node:path';
import { allSampleNames, stationSample } from '../../src/floors/floor4/kit/sampleNames.ts';
import { DATA, expect, FLOOR4, test } from './support/floor4';
import { FLOORS } from './support/floors';

/* Floor 4's recorded sounds (src/floors/floor4/media, kit/samples.ts) in the built files and in a real Chrome:
   - only dist-floor4 carries them (each MP3 is inlined as base64: its exact text is searched for), Floors 1-3 do not;
   - in the game (not #calm), after the first click they decode with no error and no name asks for a missing file;
     solving room 1 plays the board's clatter and the voice of its station; the finale plays its train, bell,
     announcements, gate, doors, Felix's thanks, steps and music; Esc stops every finale sound at once.
   The samples each test saw are attached to the report (and printed) as a record of what played when. */

const MEDIA = path.resolve(import.meta.dirname, '../../src/floors/floor4/media');
const base64Of = (name: string) => fs.readFileSync(path.join(MEDIA, `${name}.mp3`)).toString('base64');

interface AudioQa {
    enabled: boolean;
    files: string[];
    decoded: string[];
    played: { name: string; at: number }[];
    errors: string[];
    missing: string[];
    bed: string | null;
    music: string | null;
    live: { name: string; tag: string | null }[];
}
const audio = (page: import('@playwright/test').Page) =>
    page.evaluate(() => (window as unknown as { __FLOOR4_AUDIO__?: () => AudioQa }).__FLOOR4_AUDIO__?.() ?? null);

test('only the Floor 4 build carries the recorded sounds, every one of them', async ({ server }) => {
    void server; /* (the fixture builds dist-floor4 when the source is newer) */
    const names = allSampleNames();
    const html4 = fs.readFileSync(path.join(FLOOR4.dir, 'index.html'), 'utf8');
    expect(
        names.filter((n) => !html4.includes(base64Of(n))),
        'samples missing from dist-floor4',
    ).toEqual([]);
    for (const floor of Object.values(FLOORS)) {
        const html = fs.readFileSync(path.join(floor.dir, 'index.html'), 'utf8');
        /* a sample's first 4 KB of base64 is enough to recognise it */
        const found = names.filter((n) => html.includes(base64Of(n).slice(0, 4096)));
        expect(found, `Floor ${floor.number} carries Floor 4 samples`).toEqual([]);
    }
});

test('the samples decode after the first click; room 1 and the finale play theirs; Esc stops the finale', async ({
    game,
    page,
    plan,
}, testInfo) => {
    await game.open();
    /* the first click: the hall's bed and the music start, room 1's clatter is decoded. (Nothing is decoded before a
       real student's first click; Playwright's Chrome reports the page as already activated, so that cannot be
       checked here.) */
    await page.locator('#scene').click({ position: { x: 20, y: 20 } });
    await expect
        .poll(async () => (await audio(page))?.decoded, { message: 'room 1 samples decoded' })
        .toEqual(expect.arrayContaining(['amb-hall', 'music-rooms', 'sfx-flapboard']));
    await expect.poll(async () => (await audio(page))?.bed).toBe('amb-hall');
    await expect.poll(async () => (await audio(page))?.music).toBe('music-rooms');

    /* room 1 solved: the board's clatter and the voice of the station it settles on */
    const word = DATA.room1.tests[0]?.word as string;
    await game.setCode(plan.rooms[0].answer);
    const solved = await game.run();
    expect(solved.kind, solved.text).toBe('solved');
    const room1 = (await audio(page))?.played.map((p) => p.name) ?? [];
    expect(room1).toEqual(expect.arrayContaining(['sfx-flapboard', stationSample(word)]));

    /* the bonus room: the platform's bed, no music until the finale; everything the finale needs is decoded first */
    await game.jumpTo(5);
    const finale = [
        'sfx-train-arrive',
        'sfx-clockbell',
        'announcer-midnight',
        'sfx-gate',
        'music-finale',
        'announcer-boarding',
        'sfx-train-doors',
        'felix-thanks',
        'announcer-departing',
        'sfx-footsteps',
        'sfx-train-leave',
    ];
    await expect
        .poll(async () => (await audio(page))?.decoded, { message: 'the finale samples decoded', timeout: 20_000 })
        .toEqual(expect.arrayContaining([...finale, 'amb-platform']));
    await expect.poll(async () => (await audio(page))?.bed).toBe('amb-platform');
    await expect.poll(async () => (await audio(page))?.music).toBe(null);
    const before = (await audio(page))?.played.length ?? 0;
    await game.setCode(plan.rooms[5].answer);
    await page.locator('#run').click();
    await expect(page.locator('#scene .f4-ending'), 'the ending card').toBeVisible({ timeout: 40_000 });
    await expect(page.locator('#run')).toBeEnabled({ timeout: 15_000 });
    const all = (await audio(page)) as AudioQa;
    const played = all.played.slice(before);
    expect(played.map((p) => p.name)).toEqual(expect.arrayContaining(finale));

    /* again, skipped: every finale sound fades out at once */
    await game.setCode(plan.rooms[5].answer);
    await page.locator('#run').click();
    await expect(page.locator('#scene .f4-skip')).toBeVisible({ timeout: 15_000 });
    await expect
        .poll(async () => (await audio(page))?.live.filter((l) => l.tag === 'finale').length, { timeout: 10_000 })
        .toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('#scene .f4-ending')).toBeVisible({ timeout: 3_000 });
    expect(
        (await audio(page))?.live.filter((l) => l.tag === 'finale'),
        'finale sounds after Esc',
    ).toEqual([]);

    const end = (await audio(page)) as AudioQa;
    expect(end.errors, 'decode errors').toEqual([]);
    expect(end.missing, 'names with no file').toEqual([]);
    const record = [
        `room 1 (station ${word}): ${room1.join(', ')}`,
        `finale (s from page load): ${played.map((p) => `${p.name}@${p.at.toFixed(1)}`).join(', ')}`,
    ].join('\n');
    console.log(record);
    await testInfo.attach('samples played', { body: record, contentType: 'text/plain' });
});

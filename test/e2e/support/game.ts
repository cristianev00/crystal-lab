import { type Dialog, expect, type Locator, type Page } from '@playwright/test';
import type { FloorDef } from './floors';
import type { FloorPlan } from './golden';

/* The browser's view of the game. Everything here goes through what a student (or the QA inspector) can reach: the
   page's DOM, the keyboard, the editor, and window.__THREE_GAME_TEST_HOOKS__. Nothing imports a module of the game. */

/** How long one Run may take. A room plays several seconds of animation after the check; the Floor 3 finale about 40 s. */
const RUN_TIMEOUT = 150_000;
/** How long a page may take to show its first room (a 15 MB file with the models inlined). */
const READY_TIMEOUT = 60_000;

/* The QA hooks as src/main.js defines them today (`setState`, `stage`; `snapshot`, `lowQuality`, `camera` are not used
   here). `riddle` is the QA object Floor 3's bonus room hangs on its room ("QA" in src/floors/floor3/rooms/room6.scene.ts). */
interface QaRiddle {
    open(): boolean;
    answer: string;
    pick(character: string): Promise<void>;
}

interface QaHooks {
    setState(name: string): Promise<{ state: string }>;
    stage(): { room?: { riddle?: QaRiddle } } | null;
}

declare global {
    interface Window {
        __THREE_GAME_TEST_HOOKS__?: QaHooks;
    }
}

export type VerdictKind = 'solved' | 'notYet' | 'problem' | 'crash' | 'careful' | 'unknown';

export interface Verdict {
    kind: VerdictKind;
    /** the heading, Chinese and English, on one line */
    head: string;
    /** everything the verdict says (heading, message, the "next room" button), on one line */
    text: string;
}

/* The English words of a verdict's heading (src/main.js). The Chinese heading sits in front of them. */
const HEADINGS: [VerdictKind, RegExp][] = [
    ['solved', /SOLVED/],
    ['notYet', /NOT YET/],
    ['problem', /PROBLEM IN YOUR CODE/],
    ['crash', /SOMETHING WENT WRONG/],
    ['careful', /CAREFUL/],
];

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

export class Game {
    /** Everything that should never happen while a student plays. Each test ends by asserting this is empty. */
    readonly consoleErrors: string[] = [];
    readonly pageErrors: string[] = [];
    readonly badResponses: string[] = [];
    readonly unexpectedDialogs: string[] = [];
    /** every URL the page asked for (data: URLs are not reported by the browser) */
    readonly requests: string[] = [];
    private onDialog: ((dialog: Dialog) => Promise<void>) | null = null;

    constructor(
        readonly page: Page,
        readonly floor: FloorDef,
        readonly plan: FloorPlan,
        readonly origin: string,
    ) {
        page.on('console', (message) => {
            if (message.type() !== 'error') return;
            const url = message.location().url;
            /* the page has no <link rel="icon">, so Chrome asks for /favicon.ico by itself; that 404 says nothing about the game */
            if (url.endsWith('/favicon.ico')) return;
            this.consoleErrors.push(`console.error: ${message.text()}${url ? ` (${url})` : ''}`);
        });
        page.on('pageerror', (error) => this.pageErrors.push(`page error: ${error.message}`));
        page.on('crash', () => this.pageErrors.push('the page crashed'));
        page.on('response', (response) => {
            if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) {
                this.badResponses.push(`HTTP ${response.status()}: ${response.url()}`);
            }
        });
        page.on('request', (request) => this.requests.push(request.url()));
        /* A page that opens a dialog waits for an answer, and Playwright stops answering for us as soon as one listener
           exists. So this one listener answers every dialog: the test that expects one claims it with withDialog(),
           any other dialog is recorded (and fails the test) and dismissed. */
        page.on('dialog', async (dialog) => {
            const handler = this.onDialog;
            this.onDialog = null;
            if (handler) {
                await handler(dialog);
                return;
            }
            this.unexpectedDialogs.push(`${dialog.type()}: ${dialog.message()}`);
            await dialog.dismiss();
        });
    }

    /* ------------------------------------------------------------------ opening */

    /** From Floor 3 on, the second hint costs a star and a room earns the stars it has left. */
    get chargesStars(): boolean {
        return this.floor.number >= 3;
    }

    /** The URL a student types for this floor. */
    get url(): string {
        return `${this.origin}/${this.floor.hash}`;
    }

    /** Open the floor (or another URL) and wait until the first room is on the page. */
    async open(url: string = this.url): Promise<void> {
        await this.page.goto(url);
        await this.waitReady();
    }

    async reload(): Promise<void> {
        await this.page.reload();
        await this.waitReady();
    }

    /** The game is up once a room's task is on the page and one lock button is marked as the current room. */
    async waitReady(): Promise<void> {
        await expect(this.page.locator('#task h1'), 'the first room is shown').toBeVisible({ timeout: READY_TIMEOUT });
        await expect(this.page.locator('#locks button.active')).toHaveCount(1);
    }

    /* ------------------------------------------------------------------ locks and rooms */

    /** One word per lock button: `locked` (disabled), `open` (can be entered), `solved`; a `*` marks the current room. */
    async lockSummary(): Promise<string[]> {
        return this.page.locator('#locks button').evaluateAll((buttons) =>
            buttons.map((node) => {
                const button = node as HTMLButtonElement;
                const state = button.classList.contains('solved') ? 'solved' : button.disabled ? 'locked' : 'open';
                return state + (button.classList.contains('active') ? '*' : '');
            }),
        );
    }

    /** The summary the locks should have once `solved` rooms are done and the student stands in room `active`. */
    lockSummaryFor(solved: number, active: number): string[] {
        return this.plan.rooms.map((_, i) => {
            const state = i < solved ? 'solved' : i === solved ? 'open' : 'locked';
            return state + (i === active ? '*' : '');
        });
    }

    async expectLocks(solved: number, active: number): Promise<void> {
        await expect
            .poll(() => this.lockSummary(), { message: 'the lock buttons' })
            .toEqual(this.lockSummaryFor(solved, active));
    }

    lock(index: number): Locator {
        return this.page.locator('#locks button').nth(index);
    }

    /** The task box, the lock buttons and the editor all show room `index`, with `code` in the editor (default: its starter). */
    async expectRoomShown(index: number, code?: string): Promise<void> {
        const room = this.plan.rooms[index];
        await expect(this.page.locator('#task h1'), `the title of room ${room.id}`).toHaveText(room.title.zh);
        await expect(this.page.locator('#task .stars'), `the difficulty stars of room ${room.id}`).toHaveText(
            '★'.repeat(room.stars) + '☆'.repeat(4 - room.stars),
        );
        await expect(this.lock(index), `room ${room.id}'s lock is the current one`).toHaveClass(/\bactive\b/);
        await expect
            .poll(() => this.editorText(), { message: `the editor of room ${room.id}` })
            .toBe(code ?? room.starter);
    }

    /** Jump to a room without playing the ones before it (QA hook `setState`; the locks do not change). */
    async jumpTo(index: number): Promise<void> {
        const room = this.plan.rooms[index];
        await this.page.evaluate((name) => {
            const hooks = window.__THREE_GAME_TEST_HOOKS__;
            if (!hooks) throw new Error('window.__THREE_GAME_TEST_HOOKS__ is missing');
            return hooks.setState(name);
        }, `level${room.id}`);
        await expect(this.page.locator('#task h1'), `the title of room ${room.id}`).toHaveText(room.title.zh);
        await expect(this.lock(index), `room ${room.id}'s lock is the current one`).toHaveClass(/\bactive\b/);
    }

    /* ------------------------------------------------------------------ the editor */

    private get editorContent(): Locator {
        return this.page.locator('#code .cm-content');
    }

    /** What the editor holds, line by line. (CodeMirror draws one .cm-line per line; the code is far shorter than its viewport.) */
    async editorText(): Promise<string> {
        return this.page
            .locator('#code .cm-line')
            .evaluateAll((lines) => lines.map((l) => l.textContent ?? '').join('\n'));
    }

    /**
     * Replace the whole program: select all with the keyboard, then paste.
     *
     * Why a paste and not keyboard.type(): the editor is CodeMirror 6 with closeBrackets and an indent service, so typing
     * a finished program key by key is "helped": every Enter indents the new line again (the answer's own indentation
     * lands on top of it) and every `{` adds a `}` of its own. Measured on Floor 1 room 0, typing the answer gives
     * `        printf("HELP\n");` / `            return 0;` and a stray `}` at the end. A paste goes in as it is.
     * The paste is a synthetic ClipboardEvent with a DataTransfer, dispatched on the editor's DOM: CodeMirror reads
     * `clipboardData` and inserts the text like a real paste, with no dependence on the OS clipboard (shared with
     * whatever else runs on the machine) or on the browser's clipboard permission.
     */
    async setCode(text: string): Promise<void> {
        await this.editorContent.click();
        await this.page.keyboard.press('ControlOrMeta+A');
        await this.editorContent.evaluate((element, pasted) => {
            const data = new DataTransfer();
            data.setData('text/plain', pasted);
            element.dispatchEvent(
                new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
            );
        }, text);
        await expect.poll(() => this.editorText(), { message: 'the pasted program is in the editor' }).toBe(text);
    }

    /* ------------------------------------------------------------------ running */

    /** Press Run (or Ctrl+Enter in the editor), wait for the run to end, and say what the verdict was. */
    async run({ keys = false }: { keys?: boolean } = {}): Promise<Verdict> {
        /* mark the old verdicts so a stale one is never mistaken for the new result */
        await this.page.evaluate(() => {
            for (const old of document.querySelectorAll('#log .verdict')) old.setAttribute('data-e2e-old', '');
        });
        if (keys) {
            await this.editorContent.focus();
            await this.page.keyboard.press('ControlOrMeta+Enter');
        } else {
            await this.page.locator('#run').click();
        }
        const fresh = this.page.locator('#log .verdict:not([data-e2e-old])');
        await expect(fresh.first(), 'the run ends with a verdict').toBeVisible({ timeout: RUN_TIMEOUT });
        /* the Run button is disabled while the code runs and the room plays its animation */
        await expect(this.page.locator('#run'), 'the Run button comes back').toBeEnabled({ timeout: RUN_TIMEOUT });
        return this.readVerdict(fresh.last());
    }

    private async readVerdict(verdict: Locator): Promise<Verdict> {
        const head = oneLine(await verdict.evaluate((el) => (el.firstElementChild ?? el).textContent ?? ''));
        const text = oneLine((await verdict.textContent()) ?? '');
        const kind = HEADINGS.find(([, words]) => words.test(head))?.[0] ?? 'unknown';
        return { kind, head, text };
    }

    get nextButton(): Locator {
        return this.page.locator('#log button.next');
    }

    /** The button the SOLVED verdict ends with: the next room, or (on the last room) the disabled "floor done" text. */
    async expectNextButton(index: number): Promise<void> {
        const next = this.plan.rooms[index + 1];
        const button = this.nextButton;
        if (next) {
            await expect(button, 'a button leads to the next room').toBeEnabled();
            await expect(button).toContainText(`${next.bonus ? '附加关' : '下一关'}：${next.title.zh}`);
            await expect(button).toContainText(next.title.en);
        } else {
            await expect(button, 'the last room ends in the "floor done" text').toBeDisabled();
            await expect(button).toContainText(this.plan.done.zh);
            await expect(button).toContainText(this.plan.done.en);
        }
    }

    /* ------------------------------------------------------------------ hints and dialogs */

    get hints(): Locator {
        return this.page.locator('#hints .hint');
    }

    /**
     * Run `action` (which makes the page open a confirm dialog) and answer the dialog. Returns the dialog's message.
     * Fails if no dialog opens.
     */
    async withDialog(answer: 'accept' | 'dismiss', action: () => Promise<unknown>): Promise<string> {
        let message = '';
        let timer: NodeJS.Timeout | undefined;
        const handled = new Promise<void>((resolve, reject) => {
            this.onDialog = async (dialog) => {
                message = dialog.message();
                await (answer === 'accept' ? dialog.accept() : dialog.dismiss());
                resolve();
            };
            timer = setTimeout(() => reject(new Error('the page did not open the dialog the test expected')), 10_000);
        });
        try {
            await action();
            await handled;
        } finally {
            clearTimeout(timer);
            this.onDialog = null;
        }
        return message;
    }

    /* ------------------------------------------------------------------ the clue notebook */

    get cluebook(): Locator {
        return this.page.locator('#cluebook');
    }

    /**
     * Fire the event the game's own clue spots fire when a student finds a clue (`jot()` in src/levels/floor3/hall.js):
     * a CustomEvent 'clue-found' on window whose detail is { zh, en }. This is NOT 3D picking: nothing here clicks the
     * object in the room. It tests the other half, that the page writes a found clue into the notebook and keeps it.
     */
    async clueFound(clue: { zh: string; en: string }): Promise<void> {
        await this.page.evaluate((detail) => window.dispatchEvent(new CustomEvent('clue-found', { detail })), clue);
    }

    /* ------------------------------------------------------------------ saved state */

    /** What the floor's save slot holds for `key` (the game stores JSON), or null. */
    async stored(key: string): Promise<unknown> {
        return this.page.evaluate(
            ([prefix, name]) => {
                const raw = localStorage.getItem(prefix + name);
                if (raw === null) return null;
                try {
                    return JSON.parse(raw);
                } catch {
                    return raw;
                }
            },
            [this.floor.store, key],
        );
    }

    /** Pretend the PC was last used `hours` ago (the game starts fresh after 6 hours of not being used). */
    async setLastUsedHoursAgo(hours: number): Promise<void> {
        await this.page.evaluate(
            ([prefix, ago]) => localStorage.setItem(`${prefix}lastUsed`, JSON.stringify(Date.now() - ago * 3_600_000)),
            [this.floor.store, hours] as const,
        );
    }

    /* ------------------------------------------------------------------ Floor 3's bonus room (QA object) */

    /**
     * The riddle that locks the bonus room's programme. A student opens it by clicking the right character on the curtain
     * in the 3D room, and this suite does not drive 3D picking. The room hangs a QA object on itself for exactly this
     * (`room.riddle`, marked "QA" in src/floors/floor3/rooms/room6.scene.ts), reachable through the stage hook.
     */
    private async qaRiddle(action: 'open' | 'answer' | 'pick'): Promise<boolean | string> {
        return this.page.evaluate(async (what) => {
            const riddle = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room?.riddle;
            if (!riddle) {
                throw new Error(
                    'The bonus room has no QA riddle object: window.__THREE_GAME_TEST_HOOKS__.stage().room.riddle ' +
                        '(open, answer, pick). Keep it when the room is ported, or change this helper.',
                );
            }
            if (what === 'open') return riddle.open();
            if (what === 'answer') return riddle.answer;
            await riddle.pick(riddle.answer);
            return true;
        }, action);
    }

    async riddleIsOpen(): Promise<boolean> {
        return (await this.qaRiddle('open')) as boolean;
    }

    async riddleAnswer(): Promise<string> {
        return (await this.qaRiddle('answer')) as string;
    }

    /** Pick the right character, as a student's click on it would (the game plays its animation, then shows the programme). */
    async solveRiddle(): Promise<void> {
        await this.qaRiddle('pick');
    }

    /* ------------------------------------------------------------------ the checks every test ends with */

    /**
     * A floor is one self-contained index.html (it opens by double-click, offline, from a USB stick): the page asks for
     * itself and nothing else, not even a second file from the same server. (Chrome's own request for /favicon.ico is
     * the one exception; data: and blob: URLs are inside the page.)
     */
    expectSelfContained(): void {
        const outside: string[] = [];
        for (const url of this.requests) {
            if (url.startsWith('data:') || url.startsWith('blob:')) continue;
            if (!url.startsWith(`${this.origin}/`)) outside.push(url);
            else if (!['/', '/favicon.ico'].includes(new URL(url).pathname)) outside.push(url);
        }
        expect(outside, 'requests other than the page itself').toEqual([]);
    }

    get problems(): string[] {
        return [...this.consoleErrors, ...this.pageErrors, ...this.badResponses, ...this.unexpectedDialogs];
    }

    expectNoProblems(): void {
        expect(this.problems, 'console errors, page errors, failed requests or unexpected dialogs').toEqual([]);
    }
}

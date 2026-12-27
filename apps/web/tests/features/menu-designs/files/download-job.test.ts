import { Locale } from '@minomarkt/shared/values/locale';
import { strFromU8, unzipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type DownloadJob,
    DownloadPhase,
    type DownloadRequest,
    FaultReason,
    ScreenProgress,
} from '~/features/menu-designs/board/board-state';
import { createDownloadJob } from '~/features/menu-designs/files/download-job';
import {
    FileType,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';

import { printDesign, tvDesign } from '../board/sample-board';
import { boardWordsIn, DUTCH_BOARD } from '../words-in';

const { saveFile, showMessage } = vi.hoisted(() => ({
    saveFile: vi.fn<(file: Blob, name: string) => void>(),
    showMessage: vi.fn<(message: { kind: string; text: string }) => void>(),
}));

vi.mock('~/features/menu-designs/files/save-file', () => ({ saveFile }));
vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Info: 'info', Success: 'success' },
    showMessage,
}));

const TV = tvDesign('Klassiek', '', '', '');
const CARD = printDesign('Kaart', '', '');
const REQUEST: DownloadRequest = {
    printKinds: [FileType.Pdf],
    screens: TV.screens,
    theme: ScreenTheme.Light,
};
const report = vi.fn();
const ask = vi.fn<(address: string, asked: RequestInit) => Promise<Response>>();

function untilStopped(
    _address: string,
    { signal }: RequestInit,
): Promise<Response> {
    return new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () =>
            reject(new DOMException('stopped', 'AbortError')),
        );
    });
}

function finished(job: DownloadJob): Promise<void> {
    return vi.waitFor(() => {
        expect(job.read().phase).not.toBe(DownloadPhase.Busy);
    });
}

function savedNames(): string[] {
    return saveFile.mock.calls.map(([, name]) => name);
}

function toldTexts(): [string, string][] {
    return showMessage.mock.calls.map(([{ kind, text }]) => [kind, text]);
}

beforeEach(() => {
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', ask);
    vi.stubGlobal('reportError', report);
    ask.mockImplementation((address) => Promise.resolve(new Response(address)));
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('the download of the menu designs', () => {
    it('saves one file under its own name', async () => {
        const job = createDownloadJob(DUTCH_BOARD);
        job.start({ ...REQUEST, screens: CARD.screens });

        expect(job.read().phase).toBe(DownloadPhase.Busy);
        await finished(job);

        expect(job.read().phase).toBe(DownloadPhase.Done);
        expect([...job.read().progress.values()]).toEqual([
            ScreenProgress.Done,
            ScreenProgress.Done,
        ]);
        expect(savedNames()).toEqual(['menu-kaart.pdf']);
        expect(toldTexts()).toEqual([
            ['success', 'menu-kaart.pdf is gedownload.'],
        ]);
    });

    it('puts more files in one bundle', async () => {
        const job = createDownloadJob(DUTCH_BOARD);
        job.start(REQUEST);
        await finished(job);

        const saved = saveFile.mock.calls[0];
        const name = saved?.[1];
        const files = unzipSync(
            new Uint8Array((await saved?.[0].arrayBuffer()) ?? []),
        );

        expect(name).toMatch(/^menu-mino-\d{4}-\d{2}-\d{2}\.zip$/);
        expect(Object.keys(files)).toEqual([
            'menu-klassiek-1.png',
            'menu-klassiek-2.png',
            'menu-klassiek-3.png',
        ]);
        expect(
            strFromU8(files['menu-klassiek-2.png'] ?? new Uint8Array()),
        ).toContain('screens=2');
        expect(toldTexts()).toEqual([
            ['success', `3 bestanden gedownload, samen in ${name}.`],
        ]);
    });

    it('has the language in the name of a file and of the bundle', async () => {
        const job = createDownloadJob(boardWordsIn(Locale.Persian));
        job.start(REQUEST);
        await finished(job);

        expect(savedNames()[0]).toMatch(
            /^menu-mino-\d{4}-\d{2}-\d{2}-fa\.zip$/,
        );
        expect(ask.mock.calls[0]?.[0]).toBe(
            '/menu-bestanden/menu-klassiek-1-fa.png?design=klassiek&language=fa&screens=1&theme=light&type=png',
        );
    });

    it('saves what was ready when it is stopped', async () => {
        const job = createDownloadJob(DUTCH_BOARD);
        ask.mockImplementation((address, asked) =>
            address.includes('screens=1')
                ? Promise.resolve(new Response('ready'))
                : untilStopped(address, asked),
        );
        job.start(REQUEST);
        await vi.waitFor(() => {
            expect(ask).toHaveBeenCalledTimes(2);
        });
        job.stop();
        await finished(job);

        expect(job.read()).toMatchObject({
            faults: [],
            phase: DownloadPhase.Stopped,
        });
        expect(ask).toHaveBeenCalledTimes(2);
        expect(savedNames()).toEqual(['menu-klassiek-1.png']);
        expect(toldTexts()).toEqual([
            ['success', 'menu-klassiek-1.png is gedownload.'],
        ]);
    });

    it('says so when nothing was ready', async () => {
        const job = createDownloadJob(DUTCH_BOARD);
        ask.mockImplementation(untilStopped);
        job.start(REQUEST);
        job.stop();
        await finished(job);

        expect(saveFile).not.toHaveBeenCalled();
        expect(toldTexts()).toEqual([
            ['info', 'Gestopt, er is niets gedownload.'],
        ]);
    });

    it('names the photo of the one that failed and makes only that again', async () => {
        const job = createDownloadJob(DUTCH_BOARD);
        ask.mockImplementation((address) =>
            Promise.resolve(
                address.includes('screens=2')
                    ? Response.json({ photo: 'Kapsalon' }, { status: 502 })
                    : new Response('ready'),
            ),
        );
        job.start(REQUEST);
        await finished(job);

        expect(report).not.toHaveBeenCalled();
        expect(job.read().phase).toBe(DownloadPhase.Failed);
        expect(job.read().faults).toMatchObject([
            { photo: 'Kapsalon', reason: FaultReason.Photo },
        ]);
        expect([...job.read().progress.values()]).toEqual([
            ScreenProgress.Done,
            ScreenProgress.Failed,
            ScreenProgress.Done,
        ]);
        expect(saveFile).toHaveBeenCalledTimes(1);
        expect(toldTexts().map(([kind]) => kind)).toEqual(['error', 'success']);

        ask.mockClear();
        ask.mockResolvedValue(new Response('ready'));
        job.retry();
        await finished(job);

        expect(ask.mock.calls.map(([address]) => address)).toEqual([
            '/menu-bestanden/menu-klassiek-2.png?design=klassiek&screens=2&theme=light&type=png',
        ]);
        expect(job.read().phase).toBe(DownloadPhase.Done);
        expect(savedNames().at(-1)).toBe('menu-klassiek-2.png');
    });

    it.each([
        [401, true, FaultReason.SignedOut],
        [500, true, FaultReason.Other],
        [null, true, FaultReason.Other],
        [null, false, FaultReason.Offline],
    ])(
        'knows why all of them fail with status %s and internet %s',
        async (status, onLine, reason) => {
            vi.stubGlobal('navigator', { onLine });
            ask.mockImplementation(() =>
                status === null
                    ? Promise.reject(new TypeError('no answer'))
                    : Promise.resolve(new Response('', { status })),
            );
            const job = createDownloadJob(DUTCH_BOARD);
            job.start(REQUEST);
            await finished(job);

            expect(job.read().phase).toBe(DownloadPhase.Failed);
            expect(job.read().faults.map((fault) => fault.reason)).toEqual([
                reason,
                reason,
                reason,
            ]);
            expect(report).toHaveBeenCalledTimes(
                reason === FaultReason.Other ? 3 : 0,
            );
            expect(saveFile).not.toHaveBeenCalled();
        },
    );

    it('makes no other file of a page that failed', async () => {
        ask.mockResolvedValue(new Response('', { status: 500 }));
        const job = createDownloadJob(DUTCH_BOARD);
        job.start({
            ...REQUEST,
            printKinds: [FileType.Pdf, FileType.Png],
            screens: CARD.screens,
        });
        await finished(job);

        expect(ask).toHaveBeenCalledTimes(2);
        expect(job.read().faults).toHaveLength(2);
    });

    it('does one download at a time and forgets only a finished one', async () => {
        const job = createDownloadJob(DUTCH_BOARD);
        const listener = vi.fn();
        const leave = job.subscribe(listener);
        job.start(REQUEST);
        job.start(REQUEST);
        job.clear();

        expect(job.read().phase).toBe(DownloadPhase.Busy);
        await finished(job);
        expect(ask).toHaveBeenCalledTimes(3);

        job.clear();
        expect(job.read()).toMatchObject({
            faults: [],
            phase: DownloadPhase.Idle,
        });
        const heard = listener.mock.calls.length;
        leave();
        job.start(REQUEST);
        await finished(job);
        expect(listener).toHaveBeenCalledTimes(heard);
    });
});

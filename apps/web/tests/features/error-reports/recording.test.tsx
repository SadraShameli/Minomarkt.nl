import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RecordedClient } from '~/features/error-reports/recording';

const sentry = vi.hoisted(() => ({
    addEventProcessor: vi.fn(),
    replayIntegration: vi.fn(),
}));
const consent = vi.hoisted(() => ({
    refuse: [] as (() => void)[],
    say: [] as (() => void)[],
}));

vi.mock('@sentry/nextjs', () => sentry);
vi.mock('~/features/consent/consent', () => ({
    beforeStatisticsStop: (stop: () => void) => {
        consent.refuse.push(stop);
    },
    whenAllowed: (_: string, start: () => void) => {
        consent.say.push(start);
    },
}));

const PRIVATE = '/afrekenen/bestelling-ontvangen/1/?code=invented';

const stop = vi.fn();
const addIntegration = vi.fn();
const options: ReturnType<RecordedClient['getOptions']> = {
    integrations: [],
    stackParser: () => [],
    transport: vi.fn(),
};
const getOptions = vi.fn(() => options);

async function follow() {
    const recording = await import('~/features/error-reports/recording');
    recording.recordWhenAllowed({ addIntegration, getOptions });
    return recording;
}

async function sayYes(): Promise<void> {
    consent.say[0]?.();
    await vi.dynamicImportSettled();
}

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    consent.refuse.length = 0;
    consent.say.length = 0;
    sentry.replayIntegration.mockReturnValue({ stop });
    window.history.replaceState(null, '', '/menu/');
});

describe('a recording', () => {
    it('is not even made without a yes to statistics', async () => {
        await follow();
        await vi.dynamicImportSettled();
        expect(sentry.replayIntegration).not.toHaveBeenCalled();
        expect(addIntegration).not.toHaveBeenCalled();
    });

    it('starts with everything hidden after a yes', async () => {
        await follow();
        await sayYes();
        expect(addIntegration).toHaveBeenCalledTimes(1);
        expect(options).toMatchObject({
            replaysOnErrorSampleRate: 1,
            replaysSessionSampleRate: 0,
        });
        expect(sentry.replayIntegration.mock.calls[0]?.[0]).toMatchObject({
            blockAllMedia: true,
            maskAllInputs: true,
            maskAllText: true,
            networkDetailAllowUrls: [],
        });
    });

    it('drops what is not sent yet when the yes is taken back', async () => {
        await follow();
        await sayYes();
        consent.refuse[0]?.();
        expect(stop).toHaveBeenCalledWith({ flush: false });
    });

    it('does not start when the yes is taken back meanwhile', async () => {
        await follow();
        consent.say[0]?.();
        consent.refuse[0]?.();
        await vi.dynamicImportSettled();
        expect(addIntegration).not.toHaveBeenCalled();
    });

    it('is never made of a private page', async () => {
        window.history.replaceState(null, '', PRIVATE);
        await follow();
        await sayYes();
        expect(addIntegration).not.toHaveBeenCalled();
    });

    it('stops before the visitor goes to a private page', async () => {
        const { stopBeforePrivatePage } = await follow();
        await sayYes();
        stopBeforePrivatePage('/winkelmandje/');
        expect(stop).not.toHaveBeenCalled();
        stopBeforePrivatePage(PRIVATE);
        expect(stop).toHaveBeenCalledTimes(1);
    });

    it('does not start on the way to a private page', async () => {
        const { stopBeforePrivatePage } = await follow();
        consent.say[0]?.();
        stopBeforePrivatePage(PRIVATE);
        await vi.dynamicImportSettled();
        expect(addIntegration).not.toHaveBeenCalled();
    });
});

it('cleans the addresses of a recording', async () => {
    const { cleanRecording } = await import('~/features/error-reports/replay');
    const event = Object.assign(
        {
            request: { url: 'https://shop.example.test/?code=invented' },
            type: 'replay_event' as const,
            user: { ip_address: '192.0.2.1' },
        },
        { urls: ['https://shop.example.test/account/?code=invented'] },
    );
    expect(cleanRecording(event)).toEqual({
        request: undefined,
        type: 'replay_event',
        urls: ['/account/'],
        user: undefined,
    });
});

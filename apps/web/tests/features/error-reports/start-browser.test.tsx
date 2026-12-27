import { beforeEach, describe, expect, it, vi } from 'vitest';

import { cleanRecording } from '~/features/error-reports/recording';
import { startInBrowser } from '~/features/error-reports/start-browser';

const sentry = vi.hoisted(() => ({
    addEventProcessor: vi.fn(),
    captureException: vi.fn(),
    captureRouterTransitionStart: vi.fn(),
    init: vi.fn(),
    replayIntegration: vi.fn(),
}));
const consent = vi.hoisted(() => ({
    refuse: [] as (() => void)[],
    say: [] as (() => void)[],
}));

vi.mock('@sentry/nextjs', () => sentry);
vi.mock('~/features/consent', () => ({
    beforeStatisticsStop: (stop: () => void) => consent.refuse.push(stop),
    whenAllowed: (_: string, start: () => void) => consent.say.push(start),
}));
vi.mock('~/features/measuring', () => ({
    isPrivateAddress: (address: string) => address.includes('key='),
}));

const stop = vi.fn();
const addIntegration = vi.fn();

function start(replays = 0.1, waiting: unknown[] = []) {
    return startInBrowser(
        JSON.stringify({
            browserDsn: 'https://invented@errors.example.test/1',
            browserTraces: 0,
            commit: '0123abc',
            environment: '',
            errorReplays: replays,
            sessionReplays: 0,
        }),
        waiting,
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    consent.refuse.length = 0;
    consent.say.length = 0;
    sentry.init.mockReturnValue({ addIntegration });
    sentry.replayIntegration.mockReturnValue({ stop });
    window.history.replaceState(null, '', '/menu/');
});

describe('error reports in the browser', () => {
    it('also hold the errors from before the start', () => {
        const early = new Error('invented');
        start(0, [early]);
        expect(sentry.captureException).toHaveBeenCalledWith(early);
    });

    it('go through the address of the site itself', () => {
        start();
        expect(sentry.init).toHaveBeenCalledWith(
            expect.objectContaining({ tunnel: '/monitoring' }),
        );
    });

    it('record nothing without a yes to statistics', () => {
        start();
        expect(addIntegration).not.toHaveBeenCalled();
    });

    it('record with everything hidden after a yes', () => {
        start();
        consent.say[0]?.();
        expect(addIntegration).toHaveBeenCalledTimes(1);
        expect(sentry.replayIntegration.mock.calls[0]?.[0]).toMatchObject({
            blockAllMedia: true,
            maskAllInputs: true,
            maskAllText: true,
            networkDetailAllowUrls: [],
        });
    });

    it('drop what is not sent yet when the yes is taken back', () => {
        start();
        consent.say[0]?.();
        consent.refuse[0]?.();
        expect(stop).toHaveBeenCalledWith({ flush: false });
    });

    it('never record a private page', () => {
        window.history.replaceState(null, '', '/afrekenen/?key=invented');
        start();
        consent.say[0]?.();
        expect(addIntegration).not.toHaveBeenCalled();
    });

    it('stop before the visitor goes to a private page', () => {
        const move = start();
        consent.say[0]?.();
        move('/cart/', 'push');
        expect(stop).not.toHaveBeenCalled();
        move('/afrekenen/?key=invented', 'push');
        expect(stop).toHaveBeenCalledTimes(1);
    });

    it('never ask for a yes when recordings are off', () => {
        start(0);
        expect(consent.say).toEqual([]);
    });
});

it('cleans the addresses of a recording', () => {
    const event = Object.assign(
        {
            request: { url: 'https://shop.example.test/?key=invented' },
            type: 'replay_event' as const,
            user: { ip_address: '192.0.2.1' },
        },
        { urls: ['https://shop.example.test/account/?key=invented'] },
    );
    expect(cleanRecording(event)).toEqual({
        request: undefined,
        type: 'replay_event',
        urls: ['/account/'],
        user: undefined,
    });
});

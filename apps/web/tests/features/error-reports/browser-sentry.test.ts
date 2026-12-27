import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { startSentry } from '~/features/error-reports/browser-sentry';

const DSN = 'https://invented@errors.example.test/1';

const sentry = vi.hoisted(() => ({
    captureException: vi.fn(),
    captureRouterTransitionStart: vi.fn(),
    init: vi.fn(),
}));
const recording = vi.hoisted(() => ({
    recordWhenAllowed: vi.fn(),
    stopBeforePrivatePage: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => sentry);
vi.mock('~/features/error-reports/recording', () => recording);

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
    sentry.init.mockReturnValue({});
});

afterEach(() => {
    vi.unstubAllEnvs();
});

it('starts nothing without an address', () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    startSentry(null);
    expect(sentry.init).not.toHaveBeenCalled();
    expect(recording.recordWhenAllowed).not.toHaveBeenCalled();
});

it('sends through the site itself, and starts without a recording', () => {
    const client = {};
    sentry.init.mockReturnValue(client);
    startSentry(null);
    expect(sentry.init).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
            dsn: DSN,
            integrations: [
                expect.objectContaining({ name: 'TraceWithoutAddress' }),
            ],
            replaysSessionSampleRate: 0,
            tunnel: { path: '/monitoring' },
        }),
    );
    expect(recording.recordWhenAllowed).toHaveBeenCalledWith(client);
    expect(recording.stopBeforePrivatePage).not.toHaveBeenCalled();
});

it('stops a recording for the page the visitor is already going to', () => {
    startSentry('/account/link/');
    expect(recording.stopBeforePrivatePage).toHaveBeenCalledExactlyOnceWith(
        '/account/link/',
    );
    expect(recording.stopBeforePrivatePage).toHaveBeenCalledAfter(
        recording.recordWhenAllowed,
    );
});

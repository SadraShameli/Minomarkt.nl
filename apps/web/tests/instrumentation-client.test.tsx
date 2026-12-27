import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const DSN = 'https://invented@errors.example.test/1';

const sentry = vi.hoisted(() => ({
    captureRouterTransitionStart: vi.fn(),
    init: vi.fn(),
}));
const recording = vi.hoisted(() => ({
    recordWhenAllowed: vi.fn(),
    stopBeforePrivatePage: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => sentry);
vi.mock('~/features/error-reports/recording', () => recording);

const load = () => import('~/instrumentation-client');

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

it('starts nothing without an address', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    await load();
    expect(sentry.init).not.toHaveBeenCalled();
    expect(recording.recordWhenAllowed).not.toHaveBeenCalled();
});

it('sends through the site itself, and starts without a recording', async () => {
    const client = {};
    sentry.init.mockReturnValue(client);
    await load();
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
});

it('stops a recording first, and then tells Sentry about a move', async () => {
    const { onRouterTransitionStart } = await load();
    onRouterTransitionStart('/winkelmandje/', 'push');
    expect(recording.stopBeforePrivatePage).toHaveBeenCalledWith(
        '/winkelmandje/',
    );
    expect(sentry.captureRouterTransitionStart).toHaveBeenCalledWith(
        '/winkelmandje/',
        'push',
    );
});

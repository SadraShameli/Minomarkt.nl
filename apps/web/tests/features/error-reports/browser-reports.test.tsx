import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const sentry = vi.hoisted(() => ({
    captureException: vi.fn(),
    captureRouterTransitionStart: vi.fn(),
    startSentry: vi.fn(),
    stopBeforePrivatePage: vi.fn(),
}));

vi.mock('~/features/error-reports/browser-sentry', () => sentry);

const PRIVATE = '/account/link/';

let state: DocumentReadyState = 'loading';

const reports = () => import('~/features/error-reports/browser-reports');

async function startLoaded() {
    state = 'complete';
    const part = await reports();
    await part.startBrowserReports();
    return part;
}

beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    vi.stubEnv(
        'NEXT_PUBLIC_SENTRY_DSN',
        'https://invented@errors.example.test/1',
    );
    state = 'loading';
    vi.spyOn(document, 'readyState', 'get').mockImplementation(() => state);
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

it('leaves Sentry out of the way until the page has loaded', async () => {
    const { startBrowserReports } = await reports();
    const started = startBrowserReports();
    await vi.dynamicImportSettled();
    expect(sentry.startSentry).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    await started;
    expect(sentry.startSentry).toHaveBeenCalledExactlyOnceWith(null);
    expect(sentry.captureException).not.toHaveBeenCalled();
});

it('reports an error from before that at once, and once', async () => {
    const { startBrowserReports } = await reports();
    void startBrowserReports();
    const error = new Error('too early');
    window.dispatchEvent(new ErrorEvent('error', { error }));
    await vi.waitFor(() => {
        expect(sentry.captureException).toHaveBeenCalledExactlyOnceWith(error, {
            mechanism: {
                handled: false,
                type: 'auto.browser.global_handlers.onerror',
            },
        });
    });
    window.dispatchEvent(new ErrorEvent('error', { error }));
    await vi.dynamicImportSettled();
    expect(sentry.captureException).toHaveBeenCalledOnce();
});

it('keeps an error until Sentry can start after all', async () => {
    const warn = vi.spyOn(console, 'warn').mockReturnValue();
    sentry.startSentry.mockImplementationOnce(() => {
        throw new Error('the file is gone');
    });
    const { startBrowserReports } = await reports();
    void startBrowserReports();
    const error = new Error('kept');
    window.dispatchEvent(new ErrorEvent('error', { error }));
    await vi.waitFor(() => {
        expect(warn).toHaveBeenCalledOnce();
    });
    expect(sentry.captureException).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => {
        expect(sentry.captureException).toHaveBeenCalledExactlyOnceWith(
            error,
            expect.anything(),
        );
    });
});

it('loads nothing without an address', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    await startLoaded();
    window.dispatchEvent(
        new ErrorEvent('error', { error: new Error('unreported') }),
    );
    await vi.dynamicImportSettled();
    expect(sentry.startSentry).not.toHaveBeenCalled();
});

it('stops a recording first, and then tells Sentry about a move', async () => {
    const { followRouterTransition } = await startLoaded();
    followRouterTransition('/winkelmandje/', 'push');
    expect(sentry.stopBeforePrivatePage).toHaveBeenCalledWith('/winkelmandje/');
    expect(sentry.captureRouterTransitionStart).toHaveBeenCalledWith(
        '/winkelmandje/',
        'push',
    );
    expect(sentry.stopBeforePrivatePage).toHaveBeenCalledBefore(
        sentry.captureRouterTransitionStart,
    );
});

it('tells Sentry about a private page that opens while it loads', async () => {
    const { followRouterTransition, startBrowserReports } = await reports();
    const started = startBrowserReports();
    followRouterTransition(PRIVATE, 'push');
    expect(sentry.captureRouterTransitionStart).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    await started;
    expect(sentry.startSentry).toHaveBeenCalledExactlyOnceWith(PRIVATE);
});

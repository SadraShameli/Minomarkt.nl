import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { reportErrors, tellMove } from '~/features/error-reports/early-errors';

const DSN = 'https://invented@errors.example.test/1';

const { move, startInBrowser } = vi.hoisted(() => ({
    move: vi.fn(),
    startInBrowser: vi.fn(),
}));

vi.mock('~/features/error-reports/start-browser', () => ({ startInBrowser }));

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
    startInBrowser.mockReturnValue(move);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

it('loads nothing without an address', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    await reportErrors();
    tellMove('/cart/', 'push');
    expect(startInBrowser).not.toHaveBeenCalled();
});

it('starts with the address, and passes every move after that', async () => {
    await reportErrors();
    expect(startInBrowser).toHaveBeenCalledWith(DSN, []);
    tellMove('/cart/', 'push');
    expect(move).toHaveBeenCalledWith('/cart/', 'push');
});

it('breaks nothing when the start fails', async () => {
    startInBrowser.mockImplementation(() => {
        throw new Error('invented');
    });
    await expect(reportErrors()).resolves.toBeUndefined();
});

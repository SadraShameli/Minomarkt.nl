import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const reports = vi.hoisted(() => ({ startReports: vi.fn() }));
const settings = vi.hoisted(() => ({ read: vi.fn() }));

vi.mock('@minomarkt/observability/sentry', () => reports);
vi.mock('~/environment', () => {
    settings.read();
    return {};
});

async function start(): Promise<void> {
    const { register } = await import('~/instrumentation');
    await register();
}

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PHASE', undefined);
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
});

afterEach(() => {
    vi.unstubAllEnvs();
});

it('reads the settings when the site starts', async () => {
    await start();
    expect(settings.read).toHaveBeenCalledOnce();
    expect(reports.startReports).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ program: 'web' }),
    );
});

it('does not start with a missing setting', async () => {
    settings.read.mockImplementationOnce(() => {
        throw new Error('Invalid environment variables');
    });
    await expect(start()).rejects.toThrow();
    expect(reports.startReports).not.toHaveBeenCalled();
});

it('needs no settings while the site is built', async () => {
    vi.stubEnv('NEXT_PHASE', PHASE_PRODUCTION_BUILD);
    await start();
    expect(settings.read).not.toHaveBeenCalled();
});

import { channel } from 'node:diagnostics_channel';
import { createServer } from 'node:http';

import { isTrustedHop } from '@minomarkt/observability/visitor-address';
import { expect, it, vi } from 'vitest';

const { startReports } = vi.hoisted(() => ({ startReports: vi.fn() }));

vi.mock('@minomarkt/observability/logs', () => ({ cleanLogs: vi.fn() }));
vi.mock('@minomarkt/observability/sentry', () => ({ startReports }));

it('keeps a quiet connection as long as it is told', async () => {
    vi.stubEnv('KEEP_ALIVE_TIMEOUT', '95000');
    await import('@minomarkt/medusa/instrument.mjs');
    const app = Object.assign(vi.fn(), { set: vi.fn() });
    const server = createServer(app);
    channel('tracing:net.server.listen:asyncStart').publish({ server });
    expect(server.keepAliveTimeout).toBe(95_000);
    expect(app.set).toHaveBeenCalledExactlyOnceWith(
        'trust proxy',
        isTrustedHop,
    );
    expect(startReports).toHaveBeenCalledExactlyOnceWith(
        'medusa',
        expect.arrayContaining(['store', 'orders']),
    );
    vi.unstubAllEnvs();
});

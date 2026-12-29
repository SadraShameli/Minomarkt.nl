import { channel } from 'node:diagnostics_channel';
import { createServer } from 'node:http';

import { expect, it, vi } from 'vitest';

const { startReports } = vi.hoisted(() => ({ startReports: vi.fn() }));

vi.mock('@minomarkt/observability/logs', () => ({ cleanLogs: vi.fn() }));
vi.mock('@minomarkt/observability/sentry', () => ({ startReports }));

it('keeps a quiet connection as long as it is told', async () => {
    vi.stubEnv('KEEP_ALIVE_TIMEOUT', '95000');
    await import('@minomarkt/medusa/instrument.mjs');
    const seen = vi.fn<(address: unknown) => void>();
    const server = createServer(({ headers }) =>
        seen(headers['x-forwarded-for']),
    );
    channel('tracing:net.server.listen:asyncStart').publish({ server });
    expect(server.keepAliveTimeout).toBe(95_000);
    server.emit('request', {
        headers: { 'x-forwarded-for': '198.51.100.1, 203.0.113.7, 172.64.0.9' },
    });
    expect(seen).toHaveBeenCalledExactlyOnceWith('203.0.113.7');
    expect(startReports).toHaveBeenCalledExactlyOnceWith(
        'medusa',
        expect.arrayContaining(['store', 'orders']),
    );
    vi.unstubAllEnvs();
});
